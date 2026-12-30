/** Ce que l'on tient à la maison (EVO-18e) : louche, bol, cuiller, carnet. */
import type { Outil } from '../gestes/outils';

export const OUTILS_FOYERS: Readonly<Record<string, Outil>> = {
  /** Debout dans la marmite, le manche en l'air. */
  louche: {
    prises: { d: { p: [0, 0.29, 0], doigts: [0, 0, 1], paume: [-1, 0, 0], ferme: 0.8 } },
    faire: (e) => {
      e.tige('bois_clair', [[0, 0.02, 0.02], [0, 0.38, 0]], 0.01, 5); // prettier-ignore
      e.tour('bois_clair', [0, 0, 0.045], [[0.01, 0], [0.034, 0.012], [0.04, 0.035], [0.03, 0.03], [0.01, 0.012]], 8); // prettier-ignore
    },
  },
  bol_repas: {
    prises: {
      g: { p: [-0.082, 0.045, 0], doigts: [0.3, -0.35, 0.9], paume: [1, 0.3, 0], ferme: 0.3 },
      d: { p: [0.082, 0.045, 0], doigts: [-0.3, -0.35, 0.9], paume: [-1, 0.3, 0], ferme: 0.3 },
    },
    faire: (e) => {
      e.tour('argile', [0, 0, 0], [[0.01, 0], [0.036, 0], [0.066, 0.03], [0.08, 0.07], [0.072, 0.07], [0.056, 0.03], [0.01, 0.018]], 10); // prettier-ignore
      e.tour(
        'toile_ocre',
        [0, 0.045, 0],
        [
          [0.005, 0.004],
          [0.064, 0],
        ],
        10,
      );
    },
  },
  /** Couchée sur la table, le cuilleron devant. */
  cuiller: {
    prises: { d: { p: [0, 0.012, -0.05], doigts: [-0.45, -0.25, 0.85], paume: [-0.3, -1, 0], ferme: 0.7 } }, // prettier-ignore
    faire: (e) => {
      e.tige('bois_clair', [[0, 0.008, -0.1], [0, 0.008, 0.06]], 0.006, 5); // prettier-ignore
      e.boule('bois_clair', [0, 0.009, 0.08], [0.018, 0.008, 0.025], 5);
    },
  },
  /** Carnet ouvert ; la page de droite est écrite. */
  carnet: {
    prises: {
      g: { p: [-0.115, 0.012, 0], doigts: [0.35, 0.1, 0.9], paume: [0.6, 0.8, 0], ferme: 0.35 },
      d: { p: [0.115, 0.012, 0], doigts: [-0.35, 0.1, 0.9], paume: [-0.6, 0.8, 0], ferme: 0.35 },
    },
    faire: (e) => {
      for (const s of [-1, 1]) {
        e.boite('teinture_rouge', [s * 0.056, 0.006, 0], [0.112, 0.01, 0.16]);
        e.boite('toile_ecrue', [s * 0.053, 0.015, 0], [0.1, 0.01, 0.148]);
        for (let i = 0; i < 4; i++)
          e.boite('suie', [s * 0.053, 0.021, -0.045 + i * 0.03], [0.068 - (i % 2) * 0.02, 0.002, 0.004]);
      }
    }, // prettier-ignore
  },
};
