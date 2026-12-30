/**
 * Calcule les chemins des foyers de Claie (EVO-18e) : de chaque maison habitée, du sentier à la porte,
 * de la porte aux pièces par le graphe des passages, et des passages à chaque place (siège, lit,
 * fourneau, fenêtre) en contournant les meubles.
 *   npx tsx tools/pnj/composer-foyers.ts   # écrit content/pnj/interieurs.json
 * À relancer quand un plan habité, sa pose ou les sentiers changent (`tests/pnj/foyers.test.ts` le dit).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Universe } from '../../src/content/schema';
import type { Bati } from '../../src/monde/batir/batis';
import { pieceEn, versAngle } from '../../src/monde/batir/compiler';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import type { FichierFoyers } from '../../src/pnj/gestes/types';
import {
  type AreteInterieure,
  type DonneesInterieurs,
  DECALAGE_VOIE_M,
} from '../../src/pnj/foyers/interieur';
import type { DonneesSentiers, PointSentier } from '../../src/pnj/reseau';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8'));
const monde = new Monde(lire('universe.json') as Universe);
const osier = monde.formes.get('osier')!;
const v = monde.formes.village!;
const sentiers = lire('sentiers-claie.json') as DonneesSentiers;
const foyers = (lire('pnj/foyers.json') as FichierFoyers).foyers;

/** Demi-largeur d'un habitant (m), et ce qu'il aime garder autour de lui. */
const CORPS_M = 0.15;
const AISE_M = 0.3;
const PAS_M = 0.06;

const r3 = (x: number): number => Math.round(x * 1000) / 1000;
const combe = (p: Vec3): PointSentier => {
  const l = v.repere.local(normalize(p));
  return [r3(l.x), r3(l.z), r3(length(p) - v.rayon)];
};

const out: DonneesInterieurs = { noeuds: {}, places: {}, aretes: [] };

/** Champ du bâtiment et de la maison du village autour, portes ôtées. */
const champ = (b: Bati, q: Vec3): number =>
  Math.min(b.sdfPlan(q, 0, false), v.composite.sdf(b.versCorps(q)));
/** Largeur libre autour d'un corps debout en `q` (pieds). */
const libre = (b: Bati, q: Vec3): number =>
  Math.min(...[0.36, 0.62, 0.9].map((h) => champ(b, add(q, v3(0, h)))));
const porte = (b: Bati, q: Vec3): boolean => champ(b, add(q, v3(0, 0.02))) < 0.07;

/** Retire les points inutiles d'une ligne, tant que le corps passe toujours. */
function tendre(l: Vec3[], passe: (a: Vec3, b: Vec3) => boolean): Vec3[] {
  const o = [l[0]!];
  for (let i = 0; i < l.length - 1;) {
    let k = l.length - 1;
    while (k > i + 1 && !passe(l[i]!, l[k]!)) k--;
    o.push(l[k]!);
    i = k;
  }
  return o;
}

/** Plus courts chemins sur une grille, d'un point vers plusieurs buts. */
function explorer(
  depart: Vec3,
  buts: Map<string, Vec3>,
  pas: number,
  cout: (q: Vec3) => number,
  portee: number,
): Map<string, { cout: number; pts: Vec3[] }> {
  const cle = (i: number, j: number): string => `${i},${j}`;
  const en = (i: number, j: number): Vec3 => v3(depart.x + i * pas, depart.y, depart.z + j * pas);
  const g = new Map([[cle(0, 0), 0]]);
  const par = new Map<string, string>();
  const memo = new Map<string, number>();
  const ouverts: [number, number, number][] = [[0, 0, 0]];
  const faits = new Set<string>();
  const cibles = new Map(
    [...buts].map(([id, p]) => [
      cle(Math.round((p.x - depart.x) / pas), Math.round((p.z - depart.z) / pas)),
      { id, p },
    ]),
  );
  const res = new Map<string, { cout: number; pts: Vec3[] }>();
  while (ouverts.length && res.size < cibles.size) {
    let m = 0;
    for (let k = 1; k < ouverts.length; k++) if (ouverts[k]![0] < ouverts[m]![0]) m = k;
    const [d, i, j] = ouverts.splice(m, 1)[0]!;
    const u = cle(i, j);
    if (faits.has(u)) continue;
    faits.add(u);
    const but = cibles.get(u);
    if (but) {
      const pts = [but.p];
      for (let c = par.get(u); c; c = par.get(c)) {
        const [a, b] = c.split(',').map(Number) as [number, number];
        pts.unshift(en(a, b));
      }
      if (pts.length === 1) pts.unshift(depart);
      res.set(but.id, { cout: d, pts });
    }
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const [a, b] = [i + di, j + dj];
        const w = cle(a, b);
        if (faits.has(w) || Math.hypot(a, b) * pas > portee) continue;
        let c = memo.get(w);
        if (c === undefined) memo.set(w, (c = cout(en(a, b))));
        if (c === Infinity) continue;
        const n = d + c * pas * Math.hypot(di, dj);
        if (n < (g.get(w) ?? Infinity)) {
          g.set(w, n);
          par.set(w, u);
          ouverts.push([n, a, b]);
        }
      }
  }
  return res;
}

