import type { Cle, Geste, PriseMain, XYZ } from '../gestes/types';

/** Prise de la main droite (`s` = 1) et sa symétrique à gauche. */
const main = (s: 1 | -1, p: XYZ, doigts: XYZ, paume: XYZ): PriseMain => ({
  p: [s * p[0], p[1], p[2]],
  doigts: [s * doigts[0], doigts[1], doigts[2]],
  paume: [s * paume[0], paume[1], paume[2]],
});
const deux = (p: XYZ, doigts: XYZ, paume: XYZ): NonNullable<Cle['mains']> => ({
  g: main(-1, p, doigts, paume),
  d: main(1, p, doigts, paume),
});
const droite = (p: XYZ, doigts: XYZ, paume: XYZ): NonNullable<Cle['mains']> => ({
  d: main(1, p, doigts, paume),
});

/** Assis sur le tabouret, comme la tresseuse ; `dos` et `balance` en degrés. */
const assise = (dos: number, balance: number): Pick<Cle, 'bassin' | 'os' | 'pieds'> => ({
  bassin: [0, -0.175, 0],
  os: { spine_01: [4 + dos, 0, balance], spine_02: [4 + dos, 0, 0] },
  pieds: { g: [-0.13, 0.062, 0.2], d: [0.13, 0.062, 0.2] },
});
const genoux = deux([0.11, 0.385, 0.17], [0, -0.25, 1], [0, -1, -0.2]);

const manger = (t: number, main: XYZ, doigts: XYZ, dos: number): Cle => ({
  t,
  ...assise(dos, 0),
  mains: droite(main, doigts, [-0.6, 0.3, -0.75]),
  doigts: { d: 0.6 },
  tenu: { p: [-0.02, 0.5, 0.2], angles: [-6, 0, 0] },
});

const saut = (t: number, haut: number, plie: number): Cle => ({
  t,
  bassin: [0, haut - plie, 0],
  os: { spine_01: [plie * 90, 0, 0] },
  pieds: { g: [-0.09, 0.062 + haut, 0], d: [0.09, 0.062 + haut, 0] },
});

const geste = (
  g: Omit<Geste, 'boucle' | 'corps' | 'fondu'> & Partial<Geste>,
): readonly [string, Geste] => [g.id, { boucle: true, corps: 'bras', fondu: 0.5, ...g }];

/**
 * Gestes des scènes (EVO-18c). Ceux d'une phrase ou d'une réaction se jouent par-dessus celui de
 * l'étape : ils ne touchent ni aux jambes ni à la tête, qui suit celui qui parle.
 */
