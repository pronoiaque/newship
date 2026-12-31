import { SCENES } from '../../config/valeurs';
import { type Couche, lisse } from '../gestes/pose';
import { GESTES_SCENES } from './gestes';
import type { ScenePrete, Tour } from './donnees';

/** Ce que fait quelqu'un d'une scène à l'heure t, par-dessus le geste de son étape. */
export interface Part {
  scene: string;
  /** Il parle : sa phrase. */
  tour: Tour | null;
  /** Celui qu'il regarde ; null : le milieu du groupe. */
  regarde: string | null;
  /** Mouvement de tête ajouté au regard : lacet et site (rad). */
  tete: readonly [number, number];
  /** Geste de la phrase ou de la réaction. */
  dessus: Couche | null;
  /** Il garde son orientation, même si on lui parle (assis, ou un bout de perche à la main). */
  fixe: boolean;
}

/** Façons de parler : le geste joué debout et assis. L'animation de parole suffit debout, sinon. */
export const TONS: Readonly<Record<string, string>> = {
  discuter: 'scene_discuter',
  large: 'scene_large',
  montrer: 'scene_montrer',
  refuser: 'scene_refuser',
  hausser: 'scene_hausser',
  rire: 'scene_rire',
  /** Bouche seule : on chantonne, ou l'on a les mains prises. */
  calme: '',
};

/** Réactions : un geste des bras, un mouvement de la tête, ou les deux. */
export const REACTIONS: Readonly<Record<string, { geste?: string; tete?: 'oui' | 'non' }>> = {
  oui: { tete: 'oui' },
  non: { tete: 'non' },
  refuser: { geste: 'scene_refuser', tete: 'non' },
  hausser: { geste: 'scene_hausser' },
  rire: { geste: 'scene_rire', tete: 'oui' },
  applaudir: { geste: 'scene_applaudir' },
};

const RIEN: readonly [number, number] = [0, 0];
const couche = (id: string | undefined, t: number, reste: number): Couche | null =>
  id ? { geste: GESTES_SCENES[id]!, t, reste } : null;

function hocher(sorte: 'oui' | 'non', t: number, reste: number): [number, number] {
  const k = lisse(Math.min(t, reste) / 0.3);
  return sorte === 'oui'
    ? [0, -0.13 * k * (1 - Math.cos(t * 2 * Math.PI))]
    : [0.32 * k * Math.sin(t * 2 * Math.PI * 1.1), 0];
}

/** Rang du dernier tour commencé à l'heure t, ou -1. */
export function rangDuTour(s: Pick<ScenePrete, 'tours'>, t: number): number {
  let k = -1;
  while (k + 1 < s.tours.length && s.tours[k + 1]!.t <= t) k++;
  return k;
}

/** À qui s'adresse le tour k : celui qu'il nomme, sinon le dernier autre à avoir parlé. */
export function destinataire(s: Pick<ScenePrete, 'tours'>, k: number): string | null {
  const r = s.tours[k]!;
  if (r.a) return r.a;
  for (let i = k - 1; i >= 0; i--)
    if (s.tours[i]!.habitant !== r.habitant) return s.tours[i]!.habitant;
  return null;
}

/**
 * La part de quelqu'un dans l'échange : à son tour il parle à quelqu'un, sinon il regarde celui qui
 * parle, et réagit quand la phrase finit. Fonction pure de l'heure.
 */
export function echanger(
  s: ScenePrete,
  id: string,
  t: number,
  assis: boolean,
): Pick<Part, 'tour' | 'regarde' | 'tete' | 'dessus'> {
  const k = rangDuTour(s, t);
  const r = s.tours[k];
  if (!r) return { tour: null, regarde: s.tours[0]?.habitant === id ? null : (s.tours[0]?.habitant ?? null), tete: RIEN, dessus: null }; // prettier-ignore
  const a = destinataire(s, k);
  if (r.habitant === id) {
    const parle = t < r.fin;
    const ton = r.ton ?? (assis ? 'discuter' : 'calme');
    return {
      tour: parle ? r : null,
      regarde: a,
      tete: parle ? [0.05 * Math.sin(t * 2.1), 0.05 * Math.sin(t * 4.3)] : RIEN,
      dessus: parle ? couche(TONS[ton], t - r.t, r.fin - t) : null,
    };
  }
  const nom = r.reagit?.[id] ?? (a === id ? 'oui' : undefined);
  const depuis = t - (r.fin - SCENES.reagitAvant_s);
  const reste = SCENES.reagit_s - depuis;
  const q = nom && depuis >= 0 && reste > 0 ? REACTIONS[nom] : undefined;
  return {
    tour: null,
    regarde: r.habitant,
    tete: q?.tete ? hocher(q.tete, depuis, reste) : RIEN,
    dessus: q ? couche(q.geste, depuis, reste) : null,
  };
}
