import type { Vec3 } from '../physics/vec3';
import { PNJ } from '../config/valeurs';
import type { Couche } from './gestes/pose';
import { PRIORITES, type Source } from './gestes/types';
import type { Acte } from './habitants';

/** Ce qu'une source demande à un habitant pour l'instant présent. */
export interface Proposition {
  source: Source;
  /** Animation de fond ; absente : celle de la journée. */
  acte?: Acte;
  /** Geste joué par-dessus. */
  couche?: Couche | null;
  /** Point vers lequel se tourner (repère du corps céleste). */
  vers?: Vec3;
}

/** La proposition la plus forte : parler, puis réaction, puis scène, puis métier, puis attente. */
export function arbitrer(l: readonly (Proposition | null | undefined)[]): Proposition {
  let m: Proposition = { source: 'attente' };
  for (const p of l) if (p && PRIORITES.indexOf(p.source) < PRIORITES.indexOf(m.source)) m = p;
  return m;
}

/** Parler et réagir suspendent la journée ; scènes et métiers en font partie. */
export const suspend = (s: Source): boolean => s === 'parler' || s === 'reaction';

/**
 * Le fil de la journée : une interruption le suspend, puis l'habitant rattrape son retard. L'heure
 * qu'il vit avance toujours sans saut, donc ses gestes et ce qu'il tient aussi.
 */
export class Fil {
  retard = 0;

  avancer(dt: number, suspendu: boolean): void {
    if (suspendu) this.retard += dt;
    else this.retard = Math.max(0, this.retard - dt * PNJ.rattrapage);
  }

  heure(t: number): number {
    return Math.max(0, t - this.retard);
  }
}
