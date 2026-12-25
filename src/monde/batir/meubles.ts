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
