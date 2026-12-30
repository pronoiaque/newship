/**
 * L'intérieur des maisons-paniers de Claie (EVO-18e). Le village les avait posées creuses et nues : on
 * y ajoute une porte, un feu, des lits et une table, à la taille de la pièce (1,85 m de rayon). Le lit y
 * sert de banc. Ce qui change d'une maison à l'autre dit qui y vit.
 *
 * Repère du plan : le +x est la porte, donc −z du prefab ; la fenêtre ronde du prefab est vers +z.
 */
import { v3 } from '../../../physics/vec3';
import type { PosePrefab } from '../../village/village';
import { versCorps } from '../../village/village';
import { normalize, length } from '../../../physics/vec3';
import type { Chantier } from '../batis';
import type { Element, Matiere, Plan } from '../types';
import { contre, disque, meuble, objet, tablee } from './kit';

/** Dessus du plancher d'une maison-panier, au-dessus de l'origine de son prefab (m). */
export const PLANCHER_PANIER = 3.15;
const R = 1.85;
/** Mur de la porte : dans l'épaisseur de celui du prefab, un doigt en retrait. */
const SEUIL = 1.79;

interface Panier {
  maison: string;
  nom: string;
  /** Au fond : grand lit pour deux, ou lit étroit. */
  fond?: 'grand_lit' | 'couchette';
  /** De chaque côté : lit étroit (deux places assises), ou banc. `g` est sous la fenêtre. */
  g?: 'couchette' | 'banc';
  d?: 'couchette' | 'banc';
  toile: Matiere;
  /** Ce qui traîne : la main de ceux qui vivent là. */
  choses: readonly Element[];
}

/** Tablette au mur du fond de la pièce, en face de la fenêtre. */
const Y_TABLETTE = 1.02;
const TABLETTE: Element = { genre: 'bloc', nom: 'tablette', p: [0.05, Y_TABLETTE - 0.03, -1.53], t: [0.9, 0.03, 0.24], matiere: 'bois' }; // prettier-ignore
const sur = (recette: string, x: number, echelle: number, cap = 90, nom = recette): Element =>
  objet(recette, [x, Y_TABLETTE, -1.53], cap, echelle, nom);
/** Au pied du mur, à droite de la porte en entrant. */
const coin = (recette: string, echelle: number, cap = 120, nom = recette): Element =>
  objet(recette, [1.05, 0, -1.02], cap, echelle, nom);
/** Entre le grand lit et le lit de côté, dans l'angle. */
const angle = (recette: string, z: 1 | -1, echelle: number, cap = 0, nom = recette): Element =>
  objet(recette, [-0.86, 0, z * 1.12], cap, echelle, nom);
/** Pendu au plafond, au-dessus de la table. */
const pendu = (nom: string, x: number, z: number, h: number, matiere: Matiere, l = 0.16): Element[] => [
  { genre: 'tige', nom: `${nom}-fil`, a: [x, 2.3, z], b: [x, 1.95, z], r: 0.006, matiere: 'corde' },
  { genre: 'bloc', nom, p: [x, 1.95 - h, z], t: [0.02, h, l], cap: 35, matiere },
]; // prettier-ignore

