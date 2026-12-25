import { RECITS } from '../config/valeurs';
import type { Habitant } from './habitants';

/** Moments de la boucle, tels qu'un habitant les vit. */
export const MOMENTS = ['matin', 'apres-midi', 'rouge'] as const;
export type Moment = (typeof MOMENTS)[number];

/** Qui, au village, peut dire une réplique de villageois. */
export const AGES = ['enfant', 'ancien', 'adulte'] as const;
export type Age = (typeof AGES)[number];

export interface RepliqueLibre {
  texte: string;
  quand?: Moment;
  /** Savoirs que le joueur doit avoir, ou ne pas avoir. */
  sait?: string[];
  ignore?: string[];
  /** À partir du n-ième bavardage de la boucle (1 = le premier). */
  fois?: number;
  /** Villageois seulement. */
  qui?: Age;
}

export interface FichierDialogue {
  id: string;
  repliques: RepliqueLibre[];
}

export const momentDe = (t: number): Moment =>
  t < RECITS.apresMidi_s ? 'matin' : t < RECITS.rouge_s ? 'apres-midi' : 'rouge';

const ageDe = (h: Habitant): Age =>
  h.voix === 'village-enfant' ? 'enfant' : h.voix === 'village-ancien' ? 'ancien' : 'adulte';

const PLAIN: readonly string[] = [];

/**
 * Ce qu'un habitant dit hors de ses rumeurs. Le plus précis d'abord (ce que le joueur a compris,
 * puis l'heure, puis l'insistance), sans se répéter tant qu'il reste du neuf ; ensuite, ce qu'il a
 * dit il y a le plus longtemps. `dits` = ce qu'il a déjà dit dans cette boucle, dans l'ordre : lui
 * ne se souvient de rien d'une boucle à l'autre.
 */
export function bavarder(
  h: Habitant,
  ecrites: readonly RepliqueLibre[],
  /** Répliques sans condition : celles de `pnj.json`, et les rumeurs déjà livrées. */
  courantes: readonly string[],
  dits: readonly string[],
  connait: (id: string) => boolean,
  t: number,
): string {
  const moment = momentDe(t);
  const possibles: { texte: string; note: number }[] = [];
  for (const r of ecrites) {
    if (r.quand && r.quand !== moment) continue;
    if (r.qui && r.qui !== ageDe(h)) continue;
    if (r.fois && dits.length + 1 < r.fois) continue;
    if (!(r.sait ?? PLAIN).every(connait) || (r.ignore ?? PLAIN).some(connait)) continue;
    // Le soir, au village, on ne parle plus que du ciel et de ce qu'on a compris.
    if (!h.nomme && moment === 'rouge' && !r.quand && !r.sait) continue;
    const note = (r.sait ? 4 : 0) + (r.quand ? 2 : 0) + (r.fois || r.ignore ? 1 : 0);
    possibles.push({ texte: r.texte, note });
  }
  if (h.nomme || moment !== 'rouge' || !possibles.length)
    for (const texte of courantes) possibles.push({ texte, note: 0 });
  // Chacun commence ailleurs dans la liste : deux voisins ne disent pas la même chose.
  const depart = Math.floor(h.phase * possibles.length);
  let mieux = '';
  let cle = -Infinity;
  for (let i = 0; i < possibles.length; i++) {
    const p = possibles[(depart + i) % possibles.length]!;
    const vu = dits.lastIndexOf(p.texte);
    const c = vu < 0 ? p.note : -1 - vu;
    if (c > cle) {
      cle = c;
      mieux = p.texte;
    }
  }
  return mieux;
}
