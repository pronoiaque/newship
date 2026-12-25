/**
 * Objets de la face interne de Diapason (EVO-08) : simples, nombreux, debout la tête vers le Cœur. Les
 * hauts ne se dressent que là où aucune figure n'ouvre ; ailleurs, des dessins au ras du sol. Personne ne
 * ressort donc du cristal au milieu d'un objet. Les mêmes segments servent au dessin et au contact.
 */
import { DIAPASON } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import { rapport } from '../chant';
import { hacher } from '../vegetation';
import type { Croute } from './croute';
import { type Matiere, type Segment, distance } from './structures';

const O = DIAPASON.objets;
const TOUR = 2 * Math.PI;

export interface ModeleCavite {
  nom: string;
  /** Emprise au sol et hauteur (m). */
  rayon: number;
  hauteur: number;
  solide: boolean;
  /** Repère de l'objet : y vers le haut, pied à l'origine. */
  segments: Segment[];
}

export interface ObjetCavite {
  modele: number;
  p: Vec3;
  /** Axes de l'objet dans le repère du corps. */
  x: Vec3;
  y: Vec3;
  z: Vec3;
  echelle: number;
}

const s = (
  a: [number, number, number],
  b: [number, number, number],
  ra: number,
  rb = ra,
  matiere: Matiere = 'quartz',
): Segment => ({ a: v3(...a), b: v3(...b), ra, rb, matiere });
const rond = (n: number, r: number, y: number, e: number, matiere: Matiere): Segment[] =>
  Array.from({ length: n }, (_, i) => {
    const [a, b] = [(i / n) * TOUR, ((i + 1) / n) * TOUR];
    return s([r * Math.cos(a), y, r * Math.sin(a)], [r * Math.cos(b), y, r * Math.sin(b)], e, e, matiere); // prettier-ignore
  });

/** Aiguilles, fourche, cairn, lampe, seuil ; puis rosace et éclats, au ras du sol. */
export const MODELES: readonly ModeleCavite[] = [
  {
    nom: 'aiguilles',
    rayon: 1.7,
    hauteur: 4,
    solide: true,
    segments: [
      s([0, -0.8, 0], [0.2, 3.4, 0.1], 0.5, 0.22),
      s([0.6, -0.8, 0.2], [1.2, 2, 0.5], 0.36, 0.16),
      s([-0.5, -0.8, 0.4], [-0.9, 2.5, 0.8], 0.38, 0.15),
      s([-0.2, -0.8, -0.6], [-0.4, 1.5, -1.2], 0.32, 0.14),
      s([0.7, -0.8, -0.4], [1.3, 0.9, -0.8], 0.26, 0.12),
    ],
  },
  {
    nom: 'fourche',
    rayon: 1,
    hauteur: 4.6,
    solide: true,
    segments: [
      s([0, -0.8, 0], [0, 1.6, 0], 0.22, 0.18),
      s([-0.55, 1.75, 0], [0.55, 1.75, 0], 0.18),
      s([-0.55, 1.75, 0], [-0.55, 4.4, 0], 0.17, 0.13),
      s([0.55, 1.75, 0], [0.55, 4.4, 0], 0.17, 0.13),
      s([-0.4, 3.6, 0], [0.4, 3.6, 0], 0.035, 0.035, 'lueur'),
    ],
  },
  {
    nom: 'cairn',
    rayon: 1.1,
    hauteur: 2.2,
    solide: true,
    segments: [
      s([-0.4, 0.15, 0], [0.4, 0.15, 0.1], 0.55, 0.5, 'craie'),
      s([-0.25, 0.85, 0.1], [0.3, 0.9, -0.05], 0.36, 0.32, 'craie'),
      s([-0.1, 1.4, -0.05], [0.18, 1.42, 0.08], 0.26, 0.22, 'craie'),
      s([0, 1.8, 0], [0.03, 1.95, 0], 0.17, 0.12, 'craie'),
    ],
  },
  {
    nom: 'lampe',
    rayon: 0.9,
    hauteur: 3.6,
    solide: true,
    segments: [
      s([0, -0.8, 0], [0, 2.3, 0], 0.12, 0.08, 'mat'),
      ...[0, 1, 2].map((i) => {
        const a = (i / 3) * TOUR;
        return s([0, 2.2, 0], [0.42 * Math.cos(a), 2.9, 0.42 * Math.sin(a)], 0.05, 0.04, 'mat');
      }),
      s([0, 2.85, 0], [0, 3.05, 0], 0.3, 0.3, 'lueur'),
    ],
  },
  {
    nom: 'seuil',
    rayon: 2.4,
    hauteur: 4,
    solide: true,
    // Une porte sans mur : elle dit où est le haut.
    segments: [
      s([-1.7, -0.8, 0], [-1.5, 3.2, 0], 0.32, 0.24),
      s([1.7, -0.8, 0], [1.5, 3.2, 0], 0.32, 0.24),
      s([-2.1, 3.55, 0], [2.1, 3.55, 0], 0.26, 0.26),
      s([0, 3.3, 0], [0, 2.75, 0], 0.03, 0.03, 'fil'),
      s([0, 2.65, 0], [0, 2.55, 0], 0.12, 0.12, 'lueur'),
    ],
  },
  {
    nom: 'rosace',
    rayon: 2.6,
    hauteur: 0.1,
    solide: false,
    segments: [
      ...rond(18, 2.4, 0.03, 0.05, 'lueur'),
      ...rond(12, 1.3, 0.03, 0.05, 'lueur'),
      ...Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * TOUR;
        return s([1.3 * Math.cos(a), 0.03, 1.3 * Math.sin(a)], [2.4 * Math.cos(a + 0.5), 0.03, 2.4 * Math.sin(a + 0.5)], 0.04, 0.04, 'lueur'); // prettier-ignore
      }),
    ],
  },
  {
    nom: 'eclats',
    rayon: 1.6,
    hauteur: 0.2,
    solide: false,
    segments: Array.from({ length: 8 }, (_, i) => {
      const [a, r] = [i * 2.4, 0.3 + 0.16 * i];
      const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
      return s([x, 0.02, z], [x + 0.3 * Math.cos(a * 1.7), 0.07, z + 0.3 * Math.sin(a * 1.7)], 0.1, 0.05); // prettier-ignore
    }),
  },
];
const SOLIDES = MODELES.flatMap((m, i) => (m.solide ? [i] : []));
const RAS = MODELES.flatMap((m, i) => (m.solide ? [] : [i]));

