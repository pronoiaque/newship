import { type Vec3, add, length, scale, sub } from '../physics/vec3';
import { gradient } from '../monde/forme/sdf';
import type { Forme } from '../monde/forme/formes';

/** Résultat d'un lancer de sphère (CCD) contre une forme. */
export interface Impact {
  /** Fraction du déplacement parcourue avant le contact (0..1). */
  f: number;
  point: Vec3;
  normale: Vec3;
}

/**
 * Lancer de sphère (« sphere tracing ») du centre a vers b, rayon r : renvoie le premier contact
 * ou null. Pas de tunnel possible : on avance au plus de la distance libre.
 */
export function lancerSphere(
  forme: Pick<Forme, 'sdf'>,
  a: Vec3,
  b: Vec3,
  r: number,
  t: number,
): Impact | null {
  const d = sub(b, a);
  const L = length(d);
  if (L < 1e-9) {
    const s = forme.sdf(a, t) - r;
    return s < 0 ? { f: 0, point: a, normale: gradient((p) => forme.sdf(p, t), a) } : null;
  }
  const dir = scale(d, 1 / L);
  let s = 0;
  for (let i = 0; i < 96; i++) {
    const p = add(a, scale(dir, s));
    const dist = forme.sdf(p, t) - r;
    if (dist < 0.01) return { f: s / L, point: p, normale: gradient((q) => forme.sdf(q, t), p) };
    s += Math.max(dist, 0.02);
    if (s >= L) {
      const fin = forme.sdf(b, t) - r;
      return fin < 0.01 ? { f: 1, point: b, normale: gradient((q) => forme.sdf(q, t), b) } : null;
    }
  }
  return null;
}

/** Sort une sphère de la matière (dépénétration) ; renvoie la normale si contact. */
export function depenetrer(
  forme: Forme,
  c: Vec3,
  r: number,
  t: number,
): { c: Vec3; n: Vec3; d: number } | null {
  const d = forme.sdf(c, t) - r;
  if (d >= 0) return null;
  const n = gradient((p) => forme.sdf(p, t), c);
  return { c: add(c, scale(n, -d)), n, d };
}
