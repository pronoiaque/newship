import { MELODIE_ARCHIVE, MOTIF_SOUFFLE_RATIOS } from '../../jeu/accords';

/**
 * Partitions de la musique adaptative : des données et des fonctions pures, sans Web Audio. Les
 * partitions sont écrites en do ; `ton` les met à la hauteur de chaque monde, et ré est le centre
 * commun (docs/MUSIQUE-TABLES.md, docs/AMBIANCES-SONORES.md §9). Une cellule revient partout,
 * sol – do – mi, et la mélodie de Claie porte l'énigme de Reflux.
 */
export type Instrument =
  'corde' | 'flute' | 'cloche' | 'nappe' | 'basse' | 'bois' | 'verre' | 'envers' | 'souffle';

export interface Note {
  /** Début et durée, en temps depuis le début de la mesure. */
  t: number;
  d: number;
  /** Hauteur MIDI (60 = do central). */
  midi: number;
  /** Force, de 0 à 1. */
  v: number;
  instrument: Instrument;
}

/** Ce que le jeu dit à la musique ; tout de 0 à 1. */
export interface Humeur {
  /** Du monde autour : le village, une conversation. */
  presence: number;
  /** La fin approche. */
  tension: number;
  /** Heure locale : 0 la nuit, 0,5 à l'aube et au crépuscule, 1 en plein jour. */
  jour: number;
  /** Soufflet : 0 poumon plein, 1 poumon vide. */
  souffle: number;
}

export interface Theme {
  /** Temps par minute, temps par mesure, mesures avant de reprendre. */
  tempo: number;
  temps: number;
  mesures: number;
  /** Demi-tons ajoutés à la partition, écrite en do : +2 donne le ré commun (docs/MUSIQUE-TABLES.md §5). */
  ton: number;
  /** Part de réverbération. */
  espace: number;
  jouer(mesure: number, h: Humeur): Note[];
}

type Phrase = readonly (readonly [t: number, d: number, midi: number])[];
/** Un accord : la basse, puis les voix du milieu, du grave à l'aigu. */
type Accord = readonly number[];

/** Hasard reproductible : la même mesure sonne toujours pareil. */
const hasard = (a: number, b: number): number => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Sous tension, le majeur s'assombrit : mi, la et si baissent d'un demi-ton. */
export const assombrir = (midi: number): number =>
  [4, 9, 11].includes(((midi % 12) + 12) % 12) ? midi - 1 : midi;

/** Le même battement de cœur sous tous les thèmes quand la Veilleuse se boursoufle. */
const battement = (temps: number, tension: number): Note[] =>
  tension < 0.25
    ? []
    : [0, 0.5]
        .map((t, i) => ({
          t,
          d: 0.8,
          midi: 36,
          v: tension * (i ? 0.45 : 0.75),
          instrument: 'basse' as const,
        }))
        .concat(
          temps > 3
            ? [{ t: 2, d: 0.8, midi: 36, v: tension * 0.6, instrument: 'basse' as const }]
            : [],
        );

const finir = (notes: Note[], temps: number, h: Humeur): Note[] => [
  ...(h.tension > 0.5 ? notes.map((n) => ({ ...n, midi: assombrir(n.midi) })) : notes),
  ...battement(temps, h.tension),
];

// ─── La mélodie de Claie ─────────────────────────────────────────────────────

/** Les degrés de l'accord à rebours (`src/jeu/accords.ts`), en do. */
const DEGRES: Readonly<Record<number, number>> = { 1: 72, 2: 74, 5: 79, 6: 81 };
/** Deux mesures de 6/8 des tables musicales : long, bref, tenu ; long, bref, tenu. */
const DUREES_MERE = [2, 1, 3, 2, 1, 3];

type Placee = readonly [t: number, d: number, midi: number];

/**
 * La mélodie du village, sur douze temps. Le joueur l'entend dès le réveil : c'est elle qu'il devra
 * reconnaître, retournée, sur Reflux.
 */
export const MELODIE_MERE: readonly Placee[] = MELODIE_ARCHIVE.map((degre, i) => [
  DUREES_MERE.slice(0, i).reduce((a, b) => a + b, 0),
  DUREES_MERE[i]!,
  DEGRES[degre]!,
]);

