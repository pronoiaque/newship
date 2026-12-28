import type { GesteSouvenance } from './gestes';

/** Trois Tisserands que l'on reconnaît à leur geste (`docs/LORE.md` §3.3). */
export const VOIX_SOUVENANCE = ['ourdisse', 'trame', 'lisse'] as const;
export type VoixSouvenance = (typeof VOIX_SOUVENANCE)[number];

export type Point3 = readonly [number, number, number];

/** Un écrit dont l'auteur se tisse à côté, le temps du message. */
export interface NoeudHabite {
  lieu: string;
  voix: VoixSouvenance;
  geste: GesteSouvenance;
  /** Celle de la Graine : elle est là dès le voile levé, et tournera la tête une fois. */
  exception?: boolean | undefined;
}

/** À partir de `t` secondes de scène. En marche, on va droit vers la place de l'étape suivante. */
export interface EtapeScene {
  t: number;
  /** Place des pieds (m), dans le repère de la scène : x, z. */
  p: readonly [number, number];
  /** Où l'on fait face (°) : 0 vers +x, 90 vers +z. Sans lui, celui de la marche. */
  cap?: number | undefined;
  geste: GesteSouvenance;
  /** Buste tourné vers la droite (°), pour qui est assis de côté. */
  tourne?: number | undefined;
}

export interface FigureScene {
  id: string;
  taille_m: number;
  voix?: VoixSouvenance | undefined;
  /** D'où sort son fil, sur un mur ou au nœud. */
  ancre: Point3;
  /** Qui tient l'autre bout du même fil. */
  avec?: string | undefined;
  etapes: readonly EtapeScene[];
}

export interface SceneMuette {
  id: string;
  nom: string;
  lieu: string;
  corps: string;
  /** Bâtiment dont on suit le plan ; sinon, le repère est le support du lieu, x vers le lecteur. */
  bati?: string | undefined;
  /** Hauteur du sol dans ce repère (m). */
  sol_m: number;
  etat: 'jouée' | 'en attente';
  /** Pourquoi elle attend. */
  raison?: string | undefined;
  debut_s: number;
  duree_s: number;
  figures: readonly FigureScene[];
}

export interface FichierSouvenances {
  noeuds: readonly NoeudHabite[];
  scenes: readonly SceneMuette[];
}
