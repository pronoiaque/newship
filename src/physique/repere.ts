import { type Vec3, add, length, normalize, scale, sub } from '../physics/vec3';
import { type Quat, qConj, qMul, qRot } from '../physics/quat';
import { PESANTEUR_BORD } from '../monde/mondes/navette';
import type { Monde } from '../monde/monde';

/**
 * Repère d'un mobile (EVO-04 §3.3) : position et vitesse **locales** au corps dominant, dans son
 * repère de surface (tournant). Tout ce qui est posé y reste immobile ; la double précision
 * monde n'est reconstruite que pour le rendu et les changements de corps dominant.
 */
export interface EtatMobile {
  corps: string;
  p: Vec3;
  v: Vec3;
  /** Orientation du mobile dans le repère local du corps. */
  q: Quat;
}

/** Position monde d'un point local. */
export function versMonde(m: Monde, corps: string, p: Vec3, t: number): Vec3 {
  return add(m.rails.position(corps, t), qRot(m.rails.rotation(corps, t), p));
}

/** Point monde -> repère local du corps. */
export function versLocal(m: Monde, corps: string, w: Vec3, t: number): Vec3 {
  return qRot(qConj(m.rails.rotation(corps, t)), sub(w, m.rails.position(corps, t)));
}

/** Vitesse monde d'un mobile (vitesse du repère + entraînement par la rotation + vitesse locale). */
export function vitesseMonde(m: Monde, e: EtatMobile, t: number, h = 0.05): Vec3 {
  const a = versMonde(m, e.corps, e.p, t + h);
  const b = versMonde(m, e.corps, e.p, t - h);
  const entr = scale(sub(a, b), 1 / (2 * h));
  return add(entr, qRot(m.rails.rotation(e.corps, t), e.v));
}

/** Orientation monde du mobile. */
export function orientationMonde(m: Monde, e: EtatMobile, t: number): Quat {
  return qMul(m.rails.rotation(e.corps, t), e.q);
}

/**
 * Gravité ressentie dans le repère local : champ monde moins l'accélération du repère (les rails
 * bougent : on retire leur accélération, ce qui laisse la gravité propre et les marées).
 */
export function graviteLocale(m: Monde, e: EtatMobile, t: number): Vec3 {
  if (m.formes.get(e.corps)?.navette?.dedans(e.p)) return PESANTEUR_BORD;
  const w = versMonde(m, e.corps, e.p, t);
  const g = m.champ.en(w, t);
  const aRep = m.rails.acceleration(e.corps, t);
  return qRot(qConj(m.rails.rotation(e.corps, t)), sub(g, aRep));
}

/** Change de corps dominant si besoin, en conservant position et vitesse monde. */
export function changerDominant(m: Monde, e: EtatMobile, t: number): boolean {
  const w = versMonde(m, e.corps, e.p, t);
  const dom = m.champ.dominant(w, t);
  if (dom === e.corps) return false;
  const vw = vitesseMonde(m, e, t);
  const qw = orientationMonde(m, e, t);
  e.corps = dom;
  e.p = versLocal(m, dom, w, t);
  const h = 0.05;
  const entr = scale(
    sub(versMonde(m, dom, e.p, t + h), versMonde(m, dom, e.p, t - h)),
    1 / (2 * h),
  );
  e.v = qRot(qConj(m.rails.rotation(dom, t)), sub(vw, entr));
  e.q = qMul(qConj(m.rails.rotation(dom, t)), qw);
  return true;
}

/** Une direction du repère de `de`, dite dans celui de `vers`. */
export function traduire(m: Monde, de: string, vers: string, d: Vec3, t: number): Vec3 {
  return qRot(qConj(m.rails.rotation(vers, t)), qRot(m.rails.rotation(de, t), d));
}

/** Altitude au-dessus de la surface (distance signée à la forme). */
export function altitude(m: Monde, e: { corps: string; p: Vec3 }, t: number): number {
  const f = m.formes.get(e.corps);
  if (!f) return length(e.p);
  if (f.croute) return f.croute.altitude(e.p);
  // Écorce : hauteur radiale exacte (la SDF est volontairement sous-estimée pour le tracé).
  if (f.hauteur) {
    const r = length(e.p);
    return r - (f.rayon + f.hauteur(normalize(e.p), t));
  }
  return f.sdf(e.p, t);
}

/** « Haut » local : opposé à la gravité, ou radial quand la gravité est trop faible. */
export function hautLocal(g: Vec3, p: Vec3): Vec3 {
  return length(g) > 0.05 ? normalize(scale(g, -1)) : normalize(p);
}
