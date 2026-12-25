import { describe, expect, it } from 'vitest';
import { BATIR } from '../../src/config/valeurs';
import {
  GROUPES,
  type MaillageBati,
  maillerBati,
  maillerPortes,
  mailler,
} from '../../src/modeles/batir';
import { Bati } from '../../src/monde/batir/batis';
import { MEUBLES } from '../../src/monde/batir/meubles';
import { type Prim, boiteDe, sdPrim } from '../../src/monde/batir/prims';
import { MAISON_TEMOIN } from '../../src/monde/batir/temoin';
import type { Plan } from '../../src/monde/batir/types';
import { gradient } from '../../src/monde/forme/sdf';
import { qIdentite } from '../../src/physics/quat';
import { type Vec3, add, cross, dot, length, scale, sub, v3 } from '../../src/physics/vec3';

const seul = (plan: Plan): Bati => new Bati(plan, { p: v3(), q: qIdentite() });
const maison = seul(MAISON_TEMOIN);

/** Les pièces que la maison témoin n'emploie pas, et tous les meubles du catalogue. */
const RESTE = seul({
  id: 'reste',
  nom: 'essai',
  famille: 'tisserand',
  pieces: [],
  elements: [
    { genre: 'mur', nom: 'pignon', de: [0, 0], a: [4, 0], y: 0, h: 3, sommet: 'pignon', epaule: 1.8, ouvertures: [{ nom: 'h', u: 2, bas: 0.8, l: 0.9, h: 0.9, forme: 'hexagone' }] },
    { genre: 'mur', nom: 'arche', de: [0, 5], a: [4, 5], y: 0, h: 3, sommet: 'arche' },
    { genre: 'plafond', nom: 'plafond', contour: { forme: 'hexagone', c: [10, 0], r: 3 }, y: 3 },
    { genre: 'toit', nom: 'pans', forme: 'pans', de: [0, 10], a: [5, 14], y: 2, h: 1.5 },
    { genre: 'toit', nom: 'voute', forme: 'voute', c: [10, 10], r: 3, y: 1, h: 2.5 },
    { genre: 'toit', nom: 'coupole', forme: 'voute', c: [20, 10], r: 3, y: 1, h: 2.5, a0: 30, a1: 250 },
    { genre: 'escalier', nom: 'droit', forme: 'droit', pied: [0, 20], cap: 0, largeur: 1, y0: 0, y1: 2, longueur: 4 },
    { genre: 'escalier', nom: 'marches', forme: 'droit', pied: [0, 23], cap: 30, largeur: 1, y0: 0, y1: 2, longueur: 4, marche_m: 0.4 },
    { genre: 'escalier', nom: 'rampe', forme: 'helice', c: [10, 20], r0: 1.5, r1: 2.7, a0: 90, a1: -300, y0: 0, y1: 5, plein: false },
    { genre: 'echelle', nom: 'echelle', pied: [15, 20], cap: 40, y0: 0, y1: 2.5 },
    ...Object.keys(MEUBLES).map((type, i) => ({ genre: 'meuble' as const, nom: type, type, p: [-6 - 4 * (i % 5), 0, 4 * i] as const, cap: 17 * i })),
  ],
  noeuds: [],
  passages: [],
}); // prettier-ignore

function triangles(p: Prim): [Vec3, Vec3, Vec3][] {
  const out: [Vec3, Vec3, Vec3][] = [];
  mailler(p, (s) => {
    for (let i = 1; i + 1 < s.length; i++) out.push([s[0]!.p, s[i]!.p, s[i + 1]!.p]);
  });
  return out;
}

function distTriangle(q: Vec3, [a, b, c]: readonly [Vec3, Vec3, Vec3]): number {
  const n = cross(sub(b, a), sub(c, a));
  const l = length(n);
  if (l > 1e-9) {
    const u = scale(n, 1 / l);
    const d = dot(sub(q, a), u);
    const p = sub(q, scale(u, d));
    if ([[a, b], [b, c], [c, a]].every(([x, y]) => dot(cross(sub(y!, x!), sub(p, x!)), u) >= 0)) return Math.abs(d); // prettier-ignore
  }
  let m = Infinity;
  for (const [x, y] of [
    [a, b],
    [b, c],
    [c, a],
  ] as const) {
    // prettier-ignore
    const e = sub(y, x);
    const k = Math.min(1, Math.max(0, dot(sub(q, x), e) / (dot(e, e) || 1)));
    m = Math.min(m, length(sub(q, add(x, scale(e, k)))));
  }
  return m;
}

