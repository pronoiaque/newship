/**
 * Pièces tournées (EVO-12) : les outils de la Bourre sont des solides de révolution, percés de portes.
 * Un profil (rayon, hauteur) tourne autour d'un axe ; le même profil donne la distance (contact) et le
 * maillage (`maillage.ts`) : on touche ce qu'on voit, au centimètre, sans grille.
 */
import { type Quat, qConj, qRot } from '../../../physics/quat';
import { type Vec3, add, length, sub, v3 } from '../../../physics/vec3';
import type { Segment } from '../structures';

/** Point d'un profil : distance à l'axe, hauteur le long de l'axe (m). */
export type Pt = readonly [r: number, y: number];

export type Bois = 'bois' | 'clair' | 'sombre' | 'bronze' | 'fil' | 'laine' | 'lueur';

/**
 * Porte percée dans une paroi : rectangle du profil, sur un secteur (azimut et demi-angle, rad). Du côté
 * ouvert, le rectangle déborde d'un mètre : au ras de son bord, la capsule croirait toucher la paroi.
 */
export interface Trou {
  r: readonly [number, number];
  y: readonly [number, number];
  a: number;
  demi: number;
}

export interface Element {
  readonly matiere: Bois;
  /** Boule qui le contient (repère du groupe). */
  readonly centre: Vec3;
  readonly rayon: number;
  distance(p: Vec3): number;
}

export interface OptionsParoi {
  /** Place et orientation de l'axe (par défaut : l'axe Y du groupe). */
  o?: Vec3;
  q?: Quat;
  trous?: readonly Trou[];
  /** Seulement ce secteur. */
  secteur?: { a: number; demi: number };
  /** Facettes autour de l'axe, et longueur maximale d'une facette le long du profil (m). */
  cotes?: number;
  pas?: number;
}

/** Distance signée au bord d'un secteur centré sur l'axe +X : négative dedans. */
function coin(x: number, z: number, demi: number): number {
  if (demi > Math.PI / 2) return -coin(-x, z, Math.PI - demi);
  return Math.abs(z) * Math.cos(demi) - x * Math.sin(demi);
}

export class Paroi implements Element {
  readonly centre: Vec3;
  readonly rayon: number;
  /** Arêtes du profil : r0, y0, dr, dy, 1/L², sur l'axe (0 ou 1). */
  private readonly aretes: Float64Array;
  private readonly inv: Quat | null;

  constructor(
    readonly matiere: Bois,
    readonly contours: readonly (readonly Pt[])[],
    readonly options: OptionsParoi = {},
  ) {
    const l: number[] = [];
    for (const c of contours)
      c.forEach(([r, y], i) => {
        const [r1, y1] = c[(i + 1) % c.length]!;
        const [dr, dy] = [r1 - r, y1 - y];
        l.push(r, y, dr, dy, 1 / Math.max(dr * dr + dy * dy, 1e-12), r < 1e-6 && r1 < 1e-6 ? 1 : 0);
      });
    this.aretes = Float64Array.from(l);
    this.inv = options.q ? qConj(options.q) : null;
    const pts = contours.flat();
    const [bas, haut] = [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
    const m = (bas + haut) / 2;
    this.rayon = Math.max(...pts.map(([r, y]) => Math.hypot(r, y - m)));
    const c = options.q ? qRot(options.q, v3(0, m, 0)) : v3(0, m, 0);
    this.centre = options.o ? add(options.o, c) : c;
  }

  /** Point du groupe → repère de la pièce (axe Y). */
  versPiece(p: Vec3): Vec3 {
    const d = this.options.o ? sub(p, this.options.o) : p;
    return this.inv ? qRot(this.inv, d) : d;
  }

  versGroupe(p: Vec3): Vec3 {
    const d = this.options.q ? qRot(this.options.q, p) : p;
    return this.options.o ? add(this.options.o, d) : d;
  }

  /** Distance signée au profil. */
  profil(r: number, y: number): number {
    const a = this.aretes;
    let d2 = Infinity;
    let dedans = false;
    for (let i = 0; i < a.length; i += 6) {
      const [r0, y0, dr, dy] = [a[i]!, a[i + 1]!, a[i + 2]!, a[i + 3]!];
      const [er, ey] = [r - r0, y - y0];
      if (y0 > y !== y0 + dy > y && r0 + (dr * ey) / dy > r) dedans = !dedans;
      if (a[i + 5]) continue;
      let k = (er * dr + ey * dy) * a[i + 4]!;
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      const [ur, uy] = [er - dr * k, ey - dy * k];
      const q = ur * ur + uy * uy;
      if (q < d2) d2 = q;
    }
    return dedans ? -Math.sqrt(d2) : Math.sqrt(d2);
  }

  distance(p0: Vec3): number {
    const p = this.versPiece(p0);
    const r = Math.hypot(p.x, p.z);
    let s = this.profil(r, p.y);
    const { trous, secteur } = this.options;
    if (trous && s < 0.8)
      for (const t of trous) {
        const boite = Math.max(t.r[0] - r, r - t.r[1], t.y[0] - p.y, p.y - t.y[1]);
        if (-boite <= s) continue;
        const [c, n] = [Math.cos(t.a), Math.sin(t.a)];
        s = Math.max(s, -Math.max(boite, coin(p.x * c + p.z * n, p.z * c - p.x * n, t.demi)));
      }
    if (secteur) {
      const [c, n] = [Math.cos(secteur.a), Math.sin(secteur.a)];
      s = Math.max(s, coin(p.x * c + p.z * n, p.z * c - p.x * n, secteur.demi));
    }
    return s;
  }
}

/** Anneau rond d'axe Y. */
export class Tore implements Element {
  readonly centre: Vec3;
  readonly rayon: number;
  constructor(
    readonly matiere: Bois,
    readonly y: number,
    readonly R: number,
    readonly r: number,
  ) {
    this.centre = v3(0, y, 0);
    this.rayon = R + r;
  }

