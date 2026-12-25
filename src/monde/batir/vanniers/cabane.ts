/**
 * La Cabane de Rotin (os8, EVO-17b) : une pièce de cartes, une trappe, un grenier. Deux bols sur la
 * table ; le bleu est celui de Vime, et son lit est fait là-haut. Sur la grande carte, un point rouge.
 */
import type { Element, Plan, XYZ, XZ } from '../types';
import { autour, contre, disque, echelle, fenetre, meuble, objet, tablee } from './kit';

const R = 3.5;
const Y = 2.3;
const monter = echelle(1.7, -98, 0.02, Y);

/** Point d'une carte : `u` le long du mur, `v` vers le haut, `d` devant. */
const sur = (r: number, a: number, u: number, v: number, d: number): XYZ => {
  const [x, z] = autour(r - d, a);
  const [tx, tz] = autour(1, a + 90);
  return [x + tx * u, v, z + tz * u];
};
/** Une feuille punaisée : deux traits d'encre, un clou de cuivre. */
function feuille(i: number, a: number, v: number, l: number, h: number): Element[] {
  const r = Math.sqrt((R - 0.09) ** 2 - (l / 2) ** 2) - 0.02 - (i % 3) * 0.012;
  const trait = (k: number, u0: number, v0: number, u1: number, v1: number): Element => ({ genre: 'tige', nom: `carte-${i}-trait-${k}`, a: sur(r, a, u0 * l, v + v0 * h, 0.012), b: sur(r, a, u1 * l, v + v1 * h, 0.012), r: 0.006, matiere: k ? 'indigo' : 'suie' }); // prettier-ignore
  return [
    { genre: 'bloc', nom: `carte-${i}`, p: sur(r, a, 0, v, 0), t: [0.012, h, l], cap: a, matiere: 'toile_ecrue' }, // prettier-ignore
    trait(0, -0.4, 0.2 + (i % 4) * 0.12, 0.38, 0.75 - (i % 3) * 0.15),
    trait(1, -0.3 + (i % 5) * 0.1, 0.15, 0.1, 0.85),
    { genre: 'tige', nom: `carte-${i}-clou`, a: sur(r, a, 0, v + h - 0.04, 0), b: sur(r, a, 0, v + h - 0.04, 0.025), r: 0.014, matiere: 'cuivre' }, // prettier-ignore
  ];
}
const FEUILLES: readonly (readonly [number, number, number, number])[] = [
  [36, 0.7, 0.6, 0.45], [36, 1.25, 0.5, 0.65], [50, 0.95, 0.45, 0.7], [62, 0.55, 0.55, 0.4], [62, 1.1, 0.6, 0.75],
  [140, 0.8, 0.5, 0.6], [142, 1.5, 0.55, 0.45], [-140, 0.75, 0.5, 0.65], [-138, 1.45, 0.6, 0.45], [-52, 1.1, 0.5, 0.6], [-40, 0.8, 0.45, 0.45], [-40, 1.4, 0.55, 0.5],
]; // prettier-ignore

/** La grande carte : la Veilleuse, les orbites, les mondes, les cordes du ciel ; et un point rouge. */
const A = 180;
const rG = R - 0.36;
const g = (u: number, v: number, d: number): XYZ => sur(rG, A, u, 1.35 + v, d);
const cercle = (n: number, r: number): Element[] =>
  Array.from({ length: 14 }, (_, i): Element => {
    const p = (k: number): XYZ => g(r * Math.cos((k * Math.PI) / 7), 0.62 * r * Math.sin((k * Math.PI) / 7), 0.03); // prettier-ignore
    return {
      genre: 'tige',
      nom: `orbite-${n}-${i}`,
      a: p(i),
      b: p(i + 1),
      r: 0.005,
      matiere: 'suie',
    };
  });
