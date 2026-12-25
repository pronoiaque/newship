/**
 * Les aurores de Frimas (EVO-16). Trois rideaux tournent autour du pôle magnétique (fr2) ; là où l'un
 * d'eux passe, le givre se dresse. Une seule formule, `pouls`, pour l'aurore, le mur dessiné et le
 * contact. Son texte est partagé avec le shader (`src/rendu/materiaux/frimas.ts`) et un test compare
 * les deux : le mur et l'aurore ne peuvent pas se désaccorder.
 */
import { FRIMAS } from '../../config/valeurs';
import { type Vec3, cross, dot, normalize, scale, sub } from '../../physics/vec3';

const TOUR = 2 * Math.PI;
/** Un rideau passe toutes les tant de secondes en chaque point (240 s). */
export const PASSAGE_S = FRIMAS.tour_s / FRIMAS.rideaux;

const lisse = (a: number, b: number, x: number): number => {
  const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return c * c * (3 - 2 * c);
};

export class Aurores {
  /** Pôle magnétique, puis les deux axes d'où se compte la longitude. */
  readonly u: Vec3;
  readonly v: Vec3;

  constructor(
    readonly pole: Vec3,
    /** Heure où la glace cède (s). */
    readonly cede_s: number,
  ) {
    const y = { x: 0, y: 1, z: 0 };
    this.u = normalize(sub(y, scale(pole, dot(y, pole))));
    this.v = cross(pole, this.u);
  }

  /** Longitude (rad) autour du pôle magnétique : les rideaux vont vers les longitudes croissantes. */
  longitude(d: Vec3): number {
    return Math.atan2(dot(d, this.v), dot(d, this.u));
  }

  /** Temps écoulé (s) depuis que le givre a commencé à monter ici, de 0 à 240. */
  depuis(d: Vec3, t: number): number {
    const s = t - (this.longitude(d) * FRIMAS.tour_s) / TOUR;
    return s - PASSAGE_S * Math.floor(s / PASSAGE_S);
  }

  /** Part dressée du mur : 0 à plat, 1 debout. */
  pouls(d: Vec3, t: number): number {
    const s = this.depuis(d, t);
    const { monte_s: a, tient_s: b, baisse_s: c } = FRIMAS;
    return lisse(0, a, s) * (1 - lisse(a + b, a + b + c, s));
  }

  /** Longitude (rad) du premier rideau : il passe quand le mur vient d'atteindre sa hauteur. */
  rideau(t: number): number {
    return (TOUR * (t - FRIMAS.monte_s)) / FRIMAS.tour_s;
  }

  /** Vitesse (m/s) d'un rideau au sol, sur un astre de rayon R. */
  vitesse(d: Vec3, R: number): number {
    const c = dot(d, this.pole);
    return (R * Math.sqrt(Math.max(0, 1 - c * c)) * TOUR) / FRIMAS.tour_s;
  }

  /** La banquise se fend : 0 avant 18:00, 1 quand les fentes sont ouvertes. */
  fente(t: number): number {
    return lisse(this.cede_s, this.cede_s + FRIMAS.fente_s, t);
  }

  /** Part de l'enfoncement de l'Île de cristal, de 0 à 1. */
  enfonce(t: number): number {
    return lisse(this.cede_s, this.cede_s + FRIMAS.ile.enfonce_s, t);
  }
}
