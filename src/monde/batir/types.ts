/**
 * Le jeu de pièces à bâtir (EVO-17) : ce qu'un plan peut dire. Un bâtiment est une donnée, sans
 * moteur : la même sert au dessin, au contact, à la visite et aux habitants. Mode d'emploi :
 * `docs/BATIR.md`. Ces types sont le socle d'autres morceaux : on en ajoute, on n'en change pas.
 *
 * Repère d'un plan : mètres, x et z au sol, y vers le haut, origine au milieu du rez-de-chaussée.
 * Les angles sont en degrés : 0 vers +x, 90 vers +z.
 */
export type XZ = readonly [x: number, z: number];
export type XYZ = readonly [x: number, y: number, z: number];

export type Famille = 'vannier' | 'tisserand';

/** Matières des deux familles ; leurs couleurs sont dans `src/modeles/batir.ts`. */
export type Matiere =
  // Vanniers
  | 'osier'
  | 'osier_fonce'
  | 'chaume'
  | 'bois'
  | 'bois_clair'
  | 'corde'
  | 'toile'
  | 'toile_ocre'
  | 'toile_ecrue'
  | 'cuivre'
  | 'argile'
  | 'pierre'
  | 'suie'
  | 'mousse'
  | 'rouge'
  | 'indigo'
  // Tisserands
  | 'ivoire'
  | 'treillis'
  | 'nacre'
  | 'cyan'
  // Ce qui luit : jamais éclairé, toujours visible
  | 'resine'
  | 'fil';

/** Forme vue de dessus. */
export type Contour =
  | { forme: 'disque'; c: XZ; r: number }
  | { forme: 'hexagone'; c: XZ; r: number }
  | { forme: 'rect'; de: XZ; a: XZ }
  /** Part d'anneau : trémie d'un escalier en hélice. */
  | { forme: 'secteur'; c: XZ; r0: number; r1: number; a0: number; a1: number }
  | { forme: 'points'; points: readonly XZ[] };

export interface DefPorte {
  /**
   * - `battante` : tourne sur un montant et se rabat à plat contre le mur ;
   * - `coulissante` : glisse le long du mur, droit ou courbe ;
   * - `iris` : six pétales qui rentrent dans l'épaisseur du mur.
   */
  genre: 'battante' | 'coulissante' | 'iris';
  /** Face du mur où vit le battant : 1 = dehors d'un mur courbe (voir `docs/BATIR.md`), −1 = dedans. */
  vers?: 1 | -1;
  /** Montant qui porte les gonds, ou sens où glisse la porte : 1 = suite du mur, −1 = début. */
  cote?: 1 | -1;
  matiere?: Matiere;
  /** Ouverte au réveil. */
  ouverte?: boolean;
  /** Durée de la manœuvre (s). */
  duree_s?: number;
  /** Ce qu'un habitant en fait, à heure fixe : le joueur peut toujours défaire. */
  horaires?: readonly OrdrePorte[];
}

/** « À `t`, la porte s'ouvre » (ou se ferme). */
export interface OrdrePorte {
  t: number;
  ouvrir: boolean;
}

export interface Ouverture {
  nom: string;
  /** Milieu, en mètres depuis le début du mur ; sur un mur courbe, `a` en degrés le remplace. */
  u?: number;
  a?: number;
  /** Bas de l'ouverture au-dessus du pied du mur, largeur, hauteur (m). */
  bas: number;
  l: number;
  h: number;
  forme?: 'droite' | 'arche' | 'ronde' | 'hexagone';
  /** Cadre en saillie ; vrai par défaut. */
  cadre?: boolean;
  /** Croisillons d'une fenêtre : on voit dehors, on n'y passe pas. */
  croisillons?: boolean;
  porte?: DefPorte;
}

interface Nomme {
  nom: string;
  matiere?: Matiere;
}

