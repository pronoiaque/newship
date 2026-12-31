/**
 * Vocabulaire des gestes écrits par code (EVO-18a, `docs/GESTES.md`). D'autres morceaux s'appuient
 * dessus : on en ajoute, on n'en change pas.
 *
 * Repère de l'habitant : x à sa droite, y en haut, z devant lui, origine entre ses pieds. En mètres
 * pour quelqu'un d'échelle 1. Angles en degrés : [flexion, lacet, roulis], + = penché en avant,
 * tourné à droite, côté droit levé.
 */
export type XYZ = readonly [number, number, number];
export type Cote = 'g' | 'd';

/** Os que l'on peut poser par angles. Les jambes et les bras suivent plutôt les pieds et les mains. */
export const OS_POSE = [
  'pelvis',
  'spine_01',
  'spine_02',
  'spine_03',
  'neck_01',
  'Head',
  'clavicle_l',
  'clavicle_r',
  'upperarm_l',
  'upperarm_r',
  'lowerarm_l',
  'lowerarm_r',
  'hand_l',
  'hand_r',
] as const;
export type OsPose = (typeof OS_POSE)[number];

/** Où va une main : le creux de la paume, la direction des doigts, celle que regarde la paume. */
export interface PriseMain {
  p: XYZ;
  doigts: XYZ;
  paume: XYZ;
}

/** Une pose clé. Un canal donné dans une clé l'est dans toutes les clés du geste. */
export interface Cle {
  /** Instant dans le cycle (s) ; la première clé est à 0. */
  t: number;
  /** Déplacement du bassin depuis la pose debout (m). */
  bassin?: XYZ;
  /** Angles des os, depuis la pose debout (degrés). */
  os?: Partial<Record<OsPose, XYZ>>;
  /** Chevilles (m). Absent : les pieds restent où l'animation de fond les a mis. */
  pieds?: Record<Cote, XYZ>;
  /** Mains visées : dans le repère de l'objet tenu s'il y en a un, sinon dans celui du corps. */
  mains?: Partial<Record<Cote, PriseMain>>;
  /** Doigts : 0 ouverts, 1 fermés. */
  doigts?: Partial<Record<Cote, number>>;
  /** Place et angles de l'objet tenu, dans le repère du corps. */
  tenu?: { p: XYZ; angles?: XYZ };
}

export interface Geste {
  id: string;
  /** Durée d'un cycle (s) à tempo 1. Un geste sans `boucle` garde sa dernière pose. */
  duree: number;
  boucle: boolean;
  /** Fondu d'entrée et de sortie (s). */
  fondu: number;
  /** `entier` : le geste décide aussi du dos et des jambes. `bras` : le corps suit l'animation de fond. */
  corps: 'entier' | 'bras';
  /** L'objet tenu suit le buste (en marchant) au lieu de rester fixe devant le corps. */
  suitLeBuste?: boolean;
  /** Cadence commune : le tempo de chacun ne joue pas (chanter ou porter ensemble). */
  ensemble?: boolean;
  /** Siège posé sous l'habitant : nom d'un outil. On ne se tourne plus vers le joueur, sauf la tête. */
  siege?: string;
  /** Assis sur un meuble de la maison (EVO-18e) : comme avec `siege`, il ne tourne que la tête. */
  assis?: boolean;
  /** Couché, les yeux clos : il ne regarde ni ne parle à personne. */
  dort?: boolean;
  /** Main à laquelle l'objet est accroché ; l'autre suit. */
  porteuse?: Cote;
  /** Se baisser pour prendre ou reposer l'objet, et l'endroit où il attend, devant l'habitant. */
  saisie?: { repos: XYZ; bassin: XYZ; os: Partial<Record<OsPose, XYZ>> };
  cles: readonly Cle[];
}

/** Ce qui décide de la conduite d'un habitant, du plus fort au plus faible. */
export const PRIORITES = ['parler', 'reaction', 'scene', 'metier', 'foyer', 'attente'] as const;
export type Source = (typeof PRIORITES)[number];

