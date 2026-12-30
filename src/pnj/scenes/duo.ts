import { SCENES } from '../../config/valeurs';
import { type Quat, qRegard } from '../../physics/quat';
import { type Vec3, add, cross, distance, normalize, scale, sub, v3 } from '../../physics/vec3';
import { delaiLeve, type Couche } from '../gestes/pose';
import { OUTILS_SCENES } from './outils';
import { GESTES_SCENES } from './gestes';
import type { DuoScene } from '../gestes/types';
import { type PointSentier, type Reseau, type Trajet, surTrajet } from '../reseau';
import type { EtatHabitant } from '../routine';

const PERCHE = GESTES_SCENES['scene_perche']!;
const ANNEAU = OUTILS_SCENES['scene_perche']!;
/** Où la perche passe dans l'anneau (repère de l'objet), et où l'anneau est tenu (repère du corps). */
const passe = ANNEAU.prises.d!.p;
export const AXE_PERCHE: Vec3 = { x: passe[0], y: passe[1], z: passe[2] };
const [tx, ty, tz] = PERCHE.cles[0]!.tenu!.p;
export const PERCHE_TENUE: Vec3 = { x: tx, y: ty, z: tz };
const [rx, ry, rz] = PERCHE.saisie!.repos;
export const PERCHE_AU_SOL: Vec3 = { x: rx, y: ry, z: rz };
/** Du départ au moment où l'on se baisse, et de l'arrivée au moment où l'on est relevé (s). */
export const lever_s = delaiLeve(PERCHE) + PERCHE.fondu;

/** Abscisses de départ et d'arrivée sur le chemin : le premier porteur est devant. */
function abscisses(tr: Trajet, d: DuoScene, id: string): [number, number] {
  const avance = id === d.porteurs[0] ? SCENES.ecartPorteurs_m : 0;
  const m = SCENES.margePorteurs_m;
  return [m + avance, tr.longueur - m - SCENES.ecartPorteurs_m + avance];
}

export const allureDuo = (reseau: Reseau, d: DuoScene): number => {
  const [s0, s1] = abscisses(reseau.trajet(d.depuis, d.vers), d, d.porteurs[0]);
  return (s1 - s0) / (d.a - d.de);
};

/** Chemin du trajet entre deux abscisses. */
function troncon(tr: Trajet, a: number, b: number): PointSentier[] {
  const l = tr.pts.filter((_, i) => tr.cumul[i]! > a + 1e-6 && tr.cumul[i]! < b - 1e-6);
  return [surTrajet(tr, a).p, ...l, surTrajet(tr, b).p];
}

/** Pour chaque porteur, le chemin déjà praticable, coupé à sa place de départ et d'arrivée. */
export function bouts(
  reseau: Reseau,
  d: DuoScene,
): { id: string; depart: PointSentier[]; route: PointSentier[]; arrivee: PointSentier[] }[] {
  const tr = reseau.trajet(d.depuis, d.vers);
  return d.porteurs.map((id) => {
    const [s0, s1] = abscisses(tr, d, id);
    return {
      id,
      depart: troncon(tr, 0, s0),
      route: troncon(tr, s0, s1),
      arrivee: troncon(tr, s1, tr.longueur).reverse(),
    };
  });
}

/** Un porteur à l'heure t : même allure et même chemin que l'autre, toujours au même écart. */
export function porter(
  reseau: Reseau,
  d: DuoScene,
  id: string,
  t: number,
): { etat: EtatHabitant; couche: Couche | null } {
  const tr = reseau.trajet(d.depuis, d.vers);
  const [s0, s1] = abscisses(tr, d, id);
  const k = Math.min(1, Math.max(0, (t - d.de) / (d.a - d.de)));
  const s = s0 + (s1 - s0) * k;
  const { p, dir } = surTrajet(tr, s);
  const enRoute = t > d.de && t < d.a;
  const debut = t - (d.de - lever_s);
  const reste = d.a + lever_s - t;
  return {
    etat: {
      p,
      dir,
      vitesse: enRoute ? (s1 - s0) / (d.a - d.de) : 0,
      acte: 'attente',
      lieu: k < 0.5 ? d.depuis : d.vers,
    },
    couche: debut >= 0 && reste > 0 ? { geste: PERCHE, t: debut, reste, outil: ANNEAU } : null,
  };
}

/** La perche passe par les deux mains : son milieu, et l'orientation qui met son axe y de b vers a. */
export function poserPerche(a: Vec3, b: Vec3): { p: Vec3; q: Quat } {
  const axe = distance(a, b) > 0.01 ? normalize(sub(a, b)) : v3(0, 1, 0);
  const cote = Math.abs(axe.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
  return { p: scale(add(a, b), 0.5), q: qRegard(normalize(cross(axe, cote)), axe) };
}
