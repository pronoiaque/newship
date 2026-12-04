/**
 * VALEURS — miroir exécutable de `docs/VALEURS.md` (source de vérité des constantes).
 * Toute modification ici se reporte dans VALEURS.md, et inversement.
 * Unités : mètres, secondes (temps de jeu), m/s².
 */

// [physics]
export const PHYSIQUE = {
  /** Fréquence du pas fixe (Hz, temps de jeu). */
  hz: 60,
  /** Pas maximum par frame avant de lâcher le retard. */
  pasMaxParFrame: 12,
} as const;

// [loop] — la durée vient de content/universe.json (boucle.duree_s = 1320 s).

// [game_speed]
export const GAME_SPEED_PRESETS = [
  { nom: 'Contemplatif', valeur: 0.25 },
  { nom: 'Exploration', valeur: 0.5 },
  { nom: 'Normal', valeur: 1 },
  { nom: 'Rapide', valeur: 2 },
] as const;
export const GAME_SPEED_DEFAUT = 1; // index : « Exploration »

// [bodies]
/** Paramètre gravitationnel de la Veilleuse (loi 1/r²). Osier boucle son orbite en ≈ 26 min. */
export const MU_ETOILE = 2.1e7;

/** Rayon (m) par catégorie de taille de universe.json. */
export const RAYON_PAR_TAILLE = {
  geante: 2000,
  grande: 600,
  moyenne: 400,
  petite: 120,
  minuscule: 45,
} as const;

/** Gravité de surface visée (m/s²) par taille ; mu = g·R en 1/r, mu = g·R² en 1/r². */
export const G_SURFACE_PAR_TAILLE = {
  geante: 5.25,
  grande: 12,
  moyenne: 9,
  petite: 4,
  minuscule: 1.5,
} as const;

/** Rayons particuliers (prioritaires sur la taille). */
export const RAYON_SPECIFIQUE: Record<string, number> = {
  cendre: 180, // planète naine : plus grosse qu'une lune
  graine: 60,
};

/** Gravité de surface particulière (m/s²). */
export const G_SPECIFIQUE: Record<string, number> = {
  graine: 6,
};

export type Orbite =
  /** Intégrée par Verlet autour du parent. `nu` = anomalie vraie de départ. */
  | { type: 'kepler'; a: number; e?: number; nu_deg: number; omega_deg?: number; incl_deg?: number }
  /** Graine : demi-grand axe calculé pour atteindre le périastre à `periastre_s`, départ à l'aphélie. */
  | {
      type: 'kepler_periastre';
      e: number;
      periastre_s: number;
      omega_deg?: number;
      incl_deg?: number;
    }
  /** Position fixe par rapport au parent (stations, épaves). */
  | { type: 'fixe'; r: number; angle_deg: number; y?: number }
  /** Cinématique : cercle imposé (pas de gravité), avec un éventuel balancement vertical. */
  | {
      type: 'cercle';
      r: number;
      periode_s: number;
      phase_deg: number;
      incl_deg?: number;
      balancement?: { amplitude: number; periode_s: number };
    }
  /** Cinématique : orbite en huit guidée autour de deux corps (la Navette). */
  | {
      type: 'huit';
      autour: readonly [string, string];
      periode_s: number;
      marge: number;
      largeur: number;
    };

/**
 * Disposition du système (calibrage M1, révisable en M2 avec le banc de calibration).
 * Planètes et ceinture : orbites quasi circulaires dans le plan XZ, phases réparties.
 */
