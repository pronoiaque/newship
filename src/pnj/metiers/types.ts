import type { Etabli } from '../../modeles/objets/kit';
import type { XYZ } from '../gestes/types';

/** Boîte englobante alignée sur les axes, dans le repère de l'habitant (mètres, échelle 1). */
export interface Boite {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/** Position d'un établi/ouvrage par rapport à l'habitant qui y travaille. */
export interface PlaceOuvrage {
  /** Décalage depuis les pieds de l'habitant (m, échelle 1). */
  pos: XYZ;
  /** Boîtes pleines de l'établi dans le repère de l'ouvrage (même donnée que le dessin). */
  solides: readonly Boite[];
  /** Hauteur de la surface de travail au-dessus de y = 0 (m). */
  surfaceY: number;
  /** Point visé par la partie active de l'outil, dans le repère de l'ouvrage (m). */
  cible: XYZ;
}

/**
 * Ouvrage évolutif : un résultat visible qui avance au fil de la boucle (0 → 1).
 * Si `enMain` est vrai, c'est l'outil tenu qui évolue selon l'avancement (ex. le panier tressé) ;
 * sinon un établi fixe est posé devant l'habitant avec le résultat qui grandit dessus.
 */
export interface OuvrageDef {
  id: string;
  titre: string;
  /** Nombre de paliers visuels discrets (pour limiter les géométries cachées). */
  stades: number;
  /** Vrai si l'ouvrage est l'outil lui-même tenu en main (pas d'établi supplémentaire). */
  enMain?: boolean;
  /** Emplacement et boîtes pleines de l'établi (repère local de l'ouvrage, base à y = 0). */
  place?: PlaceOuvrage;
  /** Dessine l'établi et le résultat à l'avancement `p ∈ [0, 1]`. */
  faire: (e: Etabli, p: number) => void;
}

/** Contrôle de contact entre l'outil tenu et son établi/sol pour les tests. */
export interface ContactOutil {
  geste: string;
  outil: string;
  /** Identifiant de l'ouvrage (absent si appui directement au sol). */
  ouvrage?: string;
  /** Point actif de l'outil (repère de l'outil) : lame, tête, bout de spatule, etc. */
  pointe: XYZ;
  /** Distance maximale tolérée entre la pointe et la cible au moment du contact (m). */
  contactMax_m: number;
  /** Tolérance de traversée verticale de la surface de travail ou du sol (m). */
  penetrationMax_m: number;
  /** Si vrai, l'outil travaille à l'intérieur d'un contenant ouvert (ex. marmite, baquet). */
  creux?: boolean;
}

/** Description d'un métier : identifiant de geste, outil tenu, ouvrage évolutif et quartiers. */
export interface MetierDef {
  id: string;
  titre: string;
  geste: string;
  outil: string;
  ouvrage: string;
  /** Vrai pour les 10 métiers artisanaux du village (les 7 autres appartiennent aux nommés). */
  village: boolean;
  /** Durée de travail cumulé pour mener un ouvrage de 0 à 1 (s). */
  dureeOuvrage_s: number;
}

/** Nom des quartiers de Claie utilisés pour attribuer un métier cohérent à chaque villageois. */
export type QuartierMetier = 'place' | 'riviere' | 'ateliers' | 'jardins' | 'rampe' | 'maisons';
