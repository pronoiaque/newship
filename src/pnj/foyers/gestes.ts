/**
 * Les gestes de la maison (EVO-18e) : cuisiner, manger, ranger, border un enfant, lire, regarder par la
 * fenêtre, allumer la lanterne, veiller, dormir ; et ceux de l'accueil. Écrits sur les mêmes pièces que
 * les métiers. Les gestes assis sont écrits sur le tabouret de 18a (0,225 m) : `adapter` les porte sur le
 * siège de la maison, à la taille de chacun.
 */
import type { Cle, Geste, OsPose, PriseMain, XYZ } from '../gestes/types';

type Os = Partial<Record<OsPose, XYZ>>;

/** Bassin sur un tabouret de 18a. */
export const ASSIS_M = -0.175;
export const SIEGE_18A_M = 0.225;
const PIEDS_ASSIS = { g: [-0.12, 0.062, 0.22] as XYZ, d: [0.12, 0.062, 0.22] as XYZ };
const PIEDS_DEBOUT = { g: [-0.11, 0.059, -0.04] as XYZ, d: [0.11, 0.059, -0.04] as XYZ };

const main = (p: XYZ, doigts: XYZ, paume: XYZ): PriseMain => ({ p, doigts, paume });
/** Main posée à plat sur un genou. */
const genou = (s: 1 | -1, y = 0.365): PriseMain => main([s * 0.13, y, 0.17], [-s * 0.2, -0.25, 0.95], [0, -1, -0.2]); // prettier-ignore

const assis = (t: number, dos: number, tete: XYZ, reste: Partial<Cle> = {}): Cle => ({
  t,
  bassin: [0, ASSIS_M, 0],
  os: { spine_01: [dos, 0, 0], spine_02: [dos * 0.8, 0, 0], neck_01: [4, 0, 0], Head: tete },
  pieds: PIEDS_ASSIS,
  ...reste,
});
const debout = (t: number, bassin: XYZ, dos: number, tete: XYZ, reste: Partial<Cle> = {}): Cle => ({
  t,
  bassin,
  os: { spine_01: [dos, 0, 0], spine_02: [dos * 0.85, 0, 0], spine_03: [dos * 0.5, 0, 0], neck_01: [-dos * 0.3, 0, 0], Head: tete },
  pieds: PIEDS_DEBOUT,
  ...reste,
}); // prettier-ignore

/** Prendre à côté de soi, au bord du lit ou du banc : `s` = 1 à droite, −1 à gauche. */
const aCote = (s: 1 | -1) => ({
  repos: [s * 0.225, SIEGE_18A_M, 0.05] as XYZ,
  bassin: [0, ASSIS_M, 0] as XYZ,
  os: { spine_01: [14, s * 18, -s * 14], spine_02: [14, s * 14, -s * 14], neck_01: [4, s * 6, 0], Head: [14, s * 12, 0] } as Os,
}); // prettier-ignore
/** Prendre sur la table, penché, d'un côté du bol : même un enfant y arrive. */
const penche = (s: 1 | -1) => ({
  repos: [s * 0.17, SIEGE_18A_M + 0.19, 0.36] as XYZ,
  bassin: [0, ASSIS_M, 0.06] as XYZ,
  os: { spine_01: [30, -s * 14, 0], spine_02: [26, -s * 14, 0], spine_03: [10, 0, 0], neck_01: [-6, 0, 0], Head: [4, s * 14, 0] } as Os,
}); // prettier-ignore
export const CARNET_TABLE = penche(-1);
/** Prendre devant soi, sur la table. */
const SUR_TABLE = {
  repos: [0, SIEGE_18A_M + 0.19, 0.36] as XYZ,
  bassin: [0, ASSIS_M, 0.02] as XYZ,
  os: { spine_01: [16, 0, 0], spine_02: [14, 0, 0], neck_01: [2, 0, 0], Head: [12, 0, 0] } as Os,
};

