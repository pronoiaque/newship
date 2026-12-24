import { type Quat, qRegard, qSlerp } from '../physics/quat';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import { BRAS_DROIT } from './portes';

/** Cinématique du bras droit à pied (repère de l'œil), sans Babylon. */
interface Segment {
  p: Vec3;
  q: Quat;
}

const EPAULE = v3(0.21, -0.3, 0.0);
/** Le coude pend vers le bas et l'extérieur. */
const POLE = v3(0.5, -0.85, -0.1);
/** Du poignet au milieu de la paume (m). */
const PAUME = 0.06;

/** `main` : place voulue de la paume ; `leve` : 1 = main dressée, paume devant. */
export function poserBrasDroit(
  main: Vec3,
  leve: number,
): { bras: Segment; avant: Segment; main: Segment } {
  const { bras: L1, avant: L2 } = BRAS_DROIT;
  // La main prolonge à peu près la ligne épaule → but, ou se dresse pour saluer.
  const vers = normalize(sub(main, EPAULE));
  const axe = normalize(add(scale(vers, 1 - leve), scale(v3(-0.12, 1, 0.1), leve)));
  const poignet = sub(main, scale(axe, PAUME));
  let s = EPAULE;
  const portee = L1 + L2 - 0.005;
  const loin = length(sub(poignet, s)) - portee;
  // Trop loin : l'épaule suit.
  if (loin > 0) s = add(s, scale(normalize(sub(poignet, s)), loin));
  const d = sub(poignet, s);
  const D = Math.max(length(d), 0.05);
  const u = scale(d, 1 / D);
  const a = (D * D + L1 * L1 - L2 * L2) / (2 * D);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const w = normalize(sub(POLE, scale(u, dot(POLE, u))));
  const coude = add(s, add(scale(u, a), scale(w, h)));
  const dir2 = normalize(sub(poignet, coude));
  const haut = v3(-0.25, 1, 0);
  // Saluer : pouce vers la gauche, paume vers l'avant.
  const dresse = qRegard(v3(-0.12, 1, 0.1), v3(-1, 0, 0));
  return {
    bras: { p: s, q: qRegard(normalize(sub(coude, s)), haut) },
    avant: { p: coude, q: qRegard(dir2, haut) },
    main: { p: poignet, q: qSlerp(qRegard(vers, haut), dresse, leve) },
  };
}