const monde = (nom: string, r: number, a: number, taille: number, matiere: 'indigo' | 'toile_ocre' | 'mousse' | 'rouge' | 'resine'): Element => {
  const [u, v] = [r * Math.cos(a), 0.62 * r * Math.sin(a)];
  return { genre: 'tige', nom, a: g(u, v, 0.03), b: g(u, v, 0.04), r: taille, matiere };
}; // prettier-ignore
const [VU, VV] = [0.72 * Math.cos(0.75), 0.62 * 0.72 * Math.sin(0.75)];
const CARTE: Element[] = [
  { genre: 'bloc', nom: 'grande-carte', p: g(0, -0.6, 0), t: [0.03, 1.2, 1.9], cap: A, matiere: 'toile_ecrue' }, // prettier-ignore
  ...cercle(1, 0.27),
  ...cercle(2, 0.5),
  ...cercle(3, 0.72),
  monde('veilleuse', 0, 0, 0.055, 'resine'),
  monde('carte-osier', 0.27, 2.6, 0.035, 'mousse'),
  monde('carte-soufflet', 0.5, 4.2, 0.04, 'toile_ocre'),
  monde('carte-reflux', 0.5, 1.2, 0.035, 'indigo'),
  monde('carte-ourlet', 0.72, 3.4, 0.045, 'indigo'),
  // Vime : un point rouge, entouré, sans légende
  monde('vime', 0.72, 0.75, 0.034, 'rouge'),
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Element => {
    const p = (k: number): XYZ => g(VU + 0.1 * Math.cos((k * Math.PI) / 4), VV + 0.1 * Math.sin((k * Math.PI) / 4), 0.035); // prettier-ignore
    return { genre: 'tige', nom: `entour-${i}`, a: p(i), b: p(i + 1), r: 0.01, matiere: 'rouge' };
  }),
];
/** Volet de la trappe, relevé contre l'échelle du grenier. */
const VOLET: XZ = autour(2.72, -98);

