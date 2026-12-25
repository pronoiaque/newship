/**
 * Le Pilier du temps (re15, Reflux) : un monolithe noir couché vers la place de Remous à son plus haut.
 * Seul objet de ce monde qui vieillit à l'endroit : ses éclats se détachent et tombent.
 */
import { PILIER } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import { type Quat, qAxeAngle, qConj, qMul, qRegard, qRot } from '../../physics/quat';
import { type Piece, tombe } from '../mobiles';
import type { Rails } from '../rails';

export interface Pilier {
  pieces: Piece[];
  /** Pied et direction de l'axe, heure où Remous passe au bout. */
  pied: Vec3;
  axe: Vec3;
  heure: number;
}

/** Direction de `cible` vue de `p` (repère local de `corps`). */
export function versCorps(rails: Rails, corps: string, p: Vec3, cible: string, t: number): Vec3 {
  const l = qRot(qConj(rails.rotation(corps, t)), sub(rails.position(cible, t), rails.position(corps, t))); // prettier-ignore
  return normalize(sub(l, p));
}

export function pilier(lieu: Vec3, R: number, hauteur: (d: Vec3) => number, rails: Rails): Pilier {
  const n0 = normalize(lieu);
  const sol = (d: Vec3): Vec3 => scale(d, R + hauteur(d));
  const vers = (p: Vec3, t: number): Vec3 => versCorps(rails, 'reflux', p, 'remous', t);
  let heure = 0;
  let mieux = -1;
  for (let t = 0; t < rails.duree; t += 2) {
    const h = dot(vers(lieu, t), n0);
    if (h > mieux) [mieux, heure] = [h, t];
  }
  // Le pied est à côté du lieu : on se tient sous le pilier, pas dedans.
  const plat = (v: Vec3, n: Vec3): Vec3 => normalize(sub(v, scale(n, dot(v, n))));
  const u = plat(vers(lieu, heure), n0);
  const cote = cross(n0, u);
  const pied = sol(normalize(add(n0, scale(add(scale(cote, PILIER.cote_m), scale(u, -PILIER.recul_m)), 1 / R)))); // prettier-ignore
  const axe = vers(pied, heure);
  const n = normalize(pied);
  // L'axe long est z ; y regarde le ciel, −y le sol.
  const q: Quat = qRegard(axe, normalize(sub(n, scale(axe, dot(n, axe)))));
  const [a, b] = [PILIER.large_m / 2, PILIER.haut_m / 2 + PILIER.racine_m / 2];
  const corps: Piece = {
    site: 'pilier',
    matiere: 'sombre',
    demi: v3(a, a, b),
    depart: { p: add(pied, scale(axe, PILIER.haut_m / 2 - PILIER.racine_m / 2)), q },
    trajets: [],
  };
  const pieces = [corps];
  const demi = v3(a * 0.42, 0.07, 0.62);
  for (let k = 0; k < PILIER.eclats; k++) {
    // Deux rangs sous le pilier ; les plus hauts tombent d'abord.
    const cran = Math.floor(k / 2);
    const s = PILIER.haut_eclat_m - cran * 1.4;
    const x = (k % 2 ? 1 : -1) * a * 0.5;
    const de = { p: add(add(pied, scale(axe, s)), qRot(q, v3(x, -a - demi.y + 0.01, 0))), q };
    const d = normalize(de.p);
    const lit = qMul(qRegard(plat(axe, d), d), qAxeAngle(v3(0, 1, 0), (k % 3) - 1));
    const a1 = { p: scale(d, R + hauteur(d) + demi.y - 0.03), q: lit };
    const t0 = PILIER.premier_s + k * PILIER.pas_s;
    pieces.push({ site: 'pilier', matiere: 'sombre', demi, depart: de, trajets: [tombe(de, a1, d, t0)] }); // prettier-ignore
  }
  return { pieces, pied, axe, heure };
}

/** Distance de `p` à l'axe du pilier, du pied à la pointe (m). */
export function ecartPilier(x: Pilier, p: Vec3): number {
  const v = sub(p, x.pied);
  const k = Math.max(0, Math.min(PILIER.haut_m, dot(v, x.axe)));
  return length(sub(v, scale(x.axe, k)));
}