const bol = (saisie: Geste['saisie'], id: string): Geste => ({
  id,
  duree: 7,
  boucle: true,
  fondu: 1,
  corps: 'entier',
  assis: true,
  porteuse: 'd',
  saisie: saisie!,
  cles: [
    assis(0, 6, [14, 0, 0], { tenu: { p: [0, 0.44, 0.22], angles: [0, 0, 0] } }),
    assis(1.6, 4, [10, 4, 0], { tenu: { p: [0, 0.45, 0.22], angles: [0, 0, 0] } }),
    assis(2.6, 2, [-4, 0, 0], { tenu: { p: [0, 0.635, 0.17], angles: [-26, 0, 0] } }),
    assis(3.7, 1, [-9, 0, 0], { tenu: { p: [0, 0.645, 0.165], angles: [-36, 0, 0] } }),
    assis(5, 5, [6, -8, 0], { tenu: { p: [0, 0.45, 0.22], angles: [0, 0, 0] } }),
  ],
});

const lisser = (t: number, x: number, z: number, dos: number): Cle =>
  debout(t, [0, -0.13, -0.12], dos, [4, 0, 0], {
    mains: {
      g: main([-0.13 + x, 0.37, z], [0, -0.25, 1], [0, -1, -0.25]),
      d: main([0.13 + x, 0.37, z], [0, -0.25, 1], [0, -1, -0.25]),
    },
  });

const remuer = (t: number, x: number, z: number, tete: XYZ): Cle =>
  debout(t, [0, -0.02, 0], 11, tete, { tenu: { p: [x, 0.42, z], angles: [-24, x * 60, 0] } });

/** Mains croisées dans le dos. */
const DOS = { g: main([-0.03, 0.47, -0.13], [0.8, -0.5, 0], [0, 0, -1]), d: main([0.03, 0.44, -0.15], [-0.8, -0.5, 0], [0, 0, -1]) }; // prettier-ignore