  distance(p: Vec3): number {
    return Math.hypot(Math.hypot(p.x, p.z) - this.R, p.y - this.y) - this.r;
  }
}

const TOUR = 2 * Math.PI;

/** Fil enroulé : autour de l'axe Y, `phi` va de `phi0` à `phi1` et monte de `pas` mètres par tour. */
export class Helice implements Element {
  readonly centre: Vec3;
  readonly rayon: number;
  constructor(
    readonly matiere: Bois,
    /** Rayon du fil et place de son cœur (rayon selon la hauteur). */
    readonly r: number,
    readonly coeur: (y: number) => number,
    readonly pas: number,
    readonly y0: number,
    readonly phi0: number,
    readonly phi1: number,
  ) {
    const [a, b] = [this.hauteur(phi0), this.hauteur(phi1)];
    this.centre = v3(0, (a + b) / 2, 0);
    const n = 32;
    let R = 0;
    for (let i = 0; i <= n; i++) {
      const y = a + ((b - a) * i) / n;
      R = Math.max(R, Math.hypot(coeur(y) + r, y - this.centre.y));
    }
    this.rayon = R + r;
  }

  hauteur(phi: number): number {
    return this.y0 + (this.pas * phi) / TOUR;
  }

  point(phi: number): Vec3 {
    const y = this.hauteur(phi);
    const r = this.coeur(y);
    return v3(r * Math.cos(phi), y, r * Math.sin(phi));
  }

  /** `depuis` : premier angle encore enroulé (le reste est parti). */
  distance(p: Vec3, depuis = this.phi0): number {
    if (depuis >= this.phi1) return Infinity;
    const r = Math.hypot(p.x, p.z);
    const a = Math.atan2(p.z, p.x);
    const k = Math.round((((p.y - this.y0) / this.pas) * TOUR - a) / TOUR);
    let s = Infinity;
    for (let j = k - 1; j <= k + 1; j++) {
      const phi = a + TOUR * j;
      if (phi < depuis || phi > this.phi1) continue;
      const y = this.hauteur(phi);
      s = Math.min(s, Math.hypot(r - this.coeur(y), p.y - y));
    }
    // Les deux bouts, arrondis.
    for (const phi of [depuis, this.phi1]) s = Math.min(s, length(sub(p, this.point(phi))));
    return s - this.r;
  }
}

/** Barre, cordon ou poteau : capsule effilée. */
export class Barre implements Element {
  readonly centre: Vec3;
  readonly rayon: number;
  private readonly d: Vec3;
  private readonly l2: number;
  constructor(
    readonly matiere: Bois,
    readonly a: Vec3,
    readonly b: Vec3,
    readonly ra: number,
    readonly rb = ra,
  ) {
    this.d = sub(b, a);
    this.l2 = Math.max(1e-9, this.d.x ** 2 + this.d.y ** 2 + this.d.z ** 2);
    this.centre = v3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    this.rayon = Math.sqrt(this.l2) / 2 + Math.max(ra, rb);
  }

  distance(p: Vec3): number {
    const { a, d } = this;
    const [x, y, z] = [p.x - a.x, p.y - a.y, p.z - a.z];
    let k = (x * d.x + y * d.y + z * d.z) / this.l2;
    k = k < 0 ? 0 : k > 1 ? 1 : k;
    return Math.hypot(x - d.x * k, y - d.y * k, z - d.z * k) - (this.ra + (this.rb - this.ra) * k);
  }

  segment(): Segment {
    return { a: this.a, b: this.b, ra: this.ra, rb: this.rb, matiere: 'fil' };
  }
}
