import type { Outil, Prise } from '../gestes/outils';
import type { XYZ } from '../gestes/types';

/** Prise à une main droite sur un manche vertical : poignée centrée en (0, py, 0). */
const poigneeDroite = (py: number, ferme = 0.8): { d: Prise } => ({
  d: { p: [0, py, 0], doigts: [0, 0, 1] as XYZ, paume: [-1, 0, 0] as XYZ, ferme },
});

/** Prise d'une poignée horizontale à droite (ex. anse, soufflet). */
const priseBas = (p: XYZ, ferme = 0.75): { d: Prise } => ({
  d: { p, doigts: [0, -0.2, 0.98] as XYZ, paume: [-1, 0, 0] as XYZ, ferme },
});

/**
 * Outils tenus par les métiers de Claie (EVO-18b). Tous font moins de 0,6 m, reposent à y = 0,
 * et sont très sobres (4 à 8 côtés) pour préserver la fluidité de Claie.
 * Aucune arme ni pièce d'arme : outils d'artisanat, jardinage, cuisine, pêche et observation.
 */
export const OUTILS_METIERS: Readonly<Record<string, Outil>> = {
  /** Marteau de dinandier : manche bois, tête cuivre et suie. */
  marteau: {
    prises: poigneeDroite(0.08, 0.85),
    faire: (e) => {
      e.tige(
        'bois_clair',
        [
          [0, 0, 0],
          [0, 0.31, 0],
        ],
        0.012,
        5,
      );
      e.boite('suie', [0, 0.3, 0], [0.048, 0.052, 0.12]);
      e.boite('cuivre', [0, 0.3, 0.06], [0.052, 0.05, 0.018]);
    },
  },
  /** Longue spatule en bois à bout ambré de résine. */
  spatule: {
    prises: poigneeDroite(0.08, 0.75),
    faire: (e) => {
      e.tige(
        'bois_clair',
        [
          [0, 0, 0],
          [0, 0.38, 0],
        ],
        0.011,
        5,
      );
      e.boite('resine', [0, 0.43, 0], [0.048, 0.11, 0.014], { pince: 0.2 });
    },
  },
  /** Seau d'osier cerclé de cuivre, poignée latérale droite (tenu d'une main ou deux). */
  seau: {
    prises: {
      g: { p: [-0.095, 0.14, 0], doigts: [0.2, -0.7, 0.65], paume: [1, 0, 0], ferme: 0.5 },
      d: { p: [0.095, 0.14, 0], doigts: [-0.2, -0.7, 0.65], paume: [-1, 0, 0], ferme: 0.5 },
    },
    faire: (e) => {
      e.tour('bois_clair', [0, 0, 0], [[0.01, 0.01], [0.075, 0], [0.098, 0.17], [0.088, 0.17], [0.068, 0.025], [0.01, 0.025]], 8); // prettier-ignore
      e.cerceau('cuivre', [0, 0.05, 0], 0.083, 0.008, 'y', 8, 3);
      e.cerceau('cuivre', [0, 0.15, 0], 0.097, 0.008, 'y', 8, 3);
      e.tige('corde', [[-0.092, 0.16, 0], [-0.07, 0.24, 0], [0, 0.26, 0], [0.07, 0.24, 0], [0.092, 0.16, 0]], 0.006, 4); // prettier-ignore
    },
  },
  /** Plantoir de jardin : manche court et fer de cuivre en palette. */
  plantoir: {
    prises: poigneeDroite(0.08, 0.8),
    faire: (e) => {
      e.tige(
        'bois',
        [
          [0, 0, 0],
          [0, 0.22, 0],
        ],
        0.013,
        5,
      );
      e.boite('cuivre', [0, 0.29, 0], [0.065, 0.14, 0.012], { pince: 0.55 });
    },
  },
  /** Balai en éventail d'osier (0,56 m pour rester sous la limite de 0,6 m à l'échelle 1). */
  balai: {
    prises: poigneeDroite(0.1, 0.78),
    faire: (e) => {
      e.tige(
        'bois_clair',
        [
          [0, 0, 0],
          [0, 0.4, 0],
        ],
        0.012,
        5,
      );
      e.boite('osier_fonce', [0, 0.41, 0], [0.06, 0.04, 0.036]);
      e.boite('osier_clair', [0, 0.49, 0], [0.16, 0.13, 0.042], { pince: -0.35 });
    },
  },
  /** Maillet de vannier-charpentier en bois. */
  maillet: {
    prises: poigneeDroite(0.08, 0.85),
    faire: (e) => {
      e.tige(
        'bois_clair',
        [
          [0, 0, 0],
          [0, 0.28, 0],
        ],
        0.012,
        5,
      );
      e.tour('bois', [0, 0.27, -0.055], [[0.01, 0], [0.038, 0], [0.042, 0.055], [0.038, 0.11], [0.01, 0.11]], 7, [0, 0, 1]); // prettier-ignore
    },
  },
  /** Ébauchoir de potier (estèque plate en bois clair). */
  ebauchoir: {
    prises: poigneeDroite(0.07, 0.75),
    faire: (e) => {
      e.tige(
        'bois',
        [
          [0, 0, 0],
          [0, 0.17, 0],
        ],
        0.011,
        5,
      );
      e.boite('bois_clair', [0, 0.22, 0], [0.058, 0.11, 0.01], { pince: 0.35 });
    },
  },
  /** Bâton à fourche et pinces de bois pour étendre la toile. */
  pince_toile: {
    prises: poigneeDroite(0.08, 0.75),
    faire: (e) => {
      e.tige(
        'bois_clair',
        [
          [0, 0, 0],
          [0, 0.28, 0],
        ],
        0.011,
        5,
      );
      e.boite('bois', [-0.018, 0.26, 0], [0.014, 0.09, 0.022]);
      e.boite('bois', [0.018, 0.26, 0], [0.014, 0.09, 0.022]);
      e.boite('toile_ocre', [0, 0.27, 0.015], [0.045, 0.045, 0.01]);
    },
  },
  /** Enfumoir d'apiculteur : cylindre de cuivre, cône et petit soufflet bois. */
  enfumoir: {
    prises: priseBas([0, 0.08, -0.05], 0.8),
    faire: (e) => {
      e.tour('cuivre', [0, 0, 0], [[0.01, 0], [0.052, 0], [0.052, 0.14], [0.022, 0.22], [0.012, 0.24]], 8); // prettier-ignore
      e.boite('bois', [0, 0.08, -0.065], [0.055, 0.11, 0.016]);
      e.boite('toile_ocre', [0, 0.08, -0.045], [0.045, 0.09, 0.032]);
    },
  },
  /** Clé-pince à cuivre de Jonc pour serrer les sangles et vannes de la Nasse. */
  cle_cuivre: {
    prises: poigneeDroite(0.08, 0.85),
    faire: (e) => {
      e.tige(
        'cuivre',
        [
          [0, 0, 0],
          [0, 0.25, 0],
        ],
        0.012,
        5,
      );
      e.boite('toile_ciree', [0, 0.06, 0], [0.032, 0.11, 0.026]);
      e.boite('suie', [-0.026, 0.28, 0], [0.016, 0.075, 0.022]);
      e.boite('suie', [0.026, 0.28, 0], [0.016, 0.075, 0.022]);
    },
  },
  /** Plumeau doux de Clisse pour épousseter les vitrines. */
  plumeau: {
    prises: poigneeDroite(0.08, 0.72),
    faire: (e) => {
      e.tige(
        'bois_clair',
        [
          [0, 0, 0],
          [0, 0.27, 0],
        ],
        0.011,
        5,
      );
      e.boule('toile_ecrue', [0, 0.33, 0], [0.068, 0.095, 0.068], 5, 0.18);
      e.cerceau('teinture_indigo', [0, 0.265, 0], 0.022, 0.008, 'y', 6, 3);
    },
  },
  /** Cueilloir d'osier et bois d'Alfa (panier-cuillère pour herbes et mousses, aucune lame). */
  cueilloir: {
    prises: poigneeDroite(0.08, 0.78),
    faire: (e) => {
      e.tige(
        'bois_clair',
        [
          [0, 0, 0],
          [0, 0.22, 0],
        ],
        0.011,
        5,
      );
      e.tour('osier_clair', [0, 0.22, 0.02], [[0.015, 0], [0.055, 0.02], [0.065, 0.075], [0.055, 0.075], [0.015, 0.02]], 7); // prettier-ignore
      e.boule('feuille_claire', [0, 0.28, 0.02], [0.042, 0.025, 0.042], 4);
    },
  },
  /** Tablette à nœuds de Raphia avec brins colorés pour préparer son récit. */
  tablette_noeuds: {
    prises: {
      g: { p: [-0.09, 0.11, 0], doigts: [0.15, 0, 0.98], paume: [1, 0, 0], ferme: 0.6 },
      d: { p: [0.09, 0.11, 0], doigts: [-0.15, 0, 0.98], paume: [-1, 0, 0], ferme: 0.6 },
    },
    faire: (e) => {
      e.boite('bois', [0, 0.12, 0], [0.21, 0.24, 0.018]);
      e.boite('toile_ecrue', [0, 0.12, 0.012], [0.16, 0.18, 0.008]);
      e.tige(
        'teinture_rouge',
        [
          [-0.06, 0.17, 0.02],
          [0.06, 0.17, 0.02],
        ],
        0.007,
        4,
      );
      e.tige(
        'teinture_indigo',
        [
          [-0.06, 0.12, 0.02],
          [0.06, 0.12, 0.02],
        ],
        0.007,
        4,
      );
      e.tige(
        'resine',
        [
          [-0.06, 0.07, 0.02],
          [0.06, 0.07, 0.02],
        ],
        0.007,
        4,
      );
    },
  },
  /** Clé de réglage de Jute : fourche fine en cuivre et poignée ocre. */
  cle_reglage: {
    prises: poigneeDroite(0.08, 0.85),
    faire: (e) => {
      e.tige(
        'cuivre_vert',
        [
          [0, 0, 0],
          [0, 0.26, 0],
        ],
        0.011,
        5,
      );
      e.boite('toile_ocre', [0, 0.07, 0], [0.03, 0.12, 0.026]);
      e.boite('cuivre', [0, 0.275, 0], [0.078, 0.022, 0.022]);
      e.boite('cuivre', [-0.03, 0.31, 0], [0.018, 0.055, 0.02]);
      e.boite('cuivre', [0.03, 0.31, 0], [0.018, 0.055, 0.02]);
    },
  },
  /** Lunette astronomique de Chanvre en cuivre et osier. */
  lunette: {
    prises: poigneeDroite(0.11, 0.8),
    faire: (e) => {
      e.tour('cuivre', [0, 0, 0], [[0.016, 0], [0.016, 0.09], [0.026, 0.1], [0.026, 0.24], [0.038, 0.26], [0.038, 0.36], [0.028, 0.36], [0.028, 0.34]], 8); // prettier-ignore
      e.cerceau('osier_fonce', [0, 0.16, 0], 0.029, 0.008, 'y', 8, 3);
      e.cerceau('ivoire', [0, 0.355, 0], 0.037, 0.006, 'y', 8, 3);
    },
  },
  /** Canne de pêche de Liane en saule flexible avec bouchon rouge (0,56 m). */
  canne: {
    prises: poigneeDroite(0.08, 0.8),
    faire: (e) => {
      e.tige(
        'bois_clair',
        [
          [0, 0, 0],
          [0, 0.28, 0.02],
          [0, 0.54, 0.08],
        ],
        [0.011, 0.005],
        4,
      );
      e.tige(
        'corde',
        [
          [0, 0.54, 0.08],
          [0, 0.34, 0.11],
        ],
        0.003,
        3,
      );
      e.boule('teinture_rouge', [0, 0.33, 0.11], 0.018, 4);
    },
  },
};
