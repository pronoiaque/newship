import type { Cle, Geste, XYZ } from '../gestes/types';

/** Pose de saisie debout à deux mains : dos penché vers l'objet devant soi. */
const SAISIE_DEBOUT = {
  repos: [0, 0, 0.3] as XYZ,
  bassin: [0, -0.27, -0.08] as XYZ,
  os: {
    spine_01: [40, 0, 0] as XYZ,
    spine_02: [34, 0, 0] as XYZ,
    spine_03: [26, 0, 0] as XYZ,
    neck_01: [-25, 0, 0] as XYZ,
    Head: [-18, 0, 0] as XYZ,
  },
};

/** Pose de saisie debout à une main droite : outil posé légèrement à droite, bassin bas. */
const SAISIE_MAIN_D = {
  repos: [0.08, 0, 0.24] as XYZ,
  bassin: [0, -0.32, -0.06] as XYZ,
  os: {
    spine_01: [42, 0, 0] as XYZ,
    spine_02: [34, 0, 0] as XYZ,
    spine_03: [26, 0, 0] as XYZ,
    neck_01: [-25, 0, 0] as XYZ,
    Head: [-18, 0, 0] as XYZ,
  },
};

/** Pieds posés stables pour les gestes `entier` debout devant un établi. */
const PIEDS_DEBOUT = {
  g: [-0.11, 0.059, -0.06] as XYZ,
  d: [0.11, 0.059, -0.06] as XYZ,
};

/** Fabrique une clé de geste debout penché vers un établi. */
const cleAtelier = (
  t: number,
  bassinY: number,
  dos: number,
  tete: XYZ,
  tenuP: XYZ,
  tenuAngles: XYZ,
): Cle => ({
  t,
  bassin: [0, bassinY, 0],
  os: {
    spine_01: [dos, 0, 0],
    spine_02: [dos * 0.85, 0, 0],
    spine_03: [dos * 0.5, 0, 0],
    neck_01: [-dos * 0.4, 0, 0],
    Head: tete,
  },
  pieds: PIEDS_DEBOUT,
  tenu: { p: tenuP, angles: tenuAngles },
});

/**
 * Les 16 nouveaux gestes de métiers (EVO-18b). `tresser` vient déjà de `src/pnj/gestes/catalogue.ts`.
 * Chaque geste tient son outil dans `porteuse: 'd'` (ou `'g'`/`'d'` pour les prises à deux mains)
 * et anime directement `tenu` pour que la pointe vise exactement l'établi sans le traverser.
 */
