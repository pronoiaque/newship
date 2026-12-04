import type { LoiGravite } from './gravity';
import { type Vec3, rotateX } from './vec3';

const DEG = Math.PI / 180;

/** Demi-grand axe (loi 1/r²) tel qu'un départ à l'aphélie atteigne le périastre à `t` secondes. */
export function demiGrandAxePourPeriastre(mu: number, t: number): number {
  // Demi-période = π·√(a³/mu) = t  ->  a = (mu·(t/π)²)^(1/3)
  return Math.cbrt(mu * (t / Math.PI) ** 2);
}

export function periode(mu: number, loi: LoiGravite, a: number): number {
  if (loi === '1/r2') return 2 * Math.PI * Math.sqrt((a * a * a) / mu);
  if (loi === '1/r') return (2 * Math.PI * a) / Math.sqrt(mu);
  return Infinity;
}

/** Place un point du plan orbital (u, w) dans le monde : plan XZ, rotation ω, inclinaison autour de X. */
function versMonde(u: number, w: number, omega: number, incl: number): Vec3 {
  const c = Math.cos(omega);
  const s = Math.sin(omega);
  return rotateX({ x: u * c - w * s, y: 0, z: u * s + w * c }, incl);
}

/**
 * État initial (position et vitesse relatives au parent) à partir d'éléments orbitaux.
 * - 1/r² : ellipse képlérienne quelconque (vis-viva).
 * - 1/r  : orbite circulaire uniquement (e = 0) ; vitesse √mu quel que soit le rayon.
 */
export function etatDepuisElements(
  mu: number,
  loi: LoiGravite,
  a: number,
  e: number,
  nu_deg: number,
  omega_deg = 0,
  incl_deg = 0,
): { pos: Vec3; vel: Vec3 } {
  const nu = nu_deg * DEG;
  const omega = omega_deg * DEG;
  const incl = incl_deg * DEG;
  if (loi === '1/r') {
    if (e !== 0) throw new Error('Loi 1/r : seules les orbites circulaires sont prévues');
    const v = Math.sqrt(mu);
    return {
      pos: versMonde(a * Math.cos(nu), a * Math.sin(nu), omega, incl),
      vel: versMonde(-v * Math.sin(nu), v * Math.cos(nu), omega, incl),
    };
  }
  if (loi === '1/r2') {
    const p = a * (1 - e * e);
    const r = p / (1 + e * Math.cos(nu));
    const k = Math.sqrt(mu / p);
    return {
      pos: versMonde(r * Math.cos(nu), r * Math.sin(nu), omega, incl),
      vel: versMonde(-k * Math.sin(nu), k * (e + Math.cos(nu)), omega, incl),
    };
  }
  throw new Error('Pas d’orbite autour d’un corps sans gravité');
}

/** Tracé d'une orbite képlérienne (pour les lignes d'orbite), relatif au parent. */
export function traceOrbite(
  loi: LoiGravite,
  a: number,
  e: number,
  omega_deg = 0,
  incl_deg = 0,
  n = 128,
): Vec3[] {
  const pts: Vec3[] = [];
  const p = loi === '1/r2' ? a * (1 - e * e) : a;
  for (let i = 0; i <= n; i++) {
    const nu = (i / n) * 2 * Math.PI;
    const r = loi === '1/r2' ? p / (1 + e * Math.cos(nu)) : a;
    pts.push(versMonde(r * Math.cos(nu), r * Math.sin(nu), omega_deg * DEG, incl_deg * DEG));
  }
  return pts;
}
