import type { Outil, Prise } from '../gestes/outils';

const corde = (s: 1 | -1): Prise => ({
  p: [s * 0.15, 0.09, 0],
  doigts: [-s * 0.25, -0.75, 0.6],
  paume: [-s, 0, 0],
  ferme: 0.45,
});

/** Objets des scènes (EVO-18c) : au plus 0,6 m, posés à y = 0. */
export const OUTILS_SCENES: Readonly<Record<string, Outil>> = {
  /** Bol de bois et sa bouillie dorée, tenu de la main gauche. */
  scene_bol: {
    prises: { g: { p: [-0.075, 0.05, 0], doigts: [0.35, -0.6, 0.7], paume: [1, 0, 0], ferme: 0.4 } }, // prettier-ignore
    faire: (e) => {
      e.tour('bois_clair', [0, 0, 0], [[0.005, 0], [0.04, 0], [0.078, 0.045], [0.082, 0.075], [0.072, 0.075], [0.06, 0.04], [0.005, 0.03]], 10); // prettier-ignore
      e.tour(
        'teinture_jaune',
        [0, 0.055, 0],
        [
          [0.068, 0],
          [0.004, 0.006],
        ],
        10,
      );
    },
  },
  /** Glène de corde, et le nœud dont on discute. */
  scene_corde: {
    prises: { g: corde(-1), d: corde(1) },
    faire: (e) => {
      e.cerceau('corde', [0, 0.02, 0], 0.14, 0.018, 'y', 14, 5);
      e.cerceau('corde', [0, 0.05, 0], 0.145, 0.018, 'y', 14, 5);
      e.cerceau('corde', [0, 0.082, 0], 0.15, 0.018, 'y', 14, 5);
      e.boule('teinture_rouge', [0, 0.1, 0.15], [0.05, 0.035, 0.035], 5, 0.12);
      e.tige('teinture_rouge', [[0.02, 0.1, 0.17], [0.07, 0.06, 0.2], [0.08, 0.02, 0.21]], 0.012, 5); // prettier-ignore
      e.tige('teinture_rouge', [[-0.02, 0.1, 0.17], [-0.06, 0.05, 0.2], [-0.07, 0.02, 0.2]], 0.012, 5); // prettier-ignore
    },
  },
  /** L'anneau de corde par où l'on empoigne la perche. */
  scene_perche: {
    prises: { d: { p: [0, 0.05, 0], doigts: [0, -0.8, 0.6], paume: [-1, 0, 0], ferme: 0.9 } },
    faire: (e) => e.cerceau('corde', [0, 0.05, 0], 0.036, 0.014, 'z', 8, 4),
  },
};
