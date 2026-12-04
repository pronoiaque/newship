import { type Vec3, clone, length, sub } from '../physics/vec3';

/**
 * Origine flottante (prompt §4.1) : la physique travaille en double précision dans le repère
 * du système ; le rendu (float32) travaille relativement à `origin`, qui suit la cible.
 * Quand la cible s'éloigne de plus de `seuil`, l'origine est recentrée sur elle :
 * les coordonnées de rendu restent petites, donc sans gigue.
 */
export class FloatingOrigin {
  origin: Vec3 = { x: 0, y: 0, z: 0 };
  recentrages = 0;

  constructor(readonly seuil: number) {}

  /** Recentre si besoin ; renvoie vrai si l'origine a bougé. */
  update(cible: Vec3): boolean {
    if (length(sub(cible, this.origin)) <= this.seuil) return false;
    this.origin = clone(cible);
    this.recentrages++;
    return true;
  }

  /** Position monde (double) -> position de rendu (petite, relative à l'origine). */
  toRender(world: Vec3): Vec3 {
    return sub(world, this.origin);
  }
}
