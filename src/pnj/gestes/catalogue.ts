import { GESTES_FOYERS } from '../foyers/gestes';
import { GESTES_METIERS } from '../metiers/gestes';
import { GESTES_SCENES } from '../scenes/gestes';
import { GESTES_REACTIONS } from '../reactions/gestes';
import type { Cle, Geste, PriseMain, XYZ } from './types';

/** Main droite de la tresseuse, au bord du panier : `a` en degrés, 0 à droite, 90 devant. */
const auBord = (a: number, r: number, y: number): PriseMain => {
  const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
  return { p: [c * r, y, s * r], doigts: [-c * 0.75 - 0.3, -0.5, 0.25 - s * 0.2], paume: [-0.45, -0.75, -s * 0.3] }; // prettier-ignore
};

const tresse = (t: number, a: number, r: number, y: number, f: number, dos: number, tete: XYZ, tour: number): Cle => ({
  t,
  bassin: [0, -0.175, 0],
  os: { spine_01: [4 + dos, 0, 0], spine_02: [6 + dos, tour * 0.3, 0], neck_01: [6, 0, 0], Head: tete },
  pieds: { g: [-0.13, 0.062, 0.2], d: [0.13, 0.062, 0.2] },
  mains: { d: auBord(a, r, y) },
  doigts: { d: f },
  tenu: { p: [0, 0.36, 0.235], angles: [-14, tour, 0] },
}); // prettier-ignore

/** Gestes écrits par code. En ajouter un : `docs/GESTES.md`. */
export const GESTES_ECRITS: Readonly<Record<string, Geste>> = {
  /** Assis, la main gauche tient l'ébauche ; la droite passe un brin devant, derrière, puis serre. */
  tresser: {
    id: 'tresser',
    duree: 3.6,
    boucle: true,
    fondu: 1.1,
    corps: 'entier',
    siege: 'tabouret',
    porteuse: 'g',
    saisie: {
      repos: [0, 0, 0.33],
      bassin: [0, -0.175, 0.03],
      os: { spine_01: [46, 0, 0], spine_02: [36, 0, 0], spine_03: [22, 0, 0], neck_01: [-20, 0, 0], Head: [-15, 0, 0] },
    },
    cles: [
      tresse(0, 10, 0.17, 0.12, 0.3, 0, [15, 5, 0], 0),
      tresse(0.7, 42, 0.17, 0.15, 0.7, 1.5, [18, 3, 2], 3),
      tresse(1.2, 62, 0.11, 0.13, 0.9, 2.5, [20, 0, 2], 5),
      tresse(1.8, 78, 0.16, 0.12, 0.9, 2, [19, -3, 0], 5),
      tresse(2.4, 45, 0.24, 0.2, 0.9, -1, [13, 4, -2], -2),
      tresse(3, 18, 0.2, 0.17, 0.4, -0.5, [14, 6, -1], -2),
    ],
  },
  ...GESTES_METIERS,
  ...GESTES_SCENES,
  ...GESTES_REACTIONS,
  ...GESTES_FOYERS,
  /** Un panier plein devant le ventre, à deux mains ; les jambes suivent l'animation de fond. */
  porter: {
    id: 'porter',
    duree: 2,
    boucle: true,
    fondu: 0.6,
    corps: 'bras',
    suitLeBuste: true,
    porteuse: 'd',
    saisie: {
      repos: [0, 0, 0.3],
      bassin: [0, -0.27, -0.08],
      os: { spine_01: [40, 0, 0], spine_02: [34, 0, 0], spine_03: [26, 0, 0], neck_01: [-25, 0, 0], Head: [-18, 0, 0] },
    },
    cles: [
      { t: 0, os: { spine_01: [-3, 0, 0], spine_02: [-4, 0, 0] }, tenu: { p: [0, 0.5, 0.235] } },
      { t: 1, os: { spine_01: [-4, 0, 0], spine_02: [-5, 0, 0] }, tenu: { p: [0, 0.505, 0.235] } },
    ],
  },
}; // prettier-ignore
