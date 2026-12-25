/** Ce que les demeures rondes des Vanniers ont en commun (EVO-17b) : coque, escalier, balcon, rangement. */
import type { Contour, Element, Matiere, Ouverture, XYZ, XZ } from '../types';

const RAD = Math.PI / 180;
const O: XZ = [0, 0];

/** Point à `r` du centre, dans la direction `a` (degrés). */
export const autour = (r: number, a: number): XZ => [r * Math.cos(a * RAD), r * Math.sin(a * RAD)];
export const disque = (r: number): Contour => ({ forme: 'disque', c: O, r });
/** Demi-longueur d'une cloison droite à `x`, dans une coque de rayon `R`. */
export const corde = (R: number, x: number): number => Math.sqrt((R - 0.05) ** 2 - x * x);

/** Tranche d'un disque de rayon `R`, entre deux cloisons `x0 < x1`. */
export function tranche(R: number, x0: number, x1: number): Contour {
  const bord = (x: number): number => Math.acos(Math.max(-1, Math.min(1, x / R))) / RAD;
  const arc = (a: number, b: number): XZ[] =>
    Array.from({ length: 17 }, (_, i) => autour(R, a + ((b - a) * i) / 16));
  const [a0, a1] = [bord(x1), bord(x0)];
  const points = [...arc(a0, a1), ...arc(-a1, -a0)];
  return { forme: 'points', points };
}

export const fenetre = (nom: string, a: number, bas: number, l = 0.7): Ouverture => ({ nom, a, bas, l, h: l, forme: 'ronde', croisillons: true }); // prettier-ignore

/** Meuble adossé à la coque : `dos` = profondeur derrière son centre, `demi` = demi-largeur. */
const DOS: Readonly<Record<string, readonly [dos: number, demi: number]>> = {
  etagere: [0.15, 0.52],
  coffre: [0.23, 0.38],
  lit: [0.75, 0.39],
  petit_lit: [0.52, 0.3],
  fourneau: [0.3, 0.42],
  forge: [0.45, 0.62],
  etabli: [0.26, 0.67],
  metier: [0.13, 0.46],
  vitrine: [0.25, 0.35],
  banc: [0.15, 0.55],
};
export function contre(nom: string, type: string, R: number, a: number, y: number): Element {
  const [dos, demi] = DOS[type]!;
  const [x, z] = autour(Math.sqrt((R - 0.1) ** 2 - demi * demi) - dos, a);
  return { genre: 'meuble', nom, type, p: [x, y, z], cap: a + 180 };
}
export const meuble = (nom: string, type: string, p: XYZ, cap = 0): Element => ({ genre: 'meuble', nom, type, p, cap }); // prettier-ignore
export const objet = (recette: string, p: XYZ, cap = 0, echelle = 1, nom = recette): Element => ({ genre: 'objet', nom, recette, p, cap, echelle }); // prettier-ignore

/** Table ronde et ses tabourets, aux angles donnés. */
export function tablee(nom: string, x: number, y: number, z: number, places: readonly number[]): Element[] {
  return [
    meuble(nom, 'table_ronde', [x, y, z]),
    ...places.map((a, i) => {
      const [dx, dz] = autour(0.8, a);
      return meuble(`${nom}-tabouret${i + 1}`, 'tabouret', [x + dx, y, z + dz], a + 180);
    }),
  ];
}; // prettier-ignore

export interface Coque {
  R: number;
  /** Dessus du plancher de l'étage, hauteur du mur au-dessus. */
  etage: number;
  haut: number;
  /** Hauteur du cône de chaume. */
  toit: number;
  fenetresBas: readonly Ouverture[];
  fenetresHaut: readonly Ouverture[];
  /** Escalier contre la coque, du pied au palier (degrés). */
  escalier: readonly [number, number];
}

const LARGE = 1.21;