export type Element =
  | (Nomme & {
      genre: 'mur';
      de: XZ;
      a: XZ;
      y: number;
      h: number;
      e?: number;
      ouvertures?: readonly Ouverture[];
      /** Haut du mur : droit, en pignon ou en parabole ; `h` est alors la hauteur du sommet. */
      sommet?: 'droit' | 'pignon' | 'arche';
      /** Hauteur du mur à ses deux bouts, sous un pignon ou une parabole (la moitié de `h` sinon). */
      epaule?: number;
    })
  | (Nomme & {
      genre: 'murCourbe';
      c: XZ;
      r: number;
      a0: number;
      a1: number;
      y: number;
      h: number;
      e?: number;
      ouvertures?: readonly Ouverture[];
    })
  /** `y` : dessus du plancher. */
  | (Nomme & { genre: 'plancher'; contour: Contour; y: number; e?: number; trous?: readonly Contour[] }) // prettier-ignore
  /** `y` : dessous du plafond. */
  | (Nomme & { genre: 'plafond'; contour: Contour; y: number; e?: number; trous?: readonly Contour[] }) // prettier-ignore
  | (Nomme & {
      genre: 'toit';
      /** `cone` et `voute` (parabole) : autour de `c`. */
      forme: 'cone' | 'voute';
      c: XZ;
      r: number;
      y: number;
      h: number;
      e?: number;
      /** Part de tour seulement (coupole ouverte). */
      a0?: number;
      a1?: number;
    })
  /** Deux pans, faîte parallèle à x. */
  | (Nomme & { genre: 'toit'; forme: 'pans'; de: XZ; a: XZ; y: number; h: number; e?: number })
  | (Nomme & {
      genre: 'escalier';
      forme: 'droit';
      pied: XZ;
      cap: number;
      largeur: number;
      y0: number;
      y1: number;
      /** Longueur au sol (m). */
      longueur: number;
      marche_m?: number;
    })
  | (Nomme & {
      genre: 'escalier';
      forme: 'helice';
      c: XZ;
      r0: number;
      r1: number;
      /** De l'angle du pied à celui du haut ; peut dépasser un tour. */
      a0: number;
      a1: number;
      y0: number;
      y1: number;
      marche_m?: number;
      /** Plein jusqu'au sol, ou simple dalle en l'air (rampe suspendue). */
      plein?: boolean;
    })
  /** On y monte en marchant vers elle (`cap`), on descend en reculant. */
  | (Nomme & { genre: 'echelle'; pied: XZ; cap: number; y0: number; y1: number; largeur?: number })
  /** Meuble du catalogue (`meubles.ts`) : `cap` = vers où il regarde. */
  | { genre: 'meuble'; nom: string; type: string; p: XYZ; cap: number }
  /** Menu objet de `src/modeles/objets/`, dessiné seulement : on passe au travers. */
  | { genre: 'objet'; nom: string; recette: string; p: XYZ; cap?: number; echelle?: number }
  | (Nomme & { genre: 'bloc'; p: XYZ; t: XYZ; cap?: number; arrondi?: number })
  | (Nomme & { genre: 'tige'; a: XYZ; b: XYZ; r: number });

/** Une pièce de la maison : son volume dit ce qui est dedans. */
export interface PieceMaison {
  id: string;
  nom: string;
  contour: Contour;
  y0: number;
  y1: number;
}

export type GenrePlace = 'seuil' | 'assise' | 'poste' | 'lit';

/** Où un habitant s'assied, travaille, dort ou passe. */
export interface Place {
  id: string;
  genre: GenrePlace;
  p: XYZ;
  /** Vers où il regarde (degrés). */
  cap: number;
  /** Pièce, ou null dehors. */
  piece: string | null;
}

export interface Noeud {
  id: string;
  p: XYZ;
}

export interface Passage {
  de: string;
  vers: string;
  /** Porte à ouvrir pour passer (nom de l'ouverture). */
  porte?: string;
  /** Marche trop haute pour marcher : il faut sauter. */
  saut?: boolean;
}

export interface Plan {
  id: string;
  nom: string;
  famille: Famille;
  pieces: readonly PieceMaison[];
  elements: readonly Element[];
  /** Places écrites à la main ; celles des portes et des meubles s'y ajoutent toutes seules. */
  places?: readonly Place[];
  /** Où se lit le secret d'un lieu : son objet s'y pose, tourné vers `cap` (degrés). */
  secrets?: readonly { lieu: string; p: XYZ; cap: number }[];
  /** Où l'on marche. Un escalier `x` apporte ses propres nœuds : `x.bas`, …, `x.haut`. */
  noeuds: readonly Noeud[];
  passages: readonly Passage[];
}