/** Lit une phrase de la fin vers le début, comme une bande passée à l'envers. */
export const retourner = (phrase: readonly Placee[], longueur: number): Placee[] =>
  phrase.map(([t, d, midi]): Placee => [longueur - t - d, d, midi]).reverse();

/** Découpe une phrase en mesures. */
const enMesures = (phrase: readonly Placee[], temps: number, mesures: number): Phrase[] =>
  Array.from({ length: mesures }, (_, m) =>
    phrase
      .filter(([t]) => Math.floor(t / temps) === m)
      .map(([t, d, midi]): Placee => [t - m * temps, d, midi]),
  );

// ─── Osier ───────────────────────────────────────────────────────────────────

const DO: Accord = [48, 55, 60, 64, 67];
const LAm: Accord = [45, 52, 60, 64, 67];
const FA: Accord = [41, 53, 57, 60, 65];
const SOL: Accord = [43, 50, 59, 62, 67];
const MIm: Accord = [40, 52, 59, 64, 67];

const MERE_ACCORDS: readonly Accord[] = [DO, FA, SOL, DO];

const OSIER_ACCORDS: readonly Accord[] = [
  ...[DO, LAm, FA, SOL, DO, MIm, FA, SOL],
  ...[DO, LAm, FA, SOL, LAm, FA, SOL, DO],
  ...MERE_ACCORDS,
  ...MERE_ACCORDS,
  ...[DO, LAm, FA, SOL, LAm, FA, SOL, DO],
];

const A1: readonly Phrase[] = [
  [[0, 1, 67], [1, 1, 72], [2, 1, 76]],
  [[0, 1.5, 74], [1.5, 0.5, 72], [2, 1, 69]],
  [[0, 2, 72], [2, 1, 69]],
  [[0, 2.6, 67]],
  [[0, 1, 67], [1, 1, 72], [2, 1, 76]],
  [[0, 2, 79], [2, 1, 76]],
  [[0, 1.5, 76], [1.5, 0.5, 74], [2, 1, 72]],
  [[0, 2.6, 74]],
]; // prettier-ignore
const A2: readonly Phrase[] = [
  A1[0]!,
  A1[1]!,
  [
    [0, 1, 72],
    [1, 1, 74],
    [2, 1, 77],
  ],
  [
    [0, 1, 76],
    [1, 2, 74],
  ],
  [
    [0, 2, 72],
    [2, 1, 76],
  ],
  [
    [0, 1.5, 74],
    [1.5, 0.5, 72],
    [2, 1, 69],
  ],
  [
    [0, 1, 67],
    [1, 1, 69],
    [2, 1, 71],
  ],
  [[0, 2.6, 72]],
];
const MERE_3 = enMesures(MELODIE_MERE, 3, 4);
const B: readonly Phrase[] = [...MERE_3, ...MERE_3];
const OSIER_CHANT = [...A1, ...A2, ...B, ...A2];

/** Deux brins de corde pincée qui se croisent, comme l'osier : l'un monte, l'autre redescend. */
const TRESSE = [
  [1, 3, 2, 4, 3, 2],
  [1, 2, 4, 3, 2, 3],
] as const;

export const OSIER: Theme = {
  tempo: 88,
  temps: 3,
  mesures: 32,
  ton: 2,
  espace: 0.22,
  jouer(mesure, h) {
    const m = mesure % 32;
    const reprise = Math.floor(mesure / 32) % 2;
    // Au réveil, la mélodie du village seule, puis le thème.
    const mere = mesure < 4;
    const a = mere ? MERE_ACCORDS[m]! : OSIER_ACCORDS[m]!;
    const notes: Note[] = [{ t: 0, d: 2.5, midi: a[0]!, v: 0.62, instrument: 'corde' }];
    TRESSE[m % 2]!.forEach((rang, i) => {
      const v = (i % 2 ? 0.26 : 0.34) * (0.85 + 0.3 * hasard(mesure, i));
      const t = i / 2 + 0.02 * hasard(i, mesure);
      if (i) notes.push({ t, d: 1.4, midi: a[rang]!, v, instrument: 'corde' });
    });
    for (const midi of a.slice(1, 4))
      notes.push({ t: 0, d: 3, midi, v: 0.24 + 0.08 * h.presence, instrument: 'nappe' });
    // Le chant : flûte au premier tour, corde au second ; seul au loin, on n'entend que des bribes.
    const section = Math.floor(m / 8);
    const chante = h.presence > 0.3 || m % 8 < 4;
    if (chante)
      for (const [t, d, midi] of mere ? MERE_3[m]! : OSIER_CHANT[m]!) {
        notes.push({ t, d, midi, v: 0.5, instrument: reprise ? 'corde' : 'flute' });
        if (section === 3) notes.push({ t, d, midi: midi - 12, v: 0.2, instrument: 'corde' });
      }
    if (m % 4 === 3) notes.push({ t: 2, d: 3, midi: a[3]! + 24, v: 0.14, instrument: 'cloche' });
    // Le village : un petit bois qui bat le deuxième et le troisième temps.
    if (h.presence > 0.5 && mesure >= 8)
      for (const t of m % 2 ? [1, 2, 2.5] : [1, 2])
        notes.push({ t, d: 0.2, midi: t === 1 ? 72 : 79, v: 0.16, instrument: 'bois' });
    return finir(notes, 3, h);
  },
};

