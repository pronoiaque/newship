/**
 * Calcule le réseau des sentiers de Claie (EVO-06 S4) : A* sur la marchabilité entre les nœuds du
 * plan (`village-claie.json`) et les points de `pnj.json`, puis simplification.
 *   npx tsx tools/pnj/generer-sentiers.ts   # écrit content/sentiers-claie.json
 * À relancer quand le plan du village ou les points changent (les tests vérifient la praticabilité).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { Marchabilite } from '../../src/monde/chemins/marchabilite';
import { type Vec3, length, normalize } from '../../src/physics/vec3';
import { add, scale } from '../../src/physics/vec3';
import { qRot } from '../../src/physics/quat';
import { lirePnj } from '../../src/content/schemaPnj';
import type { AreteSentier, DonneesSentiers, PointSentier } from '../../src/pnj/reseau';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8'));
const monde = new Monde(lire('universe.json') as Universe);
const v = monde.formes.village!;
const pnj = lirePnj(lire('pnj.json'));
const m = new Marchabilite(v);
const atteint = m.atteignables(m.proche(v.pointSol(0, 0), 2));

const r2 = (x: number) => Math.round(x * 100) / 100;
const combe = (p: Vec3): PointSentier => {
  const l = v.repere.local(normalize(p));
  return [r2(l.x), r2(l.z), r2(length(p) - v.rayon)];
};
/** Nœud praticable et atteignable le plus proche. */
const caler = (id: string, p: Vec3): number => {
  for (const r of [0.6, 1, 1.5, 2, 3, 4]) {
    const n = m.proche(p, r);
    if (n >= 0 && atteint[n]) return n;
    // Le plus proche n'est pas atteignable : on balaie autour.
    for (let k = 0; k < 24; k++) {
      const c = combe(p);
      const a = (k / 24) * 2 * Math.PI;
      const q = v.repere.dir(c[0] + r * Math.cos(a), c[1] + r * Math.sin(a));
      const n2 = m.proche(scale(q, length(p)), 0.8);
      if (n2 >= 0 && atteint[n2]) return n2;
    }
  }
  throw new Error(`« ${id} » : aucun point praticable à moins de 4 m`);
};

const noeuds = new Map<string, number>();
for (const n of v.plan.sentiers.noeuds) noeuds.set(`s_${n.id}`, caler(n.id, v.pointSol(n.x, n.z)));
for (const [id, p] of Object.entries(pnj.points)) {
  if ('x' in p) noeuds.set(id, caler(id, v.pointSol(p.x, p.z)));
  else if ('ancre' in p) {
    const a = v.ancre(p.ancre);
    noeuds.set(
      id,
      caler(id, p.porte ? add(a.p, scale(qRot(a.q, { x: 0, y: 0, z: -1 }), 0.7)) : a.p),
    );
  } else noeuds.set(id, caler(id, v.ancre(v.plan.liaisons[p.liaison]![p.cote]).p));
}

/** Douglas-Peucker en trois dimensions. */
function simplifier(p: PointSentier[], tol: number): PointSentier[] {
  if (p.length < 3) return p;
  const a = p[0]!;
  const b = p[p.length - 1]!;
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = ab[0]! ** 2 + ab[1]! ** 2 + ab[2]! ** 2;
  let im = 0;
  let dm = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const q = p[i]!;
    const k = l2
      ? Math.min(1, Math.max(0, [0, 1, 2].reduce((s, j) => s + (q[j]! - a[j]!) * ab[j]!, 0) / l2))
      : 0;
    const d = Math.hypot(...[0, 1, 2].map((j) => q[j]! - a[j]! - k * ab[j]!));
    if (d > dm) {
      dm = d;
      im = i;
    }
  }
  if (dm <= tol) return [a, b];
  return [...simplifier(p.slice(0, im + 1), tol).slice(0, -1), ...simplifier(p.slice(im), tol)];
}

const aretes: AreteSentier[] = [];
const relier = (a: string, b: string): void => {
  const c = m.chemin(noeuds.get(a)!, noeuds.get(b)!);
  if (!c) throw new Error(`pas de chemin de ${a} à ${b}`);
  aretes.push({
    a,
    b,
    pts: simplifier(
      c.map((n) => combe(m.position(n))),
      0.12,
    ),
  });
};
for (const [a, b] of v.plan.sentiers.aretes) relier(`s_${a}`, `s_${b}`);
const d2 = (a: string, b: string) => {
  const p = combe(m.position(noeuds.get(a)!));
  const q = combe(m.position(noeuds.get(b)!));
  return Math.hypot(p[0] - q[0], p[1] - q[1]);
};
for (const [id, p] of Object.entries(pnj.points)) {
  if ('liaison' in p && p.cote === 'vers') {
    const bas = Object.entries(pnj.points).find(
      ([, q]) => 'liaison' in q && q.liaison === p.liaison && q.cote === 'de',
    )![0];
    aretes.push({
      a: bas,
      b: id,
      ascenseur: true,
      pts: [bas, id].map((x) => combe(m.position(noeuds.get(x)!))),
    });
    continue;
  }
  const s = v.plan.sentiers.noeuds.map((n) => `s_${n.id}`).sort((a, b) => d2(id, a) - d2(id, b));
  relier(id, s[0]!);
  relier(id, s[1]!);
}
const out: DonneesSentiers = {
  noeuds: Object.fromEntries([...noeuds].map(([k, n]) => [k, combe(m.position(n))])),
  aretes,
};
writeFileSync(
  new URL('../../content/sentiers-claie.json', import.meta.url),
  JSON.stringify(out) + '\n',
);
console.log(
  `sentiers : ${Object.keys(out.noeuds).length} nœuds, ${aretes.length} arêtes, ${aretes.reduce((s, a) => s + a.pts.length, 0)} points`,
);
