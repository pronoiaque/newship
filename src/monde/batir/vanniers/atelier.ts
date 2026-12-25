/** L'Atelier de Jonc (os6, EVO-17b) : la forge, l'établi, la résine, et une mezzanine de pièces de Nasse. */
import type { Element, Plan, XYZ } from '../types';
import { autour, contre, corde, disque, fenetre, meuble, objet, tranche } from './kit';

const R = 5;
const Y = 2.4;
const HAUT = 4.4;
/** Bord de la mezzanine, cloison de la réserve. */
const BORD = -0.6;
const CLOISON = -2.7;
const [r0, r1] = [3.7, 4.91];

/** Panneau d'outils contre le mur : chacun dans son contour au charbon. Le marteau manque. */
const P = -24;
const panneau = (u: number, y: number, d: number): XYZ => {
  const [x, z] = autour(R - 0.42 - d, P);
  const [tx, tz] = autour(1, P + 90);
  return [x + tx * u, y, z + tz * u];
};
const OUTILS: Element[] = [
  { genre: 'bloc', nom: 'panneau-outils', p: panneau(0, 1.15, 0), t: [0.03, 0.75, 1.5], cap: P, matiere: 'bois_clair' }, // prettier-ignore
  ...[-0.5, -0.25, 0.25, 0.5].flatMap((u, i): Element[] => [
    { genre: 'bloc', nom: `contour-${i}`, p: panneau(u, 1.27, 0.015), t: [0.012, 0.5, 0.15], cap: P, matiere: 'suie' }, // prettier-ignore
    { genre: 'tige', nom: `manche-${i}`, a: panneau(u, 1.32, 0.04), b: panneau(u, 1.6, 0.04), r: 0.018, matiere: 'bois' }, // prettier-ignore
    { genre: 'bloc', nom: `fer-${i}`, p: panneau(u, 1.6, 0.04), t: [0.03, 0.12, [0.1, 0.05, 0.12, 0.07][i]!], cap: P, matiere: 'cuivre' }, // prettier-ignore
  ]),
  // Le marteau : son contour seulement
  { genre: 'bloc', nom: 'marteau-manche', p: panneau(0, 1.27, 0.015), t: [0.012, 0.36, 0.05], cap: P, matiere: 'suie' }, // prettier-ignore
  { genre: 'bloc', nom: 'marteau-tete', p: panneau(0, 1.63, 0.015), t: [0.012, 0.11, 0.24], cap: P, matiere: 'suie' }, // prettier-ignore
];

