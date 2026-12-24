/**
 * La respiration de Soufflet (EVO-09) : quatre temps, deux longs, deux brefs. Une nappe de brume
 * lourde descend dans les gorges et remonte sur les plaines ; sous elle, la pression tue. Source
 * unique : le jeu lit `nappe()`, et le dessin envoie `marees()` tel quel à son shader.
 */
import { SOUFFLET } from '../config/valeurs';
import { type Vec3, dot, length, normalize, sub } from '../physics/vec3';
import { qConj, qRot } from '../physics/quat';
import type { Rails } from './rails';

const S = SOUFFLET;
const CYCLE = S.temps_s.reduce((a, b) => a + b, 0);
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export interface Temps {
  /** 0 expiration, 1 poumon vide, 2 inspiration, 3 poumon plein. */
  rang: 0 | 1 | 2 | 3;
  /** Part écoulée de ce temps (0 à 1). */
  part: number;
  /** Part écoulée du cycle (0 à 1). */
  cycle: number;
}

export function tempsDuSouffle(t: number, periode: number = CYCLE): Temps {
  const cycle = (((t / periode) % 1) + 1) % 1;
  let x = cycle * CYCLE;
  let rang = 0;
  while (rang < 3 && x >= S.temps_s[rang]!) x -= S.temps_s[rang++]!;
  return { rang: rang as Temps['rang'], part: x / S.temps_s[rang]!, cycle };
}

/** Part d'air sortie : 0 poumon plein, 1 poumon vide. Continue, et sa pente aussi. */
export function souffle(t: number, periode: number = CYCLE): number {
  const { rang, part } = tempsDuSouffle(t, periode);
  return [lisse(part), 1, 1 - lisse(part), 0][rang]!;
}

/** Altitude de la nappe = base + a·µ + b·µ², avec µ le cosinus de l'angle au zénith de l'étoile. */
export interface Marees {
  base: number;
  a: number;
  b: number;
  /** Direction de la Veilleuse, repère du corps. */
  soleil: Vec3;
}

export class Respiration {
  private memo: { t: number; m: Marees } | null = null;

  constructor(
    private readonly rails: Rails,
    readonly corps: string,
    readonly rayon: number,
    readonly periode: number,
  ) {}

  souffle(t: number): number {
    return souffle(t, this.periode);
  }

  temps(t: number): Temps {
    return tempsDuSouffle(t, this.periode);
  }

  marees(t: number): Marees {
    if (this.memo?.t === t) return this.memo.m;
    const r = this.rails;
    const vers = sub(r.position('veilleuse', t), r.position(this.corps, t));
    // L'étoile gonfle de 40 % à 20:00 : la nappe se dilate d'autant.
    const g = Math.min(1, Math.max(0, (r.rayon('veilleuse', t) / r.rayon('veilleuse', 0) - 1) / 0.4)); // prettier-ignore
    const jour = S.bourrelet_m[0] + (S.bourrelet_m[1] - S.bourrelet_m[0]) * g;
    const nuit = S.creux_m[0] + (S.creux_m[1] - S.creux_m[0]) * g;
    const m: Marees = {
      base: S.plein_m + (S.vide_m - S.plein_m) * this.souffle(t),
      a: (jour + nuit) / 2,
      b: (jour - nuit) / 2,
      soleil: normalize(qRot(qConj(r.rotation(this.corps, t)), vers)),
    };
    this.memo = { t, m };
    return m;
  }

  /** Altitude de la nappe au-dessus du rayon nominal, dans la direction `d`. */
  nappe(d: Vec3, t: number): number {
    const m = this.marees(t);
    const mu = dot(d, m.soleil);
    return m.base + (m.a + m.b * mu) * mu;
  }

  /** Profondeur (m) du point sous la nappe ; négative au-dessus. */
  profondeur(p: Vec3, t: number): number {
    return this.nappe(normalize(p), t) - (length(p) - this.rayon);
  }
}
