import { type Vec3, cross, dot, normalize, scale, add } from '../../physics/vec3';

/**
 * Repère de la combe : projection azimutale équidistante autour du centre de Claie.
 * (x, z) en mètres mesurés le long du sol (arc), x vers `e1`, z vers `e2`, `n` vers le haut.
 * `e1 = n × Y` : c'est la direction où le vaisseau attend au réveil (jeu.ts), à 22 m du Hamac.
 */
export class RepereCombe {
  readonly n: Vec3;
  readonly e1: Vec3;
  readonly e2: Vec3;

  constructor(
    centre: Vec3,
    readonly rayon: number,
  ) {
    this.n = normalize(centre);
    const y = Math.abs(this.n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    this.e1 = normalize(cross(this.n, y));
    this.e2 = cross(this.e1, this.n);
  }

  /** Direction (unitaire, repère du corps) du point (x, z) de la combe. */
  dir(x: number, z: number): Vec3 {
    const s = Math.hypot(x, z);
    if (s < 1e-9) return this.n;
    const th = s / this.rayon;
    const t = add(scale(this.e1, x / s), scale(this.e2, z / s));
    return normalize(add(scale(this.n, Math.cos(th)), scale(t, Math.sin(th))));
  }

  /** (x, z, s) d'une direction ; s = distance au centre le long du sol. */
  local(d: Vec3): { x: number; z: number; s: number } {
    const c = Math.min(1, Math.max(-1, dot(d, this.n)));
    const th = Math.acos(c);
    const s = th * this.rayon;
    const tx = dot(d, this.e1);
    const tz = dot(d, this.e2);
    const l = Math.hypot(tx, tz);
    if (l < 1e-12) return { x: 0, z: 0, s: 0 };
    return { x: (tx / l) * s, z: (tz / l) * s, s };
  }

  /** Base tangente au point (x, z) : est, haut, nord (pour poser un prefab). */
  base(x: number, z: number): { e1: Vec3; n: Vec3; e2: Vec3 } {
    const n = this.dir(x, z);
    const e1 = normalize(cross(n, this.e2));
    const e1b = dot(e1, this.e1) < 0 ? scale(e1, -1) : e1;
    const e2 = cross(e1b, n);
    return { e1: e1b, n, e2 };
  }
}