export class ObjetsCavite {
  private cache: ObjetCavite[] | null = null;
  private readonly cases = new Map<string, ObjetCavite[]>();
  private readonly plafond: number;

  constructor(
    private readonly c: Croute,
    /** Emprise (m) refusée : ouvrages, lieux, pentes du gouffre. */
    private readonly pris: (d: Vec3, r: number) => boolean,
  ) {
    this.plafond = c.R - DIAPASON.croute_m - DIAPASON.bosses_m - 8;
  }

  /** Placés à la première demande : l'atelier des tuiles n'en a pas besoin. */
  get objets(): ObjetCavite[] {
    return (this.cache ??= this.placer());
  }

  private placer(): ObjetCavite[] {
    const { c } = this;
    const out: ObjetCavite[] = [];
    for (let i = 0; i < O.essais; i++) {
      const q = (k: number): number => hacher(431, i, k);
      const y = 1 - (2 * (i + q(1))) / O.essais;
      const a = i * 2.399963 + 0.02 * q(2);
      const k = Math.sqrt(Math.max(0, 1 - y * y));
      const d = v3(k * Math.cos(a), y, k * Math.sin(a));
      const ouvre = Math.max(...DIAPASON.figures.map((f) => rapport(d, f)));
      const dur = ouvre < O.dur;
      if (!dur && q(3) > O.ras) continue;
      const choix = dur ? SOLIDES : RAS;
      const modele = choix[Math.floor(q(4) * choix.length)]!;
      const m = MODELES[modele]!;
      const echelle = 0.8 + 0.5 * q(5);
      const r = m.rayon * echelle;
      if (this.pris(d, r)) continue;
      const u = normalize(cross(Math.abs(d.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), d));
      const w = cross(d, u);
      const sol = (x: number, z: number): Vec3 => c.poserDedans(normalize(add(scale(d, c.R), add(scale(u, x), scale(w, z)))), 0); // prettier-ignore
      const pied = sol(0, 0);
      let n = normalize(cross(sub(sol(r, 0), sol(-r, 0)), sub(sol(0, r), sol(0, -r))));
      if (dot(n, d) > 0) n = scale(n, -1);
      if (-dot(n, d) < O.penteMin) continue;
      // Les objets hauts restent d'aplomb ; ceux du sol épousent la pente, et refusent les bosses.
      if (!m.solide) {
        const bosse = Math.max(...[0, 1, 2, 3, 4, 5].map((j) => Math.abs(dot(sub(sol(r * Math.cos(j), r * Math.sin(j)), pied), n)))); // prettier-ignore
        if (bosse > 0.05) continue;
      }
      const haut = m.solide ? scale(d, -1) : n;
      const x0 = normalize(cross(haut, u));
      const z0 = cross(x0, haut);
      const t = q(6) * TOUR;
      const x = add(scale(x0, Math.cos(t)), scale(z0, Math.sin(t)));
      out.push({ modele, p: pied, x, y: haut, z: cross(x, haut), echelle });
    }
    for (const o of out) {
      const m = MODELES[o.modele]!;
      if (!m.solide) continue;
      const milieu = add(o.p, scale(o.y, (m.hauteur * o.echelle) / 2));
      const portee = Math.max(m.rayon, m.hauteur / 2) * o.echelle + 1 + O.marge_m;
      const [de, a] = [-portee, portee].map((e) => [milieu.x + e, milieu.y + e, milieu.z + e].map((k) => Math.floor(k / O.case_m))) as [number[], number[]]; // prettier-ignore
      for (let i = de[0]!; i <= a[0]!; i++)
        for (let j = de[1]!; j <= a[1]!; j++)
          for (let k = de[2]!; k <= a[2]!; k++) {
            const cle = `${i}/${j}/${k}`;
            const liste = this.cases.get(cle);
            if (liste) liste.push(o);
            else this.cases.set(cle, [o]);
          }
    }
    return out;
  }

  /** Distance aux objets solides ; loin d'eux, une borne sûre. */
  sdf(p: Vec3): number {
    const r = length(p);
    if (r > this.c.R) return Infinity;
    if (r < this.plafond - 4) return this.plafond - r;
    void this.objets;
    const cle = `${Math.floor(p.x / O.case_m)}/${Math.floor(p.y / O.case_m)}/${Math.floor(p.z / O.case_m)}`; // prettier-ignore
    let d: number = O.marge_m;
    for (const o of this.cases.get(cle) ?? []) {
      const e = sub(p, o.p);
      const q = scale(v3(dot(e, o.x), dot(e, o.y), dot(e, o.z)), 1 / o.echelle);
      for (const g of MODELES[o.modele]!.segments) d = Math.min(d, distance(q, g) * o.echelle);
    }
    return d;
  }
}
