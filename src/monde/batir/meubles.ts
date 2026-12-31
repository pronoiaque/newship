/**
 * Catalogue de meubles (EVO-17) : chacun est une poignée de formes, touchées comme elles sont vues.
 * Repère du meuble : +x devant lui, y vers le haut, base à 0. Il dit aussi où l'on s'en sert.
 */
import { qIdentite } from '../../physics/quat';
import { v3 } from '../../physics/vec3';
import type { Forme3 } from './prims';
import type { GenrePlace, Matiere, XYZ } from './types';

export type FormeMeuble = Forme3 & { matiere: Matiere };

export interface Meuble {
  formes: readonly FormeMeuble[];
  /** Où l'on se tient pour s'en servir ; `cap` relatif au meuble (degrés). */
  places?: readonly { genre: GenrePlace; p: XYZ; cap: number }[];
}

/** Boîte posée : centre au sol (x, z), bas `y`, taille. */
const boite = (m: Matiere, x: number, y: number, z: number, t: XYZ, arrondi = 0): FormeMeuble => ({
  forme: 'bloc',
  c: v3(x, y + t[1] / 2, z),
  demi: v3(t[0] / 2, t[1] / 2, t[2] / 2),
  q: qIdentite(),
  arrondi,
  matiere: m,
});
const tige = (m: Matiere, a: XYZ, b: XYZ, r: number): FormeMeuble => ({
  forme: 'tige',
  a: v3(...a),
  b: v3(...b),
  r,
  matiere: m,
});
/** Pièce tournée creuse, d'épaisseur `e`. */
const tourne = (m: Matiere, x: number, z: number, profil: [number, number][], e = 0.03): FormeMeuble => ({ forme: 'tour', cx: x, cz: z, profil, e, matiere: m }); // prettier-ignore
const pieds = (m: Matiere, x: number, z: number, h: number, r = 0.025): FormeMeuble[] =>
  [-1, 1].flatMap((i) => [-1, 1].map((j) => tige(m, [i * x, r, j * z], [i * x * 0.9, h, j * z * 0.9], r))); // prettier-ignore