export const ATELIER_JONC: Plan = {
  id: 'atelier-de-jonc',
  nom: 'L’Atelier de Jonc',
  famille: 'vannier',
  pieces: [
    { id: 'reserve', nom: 'La réserve de résine', contour: tranche(R, -R, CLOISON), y0: -0.1, y1: Y - 0.06 }, // prettier-ignore
    { id: 'mezzanine', nom: 'La mezzanine', contour: tranche(R, -R, BORD), y0: Y - 0.06, y1: 9 },
    { id: 'atelier', nom: 'L’atelier', contour: disque(R), y0: -0.1, y1: 9 },
  ],
  elements: [
    { genre: 'plancher', nom: 'sol', contour: disque(R), y: 0.02, e: 0.3 },
    {
      genre: 'murCourbe', nom: 'mur', c: [0, 0], r: R, a0: -200, a1: 160, y: 0, h: HAUT,
      ouvertures: [
        { nom: 'entree', a: 0, bas: 0, l: 1.3, h: 1.8, forme: 'arche', porte: { genre: 'battante', vers: 1, cote: -1 } },
        fenetre('fenetre-forge', -90, 1.3, 0.8),
        fenetre('fenetre-reserve', -180, 0.95, 0.6),
        fenetre('lucarne-jour', 24, 2.7, 1.1),
        fenetre('lucarne-mezzanine', -184, 3, 0.7),
        fenetre('lucarne-pieces', -130, 3, 0.7),
      ],
    }, // prettier-ignore
    { genre: 'toit', nom: 'toit', forme: 'cone', c: [0, 0], r: 5.75, y: HAUT - (3 * 0.75) / 5.75, h: 3 }, // prettier-ignore
    {
      genre: 'mur', nom: 'cloison', de: [CLOISON, -corde(R, CLOISON)], a: [CLOISON, corde(R, CLOISON)], y: 0, h: Y - 0.1, e: 0.1, matiere: 'osier_fonce',
      ouvertures: [{ nom: 'porte-reserve', u: 3.2, bas: 0, l: 1, h: 1.6, porte: { genre: 'battante', vers: 1, cote: 1 } }],
    }, // prettier-ignore
    // La mezzanine, l'escalier qui y monte, leurs garde-corps
    { genre: 'plancher', nom: 'mezzanine', contour: tranche(R, -R, BORD), y: Y, trous: [{ forme: 'secteur', c: [0, 0], r0, r1, a0: 80, a1: 118 }] }, // prettier-ignore
    { genre: 'escalier', nom: 'escalier', forme: 'helice', c: [0, 0], r0, r1, a0: 42, a1: 118, y0: 0.02, y1: Y }, // prettier-ignore
    { genre: 'murCourbe', nom: 'garde-escalier', c: [0, 0], r: r0 - 0.05, a0: 99, a1: 115, y: Y, h: 0.55, e: 0.06, matiere: 'osier_fonce' }, // prettier-ignore
    { genre: 'mur', nom: 'garde-mezzanine', de: [BORD + 0.02, -corde(R, BORD) - 0.05], a: [BORD + 0.02, 3.6], y: Y, h: 0.55, e: 0.06, matiere: 'osier_fonce' }, // prettier-ignore
    ...[-3, 0, 3].map((z, i): Element => ({ genre: 'tige', nom: `poteau-${i}`, a: [BORD - 0.12, 0, z], b: [BORD - 0.12, Y - 0.1, z], r: 0.08 })), // prettier-ignore
    // La forge
    contre('forge', 'forge', R, -58, 0.02),
    objet('enclume', [1.05, 0.02, -2.2], 30, 0.9),
    objet('soufflet_forge', [0.85, 0.02, -3.95], 80),
    objet('theiere', [1.9, 0.52, -3.95], 40, 0.8),
    objet('rondins', [0.1, 0.02, -4.3], 95),
    // L'établi et ses outils
    contre('etabli', 'etabli', R, P, 0.02),
    ...OUTILS,
    objet('bocaux_vis', [4.2, 0.58, -2.05], 60),
    objet('tuyau_coude', [3.55, 0.02, 1.95], 200, 0.9),
    // Au milieu, une tuyère ouverte : on travaille dessus
    meuble('tuyere-chantier', 'tuyere', [1.3, 0.02, 1.9]),
    objet('caisson', [0.5, 0.02, 2.4], 20, 0.8),
    // Le tablier brûlé, près de la porte
    { genre: 'bloc', nom: 'tablier', p: [...xy(4.86, 17, 0.75)], t: [0.03, 0.62, 0.36], cap: 17, matiere: 'toile_ocre' }, // prettier-ignore
    { genre: 'bloc', nom: 'brulure', p: [...xy(4.84, 18, 0.85)], t: [0.03, 0.14, 0.1], cap: 17, matiere: 'suie' }, // prettier-ignore
    meuble('lanterne-atelier', 'lanterne', [0.9, 3.6, 0]),
    { genre: 'tige', nom: 'corde-lanterne', a: [0.9, 3.6, 0], b: [0.9, 6.6, 0], r: 0.012, matiere: 'corde' }, // prettier-ignore
    meuble('lanterne-basse', 'lanterne', [-1.6, 2.26, -1]),
    meuble('lanterne-porte', 'lanterne', [5.35, 3.6, 1.3]),
    objet('seau', [5.5, 0, 1.5], 40),
    objet('planches', [5.6, 0, -2.4], 65, 0.9),
    // La réserve de résine
    ...[[-3.35, -3.1], [-3.85, -2.5], [-4.3, -1.8]].map(([x, z], i) => meuble(`resine-${i}`, 'pot_resine', [x!, 0.02, z!])), // prettier-ignore
    contre('etagere-reserve', 'etagere', R, 158, 0.02),
    ...[0.45, 0.81].flatMap((y, i) => {
      const [x, z] = autour(4.55, 158);
      return [-0.25, 0.2].map((d, j) => meuble(`pot-${i}${j}`, 'bol', [x + 0.37 * d, y, z + 0.93 * d]));
    }), // prettier-ignore
    meuble('jarre', 'jarre', [-3.3, 0.02, 3.1]),
    meuble('lanterne-reserve', 'lanterne', [-3.7, 2.26, 0]),
    // La mezzanine : tout ce que la Nasse a perdu
    meuble('tuyere-a', 'tuyere', [-3.9, Y, 1.1]),
    meuble('tuyere-b', 'tuyere', [-4.15, Y, 0.1]),
    objet('hublot', [-3.7, Y, -1.9], 25, 0.75),
    objet('roue_dentee', [-1.4, Y, -3.9], 0, 1),
    objet('bobine_cable', [-2.5, Y, -3.4], 50),
    objet('antenne_plat', [-3.2, Y, 2.3], 200),
    objet('bidons', [-1.3, Y, -2.7], 0, 0.85),
    objet('tuyau_coude', [-4, Y, -1.1], 90, 0.9, 'tuyau-mezzanine'),
    meuble('lanterne-mezzanine', 'lanterne', [-2, 4.6, 0]),
    { genre: 'tige', nom: 'corde-mezzanine', a: [-2, 4.6, 0], b: [-2, 6.1, 0], r: 0.012, matiere: 'corde' }, // prettier-ignore
  ],
  secrets: [{ lieu: 'os6', p: [2.7, 0.02, -0.75], cap: 150 }],
  noeuds: [
    { id: 'atelier', p: [2.6, 0.02, 0.5] },
    { id: 'forge', p: [1.35, 0.02, -1.1] },
    { id: 'sous-mezzanine', p: [-1.65, 0.02, -0.9] },
    { id: 'reserve', p: [-3.6, 0.02, 0.6] },
    { id: 'palier', p: [-2.6, Y, 2.5] },
    { id: 'mezzanine', p: [-2, Y, -1] },
  ],
  passages: [
    { de: 'entree.ar', vers: 'atelier' },
    { de: 'atelier', vers: 'escalier.bas' },
    { de: 'atelier', vers: 'forge' },
    { de: 'forge', vers: 'sous-mezzanine' },
    { de: 'sous-mezzanine', vers: 'porte-reserve.av' },
    { de: 'porte-reserve.ar', vers: 'reserve' },
    { de: 'escalier.haut', vers: 'palier' },
    { de: 'palier', vers: 'mezzanine' },
  ],
};

function xy(r: number, a: number, y: number): XYZ {
  const [x, z] = autour(r, a);
  return [x, y, z];
}