export const GESTES_FOYERS: Readonly<Record<string, Geste>> = {
  /** Debout devant le feu, la louche dans la marmite. */
  cuisiner: {
    id: 'cuisiner',
    duree: 4.4,
    boucle: true,
    fondu: 0.8,
    corps: 'entier',
    porteuse: 'd',
    saisie: {
      repos: [0, 0.42, 0.52],
      bassin: [0, -0.03, 0.02],
      os: { spine_01: [16, 0, 0], spine_02: [14, 0, 0], spine_03: [8, 0, 0], neck_01: [-6, 0, 0], Head: [16, 0, 0] },
    },
    cles: [
      remuer(0, 0.05, 0.5, [18, 0, 0]),
      remuer(0.9, 0, 0.56, [20, 3, 0]),
      remuer(1.8, -0.05, 0.51, [18, 0, 0]),
      remuer(2.7, 0, 0.46, [16, -4, 0]),
      remuer(3.5, 0.04, 0.48, [12, 8, 0]),
    ],
  },
  /** Le bol attend à côté de soi, sur le lit qui sert de banc. */
  manger: bol(aCote(1), 'manger'),
  /** Le bol attend sur la table. */
  manger_table: bol(SUR_TABLE, 'manger_table'),
  /** La cuiller, du bol posé sur la table à la bouche. */
  manger_cuiller: {
    id: 'manger_cuiller',
    duree: 4.2,
    boucle: true,
    fondu: 1,
    corps: 'entier',
    assis: true,
    porteuse: 'd',
    saisie: penche(1),
    cles: [
      assis(0, 15, [16, 0, 0], { tenu: { p: [0.03, 0.5, 0.37], angles: [26, -12, 0] } }),
      assis(0.8, 16, [17, 0, 0], { tenu: { p: [0.02, 0.485, 0.38], angles: [14, -12, 0] } }),
      assis(1.8, 8, [6, 0, 0], { tenu: { p: [0.1, 0.69, 0.22], angles: [0, -100, 0] } }),
      assis(2.4, 7, [4, 0, 0], { tenu: { p: [0.1, 0.7, 0.21], angles: [0, -106, 0] } }),
    ],
  },
  /** Devant l'étagère : essuyer un bol, le poser plus haut, le reprendre. */
  ranger: {
    id: 'ranger',
    duree: 6,
    boucle: true,
    fondu: 0.8,
    corps: 'entier',
    porteuse: 'd',
    saisie: {
      repos: [0, 0.455, 0.37],
      bassin: [0, -0.05, 0],
      os: { spine_01: [18, 0, 0], spine_02: [15, 0, 0], spine_03: [9, 0, 0], neck_01: [-6, 0, 0], Head: [14, 0, 0] },
    },
    cles: [
      debout(0, [0, 0, 0], 4, [20, 0, 0], { tenu: { p: [0, 0.6, 0.22], angles: [-12, 0, 0] } }),
      debout(1, [0, 0, 0], 4, [21, 3, 0], { tenu: { p: [0.02, 0.61, 0.22], angles: [-12, 25, 8] } }),
      debout(2, [0, 0, 0], 4, [20, 0, 0], { tenu: { p: [0, 0.6, 0.22], angles: [-12, -20, -6] } }),
      debout(3.2, [0, 0.01, 0.02], 5, [0, 0, 0], { tenu: { p: [0.03, 0.82, 0.37], angles: [0, 0, 0] } }),
      debout(4.2, [0, 0.01, 0.02], 5, [-2, 6, 0], { tenu: { p: [0.03, 0.815, 0.37], angles: [0, 0, 0] } }),
    ],
  },
  /** Penché sur un lit : tirer la couverture, la lisser. */
  border: {
    id: 'border',
    duree: 4.6,
    boucle: true,
    fondu: 0.9,
    corps: 'entier',
    cles: [lisser(0, 0, 0.36, 30), lisser(1.2, 0.03, 0.45, 35), lisser(2.2, 0.09, 0.42, 33), lisser(3.3, -0.07, 0.38, 31)],
  },
  /** Assis, un carnet ouvert sur les genoux ; de temps en temps, on tourne la page. */
  lire: {
    id: 'lire',
    duree: 9,
    boucle: true,
    fondu: 1,
    corps: 'entier',
    assis: true,
    porteuse: 'g',
    saisie: aCote(-1),
    cles: [
      assis(0, 7, [22, -5, 0], { mains: { d: main([0.1, 0.02, -0.03], [-0.4, 0.2, 0.9], [-0.7, 0.3, -0.4]) }, tenu: { p: [0, 0.42, 0.24], angles: [-34, 0, 0] } }),
      assis(4.5, 8, [23, 6, 0], { mains: { d: main([0.1, 0.02, -0.03], [-0.4, 0.2, 0.9], [-0.7, 0.3, -0.4]) }, tenu: { p: [0, 0.42, 0.24], angles: [-34, 0, 0] } }),
      assis(6.2, 8, [22, 5, 0], { mains: { d: main([0.09, 0.07, 0.03], [-0.6, 0.1, 0.7], [-0.3, -0.9, -0.2]) }, tenu: { p: [0, 0.42, 0.24], angles: [-34, 0, 0] } }),
      assis(7.2, 8, [22, -2, 0], { mains: { d: main([-0.03, 0.09, 0.03], [-0.7, 0.1, 0.6], [-0.2, -0.95, -0.1]) }, tenu: { p: [0, 0.42, 0.24], angles: [-34, 0, 0] } }),
    ],
  },
  /** Debout, les mains dans le dos, à regarder dehors. */
  regarder_dehors: {
    id: 'regarder_dehors',
    duree: 11,
    boucle: true,
    fondu: 1,
    corps: 'entier',
    cles: [
      debout(0, [0, 0, 0], -2, [-2, 12, 0], { mains: DOS }),
      debout(4, [0.02, 0, 0], -1, [2, -10, 3], { mains: DOS }),
      debout(7, [0.02, 0, 0], -3, [-6, -4, 0], { mains: DOS }),
    ],
  },
  /** Les deux mains autour de la lanterne de la table : on l'allume une fois. */
  allumer: {
    id: 'allumer',
    duree: 6,
    boucle: false,
    fondu: 0.9,
    corps: 'entier',
    cles: [
      debout(0, [0, -0.02, 0], 8, [12, 0, 0], { mains: { g: main([-0.14, 0.6, 0.26], [0.2, 0.1, 1], [1, 0, 0]), d: main([0.14, 0.6, 0.26], [-0.2, 0.1, 1], [-1, 0, 0]) } }),
      debout(1.6, [0, -0.07, 0.02], 24, [10, 0, 0], { mains: { g: main([-0.09, 0.54, 0.5], [0.25, 0.3, 1], [1, 0, -0.2]), d: main([0.05, 0.6, 0.49], [-0.3, -0.3, 1], [-0.7, -0.7, 0]) } }),
      debout(3.4, [0, -0.07, 0.02], 25, [10, 0, 0], { mains: { g: main([-0.09, 0.54, 0.5], [0.25, 0.3, 1], [1, 0, -0.2]), d: main([0.04, 0.58, 0.5], [-0.3, -0.3, 1], [-0.7, -0.7, 0]) } }),
      debout(5, [0, -0.02, 0], 10, [14, 0, 0], { mains: { g: main([-0.17, 0.56, 0.32], [0.2, 0.2, 1], [1, 0, 0]), d: main([0.17, 0.58, 0.32], [-0.2, 0.2, 1], [-1, 0, 0]) } }),
    ],
  },
  /** Assis, les mains sur les genoux, à regarder les autres. */
  veiller: {
    id: 'veiller',
    duree: 10,
    boucle: true,
    fondu: 1,
    corps: 'entier',
    assis: true,
    cles: [
      assis(0, 9, [4, 14, 0], { mains: { g: genou(-1), d: genou(1) } }),
      assis(3.5, 11, [8, -12, 2], { mains: { g: genou(-1), d: genou(1) } }),
      assis(6.5, 10, [10, 2, -2], { mains: { g: genou(-1), d: genou(1, 0.375) } }),
    ],
  },
  /** Couché sur le dos, la tête à l'opposé du cap ; origine sur le matelas, sous le bassin. */
  dormir: {
    id: 'dormir',
    duree: 5,
    boucle: true,
    fondu: 1.4,
    corps: 'entier',
    dort: true,
    assis: true,
    cles: [0, 1].map((k): Cle => ({
      t: k * 2.4,
      bassin: [0, -0.375, 0],
      os: { pelvis: [-90, 0, 0], spine_01: [k * 1.6, 0, 0], spine_02: [2 + k * 1.6, 0, 0], neck_01: [6, 0, 0], Head: [8, 16, 0] },
      pieds: { g: [-0.075, 0.075, 0.385], d: [0.075, 0.075, 0.385] },
      mains: { g: main([-0.05, 0.185 + k * 0.008, -0.14], [0.9, -0.1, 0.3], [0, -1, 0]), d: main([0.05, 0.2 + k * 0.008, -0.17], [-0.9, -0.1, 0.3], [0, -1, 0]) },
    })),
  },
  /** La paume sur la porte qu'on pousse, en marchant. */
  pousser: {
    id: 'pousser',
    duree: 1,
    boucle: false,
    fondu: 0.35,
    corps: 'bras',
    cles: [{ t: 0, mains: { d: main([0.1, 0.72, 0.36], [0, 0.7, 0.7], [0, -0.6, 0.8]) }, doigts: { d: 0.1 } }],
  },
  /** La main ouverte vers le siège que l'on offre. */
  offrir: {
    id: 'offrir',
    duree: 3,
    boucle: true,
    fondu: 0.5,
    corps: 'bras',
    cles: [
      { t: 0, os: { Head: [2, 0, 4] }, mains: { d: main([0.17, 0.56, 0.37], [0.1, 0.1, 1], [-0.25, 1, 0]) }, doigts: { d: 0.05 } },
      { t: 1.4, os: { Head: [8, 0, 4] }, mains: { d: main([0.2, 0.52, 0.39], [0.15, 0, 1], [-0.25, 1, 0]) }, doigts: { d: 0.05 } },
    ],
  },
  /** L'index levé, qui va et vient. */
  gronder: {
    id: 'gronder',
    duree: 0.8,
    boucle: true,
    fondu: 0.35,
    corps: 'bras',
    cles: [
      { t: 0, os: { Head: [6, -6, 0] }, mains: { g: main([-0.2, 0.5, 0.02], [0.4, -0.7, 0.5], [1, 0, 0]), d: main([0.14, 0.8, 0.3], [-0.12, 1, 0.15], [-0.3, 0, 1]) }, doigts: { d: 0.55 } },
      { t: 0.4, os: { Head: [6, 6, 0] }, mains: { g: main([-0.2, 0.5, 0.02], [0.4, -0.7, 0.5], [1, 0, 0]), d: main([0.22, 0.79, 0.3], [0.28, 1, 0.15], [-0.3, 0, 1]) }, doigts: { d: 0.55 } },
    ],
  },
}; // prettier-ignore