// ─── L'espace ────────────────────────────────────────────────────────────────

const ESPACE_ACCORDS: readonly Accord[] = [
  [33, 52, 55, 60, 71],
  [29, 48, 57, 64, 67],
  [36, 50, 55, 64, 67],
  [40, 47, 55, 62, 67],
  [29, 48, 57, 60, 64],
  [31, 50, 57, 60, 67],
  [33, 52, 55, 60, 64],
  [38, 53, 57, 60, 64],
];

/** Le même motif, une note là où Osier en joue quatre, et beaucoup de silence. */
const ESPACE_CHANT: Readonly<Record<number, Phrase>> = {
  2: [
    [0, 2, 67],
    [2, 2, 72],
  ],
  3: [[0, 4, 76]],
  4: [
    [0, 3, 74],
    [3, 1, 72],
  ],
  5: [[0, 4, 67]],
  8: [
    [0, 2, 67],
    [2, 2, 72],
  ],
  9: [[0, 4, 79]],
  10: [
    [0, 2, 74],
    [2, 2, 72],
  ],
  11: [[0, 4, 74]],
  12: [
    [0, 3, 76],
    [3, 1, 74],
  ],
  13: [[0, 4, 72]],
  14: [[0, 4, 69]],
};

export const ESPACE: Theme = {
  tempo: 50,
  temps: 4,
  mesures: 16,
  ton: 2,
  espace: 0.55,
  jouer(mesure, h) {
    const m = mesure % 16;
    const a = ESPACE_ACCORDS[m >> 1]!;
    const notes: Note[] = [];
    if (m % 2 === 0) {
      notes.push({ t: 0, d: 8, midi: a[0]!, v: 0.32, instrument: 'basse' });
      a.slice(1).forEach((midi, i) =>
        notes.push({ t: i * 0.35, d: 8 - i * 0.35, midi, v: 0.22, instrument: 'nappe' }),
      );
    }
    for (const [t, d, midi] of ESPACE_CHANT[m] ?? []) {
      notes.push({ t, d, midi, v: 0.34, instrument: 'flute' });
      // Un écho de cloche, une octave plus haut, un temps plus tard.
      if (d >= 2) notes.push({ t: t + 1, d: 4, midi: midi + 12, v: 0.13, instrument: 'cloche' });
    }
    // Quelques étoiles dans les silences.
    if (!ESPACE_CHANT[m])
      for (let i = 0; i < 3; i++)
        notes.push({
          t: i * 1.25 + hasard(mesure, i) * 0.5,
          d: 4,
          midi: a[1 + Math.floor(hasard(i, mesure) * 4)]! + 24,
          v: 0.08 + 0.05 * hasard(mesure, i + 9),
          instrument: 'cloche',
        });
    return finir(notes, 4, h);
  },
};

// ─── Lisière ─────────────────────────────────────────────────────────────────

const L_REm: Accord = [38, 50, 57, 62, 65];
const L_SOL: Accord = [43, 50, 59, 62, 67];
const L_FA: Accord = [41, 53, 57, 60, 65];
const L_DO: Accord = [36, 52, 55, 60, 67];
const L_LAm: Accord = [45, 52, 57, 60, 64];