export function interieurPanier(c: Panier): Plan {
  const { fond = 'grand_lit', g = 'couchette', d = 'couchette' } = c;
  const cote = (nom: string, type: 'couchette' | 'banc', s: 1 | -1): Element =>
    meuble(nom, type, [0.12, 0, s * (type === 'banc' ? 1.36 : 1.24)], s > 0 ? -90 : 90);
  return {
    id: `panier-${c.maison}`,
    nom: c.nom,
    famille: 'vannier',
    pieces: [{ id: 'piece', nom: 'La pièce', contour: disque(R), y0: -0.1, y1: 3.2 }],
    elements: [
      {
        genre: 'murCourbe', nom: 'mur-porte', c: [0, 0], r: SEUIL, a0: -24, a1: 24, y: 0, h: 1.75, e: 0.07,
        ouvertures: [{ nom: 'entree', a: 0, bas: 0, l: 0.86, h: 1.5, porte: { genre: 'coulissante', vers: -1, cote: -1, matiere: c.toile } }],
      }, // prettier-ignore
      {
        genre: 'murCourbe', nom: 'mur-fenetre', c: [0, 0], r: SEUIL, a0: 76, a1: 104, y: 0.72, h: 0.86, e: 0.07,
        ouvertures: [{ nom: 'fenetre', a: 90, bas: 0.13, l: 0.6, h: 0.6, forme: 'ronde', croisillons: true }],
      }, // prettier-ignore
      fond === 'grand_lit'
        ? meuble('lit-fond', 'grand_lit', [-1.13, 0, 0])
        : meuble('lit-fond', 'couchette', [-1.28, 0, 0]),
      cote('cote-g', g, 1),
      cote('cote-d', d, -1),
      meuble('table', 'gueridon', [0.12, 0, 0]),
      meuble('brasero', 'brasero', [1.13, 0, 0.97], -129),
      TABLETTE,
      ...c.choses,
    ],
    places: [
      { id: 'table.devant', genre: 'poste', p: [0.12, 0, -0.62], cap: 90, piece: 'piece' },
      { id: 'fenetre.devant', genre: 'poste', p: [0.12, 0, 0.66], cap: 90, piece: 'piece' },
      { id: 'tablette.devant', genre: 'poste', p: [0.12, 0, -0.66], cap: -90, piece: 'piece' },
    ],
    noeuds: [
      { id: 'entree-g', p: [0.7, 0, 0.45] },
      { id: 'entree-d', p: [0.7, 0, -0.45] },
      { id: 'cote-g', p: [0.12, 0, 0.58] },
      { id: 'cote-d', p: [0.12, 0, -0.58] },
      { id: 'fond-g', p: [-0.28, 0, 0.58] },
      { id: 'fond-d', p: [-0.28, 0, -0.58] },
    ],
    passages: [
      { de: 'entree.ar', vers: 'entree-g' },
      { de: 'entree.ar', vers: 'entree-d' },
      { de: 'entree-g', vers: 'cote-g' },
      { de: 'entree-d', vers: 'cote-d' },
      { de: 'cote-g', vers: 'fond-g' },
      { de: 'cote-d', vers: 'fond-d' },
    ],
  };
}

const PANIERS: readonly Panier[] = [
  // Liane y dort : ses quilles, ses galets de gué, son dessin de poisson au plafond.
  { maison: 'maison_1', nom: 'La maison de Liane', toile: 'toile_ocre', choses: [
    angle('quilles', 1, 0.6), sur('galets_riviere', -0.2, 0.3), sur('coquille', 0.28, 0.4),
    ...pendu('poisson-rouge', 0.5, -0.35, 0.09, 'rouge'), ...pendu('poisson-bleu', -0.35, 0.3, 0.07, 'indigo', 0.13),
    coin('epuisette', 0.48),
  ] },
  // Quatre balayeurs et couvreurs : tout est rangé, le balai a sa place.
  { maison: 'maison_2', nom: 'La maison au balai', toile: 'toile_ecrue', choses: [
    coin('balai', 0.5), sur('pile_bols', -0.15, 0.7), sur('cruche', 0.25, 0.6), angle('seau', -1, 0.75),
  ] },
  // Raphia, qui conte : des carnets partout, un tambour.
  { maison: 'maison_3', nom: 'La maison de Raphia', toile: 'rouge', choses: [
    angle('carnets', 1, 0.8, 30), sur('carnets', -0.25, 0.55, 70, 'carnets-tablette'), sur('bougeoir', 0.3, 0.5),
    angle('tambour', -1, 0.7),
  ] },
  // Des potiers et deux anciens.
  { maison: 'maison_4', nom: 'La maison des potiers', toile: 'argile', choses: [
    sur('cruche', -0.25, 0.6), sur('theiere', 0.1, 0.55), sur('pile_bols', 0.38, 0.6), angle('pots_empiles', 1, 0.6),
    coin('courges', 0.5),
  ] },
  // Trois qui jardinent, puisent et forgent : on y rentre les mains pleines.
  { maison: 'maison_6', nom: 'La maison aux courges',
    d: 'banc', toile: 'mousse', choses: [
    angle('courges', 1, 0.6), sur('plateau_fruits', 0, 0.7), coin('arrosoir', 0.65), angle('seau', -1, 0.7),
  ] },
  // Deux vieux forgerons-porteurs d'eau : deux lits à part, un banc sous la fenêtre.
  { maison: 'maison_7', nom: 'La maison des deux anciens', toile: 'indigo', fond: 'couchette', g: 'banc', choses: [
    sur('plateau_jeu', 0, 0.42), angle('coussins', 1, 0.55), coin('fleurs_etoiles', 0.5),
  ] },
  // Alfa et ses ruches : du miel, des fleurs, des herbes.
  { maison: 'maison_8', nom: 'La maison d’Alfa', toile: 'toile_ocre', choses: [
    sur('fleurs_etoiles', -0.25, 0.45), sur('plateau_fruits', 0.2, 0.6), angle('buisson_baies', -1, 0.5),
    ...pendu('herbes-a', 0.5, -0.4, 0.22, 'mousse', 0.08), ...pendu('herbes-b', -0.3, -0.45, 0.18, 'mousse', 0.08),
  ] },
  { maison: 'maison_9', nom: 'La maison du tour', toile: 'toile', d: 'banc', choses: [
    sur('pots_empiles', 0, 0.42), angle('marmite', -1, 0.5), coin('cruche', 0.8),
  ] },
  { maison: 'maison_10', nom: 'La maison des jardiniers', toile: 'mousse', g: 'banc', choses: [
    sur('corbeille_pains', -0.1, 0.7), angle('buisson_baies', 1, 0.5), coin('balai', 0.5), sur('fleurs_etoiles', 0.35, 0.4),
  ] },
  { maison: 'maison_14', nom: 'La maison du moulin', toile: 'toile_ecrue', d: 'banc', choses: [
    angle('seau', 1, 0.75), sur('sablier', -0.15, 0.5), sur('cruche', 0.3, 0.55), coin('corbeille_pains', 0.8),
  ] },
  // Jonc et Jute : des pièces de Nasse jusque sur la tablette.
  { maison: 'atelier_jonc', nom: 'Chez Jonc', toile: 'cuivre', d: 'banc', fond: 'couchette', choses: [
    sur('bocaux_vis', -0.15, 0.45), sur('tuyau_coude', 0.32, 0.4), angle('roue_dentee', 1, 0.4), coin('bidons', 0.5),
    angle('bobine_cable', -1, 0.45),
  ] },
]; // prettier-ignore

