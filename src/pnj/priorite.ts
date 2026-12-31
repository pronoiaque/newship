import type { Vec3 } from '../physics/vec3';
import { PNJ } from '../config/valeurs';
import type { Couche } from './gestes/pose';
import { PRIORITES, type Source } from './gestes/types';
import type { Repere } from './gestes/squelette';
import type { Acte } from './habitants';
import type { PointSentier } from './reseau';
import type { EtatHabitant } from './routine';

/** Ce qu'une source demande à un habitant pour l'instant présent. */
export interface Proposition {
  source: Source;
  /** Animation de fond ; absente : celle de la journée. */
  acte?: Acte;
  /** Geste joué par-dessus. */
  couche?: Couche | null;
  /** Point vers lequel se tourner (repère du corps céleste). */
  vers?: Vec3;
  /** Point que suivent les yeux, sans que le corps tourne. */
  oeil?: Vec3;
  /** Écart à la journée (EVO-18d) : où il est, au lieu d'être à sa place. */
  place?: { p: PointSentier; dir: [number, number]; vitesse: number };
  /** Ce que devient le geste de la journée ; absent : il continue. */
  jour?: Couche | null;
  /** Outil laissé au sol pendant l'écart (repère du corps céleste). */
  depose?: { place: Repere; echelle: number };
}

/** La journée, telle que l'écart en cours la montre. Qui s'écarte sort aussi de sa scène. */
export const avecEcart = <M extends { etat: EtatHabitant; couche: Couche | null; part?: unknown }>(
  m: M,
  r: Proposition | null,
): M =>
  !r?.place
    ? m
    : {
        ...m,
        etat: { ...m.etat, ...r.place },
        couche: r.jour === undefined ? m.couche : r.jour,
        part: undefined,
      };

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
