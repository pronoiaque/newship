/**
 * Les heures de la Bourre (EVO-12) : comment chaque outil tourne, où en est le fil. Des formules
 * fermées, lues par les rails, les formes, le voyage par fil et le dessin.
 */
import { BOURRE } from '../../../config/valeurs';
import { type Quat, qAxeAngle, qMul, qRot } from '../../../physics/quat';
import { type Vec3, add, lerp, normalize, scale, sub, v3 } from '../../../physics/vec3';

const TOUR = 2 * Math.PI;
const Y = v3(0, 1, 0);
const { devidoir: D, rouet: O } = BOURRE;

/** Le fil a tout quitté le tambour, et touche Rouet (s). */
export const JONCTION_S = D.tours * D.tour_s;
/** Poulie de renvoi : elle détourne le fil de la tangente vers Rouet (rayon, centre, m). */
export const RENVOI = {
  r: 3,
  x: Math.sqrt((D.rayon_m + 0.4) ** 2 - 9) + 3,
  z: 3,
} as const;
/** Azimut entre la direction de Rouet et l'endroit où le fil quitte le tambour (rad). */
const AVANCE = Math.asin(RENVOI.z / (D.rayon_m + 0.4));

/** Angle de fil déjà parti (rad), et hauteur de la spire qui part (m). */
export const filParti = (t: number): number => (TOUR * Math.min(Math.max(t, 0), JONCTION_S)) / D.tour_s; // prettier-ignore
export const hauteurSpire = (t: number): number => filParti(t) / TOUR - D.tours;

/** Rotation du chariot de renvoi dans le repère du tambour : il reste tourné vers Rouet. */
export const CHARIOT = {
  centre: v3(),
  hz: -1 / D.tour_s,
  tours0: AVANCE / TOUR,
  fin: JONCTION_S,
} as const;

interface Places {
  position(id: string, t: number): Vec3;
}

/** Fuseau : grand axe couché dans le plan des orbites, un tour par `periode_s`, bout sur bout. */
export function culbute(t: number, periode_s: number): Quat {
  return qMul(qAxeAngle(Y, (TOUR * t) / periode_s), qAxeAngle(v3(0, 0, 1), -Math.PI / 2));
}

/** Dévidoir : le tambour tourne sous son fil, qui part toujours vers Rouet. */
export function tambour(rails: Places, t: number): Quat {
  const d = sub(rails.position('rouet', t), rails.position('devidoir', t));
  return qAxeAngle(Y, filParti(t) - AVANCE - Math.atan2(d.z, d.x));
}

/** Les deux bouts du fil visible (monde) : la poulie de renvoi, et ce que le fil a atteint. */
export function boutsDuFil(
  rails: Places & { rotation(id: string, t: number): Quat },
  t: number,
): { depart: Vec3; bout: Vec3 } {
  const [pd, pr] = [rails.position('devidoir', t), rails.position('rouet', t)];
  const vers = sub(pr, pd);
  const u = normalize(v3(vers.x, 0, vers.z));
  const depart = add(pd, add(scale(u, RENVOI.x), v3(0, hauteurSpire(t), 0)));
  const w = sub(depart, pr);
  const bord = (O.jante_m + O.patin_m) / Math.hypot(w.x, w.z);
  const arrivee = add(pr, v3(w.x * bord, Math.max(-6, Math.min(6, w.y * bord)), w.z * bord));
  return { depart, bout: lerp(depart, arrivee, Math.min(1, Math.max(0, t / JONCTION_S))) };
}

/** Place du bout du fil dans le repère d'un corps (tests, dessin). */
export function enRepere(p: Vec3, centre: Vec3, q: Quat): Vec3 {
  return qRot({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, sub(p, centre));
}
