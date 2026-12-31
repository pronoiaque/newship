import type { Couleur, Etabli } from '../../modeles/objets/kit';
import { OUTILS_FOYERS } from '../foyers/outils';
import { OUTILS_METIERS } from '../metiers/outils';
import { OUTILS_SCENES } from '../scenes/outils';
import type { Cote, PriseMain, XYZ } from './types';

/** Prise d'une main sur un objet, dans le repère de l'objet ; `ferme` : doigts, 0 à 1. */
export interface Prise extends PriseMain {
  ferme: number;
}

/**
 * Objet que l'on tient, ou sur lequel on s'assied. Modelé comme ceux de `docs/OBJETS.md` : mètres,
 * base à y = 0, 0,6 m au plus. On passe au travers.
 */
export interface Outil {
  prises: Partial<Record<Cote, Prise>>;
  faire: (e: Etabli) => void;
}

/** Deux mains de part et d'autre d'un récipient, au ras du bord : rayon et hauteur du bord. */
const deuxMains = (r: number, h: number): Record<Cote, Prise> => {
  const prise = (s: number): Prise => ({
    p: [s * r, h, 0],
    doigts: [-s * 0.25, -0.75, 0.6] as XYZ,
    paume: [-s, 0, 0],
    ferme: 0.35,
  });
  return { g: prise(-1), d: prise(1) };
};

const ronde = (n: number, f: (x: number, z: number, i: number) => void): void => {
  for (let i = 0; i < n; i++)
    f(Math.cos((i / n) * 2 * Math.PI), Math.sin((i / n) * 2 * Math.PI), i);
};

export const OUTILS: Readonly<Record<string, Outil>> = {
  /** Panier plein, porté à deux mains devant soi. */
  panier: {
    prises: deuxMains(0.165, 0.1),
    faire: (e) => {
      e.panier([0, 0, 0], 0.115, 0.165, 0.15);
      const c: Couleur[] = [
        'teinture_rouge',
        'teinture_jaune',
        'toile_ocre',
        'lichen',
        'toile_ecrue',
      ];
      c.forEach((k, i) => {
        const a = i * 1.257;
        e.boule(k, [Math.cos(a) * 0.075, 0.135, Math.sin(a) * 0.075], 0.055, 5);
      });
    },
  },
  /** Panier en cours : le fond est tressé, les montants dépassent. */
  ebauche: {
    prises: deuxMains(0.125, 0.07),
    faire: (e) => {
      e.panier([0, 0, 0], 0.09, 0.125, 0.085);
      ronde(12, (x, z) =>
        e.tige('osier_clair', [[x * 0.12, 0.07, z * 0.12], [x * 0.137, 0.14, z * 0.137], [x * 0.15, 0.19, z * 0.15]], [0.006, 0.004], 4, 2)); // prettier-ignore
    },
  },
  tabouret: {
    prises: {},
    faire: (e) => {
      e.tour('bois_clair', [0, 0.19, 0], [[0.01, 0], [0.13, 0], [0.14, 0.018], [0.13, 0.035], [0.01, 0.035]], 12); // prettier-ignore
      ronde(3, (x, z) => e.tige('bois', [[x * 0.13, 0, z * 0.13], [x * 0.08, 0.2, z * 0.08]], 0.014)); // prettier-ignore
    },
  },
  ...OUTILS_METIERS,
  ...OUTILS_SCENES,
  ...OUTILS_FOYERS,
};