export const MEUBLES: Readonly<Record<string, Meuble>> = {
  // ---- Vanniers : à la taille d'un corps de 1,2 m ----
  table_ronde: {
    formes: [
      tourne('bois_clair', 0, 0, [[0, 0.46], [0.48, 0.46]], 0.05), // prettier-ignore
      tourne('osier', 0, 0, [[0.22, 0.02], [0.13, 0.22], [0.2, 0.43]]), // prettier-ignore
    ],
  },
  tabouret: {
    formes: [
      tourne('osier', 0, 0, [[0.16, 0.02], [0.12, 0.13], [0.16, 0.24]]), // prettier-ignore
      tourne('toile_ocre', 0, 0, [[0, 0.27], [0.14, 0.27]], 0.06), // prettier-ignore
    ],
    places: [{ genre: 'assise', p: [0, 0.3, 0], cap: 0 }],
  },
  banc: {
    formes: [boite('bois_clair', 0, 0.24, 0, [0.3, 0.05, 1.1]), ...pieds('bois', 0.11, 0.46, 0.24)],
    places: [
      { genre: 'assise', p: [0, 0.29, -0.28], cap: 0 },
      { genre: 'assise', p: [0, 0.29, 0.28], cap: 0 },
    ],
  },
  /** Lit-corbeille : la tête est à l'arrière (−x). */
  lit: {
    formes: [
      boite('osier_fonce', 0, 0, 0, [1.35, 0.24, 0.72], 0.06),
      boite('toile_ecrue', 0.02, 0.2, 0, [1.25, 0.12, 0.62], 0.05),
      boite('toile', 0.22, 0.26, 0, [0.84, 0.1, 0.66], 0.045),
      boite('toile_ocre', -0.48, 0.28, 0, [0.24, 0.11, 0.42], 0.05),
      boite('osier', -0.7, 0, 0, [0.07, 0.58, 0.76], 0.03),
    ],
    places: [{ genre: 'lit', p: [0, 0.36, 0], cap: 0 }],
  },
  petit_lit: {
    formes: [
      boite('osier', 0, 0, 0, [0.95, 0.2, 0.54], 0.06),
      boite('toile_ecrue', 0, 0.17, 0, [0.86, 0.1, 0.45], 0.045),
      boite('mousse', 0.14, 0.22, 0, [0.58, 0.09, 0.48], 0.04),
      boite('osier_fonce', -0.48, 0, 0, [0.06, 0.42, 0.57], 0.025),
    ],
    places: [{ genre: 'lit', p: [0, 0.3, 0], cap: 0 }],
  },
  /** Dos au mur, ouverte vers +x. */
  etagere: {
    formes: [
      ...[-0.5, 0.5].map((z) => boite('bois', 0, 0, z, [0.28, 1.25, 0.04])),
      ...[0.06, 0.42, 0.78, 1.14].map((y) => boite('bois_clair', 0, y, 0, [0.28, 0.035, 0.97])),
      boite('osier', -0.13, 0.06, 0, [0.02, 1.1, 0.97]),
    ],
  },
  coffre: {
    formes: [
      boite('osier_fonce', 0, 0, 0, [0.42, 0.34, 0.72], 0.02),
      boite('osier', 0, 0.33, 0, [0.46, 0.08, 0.76], 0.03),
      boite('cuivre', 0.215, 0.2, 0, [0.03, 0.12, 0.09], 0.01),
    ],
  },
  /** Fourneau d'argile, son feu et son conduit. */
  fourneau: {
    formes: [
      boite('argile', 0, 0, 0, [0.56, 0.52, 0.8], 0.06),
      boite('pierre', 0, 0.5, 0, [0.6, 0.05, 0.84], 0.015),
      boite('suie', 0.262, 0.1, 0, [0.04, 0.24, 0.34], 0.015),
      boite('resine', 0.27, 0.12, 0, [0.04, 0.12, 0.24], 0.015),
      tige('cuivre', [-0.14, 0.55, 0.22], [-0.14, 1.95, 0.22], 0.07),
      tourne('cuivre', 0.06, -0.16, [[0.12, 0.57], [0.17, 0.66], [0.15, 0.78]], 0.02), // prettier-ignore
    ],
    places: [{ genre: 'poste', p: [0.68, 0, 0], cap: 180 }],
  },
  /** Établi de vannier : on y travaille debout, côté +x. */
  etabli: {
    formes: [
      boite('bois_clair', 0, 0.5, 0, [0.5, 0.06, 1.3]),
      ...pieds('bois', 0.19, 0.56, 0.5, 0.035),
      boite('bois', -0.23, 0.56, 0, [0.03, 0.4, 1.3]),
      boite('cuivre', -0.05, 0.56, 0.42, [0.14, 0.09, 0.12], 0.02),
      tourne('osier', 0.02, -0.3, [[0.1, 0.57], [0.15, 0.68], [0.17, 0.74]], 0.02), // prettier-ignore
    ],
    places: [{ genre: 'poste', p: [0.6, 0, 0], cap: 180 }],
  },
  /** Petit métier à tresser, et la place de qui tresse. */
  metier: {
    formes: [
      ...[-0.4, 0.4].map((z) => tige('bois', [0, 0.03, z], [-0.08, 1.05, z], 0.03)),
      tige('bois', [-0.08, 1.05, -0.45], [-0.08, 1.05, 0.45], 0.03),
      tige('bois', [0, 0.2, -0.42], [0, 0.2, 0.42], 0.03),
      boite('toile_ocre', -0.02, 0.22, 0, [0.03, 0.44, 0.7]),
      boite('toile_ecrue', -0.055, 0.66, 0, [0.02, 0.38, 0.7]),
    ],
    places: [{ genre: 'poste', p: [0.55, 0, 0], cap: 180 }],
  },
  jarre: { formes: [tourne('argile', 0, 0, [[0.12, 0.02], [0.2, 0.18], [0.21, 0.32], [0.12, 0.47], [0.14, 0.53]])] }, // prettier-ignore
  panier: { formes: [tourne('osier', 0, 0, [[0, 0.03], [0.18, 0.03], [0.24, 0.3]])] }, // prettier-ignore
  /** Lanterne à résine, pendue au point donné. */
  lanterne: {
    formes: [
      tige('corde', [0, -0.02, 0], [0, -0.2, 0], 0.012),
      tourne('resine', 0, 0, [[0.03, -0.36], [0.08, -0.29], [0.04, -0.22]], 0.02), // prettier-ignore
      tourne('cuivre', 0, 0, [[0.02, -0.18], [0.1, -0.22]], 0.02), // prettier-ignore
    ],
  },
  tapis: { formes: [tourne('toile_ocre', 0, 0, [[0, 0.006], [0.8, 0.006]], 0.012), tourne('toile', 0, 0, [[0.62, 0.009], [0.72, 0.009]], 0.014)] }, // prettier-ignore

  // Demeures des Vanniers (EVO-17b)
  /** Forge à cuivre : le feu devant, la hotte au-dessus. */
  forge: {
    formes: [
      boite('pierre', 0, 0, 0, [0.9, 0.5, 1.2], 0.05),
      boite('argile', -0.2, 0.5, 0, [0.5, 0.34, 1.1], 0.05),
      boite('resine', 0.16, 0.49, 0, [0.4, 0.05, 0.6], 0.02),
      tourne('cuivre', -0.05, 0, [[0.62, 1.42], [0.4, 1.68], [0.14, 1.95]], 0.03), // prettier-ignore
      tige('cuivre', [-0.05, 1.9, 0], [-0.05, 4.7, 0], 0.13),
    ],
    places: [{ genre: 'poste', p: [0.85, 0, 0], cap: 180 }],
  },
  /** Tuyère de rechange de la Nasse, posée sur sa gueule. */
  tuyere: {
    formes: [
      tourne('cuivre', 0, 0, [[0.36, 0.02], [0.26, 0.2], [0.13, 0.48], [0.13, 0.56], [0.19, 0.72]], 0.03), // prettier-ignore
      tourne('suie', 0, 0, [[0.38, 0.02], [0.37, 0.06]], 0.04), // prettier-ignore
    ],
  },
  /** Pot de résine, plein et tiède. */
  pot_resine: {
    formes: [
      tourne('argile', 0, 0, [[0.1, 0.02], [0.21, 0.16], [0.21, 0.36], [0.17, 0.42]]), // prettier-ignore
      tourne('resine', 0, 0, [[0, 0.37], [0.15, 0.37]], 0.03), // prettier-ignore
    ],
  },
  /** Cuve du teinturier : son bain se choisit par la couleur. */
  cuve_rouge: { formes: [tourne('bois', 0, 0, [[0.3, 0.02], [0.36, 0.5]], 0.05), tourne('rouge', 0, 0, [[0, 0.4], [0.31, 0.4]], 0.03)] }, // prettier-ignore
  cuve_indigo: { formes: [tourne('bois', 0, 0, [[0.3, 0.02], [0.36, 0.5]], 0.05), tourne('indigo', 0, 0, [[0, 0.4], [0.31, 0.4]], 0.03)] }, // prettier-ignore
  bol: { formes: [tourne('argile', 0, 0, [[0.03, 0.01], [0.075, 0.04], [0.09, 0.08]], 0.015)] }, // prettier-ignore
  bol_bleu: { formes: [tourne('indigo', 0, 0, [[0.03, 0.01], [0.075, 0.04], [0.09, 0.08]], 0.015)] }, // prettier-ignore
  /** Vitrine du Musée bas : un socle, une cage de cuivre, un pupitre pour l'étiquette. */
  vitrine: {
    formes: [
      boite('osier_fonce', 0, 0, 0, [0.46, 0.56, 0.66], 0.03),
      boite('bois_clair', 0, 0.55, 0, [0.5, 0.04, 0.7]),
      ...[-0.22, 0.22].flatMap((x) => [-0.32, 0.32].map((z) => tige('cuivre', [x, 0.59, z], [x, 0.95, z], 0.012))),
      ...[-0.22, 0.22].map((x) => tige('cuivre', [x, 0.95, -0.32], [x, 0.95, 0.32], 0.012)),
      ...[-0.32, 0.32].map((z) => tige('cuivre', [-0.22, 0.95, z], [0.22, 0.95, z], 0.012)),
      boite('toile_ecrue', 0.25, 0.27, 0, [0.02, 0.24, 0.36]),
    ],
    places: [{ genre: 'poste', p: [0.75, 0, 0], cap: 180 }],
  }, // prettier-ignore

  // Maisons-paniers (EVO-18e) : une seule pièce ronde, où le lit sert aussi de banc.
  /** Lit étroit le long du mur : son long bord regarde la pièce, on s'y assied à deux. */
  couchette: {
    formes: [
      boite('osier', 0, 0, 0, [0.56, 0.22, 1.25], 0.05),
      boite('toile_ecrue', 0, 0.18, 0, [0.52, 0.1, 1.2], 0.04),
      boite('toile', 0.01, 0.21, -0.18, [0.55, 0.09, 0.8], 0.04),
      boite('toile_ocre', -0.02, 0.25, 0.45, [0.36, 0.1, 0.22], 0.045),
    ],
    places: [
      // Couché côté mur : ce qui est posé au bord y reste.
      { genre: 'lit', p: [-0.08, 0.3, 0.02], cap: -90 },
      { genre: 'assise', p: [0.16, 0.3, -0.33], cap: 0 },
      { genre: 'assise', p: [0.16, 0.3, 0.33], cap: 0 },
    ],
  },
  /** Grand lit : deux y dorment côte à côte, en travers. */
  grand_lit: {
    formes: [
      boite('osier_fonce', 0, 0, 0, [0.95, 0.22, 1.3], 0.06),
      boite('toile_ecrue', 0, 0.18, 0, [0.9, 0.1, 1.25], 0.04),
      boite('toile_ocre', 0.01, 0.21, 0.18, [0.94, 0.09, 0.82], 0.04),
      ...[-0.23, 0.23].map((x) => boite('toile', x, 0.25, -0.47, [0.34, 0.1, 0.22], 0.045)),
    ],
    places: [
      { genre: 'lit', p: [0.23, 0.3, -0.02], cap: 90 },
      { genre: 'lit', p: [-0.23, 0.3, -0.02], cap: 90 },
    ],
  },
  gueridon: {
    formes: [
      tourne('bois_clair', 0, 0, [[0, 0.4], [0.26, 0.4]], 0.04), // prettier-ignore
      tourne('osier', 0, 0, [[0.16, 0.02], [0.08, 0.18], [0.14, 0.38]]), // prettier-ignore
      // Pied de la lanterne ; son globe, qui s'allume le soir, est dessiné par `src/rendu/foyers.ts`.
      tourne('cuivre', 0, 0, [[0.07, 0.44], [0.06, 0.47], [0.04, 0.5]], 0.01), // prettier-ignore
    ],
  },
  /** Brasero d'argile et sa marmite, assez bas pour la cuisine d'un Vannier. */
  brasero: {
    formes: [
      tourne('argile', 0, 0, [[0.11, 0.02], [0.17, 0.12], [0.18, 0.3]], 0.04), // prettier-ignore
      tourne('resine', 0, 0, [[0, 0.25], [0.14, 0.25]], 0.03), // prettier-ignore
      tourne('cuivre', 0, 0, [[0, 0.34], [0.1, 0.35], [0.14, 0.43], [0.13, 0.5]], 0.02), // prettier-ignore
      tourne('toile_ocre', 0, 0, [[0, 0.46], [0.11, 0.46]], 0.02), // prettier-ignore
    ],
    places: [{ genre: 'poste', p: [0.52, 0, 0], cap: 180 }],
  },

  // ---- Tisserands : pour des corps de plus de deux mètres, sans angle vif ----
  siege_haut: {
    formes: [
      tourne('ivoire', 0, 0, [[0.3, 0.05], [0.12, 0.45], [0.3, 0.82]], 0.08), // prettier-ignore
      tourne('nacre', 0, 0, [[0, 0.86], [0.32, 0.86]], 0.1), // prettier-ignore
    ],
    places: [{ genre: 'assise', p: [0, 0.91, 0], cap: 0 }],
  },
  table_haute: {
    formes: [
      tourne('nacre', 0, 0, [[0, 1.18], [0.85, 1.18]], 0.1), // prettier-ignore
      tourne('ivoire', 0, 0, [[0.5, 0.05], [0.14, 0.6], [0.42, 1.14]], 0.09), // prettier-ignore
    ],
  },
  couche: {
    formes: [
      boite('ivoire', 0, 0, 0, [2.5, 0.5, 1], 0.16),
      boite('nacre', 0.05, 0.42, 0, [2.2, 0.2, 0.8], 0.09),
    ],
    places: [{ genre: 'lit', p: [0, 0.62, 0], cap: 0 }],
  },
  pupitre: {
    formes: [
      tige('ivoire', [0, 0.05, 0], [0, 1.15, 0], 0.07),
      tourne('ivoire', 0, 0, [[0, 0.05], [0.32, 0.05]], 0.1), // prettier-ignore
      boite('nacre', 0, 1.15, 0, [0.55, 0.09, 0.85], 0.04),
      boite('fil', 0, 1.225, 0, [0.4, 0.03, 0.6], 0.01),
    ],
    places: [{ genre: 'poste', p: [0.65, 0, 0], cap: 180 }],
  },
  rayonnage: {
    formes: [
      ...[-0.9, 0.9].map((z) => boite('ivoire', 0, 0, z, [0.42, 2.6, 0.12], 0.055)),
      ...[0.1, 0.72, 1.34, 1.96, 2.5].map((y) => boite('nacre', 0, y, 0, [0.4, 0.09, 1.72], 0.04)),
    ],
  },
  lampe_fil: {
    formes: [
      tige('fil', [0, 0.3, 0], [0, 1.9, 0], 0.03),
      tourne('ivoire', 0, 0, [[0.24, 0.05], [0.07, 0.3]], 0.07), // prettier-ignore
      tourne('ivoire', 0, 0, [[0.07, 1.9], [0.16, 2.1]], 0.06), // prettier-ignore
    ],
  },
};