/** La Hune (os1) : deux lits au vent, loin des ancrages du lieu. Ni mur ni porte : elle reste ouverte. */
const H = 4.6;
export const LOGIS_HUNE: Plan = {
  id: 'logis-hune',
  nom: 'La Hune',
  famille: 'vannier',
  pieces: [{ id: 'hune', nom: 'La Hune', contour: disque(H), y0: -0.1, y1: 3 }],
  elements: [
    contre('lit-clisse', 'lit', H, 172, 0),
    contre('lit-chanvre', 'lit', H, 146, 0),
    contre('coffre', 'coffre', H, -152, 0),
    contre('fourneau', 'fourneau', H, 52, 0),
    ...tablee('table', 1.7, 0, -2.3, [20, 200]),
    meuble('bol-clisse', 'bol', [2.0, 0.49, -2.19]),
    meuble('bol-chanvre', 'bol', [1.4, 0.49, -2.41]),
    objet('carnets', [-2.1, 0, 2.95], 30, 0.8),
    objet('coussins', [2.9, 0, 0.6], 200, 0.7),
  ],
  places: [{ id: 'table.devant', genre: 'poste', p: [1.95, 0, -1.55], cap: -108, piece: 'hune' }],
  noeuds: [
    { id: 'milieu', p: [0.9, 0, 0] },
    { id: 'seuil', p: [3.6, 0, 0] },
    { id: 'table', p: [1.6, 0, -1.2] },
    { id: 'feu', p: [1.7, 0, 2.2] },
    { id: 'lits', p: [-1.6, 0, 0.9] },
  ],
  passages: [
    { de: 'seuil', vers: 'milieu' },
    { de: 'milieu', vers: 'table' },
    { de: 'milieu', vers: 'feu' },
    { de: 'milieu', vers: 'lits' },
  ],
};

export const MAISONS_PANIERS: readonly string[] = PANIERS.map((p) => p.maison);

/** Les intérieurs, posés dans les maisons du village : on ne touche pas au sol. */
export function amenager(village: { pose(id: string): PosePrefab; rayon: number }): Chantier[] {
  const poser = (plan: Plan, prefab: string, y: number): Chantier => {
    const pose = village.pose(prefab);
    const c = versCorps(pose, v3(0, y));
    return { plan, dir: normalize(c), vers: versCorps(pose, v3(0, y, -10)), h: length(c) - village.rayon, rayon_m: 0, raccord_m: 0 }; // prettier-ignore
  };
  return [
    ...PANIERS.map((p) => poser(interieurPanier(p), p.maison, PLANCHER_PANIER)),
    poser(LOGIS_HUNE, 'hune', 0),
  ];
}
