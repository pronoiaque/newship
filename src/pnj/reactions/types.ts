import type { Vec3 } from '../../physics/vec3';
import type { Acte, Habitant } from '../habitants';
import type { Poste } from '../gestes/types';

/** Ce qui fait réagir, du plus pressant au moins pressant. */
export const QUAND = [
  'nasse_pres',
  'bouscule',
  'lampe',
  'nasse_posee',
  'decollage',
  'cornet',
  'travail',
  'eclat',
  'lumiere',
  'puits',
] as const;
export type Quand = (typeof QUAND)[number];

export const CARACTERES = ['enfant', 'ancien', 'bourru', 'vif', 'doux'] as const;
export type Caractere = (typeof CARACTERES)[number];

/** Le caractère se lit dans l'âge et le profil : rien de plus à écrire dans `pnj.json`. */
export function caractereDe(h: Habitant): Caractere {
  if (h.voix === 'village-enfant' || h.echelle < 0.8) return 'enfant';
  if (h.voix === 'village-ancien' || h.profil.voute > 0.15) return 'ancien';
  if (h.profil.curiosite <= 0.4) return 'bourru';
  return h.profil.tempo > 1.05 ? 'vif' : 'doux';
}

export interface DefReaction {
  id: string;
  quand: Quand;
  /** Caractères concernés ; absent : tous. */
  qui?: Caractere[];
  geste?: string;
  acte?: Acte;
  /** Durée sur place (s). */
  duree: number;
}

/** Une place tenue pendant le dernier soir. */
export interface TableauSoir {
  habitant: string;
  /** Point de `content/pnj.json`, et décalage dans la combe (m). */
  lieu: string;
  ecart?: [number, number];
  /** Habitant vers qui se tourner ; absent : la Veilleuse. */
  vers?: string;
  acte?: Acte;
}

export interface DonneesSoir {
  /** Ceux qui restent dehors sans place à eux : ils finissent leur journée là où ils sont. */
  dehors: string[];
  /** Métiers qui se finissent ce soir-là. */
  etapes: Poste[];
  tableaux: TableauSoir[];
  /** Paires qui se prennent la main ; celles des seuils se forment toutes seules. */
  mains: [string, string][];
  repliques: { habitant: string; t: number; texte: string }[];
}

/** Ce que le jeu donne à voir aux habitants, à chaque image. */
export interface Faits {
  nasse: { corps: string; p: Vec3; pose: boolean } | null;
  /** Le joueur à pied : pieds, œil, direction du regard, vitesse (repère du corps). */
  joueur: { corps: string; p: Vec3; oeil: Vec3; regard: Vec3; v: Vec3 } | null;
  lampe: boolean;
  /** Le cornet sonne. */
  cornet: boolean;
}

export interface FichierVivant {
  reactions: DefReaction[];
  soir: DonneesSoir;
}
