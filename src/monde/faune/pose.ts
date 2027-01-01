import { type Vec3, cross, dot, normalize, scale, sub } from '../../physics/vec3';

export const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Où est une bête, et comment elle s'y tient (repère du corps, m). */
export interface Pose {
  p: Vec3;
  /** Vers son museau ; pas forcément à plat, ni unitaire. */
  avant: Vec3;
  haut: Vec3;
}

/**
 * Écrit l'instance `i` : matrice de Babylon (main gauche, x = haut × avant). `libre` : la bête pique
 * du nez, son avant est gardé tel quel et c'est le haut qui s'incline.
 */
export function ecrire(
  buf: Float32Array,
  i: number,
  o: Pose,
  origine: Vec3,
  sx: number,
  sy: number,
  sz: number,
  libre = false,
): void {
  let up = o.haut;
  let z: Vec3;
  if (libre) {
    z = normalize(o.avant);
    up = normalize(sub(up, scale(z, dot(up, z))));
  } else z = normalize(sub(o.avant, scale(up, dot(o.avant, up))));
  const x = cross(up, z);
  buf.set(
    [
      x.x * sx, x.y * sx, x.z * sx, 0,
      up.x * sy, up.y * sy, up.z * sy, 0,
      z.x * sz, z.y * sz, z.z * sz, 0,
      o.p.x - origine.x, o.p.y - origine.y, o.p.z - origine.z, 1,
    ],
    i * 16,
  ); // prettier-ignore
}

/** Tourne `v` de `a` radians autour de l'axe unitaire `k`. */
export function tourner(v: Vec3, k: Vec3, a: number): Vec3 {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const w = cross(k, v);
  const d = dot(k, v) * (1 - c);
  return {
    x: v.x * c + w.x * s + k.x * d,
    y: v.y * c + w.y * s + k.y * d,
    z: v.z * c + w.z * s + k.z * d,
  };
}

/** Hors de vue : une instance de taille nulle. */
export const cacher = (buf: Float32Array, i: number): void => void buf.fill(0, i * 16, i * 16 + 16);
