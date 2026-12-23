import type { Monde } from '../monde/monde';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';

/** Vers où l'on regarde au réveil : la tangente où attend la Nasse (repère du corps). */
export function regardReveil(p: Vec3): Vec3 {
  const n = normalize(p);
  return normalize(cross(n, Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)));
}

/** Pancartes du Hamac : (avant, côté) en mètres, de part et d'autre du regard. */
const PLACES: readonly [number, number][] = [
  [2.5, -1.55],
  [2.5, 1.55],
  [1.5, 2.35],
];

/** Pieds des pancartes, posés sur le sol réel (repère du corps). */
export function piedsPancartes(monde: Monde, corps: string, p: Vec3): Vec3[] {
  const avant = regardReveil(p);
  const droite = cross(normalize(p), avant);
  return PLACES.map(([a, d]) =>
    monde.formes.poser(corps, normalize(add(p, add(scale(avant, a), scale(droite, d)))), 0),
  );
}

/** Pas de roseau entre le Hamac et ses pancartes : elles doivent se lire au réveil. */
export function degagerPancartes(monde: Monde, corps: string, pieds: readonly Vec3[], p: Vec3) {
  const forme = monde.formes.get(corps);
  if (!forme) return;
  const avant = forme.exclureVegetation;
  forme.exclureVegetation = (q) =>
    (avant?.(q) ?? false) ||
    pieds.some((f) => {
      // Distance au segment pancarte → Hamac.
      const s = sub(p, f);
      const k = Math.max(0, Math.min(1, dot(sub(q, f), s) / dot(s, s)));
      return length(sub(q, add(f, scale(s, k)))) < 0.8;
    });
}