export const CABANE_ROTIN: Plan = {
  id: 'cabane-de-rotin',
  nom: 'La Cabane de Rotin',
  famille: 'vannier',
  pieces: [
    { id: 'cartes', nom: 'La pièce aux cartes', contour: disque(R), y0: -0.1, y1: Y - 0.06 },
    { id: 'grenier', nom: 'Le grenier', contour: disque(R), y0: Y - 0.06, y1: 6 },
  ],
  elements: [
    { genre: 'plancher', nom: 'sol', contour: disque(R), y: 0.02, e: 0.3 },
    {
      genre: 'murCourbe', nom: 'mur', c: [0, 0], r: R, a0: -200, a1: 160, y: 0, h: Y + 0.85,
      ouvertures: [
        { nom: 'entree', a: 0, bas: 0, l: 1.05, h: 1.6, forme: 'arche', porte: { genre: 'battante', vers: 1, cote: -1 } },
        fenetre('fenetre-lanterne', 22, 0.85, 0.7),
        fenetre('fenetre-lit', 105, 0.95, 0.6),
        fenetre('lucarne', 0, Y + 0.15, 0.6),
        fenetre('lucarne-vime', -182, Y + 0.15, 0.6),
      ],
    }, // prettier-ignore
    { genre: 'plancher', nom: 'grenier', contour: disque(R), y: Y, trous: [monter.trou] },
    { genre: 'toit', nom: 'toit', forme: 'cone', c: [0, 0], r: 4.2, y: Y + 0.85 - (2.8 * 0.7) / 4.2, h: 2.8 }, // prettier-ignore
    monter.e,
    { genre: 'bloc', nom: 'trappe', p: [VOLET[0], Y, VOLET[1]], t: [0.05, 0.62, 0.8], cap: -98, matiere: 'bois' }, // prettier-ignore
    // Les cartes
    ...CARTE,
    ...FEUILLES.flatMap(([a, v, l, h], i) => feuille(i, a, v, l, h)),
    // Deux couverts : le bol bleu attend Vime
    ...tablee('table', 0.05, 0.02, 0.55, [40, 215]),
    meuble('bol-rotin', 'bol', [0.28, 0.51, 0.74]),
    meuble('bol-vime', 'bol_bleu', [-0.2, 0.51, 0.35]),
    { genre: 'tige', nom: 'compas-a', a: [0.1, 0.52, 0.45], b: [0.16, 0.72, 0.5], r: 0.008, matiere: 'cuivre' }, // prettier-ignore
    { genre: 'tige', nom: 'compas-b', a: [0.24, 0.52, 0.5], b: [0.16, 0.72, 0.5], r: 0.008, matiere: 'cuivre' }, // prettier-ignore
    contre('lit-rotin', 'lit', R, 105, 0.02),
    contre('fourneau', 'fourneau', R, -68, 0.02),
    contre('coffre-cartes', 'coffre', R, -122, 0.02),
    meuble('lanterne-fenetre', 'lanterne', [2.75, 1.75, 1.1]),
    { genre: 'tige', nom: 'corde-fenetre', a: [2.75, 1.75, 1.1], b: [2.75, 2.2, 1.1], r: 0.01, matiere: 'corde' }, // prettier-ignore
    meuble('lanterne-table', 'lanterne', [0, 2.18, 0]),
    meuble('lanterne-carte', 'lanterne', [-2.1, 2.18, -0.6]),
    // Le grenier : le lit de Vime, fait ; ses carnets ; la longue-vue de Rotin
    contre('lit-vime', 'petit_lit', R, 165, Y),
    objet('carnets', [-1.9, Y, 1.75], 30),
    objet('coussins', [-0.5, Y, 1.9], 0, 0.8),
    objet('malle_osier', [-2.3, Y, -0.7], 10),
    { genre: 'tige', nom: 'longue-vue', a: [1.6, Y + 0.62, 0.05], b: [2.4, Y + 0.78, 0], r: 0.045, matiere: 'cuivre' }, // prettier-ignore
    { genre: 'tige', nom: 'longue-vue-bague', a: [2.4, Y + 0.78, 0], b: [2.5, Y + 0.8, 0], r: 0.065, matiere: 'cuivre' }, // prettier-ignore
    ...[80, 200, 320].map((a, i): Element => {
      const [dx, dz] = autour(0.24, a);
      return { genre: 'tige', nom: `trepied-${i}`, a: [2 + dx, Y, dz], b: [2, Y + 0.68, 0.02], r: 0.018 };
    }), // prettier-ignore
    { genre: 'tige', nom: 'poincon', a: [0, 5.2, 0], b: [0, 4.4, 0], r: 0.03 },
    meuble('lanterne-grenier', 'lanterne', [0, 4.4, 0]),
    // Devant : la latte pourrie, et un banc pour attendre
    {
      genre: 'bloc',
      nom: 'latte-a',
      p: [4.15, -0.03, 0.42],
      t: [0.75, 0.05, 0.26],
      matiere: 'bois',
    },
    {
      genre: 'bloc',
      nom: 'latte-b',
      p: [4.15, -0.03, -0.42],
      t: [0.75, 0.05, 0.26],
      matiere: 'bois',
    },
    { genre: 'bloc', nom: 'latte-pourrie', p: [4.15, -0.045, 0], t: [0.7, 0.05, 0.24], cap: 7, matiere: 'mousse' }, // prettier-ignore
    meuble('banc', 'banc', [...pt(4.0, 42)], 42),
  ],
  secrets: [{ lieu: 'os8', p: [-1.35, 0.02, -0.75], cap: 25 }],
  noeuds: [
    { id: 'cartes', p: [1.4, 0.02, -0.55] },
    { id: 'grande-carte', p: [-1.15, 0.02, -0.75] },
    { id: 'tour-echelle', p: [0.5, 0.02, -2.3] },
    { id: 'pied-echelle', p: monter.pied },
    { id: 'grenier', p: monter.haut },
    { id: 'milieu-grenier', p: [0, Y, 0.2] },
  ],
  passages: [
    { de: 'entree.ar', vers: 'cartes' },
    { de: 'cartes', vers: 'grande-carte' },
    { de: 'cartes', vers: 'tour-echelle' },
    { de: 'tour-echelle', vers: 'pied-echelle' },
    { de: 'pied-echelle', vers: 'grenier', saut: true },
    { de: 'grenier', vers: 'milieu-grenier' },
  ],
};

function pt(r: number, a: number): XYZ {
  const [x, z] = autour(r, a);
  return [x, 0, z];
}