const LISIERE_ACCORDS: readonly Accord[] = [
  ...[L_REm, L_REm, L_SOL, L_REm, L_FA, L_DO, L_LAm, L_LAm],
  ...[L_REm, L_FA, L_SOL, L_DO, L_FA, L_DO, L_SOL, L_REm],
];

/** La cellule d'Osier, passée en mineur : la – ré – fa. */
const LISIERE_CHANT: readonly Phrase[] = [
  [
    [0, 1, 69],
    [1, 1, 74],
    [2, 2, 77],
  ],
  [
    [0, 3, 74],
    [3, 1, 72],
  ],
  [
    [0, 2, 71],
    [2, 2, 74],
  ],
  [[0, 3.6, 69]],
  [
    [0, 1, 69],
    [1, 1, 72],
    [2, 2, 77],
  ],
  [
    [0, 3, 79],
    [3, 1, 76],
  ],
  [
    [0, 2, 76],
    [2, 2, 72],
  ],
  [[0, 3.6, 69]],
  [
    [0, 1, 69],
    [1, 1, 74],
    [2, 2, 77],
  ],
  [
    [0, 2, 81],
    [2, 2, 79],
  ],
  [
    [0, 3, 79],
    [3, 1, 77],
  ],
  [[0, 3.6, 76]],
  [
    [0, 2, 77],
    [2, 1, 76],
    [3, 1, 74],
  ],
  [
    [0, 2, 76],
    [2, 2, 72],
  ],
  [
    [0, 2, 71],
    [2, 1, 72],
    [3, 1, 71],
  ],
  [[0, 3.6, 74]],
];

/** Gouttes de l'aube : elles tombent de l'aigu, jamais tout à fait en mesure. */
const GOUTTES = [
  [0, 4],
  [0.75, 3],
  [1.5, 2],
  [2, 4],
  [2.75, 3],
  [3.5, 1],
] as const;

/** Trois heures, trois musiques sur la même grille : la nuit gelée, l'aube qui goutte, la braise. */
export const LISIERE: Theme = {
  tempo: 63,
  temps: 4,
  mesures: 16,
  ton: -1,
  espace: 0.4,
  jouer(mesure, h) {
    const m = mesure % 16;
    const a = LISIERE_ACCORDS[m]!;
    const notes: Note[] = [];
    const chanter = (instrument: Instrument, v: number, octave: number): void => {
      for (const [t, d, midi] of LISIERE_CHANT[m]!)
        notes.push({ t, d, midi: midi + octave, v, instrument });
    };
    if (h.jour < 0.25) {
      // Nuit : une quinte vide, un verre qui chante une phrase sur deux, le gel qui tinte.
      if (m % 2 === 0)
        for (const midi of [50, 57]) notes.push({ t: 0, d: 8, midi, v: 0.3, instrument: 'nappe' });
      if (m % 8 < 4) chanter('verre', 0.4, 0);
      else
        for (let i = 0; i < 2; i++)
          notes.push({
            t: 2 * i + 1.6 * hasard(mesure, i),
            d: 3,
            midi: a[2 + Math.floor(hasard(i, mesure) * 3)]! + 24,
            v: 0.16,
            instrument: 'cloche',
          });
    } else if (h.jour < 0.75) {
      notes.push({ t: 0, d: 4, midi: a[0]!, v: 0.26, instrument: 'basse' });
      for (const midi of a.slice(1, 4))
        notes.push({ t: 0, d: 4, midi, v: 0.24, instrument: 'nappe' });
      GOUTTES.forEach(([t, rang], i) =>
        notes.push({
          t: t + 0.06 * hasard(mesure, i),
          d: 2,
          midi: a[rang]! + 12,
          v: 0.24 + 0.14 * hasard(i, mesure),
          instrument: 'corde',
        }),
      );
      if (mesure >= 2) chanter('flute', 0.46, 0);
      if (m % 4 === 3) notes.push({ t: 2, d: 4, midi: a[4]! + 24, v: 0.12, instrument: 'cloche' });
    } else {
      // Plein jour : un bourdon qui pèse, le chant descendu d'une octave, tout au ralenti.
      if (m % 2 === 0) {
        notes.push({ t: 0, d: 8, midi: 38, v: 0.34, instrument: 'basse' });
        for (const midi of [50, 57, 62])
          notes.push({ t: 0, d: 8, midi, v: 0.26, instrument: 'nappe' });
      }
      if (m % 8 < 4) chanter('flute', 0.5, -12);
      else notes.push({ t: 1, d: 3, midi: a[3]! + 12, v: 0.22, instrument: 'verre' });
    }
    return finir(notes, 4, h);
  },
};