describe('le dessin et le contact', () => {
  const vrais = [...maison.c.prims, ...RESTE.c.prims].filter((p) => !p.seulement);

  it('ce que l’on voit est ce que l’on touche, à 5 cm', () => {
    for (const p of vrais) {
      let pire = 0;
      let ou = v3();
      for (const t of triangles(p))
        for (const q of [...t, scale(add(add(t[0], t[1]), t[2]), 1 / 3)]) {
          const d = Math.abs(sdPrim(p, q));
          if (d > pire) [pire, ou] = [d, q];
        }
      expect(pire, `${p.nom} (${p.forme}) en ${JSON.stringify(ou)}`).toBeLessThan(0.0501);
    }
  });

  it('ce que l’on touche est ce que l’on voit, à 5 cm : aucun mur invisible', () => {
    let g = 11;
    const h = (): number => (g = (g * 16807) % 2147483647) / 2147483647;
    for (const p of vrais) {
      const { bas, haut } = boiteDe(p);
      const tri = triangles(p);
      let pire = 0;
      let ou = v3();
      for (let i = 0; i < 24; i++) {
        const l = sub(haut, bas);
        let q = add(bas, v3(l.x * h(), l.y * h(), l.z * h()));
        // On descend jusqu'à la peau du contact.
        for (let k = 0; k < 30; k++) {
          const s = sdPrim(p, q);
          if (Math.abs(s) < 1e-4) break;
          q = sub(
            q,
            scale(
              gradient((x) => sdPrim(p, x), q, 1e-3),
              s,
            ),
          );
        }
        if (Math.abs(sdPrim(p, q)) > 1e-3) continue;
        const d = Math.min(...tri.map((t) => distTriangle(q, t)));
        if (d > pire) [pire, ou] = [d, q];
      }
      expect(pire, `${p.nom} (${p.forme}) en ${JSON.stringify(ou)}`).toBeLessThan(0.0501);
    }
  });

  it('les battants se dessinent où on les touche, fermés comme ouverts', () => {
    for (const p of maison.portes) {
      maison.reinitialiser();
      for (const [t, ouvrir] of [
        [1, false],
        [10, true],
      ] as const) {
        // prettier-ignore
        if (ouvrir) p.manier(5);
        const dehors = p.nom === 'entree';
        const m = maillerPortes(maison, t, dehors);
        let n = 0;
        for (let i = 0; i < m.positions.length; i += 3) {
          const q = v3(m.positions[i], m.positions[i + 1], m.positions[i + 2]);
          const s = Math.abs(p.sdf(q, t));
          // La poignée, elle, dépasse de quelques centimètres.
          if (s < 0.02) n++;
          expect(s).toBeLessThan(0.1);
        }
        expect(n / (m.positions.length / 3)).toBeGreaterThan(0.6);
      }
    }
    maison.reinitialiser();
  });
});

describe('le maillage de la maison témoin', () => {
  const tout = maillerBati(maison);
  const verifier = (m: MaillageBati): void => {
    expect(m.indices.length).toBeGreaterThan(0);
    const n = m.positions.length / 3;
    expect(m.normales).toHaveLength(3 * n);
    expect(m.couleurs).toHaveLength(4 * n);
    expect(m.uvs).toHaveLength(2 * n);
    expect([...m.positions, ...m.normales, ...m.couleurs, ...m.uvs].every(Number.isFinite)).toBe(true); // prettier-ignore
    expect(m.indices.every((i) => i < n)).toBe(true);
  };

  it.each(GROUPES)('%s : entier, sans valeur folle', (g) => verifier(tout[g]));

  it('les faces sont tournées vers leur normale', () => {
    for (const g of GROUPES) {
      const m = tout[g];
      const pt = (a: number[], i: number): Vec3 => v3(a[3 * i], a[3 * i + 1], a[3 * i + 2]);
      for (let i = 0; i < m.indices.length; i += 3) {
        const [a, b, c] = [m.indices[i]!, m.indices[i + 1]!, m.indices[i + 2]!];
        const f = cross(sub(pt(m.positions, b), pt(m.positions, a)), sub(pt(m.positions, c), pt(m.positions, a))); // prettier-ignore
        const n = add(add(pt(m.normales, a), pt(m.normales, b)), pt(m.normales, c));
        if (dot(f, n) > 1e-6) throw new Error(`${g} : face ${i / 3} à l’envers`);
      }
    }
  });

  it('elle tient dans son budget : 3 dessins de loin, 7 de dedans', () => {
    const dehors = GROUPES.filter((g) => g.startsWith('coque') && tout[g].indices.length).length;
    // Plus les portes du dehors, puis celles du dedans.
    expect(dehors + 1).toBeLessThan(4);
    expect(GROUPES.length + 2).toBeLessThan(25);
    const tri = GROUPES.reduce((s, g) => s + tout[g].indices.length / 3, 0);
    expect(tri).toBeLessThan(60_000);
  });
});

describe('l’intérieur ne se dessine que s’il peut être vu', () => {
  it('de dedans, par une fenêtre proche, par la porte ouverte ; jamais de loin', () => {
    maison.reinitialiser();
    expect(maison.interieurVisible(v3(0.5, 1.2, 0.5), 0)).toBe(true);
    expect(maison.interieurVisible(v3(0, 1.2, -8), 0)).toBe(true);
    expect(maison.interieurVisible(v3(0, 1.2, -(BATIR.interieur_m + 10)), 0)).toBe(false);
    expect(maison.interieurVisible(v3(200, 40, 0), 0)).toBe(false);
  });

  it('les fenêtres se bouchent quand il ne l’est pas', () => {
    const tri = (aveugle: boolean): number => maillerPortes(maison, 0, true, aveugle).indices.length / 3; // prettier-ignore
    expect(tri(true) - tri(false)).toBe(2 * maison.c.ouvertures.filter((o) => o.dehors).length);
  });
});
