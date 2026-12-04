import { ENTREES } from '../config/valeurs';

/**
 * Filtres d'axes purs (testables) : zone morte centrale, zone d'extrémité, courbe exponentielle,
 * slider absolu ou centré à cran, décodage du chapeau (3 formats rencontrés sur le T.16000M).
 */

/** Zone morte centrale + zone d'extrémité, puis remise à l'échelle sur [-1, 1]. */
export function zoneMorte(
  v: number,
  zm: number = ENTREES.zoneMorte,
  ext: number = ENTREES.zoneMorteExtremite,
): number {
  const a = Math.abs(v);
  if (a <= zm) return 0;
  const s = Math.min(1, (a - zm) / (1 - zm - ext));
  return Math.sign(v) * s;
}

/** Courbe « expo » : douce au centre, pleine en bout de course. */
export function expo(v: number, k: number = ENTREES.expo): number {
  return (1 - k) * v + k * v * v * v;
}

export const filtrerAxe = (v: number, zm: number = ENTREES.zoneMorte): number =>
  expo(zoneMorte(v, zm));

/** Slider des gaz : absolu (−1..1 → 0..1) ou centré (−1..1, cran ±5 % autour du milieu). */
export function slider(v: number, mode: 'absolu' | 'centre'): number {
  if (mode === 'absolu') return Math.min(1, Math.max(0, (1 - v) / 2));
  const c = -v;
  return Math.abs(c) < ENTREES.cranSlider
    ? 0
    : Math.sign(c) * Math.min(1, (Math.abs(c) - ENTREES.cranSlider) / (1 - ENTREES.cranSlider));
}

export interface Chapeau {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
}
const CENTRE: Chapeau = { x: 0, y: 0 };
const HUIT: Chapeau[] = [
  { x: 0, y: 1 },
  { x: 1, y: 1 },
  { x: 1, y: 0 },
  { x: 1, y: -1 },
  { x: 0, y: -1 },
  { x: -1, y: -1 },
  { x: -1, y: 0 },
  { x: -1, y: 1 },
];

/**
 * Décode le chapeau POV selon le format exposé par le navigateur :
 * - « axe » : un seul axe, 8 positions de −1 à 1 par pas de 2/7, repos > 1 (Chrome / Linux) ;
 * - « boutons » : 4 boutons haut, bas, gauche, droite (mapping standard, Firefox) ;
 * - « deux-axes » : deux axes X/Y à −1 / 0 / 1 (certains pilotes Linux).
 */
export function decoderChapeau(
  format: 'axe' | 'boutons' | 'deux-axes',
  valeurs: { axe?: number; boutons?: [boolean, boolean, boolean, boolean]; x?: number; y?: number },
): Chapeau {
  if (format === 'axe') {
    const a = valeurs.axe ?? 2;
    if (a > 1.05 || a < -1.05) return CENTRE;
    const i = Math.round(((a + 1) * 7) / 2);
    return HUIT[Math.min(7, Math.max(0, i))] ?? CENTRE;
  }
  if (format === 'boutons') {
    const [h, b, g, d] = valeurs.boutons ?? [false, false, false, false];
    return { x: d ? 1 : g ? -1 : 0, y: h ? 1 : b ? -1 : 0 };
  }
  const s = (v: number | undefined): -1 | 0 | 1 =>
    v === undefined || Math.abs(v) < 0.5 ? 0 : v > 0 ? 1 : -1;
  return { x: s(valeurs.x), y: -s(valeurs.y) as -1 | 0 | 1 };
}

/** Le T.16000M (Thrustmaster, 044f:b10a) se reconnaît à son identifiant USB. */
export const estT16000M = (id: string): boolean => /044f/i.test(id) && /b10a/i.test(id);