const milieu = (b: Bati, l: Vec3[]): PointSentier[] => l.map((p) => combe(b.versCorps(p)));

function composer(b: Bati, approche: string | null): void {
  const { noeuds, passages, places, plan } = { ...b.c, plan: b.c.plan };
  const id = (x: string): string => `${b.id}/${x}`;
  const pts = new Map(noeuds.map((n) => [n.id, v3(...n.p)]));
  const relies = new Set<string>();
  for (const p of passages) {
    if (p.saut) continue;
    const [a, c] = [pts.get(p.de)!, pts.get(p.vers)!];
    const e: AreteInterieure = { a: id(p.de), b: id(p.vers), pts: milieu(b, [a, c]) };
    if (p.porte) e.porte = `${b.id}/${p.porte}`;
    if (/^escalier\./.test(p.de) && /^escalier\./.test(p.vers)) e.voie = true;
    out.aretes.push(e);
    relies.add(p.de).add(p.vers);
  }
  for (const n of relies) out.noeuds[id(n)] = combe(b.versCorps(pts.get(n)!));

  /** Relie une place au réseau, par les deux passages les plus commodes de sa pièce. */
  const relier = (nom: string, p: Vec3): boolean => {
    const piece = pieceEn(plan, add(p, v3(0, 0.3)));
    const buts = new Map(
      [...relies]
        .map((n) => [n, pts.get(n)!] as const)
        .filter(([, q]) => Math.abs(q.y - p.y) < 0.06 && pieceEn(plan, add(q, v3(0, 0.3))) === piece), // prettier-ignore
    );
    // Tout contre un siège ou une table, on se faufile ; plus loin, il faut la place du corps.
    const large = (q: Vec3): number => {
      const d = length(sub(q, p));
      return d < 0.45 ? 0.005 : d < 0.7 ? 0.08 : CORPS_M;
    };
    const cout = (q: Vec3): number => {
      const s = libre(b, q);
      if (s < large(q) || !porte(b, q)) return Infinity;
      return 1 + 8 * Math.max(0, AISE_M - s);
    };
    const r = [...explorer(p, buts, PAS_M, cout, 7)].sort((x, y) => x[1].cout - y[1].cout);
    if (!r.length) return false;
    const passe = (x: Vec3, y: Vec3): boolean => {
      const n = Math.ceil(length(sub(y, x)) / 0.05);
      for (let i = 1; i < n; i++) {
        const q = add(x, scale(sub(y, x), i / n));
        const s = libre(b, q);
        if (
          s < (length(sub(q, p)) < 0.7 ? Math.max(0.04, large(q)) : AISE_M - 0.06) ||
          !porte(b, q)
        )
          return false;
      }
      return true;
    };
    for (const [n, c] of r.slice(0, 2))
      out.aretes.push({
        a: id(nom),
        b: id(n),
        pts: milieu(b, tendre(c.pts, passe)),
      });
    return true;
  };
  const exiger = (nom: string, p: Vec3): void => {
    if (!relier(nom, p)) throw new Error(`${b.id} : ${nom} ne se rejoint pas`);
  };
  const inscrire = (
    nom: string,
    p: Vec3,
    cap: Vec3,
    reste: Partial<DonneesInterieurs['places'][string]> = {},
  ): void => {
    const [o, d] = [combe(b.versCorps(p)), combe(b.versCorps(add(p, scale(normalize(cap), 1))))];
    out.noeuds[id(nom)] = o;
    out.places[id(nom)] = { cap: [r3(d[0] - o[0]), r3(d[1] - o[1])], ...reste };
  };

  const sols = [...new Set(noeuds.filter((n) => !/^escalier\.\d/.test(n.id)).map((n) => n.p[1]))]; // prettier-ignore
  const sol = (y: number): number => Math.max(...sols.filter((s) => s <= y + 0.05), 0);
  for (const p of places) {
    if (p.piece === null || p.genre === 'seuil') continue;
    const cap = versAngle(p.cap);
    const q = v3(...p.p);
    const y = sol(p.p[1]);
    if (p.genre === 'poste') {
      const ici = v3(q.x, y, q.z);
      inscrire(p.id, ici, cap);
      exiger(p.id, ici);
    } else if (p.genre === 'assise') {
      // Les pieds devant le siège, autant que la table le permet.
      let recul = 0.3;
      const ici = (): Vec3 => v3(q.x + cap.x * recul, y, q.z + cap.z * recul);
      const serre = (): number =>
        Math.min(...[0.55, 0.8].map((h) => champ(b, add(ici(), v3(0, h)))));
      while (recul > 0.12 && serre() < 0.15) recul -= 0.02;
      inscrire(p.id, ici(), cap, { assise: [r3(p.p[1] - y), r3(recul)] });
      exiger(p.id, ici());
    } else {
      // Le bord du lit d'où l'on y monte : le plus commode où l'on tient debout.
      const bords: { d: number; q: Vec3 }[] = [];
      for (let r = 0.3; r < 1.3; r += 0.05)
        for (let a = 0; a < 360; a += 10) {
          const w = v3(q.x + r * Math.cos((a * Math.PI) / 180), y, q.z + r * Math.sin((a * Math.PI) / 180)); // prettier-ignore
          if (libre(b, w) < CORPS_M || !porte(b, w) || pieceEn(plan, add(w, v3(0, 0.3))) !== p.piece) continue; // prettier-ignore
          const d = Math.min(...[...relies].map((n) => pts.get(n)!).filter((n) => Math.abs(n.y - y) < 0.06).map((n) => length(sub(n, w)))); // prettier-ignore
          bords.push({ d: r + 0.5 * d, q: w });
        }
      const chevet = p.id.replace(/\.lit/, '.chevet');
      const bord = bords.sort((x, z) => x.d - z.d).find((x) => relier(chevet, x.q));
      if (!bord) throw new Error(`${b.id} : ${p.id} n'a pas de bord`);
      inscrire(p.id, q, cap, { lit: true });
      inscrire(chevet, bord.q, sub(q, bord.q));
      out.aretes.push({ a: id(p.id), b: id(chevet), pts: milieu(b, [q, bord.q]), lit: true });
    }
  }
  // Devant une étagère, un coffre, une fenêtre : ce qu'on y fait n'est pas dans le catalogue.
  const devant = (nom: string, p: Vec3, cap: Vec3): void => {
    if (out.places[id(`${nom}.devant`)]) return;
    for (let d = 0.45; d < 1; d += 0.05) {
      const q = v3(p.x + cap.x * d, sol(p.y), p.z + cap.z * d);
      if (libre(b, q) < CORPS_M || !porte(b, q)) continue;
      if (relier(`${nom}.devant`, q)) inscrire(`${nom}.devant`, q, scale(cap, -1));
      return;
    }
  };
  for (const e of plan.elements)
    if (
      e.genre === 'meuble' &&
      /^(etagere|coffre|petit_lit)$/.test(e.type) &&
      pieceEn(plan, v3(e.p[0], e.p[1] + 0.3, e.p[2]))
    )
      // prettier-ignore
      devant(e.nom, v3(...e.p), versAngle(e.cap));
  for (const o of b.c.ouvertures)
    if (!o.porte && o.dehors && /fenetre|lucarne/.test(o.nom)) devant(o.nom, o.c, scale(o.dehors, -1)); // prettier-ignore

  // Du seuil au sentier.
  if (approche) {
    const seuil = pts.has('entree.av') ? 'entree.av' : 'seuil';
    const a = combe(b.versCorps(pts.get(seuil)!));
    out.aretes.push({ a: approche, b: id(seuil), pts: [sentiers.noeuds[approche]!, a] });
  } else sentier(b);
}

