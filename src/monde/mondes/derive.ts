/**
 * Logique pure de la Dérive : marcher dans une explosion arrêtée (A-41, `docs/mondes/carene.md`).
 * L'espace y remplace le temps : `abscisseFront(p)` et `instantDerive(p)` ne dépendent que de la
 * position, de `-120 m` (Cratère de la Graine, `de7`, calme) à `+120 m` (mur de lumière, `de3`).
 * Seule la Faille de lumière (`de10`, rayon 8 m) évolue au fil de la boucle.
 */
import { dirLatLon } from '../forme/repereCorps';
import { type Vec3, distance, dot, scale } from '../../physics/vec3';

export const RAYON_DERIVE_M = 120;
export const RAYON_FAILLE_DERIVE_M = 8;
export const SEUIL_MUR_M = 116;

/** Direction exacte de `de3` (La Lumière arrêtée) dans `content/universe.json`. */
export const AXE_FRONT_DERIVE: Vec3 = dirLatLon(43.2, 171.5);

/** Centre exact de `de10` (La Faille de lumière) dans `content/universe.json`. */
export const CENTRE_FAILLE_DERIVE: Vec3 = scale(dirLatLon(65.6, 1.2), RAYON_DERIVE_M);

export type CouleurRgb = [number, number, number];

export interface EtatDerive {
  abscisse_m: number;
  /** Instant figé ∈ [0, 1] (`0` = dernière heure calme à `de7`, `1` = mur à `de3`). */
  instant: number;
  dansFaille: boolean;
  /** Progression de la tuile qui tombe dans la Faille de lumière (toujours `0` ailleurs). */
  chuteTuile: number;
  /** Écart (m) des éclats suspendus par rapport à leur place d'origine. */
  ecartEclats_m: number;
  /** Hauteur (m) des fibres/herbes (calme → calciné). */
  hauteurFibres_m: number;
  toucheMur: boolean;
  couleurSol: CouleurRgb;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const lerpRgb = (a: CouleurRgb, b: CouleurRgb, k: number): CouleurRgb => [
  lerp(a[0], b[0], k),
  lerp(a[1], b[1], k),
  lerp(a[2], b[2], k),
];

/** Abscisse le long de l'axe du front (en mètres, typiquement dans `[-120, +120]`). */
export function abscisseFront(p: Vec3): number {
  return dot(p, AXE_FRONT_DERIVE);
}

/**
 * Instant figé ∈ [0, 1] en fonction de la position seule :
 * strictement indépendant du temps `t`.
 */
export function instantDerive(p: Vec3): number {
  return clamp01((abscisseFront(p) + RAYON_DERIVE_M) / (2 * RAYON_DERIVE_M));
}

export function dansFailleLumiere(p: Vec3): boolean {
  return distance(p, CENTRE_FAILLE_DERIVE) <= RAYON_FAILLE_DERIVE_M;
}

export function toucheMurLumiere(p: Vec3): boolean {
  return abscisseFront(p) >= SEUIL_MUR_M;
}

/**
 * État complet d'un point de la Dérive.
 * Hors de la Faille (`de10`), aucun champ ne dépend de `t` : l'astre est identique à l'octet près
 * entre le début et la fin de la boucle.
 */
export function etatDerive(p: Vec3, t: number, duree = 1320): EtatDerive {
  const abscisse_m = abscisseFront(p);
  const instant = clamp01((abscisse_m + RAYON_DERIVE_M) / (2 * RAYON_DERIVE_M));
  const dansFaille = dansFailleLumiere(p);
  const chuteTuile = dansFaille ? clamp01(t / Math.max(1, duree)) : 0;

  const ecartEclats_m = instant < 0.2 ? 0 : ((instant - 0.2) / 0.8) ** 2 * 6.5;
  const hauteurFibres_m = Math.max(0, (1 - instant * 1.15) * 0.45);

  const calme: CouleurRgb = [0.42, 0.56, 0.34];
  const roussi: CouleurRgb = [0.36, 0.27, 0.22];
  const incandescent: CouleurRgb = [0.98, 0.96, 0.9];
  const couleurSol =
    instant < 0.65
      ? lerpRgb(calme, roussi, instant / 0.65)
      : lerpRgb(roussi, incandescent, (instant - 0.65) / 0.35);

  return {
    abscisse_m,
    instant,
    dansFaille,
    chuteTuile,
    ecartEclats_m,
    hauteurFibres_m,
    toucheMur: abscisse_m >= SEUIL_MUR_M,
    couleurSol,
  };
}