export const GESTES_METIERS: Readonly<Record<string, Geste>> = {
  /** 2. Marteler le cuivre sur l'enclume. */
  marteler: {
    id: 'marteler',
    duree: 1.4,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.02, 12, [16, 0, 0], [0.02, 0.56, 0.14], [90, 0, 0]),
      cleAtelier(0.35, 0, 8, [12, 2, 0], [0.04, 0.65, 0.17], [32, 0, 0]),
      cleAtelier(0.7, 0.01, 6, [10, 0, 0], [0.04, 0.67, 0.18], [24, 0, 0]),
      cleAtelier(1.0, -0.025, 13, [18, 0, 0], [0.02, 0.56, 0.14], [90, 0, 0]),
    ],
  },

  /** 3. Touiller la résine dans la marmite. */
  touiller: {
    id: 'touiller',
    duree: 2.8,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.02, 12, [18, 0, 0], [0.02, 0.68, 0.17], [148, 0, 0]),
      cleAtelier(0.7, -0.02, 13, [19, 4, 0], [0.06, 0.68, 0.18], [148, 12, 0]),
      cleAtelier(1.4, -0.02, 12, [18, 0, 0], [0.02, 0.68, 0.14], [148, 0, 0]),
      cleAtelier(2.1, -0.02, 13, [19, -4, 0], [-0.02, 0.68, 0.17], [148, -12, 0]),
    ],
  },

  /** 4. Puiser l'eau au seau à deux mains et remplir le baquet. */
  puiser: {
    id: 'puiser',
    duree: 3.4,
    boucle: true,
    fondu: 0.8,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_DEBOUT,
    cles: [
      cleAtelier(0, -0.02, 12, [16, 0, 0], [0, 0.48, 0.28], [12, 0, 0]),
      cleAtelier(1.0, -0.14, 28, [22, 0, 0], [0, 0.28, 0.36], [6, 0, 0]),
      cleAtelier(1.8, -0.12, 24, [20, 0, 0], [0, 0.33, 0.34], [2, 0, 0]),
      cleAtelier(2.7, -0.01, 10, [14, 0, 0], [0, 0.51, 0.27], [18, 0, 0]),
    ],
  },

  /** 5. Jardiner avec le plantoir dans la plate-bande. */
  jardiner: {
    id: 'jardiner',
    duree: 2.6,
    boucle: true,
    fondu: 0.8,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.14, 24, [22, 0, 0], [0.02, 0.46, 0.24], [150, 0, 0]),
      cleAtelier(0.7, -0.15, 25, [24, 3, 0], [0.08, 0.45, 0.25], [148, 8, 0]),
      cleAtelier(1.4, -0.12, 20, [20, 0, 0], [0.04, 0.52, 0.23], [135, 0, 0]),
      cleAtelier(2.0, -0.14, 24, [22, -3, 0], [-0.04, 0.46, 0.24], [150, -8, 0]),
    ],
  },

  /** 6. Balayer le pollen et les feuilles devant soi. */
  balayer: {
    id: 'balayer',
    duree: 2.2,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.04, 15, [20, -6, 0], [-0.04, 0.52, 0.14], [152, -16, 0]),
      cleAtelier(0.55, -0.04, 16, [21, 0, 0], [0.02, 0.52, 0.14], [152, 0, 0]),
      cleAtelier(1.1, -0.04, 15, [20, 8, 0], [0.08, 0.52, 0.15], [152, 18, 0]),
      cleAtelier(1.65, -0.03, 13, [18, 2, 0], [0.03, 0.55, 0.15], [148, 4, 0]),
    ],
  },

  /** 7. Réparer un panneau de toit au maillet de bois. */
  reparer_toit: {
    id: 'reparer_toit',
    duree: 1.8,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.02, 12, [16, 0, 0], [0.02, 0.56, 0.14], [90, 0, 0]),
      cleAtelier(0.45, 0, 8, [12, 3, 0], [0.06, 0.65, 0.17], [38, 0, 0]),
      cleAtelier(0.9, -0.02, 12, [16, 3, 0], [0.06, 0.56, 0.14], [90, 0, 0]),
      cleAtelier(1.35, 0, 8, [12, -3, 0], [-0.02, 0.64, 0.17], [40, 0, 0]),
    ],
  },

  /** 8. Tourner un pot d'argile à l'ébauchoir. */
  tourner_pot: {
    id: 'tourner_pot',
    duree: 3.0,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.03, 14, [18, 0, 0], [0.09, 0.56, 0.16], [90, 0, 0]),
      cleAtelier(0.8, -0.03, 15, [19, 2, 0], [0.085, 0.6, 0.16], [88, 0, 0]),
      cleAtelier(1.6, -0.03, 15, [19, 0, 0], [0.08, 0.64, 0.16], [86, 0, 0]),
      cleAtelier(2.3, -0.03, 14, [18, -2, 0], [0.09, 0.58, 0.16], [90, 0, 0]),
    ],
  },

  /** 9. Étendre et lisser la toile sur la corde. */
  etendre_toile: {
    id: 'etendre_toile',
    duree: 2.8,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, 0, 6, [6, -6, 0], [-0.1, 0.69, 0.19], [78, 0, 0]),
      cleAtelier(0.8, 0, 6, [4, 0, 0], [0.0, 0.7, 0.19], [76, 0, 0]),
      cleAtelier(1.5, 0, 6, [5, 6, 0], [0.1, 0.69, 0.19], [78, 0, 0]),
      cleAtelier(2.2, 0, 5, [6, 0, 0], [0.02, 0.65, 0.18], [84, 0, 0]),
    ],
  },

  /** 10. Soigner les ruches à l'enfumoir. */
  soigner_ruches: {
    id: 'soigner_ruches',
    duree: 2.6,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.01, 10, [14, 0, 0], [0.04, 0.47, 0.14], [74, 0, 0]),
      cleAtelier(0.7, -0.01, 10, [14, 4, 0], [0.07, 0.49, 0.15], [70, 6, 0]),
      cleAtelier(1.4, -0.01, 10, [14, 0, 0], [0.04, 0.46, 0.14], [76, 0, 0]),
      cleAtelier(2.0, -0.01, 10, [14, -4, 0], [0.01, 0.48, 0.15], [72, -6, 0]),
    ],
  },

  /** 11. Jonc : réparer la Nasse à la clé à cuivre. */
  reparer_nasse: {
    id: 'reparer_nasse',
    duree: 2.2,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.02, 12, [16, 0, 0], [0.02, 0.51, 0.13], [90, 0, -22]),
      cleAtelier(0.6, -0.02, 13, [17, 2, 0], [0.02, 0.51, 0.13], [90, 0, 22]),
      cleAtelier(1.2, -0.01, 10, [14, 0, 0], [0.05, 0.54, 0.14], [78, 0, 0]),
      cleAtelier(1.7, -0.02, 13, [17, -2, 0], [0.0, 0.51, 0.13], [90, 0, -18]),
    ],
  },

  /** 12. Clisse : épousseter les vitrines au plumeau. */
  epousseter: {
    id: 'epousseter',
    duree: 2.4,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, 0, 8, [12, -5, 0], [-0.07, 0.69, 0.11], [86, -10, 0]),
      cleAtelier(0.6, 0, 8, [12, 0, 0], [0.0, 0.7, 0.11], [86, 0, 0]),
      cleAtelier(1.2, 0, 8, [12, 5, 0], [0.07, 0.69, 0.11], [86, 10, 0]),
      cleAtelier(1.8, 0, 7, [10, 0, 0], [0.0, 0.72, 0.11], [82, 0, 0]),
    ],
  },

  /** 13. Alfa : cueillir herbes, mousses et fleurs dorées. */
  cueillir: {
    id: 'cueillir',
    duree: 2.8,
    boucle: true,
    fondu: 0.8,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.14, 24, [20, 0, 0], [0.02, 0.45, 0.22], [140, 0, 0]),
      cleAtelier(0.8, -0.06, 14, [14, 6, 0], [0.1, 0.56, 0.24], [85, 10, 0]),
      cleAtelier(1.6, -0.04, 12, [10, 3, 0], [0.1, 0.6, 0.24], [65, 8, 0]),
      cleAtelier(2.2, -0.14, 24, [20, 0, 0], [0.02, 0.45, 0.22], [140, 0, 0]),
    ],
  },

  /** 14. Raphia : préparer son récit sur sa tablette à nœuds. */
  preparer_recit: {
    id: 'preparer_recit',
    duree: 3.2,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_DEBOUT,
    cles: [
      cleAtelier(0, 0, 6, [12, 0, 0], [0, 0.58, 0.24], [-18, 0, 0]),
      cleAtelier(0.8, 0, 5, [10, 5, 0], [0.01, 0.6, 0.24], [-22, 6, 0]),
      cleAtelier(1.6, 0, 7, [14, 0, 0], [0, 0.59, 0.25], [-16, 0, 0]),
      cleAtelier(2.4, 0, 5, [11, -5, 0], [-0.01, 0.6, 0.24], [-22, -6, 0]),
    ],
  },

  /** 15. Jute : régler son moteur miniature à la clé de réglage. */
  regler_moteur: {
    id: 'regler_moteur',
    duree: 2.0,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.02, 12, [16, 0, 0], [0.02, 0.53, 0.13], [90, 0, -20]),
      cleAtelier(0.5, -0.02, 12, [16, 3, 0], [0.04, 0.53, 0.13], [90, 0, 20]),
      cleAtelier(1.0, -0.01, 10, [14, 0, 0], [0.02, 0.56, 0.14], [78, 0, 0]),
      cleAtelier(1.5, -0.02, 12, [16, -2, 0], [0.0, 0.53, 0.13], [90, 0, -18]),
    ],
  },

  /** 16. Chanvre : observer le ciel à la lunette. */
  observer_ciel: {
    id: 'observer_ciel',
    duree: 3.6,
    boucle: true,
    fondu: 0.8,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, 0, -4, [-26, 0, 0], [0.09, 0.78, 0.16], [42, 0, 0]),
      cleAtelier(1.1, 0, -5, [-28, 6, 0], [0.1, 0.79, 0.16], [38, 6, 0]),
      cleAtelier(2.1, 0, 6, [12, 0, 0], [0.1, 0.62, 0.18], [82, 0, 0]),
      cleAtelier(2.9, 0, -4, [-26, -5, 0], [0.08, 0.78, 0.16], [42, -5, 0]),
    ],
  },

  /** 17. Liane : pêcher les poissons-rubans à la canne. */
  pecher: {
    id: 'pecher',
    duree: 3.2,
    boucle: true,
    fondu: 0.7,
    corps: 'entier',
    porteuse: 'd',
    saisie: SAISIE_MAIN_D,
    cles: [
      cleAtelier(0, -0.02, 8, [10, 0, 0], [0.06, 0.56, 0.21], [58, 0, 0]),
      cleAtelier(1.0, -0.02, 9, [12, 3, 0], [0.06, 0.55, 0.22], [62, 4, 0]),
      cleAtelier(1.9, -0.01, 6, [8, -2, 0], [0.07, 0.62, 0.2], [44, -3, 0]),
      cleAtelier(2.6, -0.02, 8, [10, 0, 0], [0.06, 0.56, 0.21], [58, 0, 0]),
    ],
  },
};
