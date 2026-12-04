import type { Vec3 } from '../../physics/vec3';

/** Primitives et opérations de champs de distance signés (négatif dans la matière). */

export const sdSphere = (p: Vec3, r: number): number => Math.hypot(p.x, p.y, p.z) - r;

export function sdBoite(p: Vec3, b: Vec3, arrondi = 0): number {
  const qx = Math.abs(p.x) - b.x + arrondi;
  const qy = Math.abs(p.y) - b.y + arrondi;
  const qz = Math.abs(p.z) - b.z + arrondi;
  const ext = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  return ext + Math.min(Math.max(qx, qy, qz), 0) - arrondi;
}

/** Tore d'axe Y : grand rayon R, petit rayon r. */
export const sdTore = (p: Vec3, R: number, r: number): number =>
  Math.hypot(Math.hypot(p.x, p.z) - R, p.y) - r;

/** Cylindre d'axe Y, rayon r, demi-hauteur h. */
export function sdCylindre(p: Vec3, r: number, h: number): number {
  const dx = Math.hypot(p.x, p.z) - r;
  const dy = Math.abs(p.y) - h;
  return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
}

/** Capsule entre a et b, rayon r. */
export function sdCapsule(p: Vec3, a: Vec3, b: Vec3, r: number): number {
  const pa = { x: p.x - a.x, y: p.y - a.y, z: p.z - a.z };
  const ba = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const h = Math.min(
    1,
    Math.max(
      0,
      (pa.x * ba.x + pa.y * ba.y + pa.z * ba.z) / (ba.x * ba.x + ba.y * ba.y + ba.z * ba.z),
    ),
  );
  return Math.hypot(pa.x - ba.x * h, pa.y - ba.y * h, pa.z - ba.z * h) - r;
}

/** Ellipsoïde (approximation à borne inférieure, suffisante pour le maillage et le contact). */
export function sdEllipsoide(p: Vec3, r: Vec3): number {
  const k0 = Math.hypot(p.x / r.x, p.y / r.y, p.z / r.z);
  const k1 = Math.hypot(p.x / (r.x * r.x), p.y / (r.y * r.y), p.z / (r.z * r.z));
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(r.x, r.y, r.z);
}

export const union = (a: number, b: number): number => Math.min(a, b);
export const soustraction = (a: number, b: number): number => Math.max(a, -b);
export const intersection = (a: number, b: number): number => Math.max(a, b);

/** Union adoucie (smin polynomial). */
export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Soustraction adoucie. */
export const ssub = (a: number, b: number, k: number): number => -smin(-a, b, k);

/** Coque : épaisseur e autour de la surface d'un champ. */
export const coque = (d: number, e: number): number => Math.abs(d) - e / 2;

/** Rotation autour de Y. */
export function rotY(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: c * p.x + s * p.z, y: p.y, z: -s * p.x + c * p.z };
}

/** Rotation autour de X. */
export function rotX(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x, y: c * p.y - s * p.z, z: s * p.y + c * p.z };
}

/** Gradient numérique (normale de la surface) par différences centrées. */
export function gradient(f: (p: Vec3) => number, p: Vec3, h = 0.05): Vec3 {
  const gx = f({ x: p.x + h, y: p.y, z: p.z }) - f({ x: p.x - h, y: p.y, z: p.z });
  const gy = f({ x: p.x, y: p.y + h, z: p.z }) - f({ x: p.x, y: p.y - h, z: p.z });
  const gz = f({ x: p.x, y: p.y, z: p.z + h }) - f({ x: p.x, y: p.y, z: p.z - h });
  const l = Math.hypot(gx, gy, gz) || 1;
  return { x: gx / l, y: gy / l, z: gz / l };
}