// ─── Diapason ────────────────────────────────────────────────────────────────

/** Que des notes de do – ré – mi – sol – la : rien ne frotte avec l'accord du Chant. */
const DIAPASON_BASSES = [48, 45, 41, 43, 48, 40, 41, 43];
const DIAPASON_FIGURES = [
  [67, 72, 76],
  [69, 72, 76],
  [67, 69, 74],
  [67, 74, 79],
] as const;

const DIAPASON_CHANT: Readonly<Record<number, Phrase>> = {
  2: [
    [0, 1, 67],
    [1, 1, 72],
    [2, 3, 76],
  ],
  3: [
    [0, 3, 74],
    [3, 2, 72],
  ],
  4: [
    [0, 1, 67],
    [1, 1, 72],
    [2, 3, 79],
  ],
  5: [[0, 5, 76]],
  8: [
    [0, 2, 81],
    [2, 3, 79],
  ],
  9: [
    [0, 2, 76],
    [2, 3, 74],
  ],
  10: [
    [0, 1, 67],
    [1, 1, 72],
    [2, 3, 76],
  ],
  11: [[0, 5, 74]],
  12: [
    [0, 2, 79],
    [2, 1, 76],
    [3, 2, 74],
  ],
  13: [[0, 5, 72]],
};

/**
 * Cinq temps, et des mesures en miroir comme les figures de sable : chaque dessin de cloches se lit
 * dans les deux sens. Une note ne s'arrête jamais, le ré 4 : c'est l'accord de cristal.
 */
export const DIAPASON: Theme = {
  tempo: 76,
  temps: 5,
  mesures: 16,
  ton: 2,
  espace: 0.5,
  jouer(mesure, h) {
    const m = mesure % 16;
    const basse = DIAPASON_BASSES[m >> 1]!;
    const [x, y, z] = DIAPASON_FIGURES[(m >> 1) % 4]!;
    const notes: Note[] = [{ t: 0, d: 5, midi: 60, v: 0.24, instrument: 'verre' }];
    if (m % 2 === 0) {
      notes.push({ t: 0, d: 10, midi: basse, v: 0.24, instrument: 'basse' });
      for (const midi of [55, 60]) notes.push({ t: 0, d: 10, midi, v: 0.2, instrument: 'nappe' });
    }
    [x, y, z, y, x].forEach((midi, t) =>
      notes.push({ t, d: 2.5, midi: midi + 12, v: t === 2 ? 0.26 : 0.18, instrument: 'cloche' }),
    );
    // Le chant, et son reflet une octave plus haut, deux temps après.
    for (const [t, d, midi] of DIAPASON_CHANT[m] ?? []) {
      notes.push({ t, d, midi, v: 0.46, instrument: 'verre' });
      if (t + 2 < 5) notes.push({ t: t + 2, d, midi: midi + 12, v: 0.13, instrument: 'verre' });
    }
    return finir(notes, 5, h);
  },
};

// ─── Soufflet ────────────────────────────────────────────────────────────────

/** Quatre temps du souffle, ramenés à une mesure de six : l'accord de Soufflet, au bon rapport. */
const TOTAL_SOUFFLE = MOTIF_SOUFFLE_RATIOS.reduce((a, b) => a + b, 0);
export const COUPS_SOUFFLE: readonly (readonly [t: number, d: number])[] = MOTIF_SOUFFLE_RATIOS.map(
  (r, i) => [
    (6 * MOTIF_SOUFFLE_RATIOS.slice(0, i).reduce((a, b) => a + b, 0)) / TOTAL_SOUFFLE,
    (6 * r) / TOTAL_SOUFFLE,
  ],
);

const MERE_6 = enMesures(MELODIE_MERE, 6, 2);
const SOUFFLET_ACCORDS: readonly (readonly [Accord, Accord])[] = [
  [DO, FA],
  [SOL, DO],
  [LAm, FA],
  [MIm, SOL],
];

/**
 * Le rythme de la planète, long – bref – long – bref, bat sous la mélodie de Claie. La musique
 * respire avec la brume : poumon plein, elle est basse et serrée ; poumon vide, elle s'ouvre.
 */
