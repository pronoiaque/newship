/**
 * Grésil (EVO-16) : les Fresques de lumière (gs2). Cinq stèles de glace noire, en file, gravées de traits
 * trop fins pour se voir de face. Pendant les deux minutes de jour, l'étoile passe au ras de leurs faces :
 * les traits s'allument, chacune à son moment. Le dessin et le contact lisent ces mêmes stèles.
 */
import { GRESIL } from '../../config/valeurs';
import { qConj, qRot } from '../../physics/quat';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../physics/vec3';
import type { Rails } from '../rails';

const G = GRESIL;
const TOUR = 2 * Math.PI;
const lisse = (a: number, b: number, x: number): number => {
  const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return c * c * (3 - 2 * c);
};

export interface Stele {
  /** Pied de la stèle, au ras du sol. */
  pied: Vec3;
  /** Largeur, hauteur, puis face gravée. */
  u: Vec3;
  n: Vec3;
  f: Vec3;
}
type Trait = readonly (readonly [number, number])[];

const arc = (x: number, y: number, r: number, a = 0, b = TOUR, k = 24): Trait =>
  Array.from({ length: k + 1 }, (_, i) => {
    const q = a + ((b - a) * i) / k;
    return [x + r * Math.cos(q), y + r * Math.sin(q)] as const;
  });
const rayons = (x: number, y: number, r0: number, r1: number, n: number): Trait[] =>
  Array.from({ length: n }, (_, i) => {
    const [c, s] = [Math.cos((i / n) * TOUR), Math.sin((i / n) * TOUR)];
    const l = i % 2 ? r1 : (r0 + r1) / 2;
    return [[x + r0 * c, y + r0 * s], [x + l * c, y + l * s]]; // prettier-ignore
  });
/** Un voyageur : tête ronde, robe en cloche, bâton. */
const passant = (x: number, h: number): Trait[] => [
  arc(x, 0.55 + h, h * 0.16, 0, TOUR, 10),
  [[x - h * 0.24, 0.5], [x, 0.5 + h * 0.8], [x + h * 0.24, 0.5], [x - h * 0.24, 0.5]], // prettier-ignore
  [[x + h * 0.36, 0.5], [x + h * 0.36, 0.5 + h * 0.95]], // prettier-ignore
];
const spirale = (x: number, y: number, r: number, tours: number): Trait =>
  Array.from({ length: 61 }, (_, i) => {
    const k = i / 60;
    return [
      x + r * k * Math.cos(k * tours * TOUR),
      y + r * k * Math.sin(k * tours * TOUR),
    ] as const;
  });

/** Ce que racontent les cinq stèles : une Graine, elle s'ouvre, elle devient étoile, un peuple s'en va. */
export const SCENES: readonly (readonly Trait[])[] = [
  [arc(0, 2, 0.55), arc(0, 2, 0.32), ...[1, 1.25].map((r) => arc(0, 2, r, 0.3, 2.8)), ...[1, 1.25].map((r) => arc(0, 2, r, 3.44, 5.94))], // prettier-ignore
  [spirale(0, 2, 1.35, 3), arc(0, 2, 1.5, 0.6, 2.4), arc(0, 2, 1.5, 3.7, 5.5)],
  [arc(0, 2, 0.6, 0, TOUR, 32), ...rayons(0, 2, 0.75, 1.5, 20)],
  [arc(1.6, 3.1, 0.34), ...rayons(1.6, 3.1, 0.44, 0.75, 12), ...passant(-1.7, 1.3), ...passant(-0.7, 1.1), ...passant(0.2, 1.25), ...passant(1.1, 0.8)], // prettier-ignore
  [...passant(-1.9, 0.75), ...passant(-1.3, 0.6), ...passant(-0.8, 0.45), [[-0.5, 0.7], [0.3, 1.2], [1, 2], [1.5, 2.9]], arc(1.65, 3.15, 0.2, 0, TOUR, 12), ...rayons(1.65, 3.15, 0.28, 0.5, 8)], // prettier-ignore
];

export class Fresques {
  readonly steles: Stele[] = [];
  private readonly jour: readonly [number, number];

  constructor(
    /** Rayon et hauteur du sol. */
    private readonly R: number,
    sol: (d: Vec3) => number,
    lieu: Vec3,
    private readonly rails: Rails,
  ) {
    const j = rails.def('gresil').mecanique.jour_s;
    this.jour = Array.isArray(j) ? [Number(j[0]), Number(j[1])] : [600, 720];
    const n = normalize(lieu);
    const s = this.soleil((this.jour[0] + this.jour[1]) / 2);
    // Au sol, vers l'étoile à 11:00, et le côté : la file s'enfonce vers la lumière, en escalier.
    const vers = normalize(sub(s, scale(n, dot(s, n))));
    const cote = cross(n, vers);
    for (let i = 0; i < G.steles; i++) {
      const a = ((G.rase_deg + G.rasePas_deg * i) * Math.PI) / 180;
      const k = i - (G.steles - 1) / 2;
      const m = add(scale(n, R), add(scale(vers, k * G.pas_m), scale(cote, 5 + k * G.retrait_m)));
      const d = normalize(m);
      // La face regarde le lieu ; la lumière la rase d'un angle `a`.
      const f0 = add(scale(cote, -Math.cos(a)), scale(vers, Math.sin(a)));
      const f = normalize(sub(f0, scale(d, dot(f0, d))));
      this.steles.push({ pied: scale(d, R + sol(d)), n: d, f, u: cross(d, f) });
    }
  }

  /** Direction de l'étoile, dans le repère de Grésil. */
  soleil(t: number): Vec3 {
    const { rails } = this;
    const v = sub(rails.position('veilleuse', t), rails.position('gresil', t));
    return normalize(qRot(qConj(rails.rotation('gresil', t)), v));
  }

  /** Éclat des traits de la stèle `i`, de 0 (invisibles) à 1. */
  eclat(i: number, t: number): number {
    const [a, b] = this.jour;
    const jour = lisse(a, a + G.fondu_s, t) * (1 - lisse(b - G.fondu_s, b, t));
    if (jour <= 0) return 0;
    const angle = (Math.asin(dot(this.soleil(t), this.steles[i]!.f)) * 180) / Math.PI;
    const [a0, a1, a2, a3] = G.angles_deg;
    return jour * lisse(a0, a1, angle) * (1 - lisse(a2, a3, angle));
  }

  /** Stèles pleines, enfoncées d'un mètre. */
  sdf(p: Vec3): number {
    let m = Infinity;
    for (const s of this.steles) {
      const q = sub(p, s.pied);
      const x = Math.abs(dot(q, s.u)) - G.large_m / 2;
      const y = Math.abs(dot(q, s.n) - G.haut_m / 2 + 0.5) - G.haut_m / 2 - 0.5;
      const z = Math.abs(dot(q, s.f)) - G.epais_m / 2;
      const dehors = Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0));
      m = Math.min(m, dehors + Math.min(Math.max(x, y, z), 0));
    }
    return m;
  }

  get altitudeMax(): number {
    return Math.max(...this.steles.map((s) => Math.hypot(s.pied.x, s.pied.y, s.pied.z))) - this.R + G.haut_m + 1; // prettier-ignore
  }
}