/** Trace un sentier de la porte d'une demeure au réseau du village, à flanc de combe. */
function sentier(b: Bati): void {
  const h = (x: number, z: number): number => osier.hauteur!(v.repere.dir(x, z), 0);
  const seuil = combe(b.versCorps(v3(...b.c.noeuds.find((n) => n.id === 'entree.av')!.p)));
  const parvis = combe(b.versCorps(v3(b.c.emprise > 6 ? 6.6 : 6.2, 0, 0)));
  const autres = osier.batis!.tous.filter((x) => x !== b && !/^(panier|logis|cabane)-/.test(x.id));
  const props = v.props.map((p) => [p.x, p.z] as const);
  // N'importe quel point d'un sentier, s'il est au sol.
  const buts = new Map(
    sentiers.aretes.flatMap((e, n) =>
      e.ascenseur
        ? []
        : e.pts
            .map((p, k) => [`${n}:${k}`, v3(p[0], 0, p[1]), p[2]] as const)
            .filter(
              ([, p, y]) =>
                Math.hypot(p.x - parvis[0], p.z - parvis[1]) < 60 &&
                Math.abs(h(p.x, p.z) - y) < 0.2,
            ) // prettier-ignore
            .map(([k, p]) => [k, p] as const),
    ),
  );
  const cout = (q: Vec3): number => {
    const y = h(q.x, q.z);
    const pente = Math.hypot(h(q.x + 0.4, q.z) - y, h(q.x, q.z + 0.4) - y) / 0.4;
    if (pente > 0.75) return Infinity;
    const p = scale(v.repere.dir(q.x, q.z), v.rayon + y);
    const up = v.repere.dir(q.x, q.z);
    if ([0.5, 1].some((k) => v.composite.sdf(add(p, scale(up, k))) < 0.4)) return Infinity;
    if (osier.batis!.tous.some((x) => x.loin(p) < 1 && x.sdfPlan(x.versPlan(add(p, scale(up, 0.6))), 0) < 0.35)) return Infinity; // prettier-ignore
    if (autres.some((x) => length(sub(x.pose.p, p)) < 6.5)) return Infinity;
    if (v.combe.surRiviere(q.x, q.z).d < 5) return Infinity;
    const gene = props.some((x) => Math.hypot(x[0] - q.x, x[1] - q.z) < 0.9) ? 5 : 0;
    return 1 + 2.5 * pente + gene;
  };
  const r = [...explorer(v3(parvis[0], 0, parvis[1]), buts, 0.7, cout, 70)].sort((x, y) => x[1].cout - y[1].cout); // prettier-ignore
  if (!r.length) throw new Error(`${b.id} : aucun sentier n'y mène`);
  {
    const [n, c] = r[0]!;
    const passe = (x: Vec3, y: Vec3): boolean => {
      const l = length(sub(y, x));
      const k = Math.ceil(l / 0.5);
      if (l > 5) return false;
      for (let i = 1; i < k; i++) if (cout(add(x, scale(sub(y, x), i / k))) > 2.2) return false;
      return true;
    };
    // Un point par mètre au plus : le pied suit la pente.
    const ligne = tendre(c.pts, passe).flatMap((p, i, l) => {
      const s = l[i + 1];
      if (!s) return [p];
      const k = Math.ceil(length(sub(s, p)));
      return Array.from({ length: k }, (_, j) => add(p, scale(sub(s, p), j / k)));
    });
    const pts = ligne.map((p): PointSentier => [r3(p.x), r3(p.z), r3(h(p.x, p.z))]);
    const [e, k] = n.split(':').map(Number) as [number, number];
    const a = sentiers.aretes[e]!;
    pts[pts.length - 1] = a.pts[k]!;
    // La greffe : du sentier rejoint, on part vers l'un ou l'autre de ses bouts.
    const greffe = `${b.id}/sentier`;
    out.noeuds[greffe] = a.pts[k]!;
    out.aretes.push(
      { a: `${b.id}/entree.av`, b: greffe, pts: [seuil, ...pts] },
      { a: greffe, b: a.a, pts: a.pts.slice(0, k + 1).reverse() },
      { a: greffe, b: a.b, pts: a.pts.slice(k) },
    );
    console.log(`${b.id} rejoint ${a.a} – ${a.b} : ${c.cout.toFixed(0)}`);
  }
}

for (const f of foyers) {
  const b = osier.batis!.bati(f.maison);
  if (!b) throw new Error(`${f.id} : maison inconnue, ${f.maison}`);
  const prefab = f.maison.startsWith('panier-') ? f.maison.slice(7) : f.maison === 'logis-hune' ? 'hune' : null; // prettier-ignore
  composer(b, prefab);
}
writeFileSync(
  new URL('../../content/pnj/interieurs.json', import.meta.url),
  JSON.stringify(out) + '\n',
);
console.log(
  `foyers : ${Object.keys(out.noeuds).length} nœuds, ${Object.keys(out.places).length} places, ${out.aretes.length} arêtes ; voies décalées de ${DECALAGE_VOIE_M} m`,
);