export const SOUFFLET: Theme = {
  tempo: 92,
  temps: 6,
  mesures: 16,
  ton: 2,
  espace: 0.32,
  jouer(mesure, h) {
    const m = mesure % 16;
    const accords = SOUFFLET_ACCORDS[m % 4]!;
    const notes: Note[] = [];
    COUPS_SOUFFLE.forEach(([t, d], i) => {
      const long = i % 2 === 0;
      const a = accords[i >> 1]!;
      notes.push({
        t,
        d: d * 0.85,
        midi: long ? 55 : 67,
        v: long ? 0.6 : 0.45,
        instrument: 'souffle',
      });
      notes.push({ t, d: d * 0.7, midi: a[0]!, v: long ? 0.42 : 0.24, instrument: 'basse' });
      notes.push({ t, d: 0.2, midi: long ? 60 : 72, v: long ? 0.3 : 0.22, instrument: 'bois' });
    });
    accords.forEach((a, i) => {
      for (const midi of a.slice(1, 4))
        notes.push({ t: 3 * i, d: 3, midi, v: 0.26 - 0.1 * h.souffle, instrument: 'nappe' });
      // La brume partie, les parois répondent : un arpège de corde monte des gorges.
      if (h.souffle > 0.3)
        for (let k = 0; k < 3; k++)
          notes.push({
            t: 3 * i + 0.5 + k * 0.5,
            d: 1.5,
            midi: a[2 + k]!,
            v: 0.18 + 0.14 * h.souffle,
            instrument: 'corde',
          });
    });
    // Deux mesures de mélodie, deux mesures de souffle seul.
    if (m >= 2 && m % 4 < 2)
      for (const [t, d, midi] of MERE_6[m % 4]!)
        notes.push({
          t,
          d,
          midi: h.souffle > 0.5 ? midi : midi - 12,
          v: 0.5,
          instrument: 'flute',
        });
    // Battement réduit à deux coups : le rythme de Soufflet doit rester lisible.
    return finir(notes, 3, h);
  },
};

// ─── Reflux ──────────────────────────────────────────────────────────────────

/** Accompagnement à l'endroit de la mélodie de Claie : une corde à chaque temps. */
const REFLUX_CORDES: readonly Placee[] = MERE_ACCORDS.flatMap((a, m) =>
  [1, 3, 2].map((rang, i): Placee => [3 * m + i, 1, a[rang]!]),
);
const REFLUX_CHANT = enMesures(retourner(MELODIE_MERE, 12), 3, 4);
const REFLUX_TRAME = enMesures(retourner(REFLUX_CORDES, 12), 3, 4);
const REFLUX_ACCORDS = [...MERE_ACCORDS].reverse();

/**
 * La mélodie de Claie, passée à l'envers : les notes de la fin vers le début, et chaque son enfle
 * puis se coupe net. C'est l'accord à rebours ; rien ne l'annonce, au joueur de le reconnaître.
 */
export const REFLUX: Theme = {
  tempo: 58,
  temps: 3,
  mesures: 24,
  ton: -2,
  espace: 0.5,
  jouer(mesure, h) {
    const m = mesure % 24;
    const a = REFLUX_ACCORDS[m % 4]!;
    const notes: Note[] = [{ t: 0, d: 3, midi: a[0]!, v: 0.36, instrument: 'basse' }];
    for (const midi of a.slice(1, 4))
      notes.push({ t: 0, d: 3, midi, v: 0.22, instrument: 'nappe' });
    for (const [t, d, midi] of REFLUX_TRAME[m % 4]!)
      notes.push({ t, d, midi, v: 0.24, instrument: 'envers' });
    // Quatre mesures de chant, quatre de trame seule.
    if (m % 8 < 4)
      for (const [t, d, midi] of REFLUX_CHANT[m % 4]!) {
        notes.push({ t, d, midi, v: 0.6, instrument: 'envers' });
        if (m >= 8) notes.push({ t, d, midi, v: 0.2, instrument: 'verre' });
      }
    return finir(notes, 3, h);
  },
};

export const THEMES = {
  osier: OSIER,
  espace: ESPACE,
  lisiere: LISIERE,
  diapason: DIAPASON,
  soufflet: SOUFFLET,
  reflux: REFLUX,
} as const;
export type NomTheme = keyof typeof THEMES;