/** Coque ronde à un étage : sols, murs, toit, escalier qui suit le mur et son garde-corps. */
export function coque(c: Coque): Element[] {
  const { R, etage } = c;
  const [r1, r0] = [R - 0.09, R - 0.09 - LARGE];
  const [a0, a1] = c.escalier;
  // La trémie commence où la tête toucherait le plancher.
  const t0 = a0 + ((a1 - a0) * 0.72) / etage;
  const [g0, g1] = [t0 - 1, a1 - 3];
  const r = R + 0.7;
  return [
    { genre: 'plancher', nom: 'sol', contour: disque(R), y: 0.02, e: 0.3 },
    { genre: 'murCourbe', nom: 'mur-bas', c: O, r: R, a0: -200, a1: 160, y: 0, h: etage, ouvertures: c.fenetresBas }, // prettier-ignore
    { genre: 'plancher', nom: 'etage', contour: disque(R), y: etage, trous: [{ forme: 'secteur', c: O, r0, r1, a0: t0, a1 }] }, // prettier-ignore
    { genre: 'murCourbe', nom: 'mur-haut', c: O, r: R, a0: -200, a1: 160, y: etage, h: c.haut, ouvertures: c.fenetresHaut }, // prettier-ignore
    { genre: 'toit', nom: 'toit', forme: 'cone', c: O, r, y: etage + c.haut - (c.toit * 0.7) / r, h: c.toit }, // prettier-ignore
    {
      genre: 'escalier',
      nom: 'escalier',
      forme: 'helice',
      c: O,
      r0,
      r1,
      a0,
      a1,
      y0: 0.02,
      y1: etage,
    },
    { genre: 'murCourbe', nom: 'garde-corps', c: O, r: r0 - 0.05, a0: g0, a1: g1, y: etage, h: 0.55, e: 0.06, matiere: 'osier_fonce' }, // prettier-ignore
    { genre: 'mur', nom: 'garde-pied', de: autour(r0 - 0.05, g0), a: autour(r1, g0), y: etage, h: 0.55, e: 0.06, matiere: 'osier_fonce' }, // prettier-ignore
  ];
}

/** Porte d'un balcon : elle glisse contre le mur, du côté de la chambre. */
export const porteBalcon = (a: number, cote: 1 | -1 = 1, matiere: Matiere = 'toile'): Ouverture => ({ nom: 'porte-balcon', a, bas: 0, l: 0.95, h: 1.55, porte: { genre: 'coulissante', vers: -1, cote, matiere } }); // prettier-ignore

/** Balcon de `2·demi` degrés autour de `a`, sur deux perches. */
export function balcon(R: number, y: number, a: number, demi: number): Element[] {
  const [r0, r1] = [R + 0.06, R + 1.35];
  const [a0, a1] = [a - demi, a + demi];
  const cote = (nom: string, x: number): Element => ({ genre: 'mur', nom, de: autour(R + 0.09, x), a: autour(r1, x), y, h: 0.6, e: 0.06, matiere: 'osier_fonce' }); // prettier-ignore
  const perche = (nom: string, x: number): Element => {
    const [px, pz] = autour(r1 - 0.12, x);
    const [qx, qz] = autour(r1 - 0.3, x);
    return { genre: 'tige', nom, a: [qx, -0.3, qz], b: [px, y - 0.1, pz], r: 0.06 };
  };
  return [
    { genre: 'plancher', nom: 'balcon', contour: { forme: 'secteur', c: O, r0, r1, a0, a1 }, y },
    { genre: 'murCourbe', nom: 'balcon-garde', c: O, r: r1 - 0.04, a0, a1, y, h: 0.6, e: 0.06, matiere: 'osier_fonce' }, // prettier-ignore
    cote('balcon-cote-a', a0),
    cote('balcon-cote-b', a1),
    perche('balcon-perche-a', a0 + 4),
    perche('balcon-perche-b', a1 - 4),
  ];
}

/** Échelle dressée à `r` du centre, que l'on monte en regardant le centre ; et le trou au-dessus. */
export function echelle(r: number, a: number, y0: number, y1: number): { e: Element; trou: Contour; pied: XYZ; haut: XYZ } {
  const [px, pz] = autour(r, a);
  const [ux, uz] = autour(1, a);
  const p = (d: number, l: number): XZ => [px + ux * d - uz * l, pz + uz * d + ux * l];
  const [bx, bz] = p(0.52, 0);
  const [hx, hz] = p(-0.55, 0);
  return {
    e: { genre: 'echelle', nom: 'echelle', pied: [px, pz], cap: a + 180, y0, y1, largeur: 0.6 },
    trou: { forme: 'points', points: [p(0.02, -0.42), p(0.85, -0.42), p(0.85, 0.42), p(0.02, 0.42)] },
    pied: [bx, y0, bz],
    haut: [hx, y1, hz],
  };
}; // prettier-ignore