export const ORBITES: Record<string, Orbite | null> = {
  veilleuse: null,
  cendre: { type: 'kepler', a: 4000, nu_deg: 20 },
  lisiere: { type: 'kepler', a: 7000, nu_deg: 140 },
  escarbille: { type: 'kepler', a: 1100, nu_deg: 0, incl_deg: 8 },
  osier: { type: 'kepler', a: 11000, nu_deg: 250 },
  bobine: { type: 'kepler', a: 1200, nu_deg: 30 },
  pelote: { type: 'kepler', a: 1800, nu_deg: 200, incl_deg: -6 },
  fanal: { type: 'cercle', r: 700, periode_s: 90, phase_deg: 90, incl_deg: 20 },
  diapason: { type: 'kepler', a: 14500, nu_deg: 10 },
  harmonique: { type: 'kepler', a: 1000, nu_deg: 120 },
  navette: {
    type: 'huit',
    autour: ['diapason', 'soufflet'],
    periode_s: 600,
    marge: 1500,
    largeur: 1200,
  },
  soufflet: { type: 'kepler', a: 18500, nu_deg: 75 },
  bulle: {
    type: 'cercle',
    r: 760,
    periode_s: 400,
    phase_deg: 0,
    balancement: { amplitude: 40, periode_s: 120 },
  },
  fuseau: { type: 'kepler', a: 22000, nu_deg: 300 },
  devidoir: { type: 'kepler', a: 22800, nu_deg: 160, incl_deg: 2 },
  quenouille: { type: 'kepler', a: 23600, nu_deg: 50, incl_deg: -2 },
  rouet: { type: 'kepler', a: 24500, nu_deg: 220 },
  reflux: { type: 'kepler', a: 28000, nu_deg: 120 },
  remous: { type: 'kepler', a: 900, nu_deg: 0 },
  ourlet: { type: 'kepler', a: 32500, nu_deg: 330 },
  maille: { type: 'kepler', a: 1300, nu_deg: 45, incl_deg: 4 },
  ganse: { type: 'kepler', a: 1800, nu_deg: 225 },
  frimas: { type: 'kepler', a: 38000, nu_deg: 190 },
  gresil: { type: 'kepler', a: 1600, nu_deg: 60, incl_deg: 12 },
  balise: { type: 'fixe', r: 42000, angle_deg: 200, y: 1500 },
  errante: { type: 'kepler', a: 21500, e: 0.86, nu_deg: 160, omega_deg: 40, incl_deg: 10 },
  ombrelle: { type: 'fixe', r: 9000, angle_deg: 120 },
  carene: { type: 'fixe', r: 45000, angle_deg: 300, y: -2000 },
  derive: { type: 'fixe', r: 1500, angle_deg: 0, y: 200 },
  // Le cocon s'ouvre au périastre, entre 19:00 et 21:30 (LORE) : périastre visé à 20:15.
  graine: { type: 'kepler_periastre', e: 0.6, periastre_s: 1215, omega_deg: 250, incl_deg: 6 },
};

/** Rotation propre visuelle (s par tour) ; absent = pas de rotation en M1. */
export const ROTATION_PROPRE_S: Record<string, number> = {
  carene: 240, // le roulis
  fuseau: 60, // pesanteur centrifuge
  rouet: 90,
  pelote: 45, // jour éclair
};

// [perf]
export const PERF = {
  /** Scaling par défaut : 1,5 sur PC, 2 sur mobile et écrans HiDPI. */
  scalingPC: 1.5,
  scalingMobile: 2,
  scalingMax: 2,
  /** Budget de frame visé (ms) : 60 i/s sur PC, 30 i/s sur mobile. */
  budgetPCms: 1000 / 60,
  budgetMobileMs: 1000 / 30,
  /** Descente au scaling max si la moyenne dépasse le budget pendant ce temps. */
  degradationApres_s: 3,
  /** Remontée prudente : moyenne sous ratio·budget pendant ce temps, par pas de `pasRemontee`. */
  remonteeApres_s: 10,
  remonteeRatio: 0.75,
  pasRemontee: 0.25,
  /** Lissage exponentiel de la durée de frame. */
  lissage: 0.1,
  /** Frames plus longues ignorées (onglet en arrière-plan, pause du débogueur). */
  frameIgnoreeMs: 250,
} as const;

// [origin]
export const ORIGINE_FLOTTANTE = {
  /** Recentrage quand la cible s'éloigne de l'origine de plus de cette distance (m). */
  seuil: 1000,
} as const;

// [camera]
export const CAMERA = {
  minZ: 0.5,
  maxZ: 400000,
  distanceInitialeRayons: 6,
  distanceMinRayons: 1.3,
  distanceMax: 150000,
  champ_deg: 60,
  /** Décalage (rad) de la caméra par rapport à la direction de l’étoile en visant un corps. */
  decalageJour_rad: 0.6,
} as const;