/** Objet d'une étape : même `id` = même objet, repris là où il a été reposé. */
export interface ObjetEtape {
  id: string;
  outil: string;
}

/** Rester à un endroit et y faire un geste, de `de` à `a` (s dans la boucle). */
export interface Poste {
  type: 'poste';
  habitant: string;
  lieu: string;
  de: number;
  a: number;
  geste: string;
  objet?: ObjetEtape;
  /** Point de `content/pnj.json` vers lequel se tourner. */
  vers?: string;
}

/** Prendre un objet à `depuis`, à l'heure `de`, et le reposer à `vers`. L'heure d'arrivée se calcule. */
export interface Portage {
  type: 'portage';
  habitant: string;
  depuis: string;
  vers: string;
  de: number;
  geste: string;
  objet: ObjetEtape;
}
export type EtapeGeste = Poste | Portage;

export interface FichierMetiers {
  etapes: EtapeGeste[];
}
/** Une phrase dite dans une scène, à l'heure `t` ; sa durée se déduit de sa longueur. */
export interface RepliqueScene {
  habitant: string;
  t: number;
  texte: string;
  /** À qui l'on parle ; absent : à celui qui a parlé avant, ou à la cantonade. */
  a?: string;
  /** Geste de celui qui parle, et ce que font les autres quand il finit (`src/pnj/scenes/echange.ts`). */
  ton?: string;
  reagit?: Record<string, string>;
  /** Rumeur de `universe.json` apprise par qui a pris le temps d'écouter. */
  apprend?: string;
}
/** Où l'on se tient : `centre` depuis le point `pres`, `places` depuis le centre (x, z en m). */
export interface CercleScene {
  pres: string;
  centre: readonly [number, number];
  /** Donne les points `<scène>.<nom>` ; le centre est le point `<scène>`. */
  places: Record<string, readonly [number, number]>;
  /** On passe d'une place à l'autre tout droit (jeux). */
  ouvert?: boolean;
}
/** Deux porteurs, une longue charge : en route de `de` à `a`, le premier de la liste devant. */
export interface DuoScene {
  porteurs: readonly [string, string];
  depuis: string;
  vers: string;
  de: number;
  a: number;
}
/** Quand le joueur s'approche : on le salue, ou on se tait. */
export interface AccueilScene {
  maniere: 'saluer' | 'taire';
  par?: string;
  texte?: string;
}
export interface FichierScenes {
  scenes: {
    id: string;
    titre: string;
    etapes: EtapeGeste[];
    repliques?: { habitant: string; t: number; texte: string }[];
    cercle?: CercleScene;
    duo?: DuoScene;
    accueil?: AccueilScene;
  }[];
}
export interface FichierReactions {
  reactions: { id: string; quand: string; geste?: string; acte?: string; duree: number }[];
}
/** Ce que fait quelqu'un entre son retour et le repas du soir (EVO-18e). */
export const ROLES = ['cuisine', 'ranger', 'lanterne', 'lire', 'fenetre', 'veiller'] as const;
export type Role = (typeof ROLES)[number];
export interface MembreFoyer {
  habitant: string;
  /** Places du plan de la maison : « lit-a.lit », « table-tabouret1.assise ». */
  lit?: string;
  siege?: string;
  role?: Role;
  /** Enfant qu'il borde avant de se coucher. */
  borde?: string;
}
export interface FichierFoyers {
  foyers: {
    id: string;
    /** Bâtiment de `src/monde/batir/` où ils vivent. */
    maison: string;
    membres: MembreFoyer[];
    /** Ce que l'on y dit au visiteur en lui offrant un siège, et s'il fouille. */
    accueil: string;
    gronde: string;
    /** Étapes écrites à la main, en plus de la soirée commune à tous. */
    etapes: EtapeGeste[];
  }[];
}
