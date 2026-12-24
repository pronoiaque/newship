/**
 * Partitions de la musique adaptative : des données et des fonctions pures, sans Web Audio. Tout le
 * système partage une cellule, sol – do – mi, prise à l'accord du Chant de Diapason : valse lente
 * sur Osier, étirée quatre fois dans l'espace.
 */
export type Instrument = 'corde' | 'flute' | 'cloche' | 'nappe' | 'basse' | 'bois';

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
}

export interface Theme {
  /** Temps par minute, temps par mesure, mesures avant de reprendre. */
  tempo: number;
  temps: number;
  mesures: number;
  /** Silence après deux tours (s) ; sous tension, on enchaîne. */
  repos_s: number;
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

// ─── Osier ───────────────────────────────────────────────────────────────────

const DO: Accord = [48, 55, 60, 64, 67];
const LAm: Accord = [45, 52, 60, 64, 67];
const FA: Accord = [41, 53, 57, 60, 65];
const SOL: Accord = [43, 50, 59, 62, 67];
const MIm: Accord = [40, 52, 59, 64, 67];
const REm: Accord = [50, 57, 60, 65, 69];

const OSIER_ACCORDS: readonly Accord[] = [
  ...[DO, LAm, FA, SOL, DO, MIm, FA, SOL],
  ...[DO, LAm, FA, SOL, LAm, FA, SOL, DO],
  ...[LAm, MIm, FA, DO, REm, LAm, FA, SOL],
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
const B: readonly Phrase[] = [
  [
    [0, 2, 81],
    [2, 1, 79],
  ],
  [
    [0, 2, 76],
    [2, 1, 79],
  ],
  [
    [0, 1, 81],
    [1, 1, 79],
    [2, 1, 77],
  ],
  [[0, 2.6, 76]],
  [
    [0, 2, 77],
    [2, 1, 76],
  ],
  [
    [0, 2, 72],
    [2, 1, 76],
  ],
  [
    [0, 1, 74],
    [1, 1, 72],
    [2, 1, 69],
  ],
  [[0, 2.6, 71]],
];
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
  repos_s: 40,
  espace: 0.22,
  jouer(mesure, h) {
    const m = mesure % 32;
    const reprise = Math.floor(mesure / 32) % 2;
    const a = OSIER_ACCORDS[m]!;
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
    const chante = mesure >= 4 && (h.presence > 0.3 || m % 8 < 4);
    if (chante)
      for (const [t, d, midi] of OSIER_CHANT[m]!) {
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
  [40, 47, 55, 62, 66 + 1],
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
  repos_s: 25,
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

export const THEMES = { osier: OSIER, espace: ESPACE } as const;
export type NomTheme = keyof typeof THEMES;
