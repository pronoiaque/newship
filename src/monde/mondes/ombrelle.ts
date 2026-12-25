/**
 * L'Ombrelle (EVO-15, `docs/mondes/ombrelle.md`) : un pétale noir devant la Veilleuse, bordé d'un
 * liseré blanc, dont le cône d'ombre rétrécit de 55 à 14 m à mesure que l'étoile gonfle.
 *
 * Repère local :
 * - origine (0, 0, 0) : centre du plan du bord de la voile ;
 * - −Z : vers la Veilleuse ;
 * - +Z : axe du cône d'ombre (nacelle à z = +156 m) ;
 * - X, Y : plan de la voile.
 */
import { OMBRELLE } from '../../config/valeurs';
import { type Quat, qRegard } from '../../physics/quat';
import { type Vec3, v3 } from '../../physics/vec3';

/** Oriente l'Ombrelle : sa voile (−Z) fait face à la Veilleuse, son axe +Z s'en éloigne. */
export function orientationOmbrelle(pos: Vec3): Quat {
  return qRegard(pos, v3(0, 1, 0));
}

/** Profondeur z (m) de la toile au rayon `r` (courbe convexe vers l'étoile, bord exactement à z = 0). */
export function zVoile(r: number): number {
  const k = Math.min(1, r / OMBRELLE.voileRayon_m);
  return -OMBRELLE.voileFleche_m * (1 - k * k);
}
