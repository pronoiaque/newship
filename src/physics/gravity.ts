import { type Vec3, scale, length, add, sub, v3 } from './vec3';

/**
 * Lois de gravité mixtes (prompt §5) :
 * - « 1/r2 » : naturelle, pour l'étoile et la Graine ;
 * - « 1/r »  : artificielle (justifiée par le lore), pour planètes et lunes : elle porte loin ;
 * - « aucune » : stations, épaves, satellites artificiels.
 */
export type LoiGravite = '1/r' | '1/r2' | 'aucune';

/** Distance minimale utilisée dans le calcul, pour éviter la singularité au centre. */
export const R_MIN = 1;

/** Accélération créée en `rel` (position relative au centre attracteur) par un corps de paramètre `mu`. */
export function centralAccel(rel: Vec3, mu: number, loi: LoiGravite): Vec3 {
  if (loi === 'aucune' || mu === 0) return v3();
  const r = Math.max(length(rel), R_MIN);
  // 1/r2 : |a| = mu / r²  ->  a = -mu·rel / r³
  // 1/r  : |a| = mu / r   ->  a = -mu·rel / r²
  const k = loi === '1/r2' ? -mu / (r * r * r) : -mu / (r * r);
  return scale(rel, k);
}

/** Vitesse d'une orbite circulaire de rayon r. En 1/r, elle ne dépend pas du rayon. */
export function circularSpeed(mu: number, loi: LoiGravite, r: number): number {
  if (loi === '1/r2') return Math.sqrt(mu / r);
  if (loi === '1/r') return Math.sqrt(mu);
  return 0;
}

/** Une source de gravité vue par le vaisseau et le joueur (qui subissent **tous** les corps). */
export interface SourceGravite {
  position: Vec3;
  mu: number;
  loi: LoiGravite;
}

/** Champ total en un point (vaisseau, joueur) : somme de toutes les sources (frondes possibles). */
export function fieldAt(point: Vec3, sources: readonly SourceGravite[]): Vec3 {
  let acc = v3();
  for (const s of sources) acc = add(acc, centralAccel(sub(point, s.position), s.mu, s.loi));
  return acc;
}

/** Énergie spécifique (par unité de masse) d'un mouvement central : sert aux tests de stabilité. */
export function specificEnergy(rel: Vec3, vel: Vec3, mu: number, loi: LoiGravite): number {
  const r = Math.max(length(rel), R_MIN);
  const kin = 0.5 * (vel.x * vel.x + vel.y * vel.y + vel.z * vel.z);
  if (loi === '1/r2') return kin - mu / r;
  if (loi === '1/r') return kin + mu * Math.log(r);
  return kin;
}