export const GESTES_SCENES: Readonly<Record<string, Geste>> = Object.fromEntries([
  // --- Tenus pendant toute l'étape ---
  /** Debout, à l'écoute : l'animation de fond suffit. */
  geste({ id: 'scene_ecouter', duree: 1, cles: [{ t: 0 }] }),
  /** Assis, les mains sur les genoux. */
  geste({
    id: 'scene_assis',
    duree: 6,
    fondu: 1.1,
    corps: 'entier',
    siege: 'tabouret',
    cles: [
      { t: 0, ...assise(0, 0), mains: genoux },
      { t: 2, ...assise(3, 1), mains: genoux },
      { t: 4.4, ...assise(1, -1.5), mains: genoux },
    ],
  }),
  /** Assis, le bol dans la main gauche ; la droite pioche et porte à la bouche. */
  geste({
    id: 'scene_manger',
    duree: 5.2,
    fondu: 1.1,
    corps: 'entier',
    siege: 'tabouret',
    porteuse: 'g',
    saisie: {
      repos: [-0.05, 0, 0.33],
      bassin: [0, -0.175, 0.03],
      os: {
        spine_01: [46, 0, 0],
        spine_02: [36, 0, 0],
        spine_03: [22, 0, 0],
        neck_01: [-20, 0, 0],
      },
    },
    cles: [
      manger(0, [0.07, 0.1, 0], [-0.7, -0.6, 0.3], 3),
      manger(0.8, [0.05, 0.08, 0.01], [-0.7, -0.6, 0.3], 5),
      manger(1.8, [0.06, 0.37, -0.02], [-0.6, 0.6, -0.5], 1),
      manger(2.5, [0.06, 0.37, -0.02], [-0.6, 0.6, -0.5], 1),
      manger(3.6, [0.1, 0.12, 0], [-0.7, -0.5, 0.3], 2),
    ],
  }),
  /** Se balancer en chantant, tous ensemble. */
  geste({
    id: 'scene_chanter',
    duree: 3.2,
    ensemble: true,
    cles: [
      { t: 0, os: { spine_01: [0, 0, 5], spine_02: [-2, 0, 3] } },
      { t: 1.6, os: { spine_01: [0, 0, -5], spine_02: [-2, 0, -3] } },
    ],
  }),
  /** Sautiller sur place, en attendant son tour. */
  geste({
    id: 'scene_sautiller',
    duree: 1.1,
    corps: 'entier',
    cles: [saut(0, 0, 0.02), saut(0.3, 0, 0.07), saut(0.52, 0.11, 0), saut(0.76, 0, 0.06)],
  }),
  /** Tenir à deux mains une glène de corde, le nœud dessus. */
  geste({
    id: 'scene_corde',
    duree: 2.4,
    fondu: 0.6,
    porteuse: 'd',
    saisie: {
      repos: [0, 0, 0.3],
      bassin: [0, -0.27, -0.08],
      os: {
        spine_01: [40, 0, 0],
        spine_02: [34, 0, 0],
        spine_03: [26, 0, 0],
        neck_01: [-25, 0, 0],
      },
    },
    cles: [
      { t: 0, os: { spine_01: [2, 0, 0] }, tenu: { p: [0, 0.54, 0.24], angles: [-14, 0, 0] } },
      { t: 1.2, os: { spine_01: [0, 0, 0] }, tenu: { p: [0, 0.56, 0.25], angles: [-20, 0, 0] } },
    ],
  }),
  /** Porter à deux une perche, au bout du bras droit. Joué par `duo.ts`. */
  geste({
    id: 'scene_perche',
    duree: 2,
    ensemble: true,
    suitLeBuste: true,
    porteuse: 'd',
    saisie: {
      repos: [0.13, 0, 0.2],
      bassin: [0, -0.32, -0.06],
      os: {
        spine_01: [42, 0, 0],
        spine_02: [34, 0, 0],
        spine_03: [26, 0, 0],
        neck_01: [-25, 0, 0],
      },
    },
    cles: [{ t: 0, os: { spine_01: [0, 0, -3] }, tenu: { p: [0.23, 0.42, 0.04] } }],
  }),

  // --- Par-dessus, le temps d'une phrase ---
  geste({
    id: 'scene_discuter',
    duree: 2.6,
    cles: [
      { t: 0, mains: droite([0.18, 0.61, 0.21], [-0.1, 0.25, 0.95], [-0.5, 0.8, -0.2]) },
      { t: 0.8, mains: droite([0.25, 0.68, 0.22], [0.25, 0.4, 0.85], [-0.3, 0.9, -0.3]) },
      { t: 1.7, mains: droite([0.21, 0.64, 0.23], [0, 0.2, 0.98], [-0.6, 0.75, -0.1]) },
    ],
  }),
  geste({
    id: 'scene_large',
    duree: 3.4,
    fondu: 0.6,
    cles: [
      { t: 0, mains: deux([0.16, 0.7, 0.27], [0, 0.5, 0.85], [-1, 0.1, 0]) },
      { t: 1.2, mains: deux([0.42, 0.84, 0.16], [0.65, 0.65, 0.3], [-0.3, 0, 1]) },
      { t: 2.2, mains: deux([0.44, 0.88, 0.14], [0.65, 0.7, 0.2], [-0.3, 0.1, 1]) },
    ],
  }),
  geste({
    id: 'scene_montrer',
    duree: 2.2,
    cles: [
      { t: 0, mains: droite([0.18, 0.78, 0.31], [-0.05, 0.1, 1], [-0.9, -0.2, 0]), doigts: { d: 0.35 } }, // prettier-ignore
      { t: 1.1, mains: droite([0.19, 0.82, 0.31], [-0.05, 0.25, 1], [-0.9, -0.1, 0]), doigts: { d: 0.35 } }, // prettier-ignore
    ],
  }),

  // --- Par-dessus, en réaction ---
  geste({
    id: 'scene_refuser',
    duree: 0.8,
    cles: [
      { t: 0, mains: droite([0.13, 0.77, 0.23], [-0.15, 1, 0.1], [0, -0.1, 1]) },
      { t: 0.4, mains: droite([0.26, 0.77, 0.22], [0.15, 1, 0.1], [0, -0.1, 1]) },
    ],
  }),
  geste({
    id: 'scene_hausser',
    duree: 2,
    fondu: 0.4,
    cles: [
      {
        t: 0,
        os: { clavicle_l: [0, 0, -13], clavicle_r: [0, 0, 13] },
        mains: deux([0.3, 0.62, 0.21], [0.7, 0.15, 0.6], [0, 1, 0]),
      },
    ],
  }),
  geste({
    id: 'scene_rire',
    duree: 0.5,
    cles: [
      { t: 0, os: { spine_03: [2, 0, 0] }, mains: droite([0.05, 0.6, 0.12], [-1, 0.1, 0.1], [0, 0, -1]) }, // prettier-ignore
      { t: 0.25, os: { spine_03: [8, 0, 0] }, mains: droite([0.05, 0.59, 0.12], [-1, 0.1, 0.1], [0, 0, -1]) }, // prettier-ignore
    ],
  }),
  geste({
    id: 'scene_applaudir',
    duree: 0.44,
    cles: [
      { t: 0, mains: deux([0.03, 0.7, 0.22], [0, 0.6, 0.8], [-1, 0, 0]) },
      { t: 0.22, mains: deux([0.1, 0.7, 0.21], [0, 0.6, 0.8], [-1, 0, 0]) },
    ],
  }),
  /** La main levée, pour le joueur. */
  geste({
    id: 'scene_saluer',
    duree: 0.9,
    cles: [
      { t: 0, mains: droite([0.24, 1.02, 0.17], [-0.2, 1, 0], [0, 0, 1]) },
      { t: 0.45, mains: droite([0.34, 0.99, 0.16], [0.3, 1, 0], [0, 0, 1]) },
    ],
  }),
]);
