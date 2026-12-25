/**
 * Le Musée bas (os9, EVO-17b), sous la Hune et sous les racines du Grand Saule. Des lettres de fil y
 * sont exposées comme des ficelles : chaque étiquette dessine l'usage qu'on leur a prêté. La réserve,
 * fermée, s'aère au milieu de la boucle.
 */
import type { Element, Matiere, Plan, XYZ } from '../types';
import { autour, contre, corde, disque, meuble, objet, tranche } from './kit';

const R = 5.2;
const H = 2.1;
const ENTREE = 2.9;
const RESERVE = -2.3;

/** La voûte de mousse, une parabole. */
const TOIT = { r: 5.7, y: H - 0.36, h: 2.1 } as const;
/** Demi-largeur de la voûte dans le plan `x`, à la hauteur `y`. */
const sousVoute = (x: number, y: number): number =>
  Math.sqrt(Math.max(0, TOIT.r ** 2 * (1 - (y - TOIT.y) / TOIT.h) - x * x));
/** Le haut d'une cloison : des rangs de vannerie de plus en plus courts, sous un arceau de bois. */
function tympan(nom: string, x: number): Element[] {
  const haut = TOIT.y + TOIT.h * (1 - (x / TOIT.r) ** 2);
  const n = 7;
  const pas = (haut - H) / n;
  const rangs = Array.from({ length: n }, (_, i): Element => ({ genre: 'bloc', nom: `tympan-${nom}-${i}`, p: [x, H + i * pas, 0], t: [0.12, pas, 2 * sousVoute(x, H + (i + 0.6) * pas)], matiere: 'osier_fonce' })); // prettier-ignore
  const bord = sousVoute(x, H);
  const arc = (k: number): XYZ => {
    const z = -bord + (2 * bord * k) / 12;
    return [x, TOIT.y + TOIT.h * (1 - (x * x + z * z) / TOIT.r ** 2) - 0.05, z];
  };
  const arceau = Array.from({ length: 12 }, (_, k): Element => ({ genre: 'tige', nom: `arceau-${nom}-${k}`, a: arc(k), b: arc(k + 1), r: 0.1, matiere: 'bois' })); // prettier-ignore
  return [...rangs, ...arceau];
}

/** Repère d'une vitrine : `x` devant, `u` de côté, `y` au-dessus de son pied. */
type Vers = (x: number, y: number, u: number) => XYZ;
const repere = (c: XYZ, cap: number): Vers => {
  const [ax, az] = autour(1, cap);
  return (x, y, u) => [c[0] + ax * x - az * u, c[1] + y, c[2] + az * x + ax * u];
};
/** Ce que l'étiquette prétend : une corde à linge, un saucisson, un lacet, une bride, une mèche, un pêcheur. */
export const USAGES = ['linge', 'saucisson', 'lacet', 'bride', 'meche', 'peche'] as const;
type Usage = (typeof USAGES)[number];

function etiquette(nom: string, v: Vers, usage: Usage): Element[] {
  const T = (k: number, u0: number, y0: number, u1: number, y1: number, m: Matiere = 'suie', r = 0.007): Element => ({ genre: 'tige', nom: `${nom}-dessin-${k}`, a: v(0.265, 0.27 + y0, u0), b: v(0.265, 0.27 + y1, u1), r, matiere: m }); // prettier-ignore
  switch (usage) {
    case 'linge':
      return [T(0, -0.14, 0.19, 0.14, 0.19), T(1, -0.07, 0.09, -0.07, 0.16, 'rouge', 0.03), T(2, 0.06, 0.08, 0.06, 0.16, 'indigo', 0.03)]; // prettier-ignore
    case 'saucisson':
      return [T(0, -0.09, 0.11, 0.09, 0.11, 'rouge', 0.038), T(1, -0.03, 0.07, -0.03, 0.15), T(2, 0.04, 0.07, 0.04, 0.15)]; // prettier-ignore
    case 'lacet':
      return [T(0, -0.1, 0.06, 0.12, 0.06, 'bois', 0.028), T(1, -0.09, 0.07, -0.08, 0.17, 'bois', 0.03), T(2, -0.05, 0.1, 0.04, 0.17), T(3, 0.04, 0.1, -0.05, 0.17)]; // prettier-ignore
    case 'bride':
      return [T(0, -0.09, 0.05, -0.09, 0.17), T(1, -0.09, 0.17, 0.09, 0.17), T(2, 0.09, 0.17, 0.09, 0.05), T(3, -0.09, 0.1, 0.09, 0.1, 'cuivre')]; // prettier-ignore
    case 'meche':
      return [T(0, 0, 0.03, 0, 0.12, 'toile_ocre', 0.03), T(1, 0, 0.16, 0, 0.19, 'rouge', 0.02)];
    case 'peche':
      return [T(0, -0.12, 0.05, 0.1, 0.2, 'bois'), T(1, 0.1, 0.2, 0.1, 0.09), T(2, 0.08, 0.06, 0.12, 0.06, 'indigo', 0.022)]; // prettier-ignore
  }
}
/** Le fragment : un brin de fil noué, jamais le même. */
function fragment(nom: string, v: Vers, i: number): Element[] {
  const n = 3 + (i % 3);
  const p = (k: number): XYZ => v(0.07 * Math.sin(k * 2.1 + i), 0.64 + 0.05 * (1 + Math.sin(k * 1.7 + i * 2)), -0.22 + (0.44 * k) / n); // prettier-ignore
  return Array.from({ length: n }, (_, k): Element => ({ genre: 'tige', nom: `${nom}-fil-${k}`, a: p(k), b: p(k + 1), r: 0.012, matiere: 'fil' })); // prettier-ignore
}
function vitrine(i: number, usage: Usage, p: XYZ, cap: number): Element[] {
  const nom = `vitrine-${i}`;
  const v = repere(p, cap);
  return [meuble(nom, 'vitrine', p, cap), ...fragment(nom, v, i), ...etiquette(nom, v, usage)];
}
const auMur = (i: number, usage: Usage, a: number): Element[] => {
  const e = contre('x', 'vitrine', R, a, 0.02);
  return vitrine(i, usage, (e as { p: XYZ }).p, a + 180);
};
/** Une racine du Grand Saule : elle traverse le plafond, et sert de portemanteau. */
const RACINE = ([[-2.6, 1.95, -3.6], [-0.9, 1.72, -1.4], [0.4, 1.8, 0.7], [2.2, 1.98, 3.4]] as const); // prettier-ignore

export const MUSEE_BAS: Plan = {
  id: 'musee-bas',
  nom: 'Le Musée bas',
  famille: 'vannier',
  pieces: [
    { id: 'entree', nom: 'L’entrée', contour: tranche(R, ENTREE, R), y0: -0.1, y1: 4.5 },
    { id: 'salle', nom: 'La salle des ficelles', contour: tranche(R, RESERVE, ENTREE), y0: -0.1, y1: 4.5 }, // prettier-ignore
    { id: 'reserve', nom: 'La réserve', contour: tranche(R, -R, RESERVE), y0: -0.1, y1: 4.5 },
  ],
  elements: [
    { genre: 'plancher', nom: 'sol', contour: disque(R), y: 0.02, e: 0.3, matiere: 'argile' },
    {
      genre: 'murCourbe', nom: 'mur', c: [0, 0], r: R, a0: -200, a1: 160, y: 0, h: H,
      ouvertures: [
        { nom: 'entree', a: 0, bas: 0, l: 1.15, h: 1.6, forme: 'arche', porte: { genre: 'battante', vers: 1, cote: -1 } },
        { nom: 'soupirail-a', a: 24, bas: 1.15, l: 0.5, h: 0.5, forme: 'ronde', croisillons: true },
        { nom: 'soupirail-b', a: -24, bas: 1.15, l: 0.5, h: 0.5, forme: 'ronde', croisillons: true },
      ],
    }, // prettier-ignore
    { genre: 'toit', nom: 'toit', forme: 'voute', c: [0, 0], r: TOIT.r, y: TOIT.y, h: TOIT.h, matiere: 'mousse' }, // prettier-ignore
    ...tympan('entree', ENTREE),
    ...tympan('reserve', RESERVE),
    {
      genre: 'mur', nom: 'cloison-entree', de: [ENTREE, -corde(R, ENTREE)], a: [ENTREE, corde(R, ENTREE)], y: 0, h: H, e: 0.12, matiere: 'osier_fonce',
      ouvertures: [{ nom: 'passage', u: corde(R, ENTREE), bas: 0, l: 1.3, h: 1.65, forme: 'arche' }],
    }, // prettier-ignore
    {
      genre: 'mur', nom: 'cloison-reserve', de: [RESERVE, -corde(R, RESERVE)], a: [RESERVE, corde(R, RESERVE)], y: 0, h: H, e: 0.12, matiere: 'osier_fonce',
      // Un loquet à eau l'aère de 5 min 40 à 10 min 10 ; le reste du temps, on la pousse.
      ouvertures: [{ nom: 'porte-reserve', u: 3.3, bas: 0, l: 1, h: 1.6, porte: { genre: 'battante', vers: 1, cote: -1, matiere: 'bois', horaires: [{ t: 340, ouvrir: true }, { t: 610, ouvrir: false }] } }],
    }, // prettier-ignore
    ...RACINE.slice(1).map((p, i): Element => ({ genre: 'tige', nom: `racine-${i}`, a: RACINE[i]!, b: p, r: 0.13 - i * 0.02, matiere: 'bois' })), // prettier-ignore
    { genre: 'bloc', nom: 'manteau', p: [0.3, 1.18, 0.55], t: [0.06, 0.55, 0.36], cap: 60, matiere: 'toile' }, // prettier-ignore
    // L'entrée : un banc, un balai, une pancarte
    meuble('banc-entree', 'banc', [3.75, 0.02, -2.55], 60),
    objet('seau', [3.4, 0.02, 2.6], 30, 1),
    { genre: 'bloc', nom: 'pancarte', p: [ENTREE + 0.09, 0.95, 1.35], t: [0.03, 0.4, 0.6], matiere: 'toile_ecrue' }, // prettier-ignore
    { genre: 'tige', nom: 'pancarte-trait-a', a: [ENTREE + 0.11, 1.0, 1.1], b: [ENTREE + 0.11, 1.3, 1.6], r: 0.014, matiere: 'rouge' }, // prettier-ignore
    { genre: 'tige', nom: 'pancarte-trait-b', a: [ENTREE + 0.11, 1.0, 1.6], b: [ENTREE + 0.11, 1.3, 1.1], r: 0.014, matiere: 'rouge' }, // prettier-ignore
    meuble('lanterne-entree', 'lanterne', [3.7, 2.3, 0.9]),
    // La salle : huit fragments, huit erreurs
    ...auMur(1, 'linge', 66),
    ...auMur(2, 'saucisson', 82),
    ...auMur(3, 'lacet', 98),
    ...auMur(4, 'bride', -66),
    ...auMur(5, 'meche', -82),
    ...auMur(6, 'peche', -98),
    ...vitrine(7, 'linge', [0.95, 0.02, 1.35], 20),
    ...vitrine(8, 'lacet', [0.95, 0.02, -1.45], -20),
    meuble('lanterne-salle-a', 'lanterne', [0.6, 2.9, 2.4]),
    meuble('lanterne-salle-b', 'lanterne', [0.6, 2.9, -2.4]),
    meuble('lanterne-salle-c', 'lanterne', [-1.5, 2.9, 0]),
    { genre: 'tige', nom: 'corde-salle-c', a: [-1.5, 2.9, 0], b: [-1.5, 3.6, 0], r: 0.012, matiere: 'corde' }, // prettier-ignore
    { genre: 'tige', nom: 'corde-salle-a', a: [0.6, 2.9, 2.4], b: [0.6, 3.6, 2.4], r: 0.012, matiere: 'corde' }, // prettier-ignore
    { genre: 'tige', nom: 'corde-salle-b', a: [0.6, 2.9, -2.4], b: [0.6, 3.6, -2.4], r: 0.012, matiere: 'corde' }, // prettier-ignore
    // La réserve : ce qu'on n'a pas su nommer du tout, même de travers
    contre('etagere-a', 'etagere', R, 150, 0.02),
    contre('etagere-b', 'etagere', R, 180, 0.02),
    ...[150, 180].flatMap((a, i) => [0.46, 0.82].map((y, j): Element => {
      const [x, z] = autour(4.75, a);
      return { genre: 'tige', nom: `rebut-${i}${j}`, a: [x, y + 0.03, z - 0.2], b: [x + 0.04, y + 0.06, z + 0.2], r: 0.014, matiere: 'fil' };
    })),
    objet('caisse', [-3.2, 0.02, -2.9], 20),
    objet('malle_osier', [-3.9, 0.02, -2.1], 40),
    objet('carnets', [-4.4, 0.02, -1.2], 0),
    objet('sablier', [-2.9, 0.02, 3.4], 0),
    meuble('lanterne-reserve', 'lanterne', [-3.6, 2.55, 0]),
  ],
  secrets: [{ lieu: 'os9', p: [-1.5, 0.02, 1.7], cap: 0 }],
  noeuds: [
    { id: 'entree', p: [3.75, 0.02, 0] },
    { id: 'salle', p: [2.1, 0.02, 0] },
    { id: 'fond', p: [-0.75, 0.02, 0] },
    { id: 'nord', p: [-0.3, 0.02, 2.9] },
    { id: 'sud', p: [-0.3, 0.02, -2.9] },
    { id: 'reserve', p: [-3.5, 0.02, 0] },
  ],
  passages: [
    { de: 'entree.ar', vers: 'entree' },
    { de: 'entree', vers: 'salle' },
    { de: 'salle', vers: 'fond' },
    { de: 'fond', vers: 'nord' },
    { de: 'fond', vers: 'sud' },
    { de: 'fond', vers: 'porte-reserve.av' },
    { de: 'porte-reserve.ar', vers: 'reserve' },
  ],
}; // prettier-ignore
