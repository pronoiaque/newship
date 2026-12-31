/**
 * Trois maisons de Claie (EVO-17b). On devine qui y vit : une famille et ses trois enfants, quelqu'un
 * qui ramasse tout, une cordière qui dort au-dessus de son atelier.
 */
import type { Element, Plan } from '../types';
import { autour, balcon, contre, coque, corde, disque, echelle, fenetre, meuble, objet, porteBalcon, tablee, tranche } from './kit'; // prettier-ignore

// ---------------------------------------------------------------- Cinq bols sur la table
const F = { R: 4.2, y: 2.3 };
const CLOISON = -1.9;
/** Traits de taille des enfants, sur la cloison : trois couleurs, de plus en plus haut. */
const TAILLES = [0.62, 0.7, 0.79, 0.84, 0.95].map((y, i): Element => ({ genre: 'bloc', nom: `taille-${i + 1}`, p: [CLOISON + 0.06, y, 0.55 + (i % 3) * 0.09], t: [0.02, 0.015, 0.08], matiere: (['rouge', 'indigo', 'toile_ocre'] as const)[i % 3]! })); // prettier-ignore
/** La lessive, du plus grand au plus petit. */
const [la, lb] = [autour(5.35, 38), autour(5.35, 78)];
const LINGE = [0.62, 0.5, 0.36, 0.28].map((h, i): Element => {
  const k = 0.17 + i * 0.22;
  return { genre: 'bloc', nom: `linge-${i + 1}`, p: [la[0] + (lb[0] - la[0]) * k, 1.5 - h, la[1] + (lb[1] - la[1]) * k], t: [0.02, h, h * 0.8], cap: 58, matiere: (['toile_ecrue', 'toile', 'rouge', 'toile_ocre'] as const)[i]! }; // prettier-ignore
});

export const MAISON_FAMILLE: Plan = {
  id: 'maison-cinq-bols',
  nom: 'La maison aux cinq bols',
  famille: 'vannier',
  pieces: [
    { id: 'salle', nom: 'La salle', contour: tranche(F.R, CLOISON, F.R), y0: -0.1, y1: F.y - 0.06 },
    { id: 'reserve', nom: 'La réserve', contour: tranche(F.R, -F.R, CLOISON), y0: -0.1, y1: F.y - 0.06 }, // prettier-ignore
    { id: 'chambre', nom: 'La chambre', contour: disque(F.R), y0: F.y - 0.06, y1: 7 },
  ],
  elements: [
    ...coque({
      ...F, etage: F.y, haut: 1.85, toit: 3, escalier: [22, 104],
      fenetresBas: [
        { nom: 'entree', a: 0, bas: 0, l: 1.1, h: 1.6, forme: 'arche', porte: { genre: 'battante', vers: 1, cote: -1 } },
        fenetre('fenetre-cuisine', -90, 0.75, 0.8),
        fenetre('fenetre-reserve', -180, 0.95, 0.6),
      ],
      fenetresHaut: [porteBalcon(-90), fenetre('lucarne-parents', -188, 0.6), fenetre('lucarne-escalier', 60, 0.6), fenetre('lucarne-petits', -138, 0.6)],
    }), // prettier-ignore
    ...balcon(F.R, F.y, -90, 24),
    { genre: 'mur', nom: 'cloison', de: [CLOISON, -corde(F.R, CLOISON)], a: [CLOISON, corde(F.R, CLOISON)], y: 0, h: F.y - 0.1, e: 0.1, matiere: 'osier_fonce', ouvertures: [{ nom: 'porte-reserve', u: 2.6, bas: 0, l: 0.95, h: 1.55, porte: { genre: 'coulissante', vers: 1, cote: 1, matiere: 'toile_ocre' } }] }, // prettier-ignore
    // Devant : la lessive et le jeu de quilles
    {
      genre: 'tige',
      nom: 'perche-linge-a',
      a: [la[0], -0.3, la[1]],
      b: [la[0], 1.55, la[1]],
      r: 0.04,
    },
    {
      genre: 'tige',
      nom: 'perche-linge-b',
      a: [lb[0], -0.3, lb[1]],
      b: [lb[0], 1.55, lb[1]],
      r: 0.04,
    },
    { genre: 'tige', nom: 'corde-linge', a: [la[0], 1.5, la[1]], b: [lb[0], 1.5, lb[1]], r: 0.012, matiere: 'corde' }, // prettier-ignore
    ...LINGE,
    objet('quilles', [5.3, 0, -1.7], 40),
    meuble('lanterne-porte', 'lanterne', [4.45, 3.2, 1.0]),
    // La salle : cinq bols, cinq places, dont une petite
    ...tablee('table', 0.75, 0.02, -1.3, [20, 100, 175, 240, 305]),
    ...[20, 100, 175, 240].map((a, i) => {
      const [x, z] = autour(0.33, a);
      return meuble(`bol-${i + 1}`, 'bol', [0.75 + x, 0.51, -1.3 + z]);
    }),
    meuble('bol-petit', 'bol_bleu', [0.94, 0.51, -1.57]),
    objet('corbeille_pains', [0.75, 0.51, -1.3], 100, 0.8),
    contre('fourneau', 'fourneau', F.R, -62, 0.02),
    contre('etagere-salle', 'etagere', F.R, -28, 0.02),
    objet('coussins', [-0.9, 0.02, 1.9], 30),
    objet('tambour', [-0.2, 0.02, 2.2], 0, 0.8),
    meuble('lanterne-salle', 'lanterne', [0.4, 2.18, -0.6]),
    ...TAILLES,
    // La réserve
    contre('etagere-reserve', 'etagere', F.R, 150, 0.02),
    meuble('jarre-a', 'jarre', [-2.6, 0.02, -2.75]),
    meuble('jarre-b', 'jarre', [-3.1, 0.02, -2.3]),
    meuble('panier-a', 'panier', [-3.65, 0.02, 0.75]),
    objet('pots_empiles', [-2.5, 0.02, 2.9], 20),
    meuble('lanterne-reserve', 'lanterne', [-3, 2.18, 0]),
    // La chambre : les parents au fond, les petits près du balcon
    contre('lit-a', 'lit', F.R, 163, F.y),
    contre('lit-b', 'lit', F.R, 180, F.y),
    contre('petit-lit-a', 'petit_lit', F.R, -147, F.y),
    contre('petit-lit-b', 'petit_lit', F.R, -126, F.y),
    contre('petit-lit-c', 'petit_lit', F.R, -12, F.y),
    objet('berceau', [-1.7, F.y, 2.6], 60),
    contre('coffre', 'coffre', F.R, -45, F.y),
    meuble('tapis', 'tapis', [-0.6, F.y, -1.1]),
    objet('quilles', [-0.5, F.y, -1.2], 10, 0.6, 'petites-quilles'),
    objet('bascule', [1.9, F.y, -0.6], 200, 0.65),
    { genre: 'tige', nom: 'poincon', a: [0, 6.8, 0], b: [0, 5, 0], r: 0.03 },
    meuble('lanterne-chambre', 'lanterne', [0, 5, 0]),
  ],
  noeuds: [
    { id: 'salle', p: [1.5, 0.02, 0.6] },
    { id: 'fond', p: [-0.7, 0.02, 0.6] },
    { id: 'reserve', p: [-2.9, 0.02, -1] },
    { id: 'chambre', p: [0.3, F.y, 0.8] },
    { id: 'coin-petits', p: [-0.6, F.y, -1.4] },
    { id: 'balcon', p: [0, F.y, -4.95] },
  ],
  passages: [
    { de: 'entree.ar', vers: 'salle' },
    { de: 'entree.ar', vers: 'escalier.bas' },
    { de: 'salle', vers: 'fond' },
    { de: 'fond', vers: 'porte-reserve.av' },
    { de: 'porte-reserve.ar', vers: 'reserve' },
    { de: 'escalier.haut', vers: 'chambre' },
    { de: 'chambre', vers: 'coin-petits' },
    { de: 'coin-petits', vers: 'porte-balcon.ar' },
    { de: 'porte-balcon.av', vers: 'balcon' },
  ],
};

// ---------------------------------------------------------------- La tour aux trouvailles
const T = { R: 3.2, y: 2.3, grenier: 4.45 };
const montee = echelle(1.45, -30, T.y, T.grenier);

export const MAISON_TROUVAILLES: Plan = {
  id: 'maison-trouvailles',
  nom: 'La tour aux trouvailles',
  famille: 'vannier',
  pieces: [
    { id: 'salle', nom: 'La salle', contour: disque(T.R), y0: -0.1, y1: T.y - 0.06 },
    {
      id: 'chambre',
      nom: 'La chambre',
      contour: disque(T.R),
      y0: T.y - 0.06,
      y1: T.grenier - 0.06,
    },
    { id: 'grenier', nom: 'Le grenier', contour: disque(T.R), y0: T.grenier - 0.06, y1: 8 },
  ],
  elements: [
    ...coque({
      R: T.R, etage: T.y, haut: 2.8, toit: 2.9, escalier: [30, 142],
      fenetresBas: [
        { nom: 'entree', a: 0, bas: 0, l: 1.05, h: 1.6, forme: 'arche', porte: { genre: 'battante', vers: 1, cote: -1 } },
        fenetre('fenetre-salle', -92, 0.75, 0.7),
      ],
      fenetresHaut: [porteBalcon(-82, -1, 'toile_ocre'), fenetre('lucarne-lit', -188, 0.7, 0.6), fenetre('lucarne-escalier', 90, 0.7, 0.6)],
    }), // prettier-ignore
    ...balcon(T.R, T.y, -82, 28),
    // Le bas : une seule assiette, et des coquilles partout
    contre('fourneau', 'fourneau', T.R, -58, 0.02),
    ...tablee('table', -0.6, 0.02, 0.5, [190]),
    meuble('bol', 'bol', [-0.85, 0.51, 0.45]),
    objet('coquille', [-0.35, 0.51, 0.6], 40, 0.8, 'coquille-table'),
    contre('etagere-a', 'etagere', T.R, -120, 0.02),
    contre('etagere-b', 'etagere', T.R, -155, 0.02),
    contre('etagere-c', 'etagere', T.R, 170, 0.02),
    ...[-120, -155, 170].flatMap((a, i) => {
      const [x, z] = autour(2.8, a);
      return [
        objet('coquille', [x, 0.8, z], a + 180, 0.55, `coquille-${i}`),
        objet('galets_riviere', [x, 0.44, z], a + 180, 0.5, `galets-${i}`),
        objet('cristaux', [x, 1.16, z], a + 180, 0.5, `cristaux-${i}`),
      ];
    }),
    objet('roue_dentee', [-0.35, 0.02, -2.55], 0, 0.6),
    meuble('lanterne-salle', 'lanterne', [0, 2.18, 0]),
    // La chambre
    contre('lit', 'lit', T.R, -150, T.y),
    contre('coffre', 'coffre', T.R, -178, T.y),
    objet('carnets', [-1.1, T.y, -0.6], 20),
    objet('nid', [-2.75, T.y + 0.42, -0.1], 0, 1),
    objet('champignons_geants', [2.55, T.y, 0.3], 0, 0.7),
    montee.e,
    { genre: 'plancher', nom: 'grenier', contour: disque(T.R), y: T.grenier, trous: [montee.trou] },
    meuble('lanterne-chambre', 'lanterne', [-0.6, T.grenier - 0.12, 0]),
    // Le grenier : le plus précieux, ou le plus encombrant
    objet('hublot', [-1.75, T.grenier, -0.7], 25, 0.7),
    objet('bobine_cable', [-1.2, T.grenier, 1.4], 60),
    objet('antenne_plat', [0.6, T.grenier, 1.75], 100),
    objet('casier', [-0.4, T.grenier, -1.85], 80, 0.9),
    objet('courges', [1.7, T.grenier, 0.9], 0, 0.7),
    objet('sablier', [-1.9, T.grenier, 0.4], 0),
    { genre: 'tige', nom: 'poincon', a: [0, 7.5, 0], b: [0, 6.7, 0], r: 0.03 },
    meuble('lanterne-grenier', 'lanterne', [0, 6.7, 0]),
    // Devant : ce qui n'entre plus
    objet('rocher_moussu', [3.6, 0, -2.75], 30, 0.9),
    objet('cairn', [4.2, 0, 1.5], 0, 0.9),
  ],
  noeuds: [
    { id: 'salle', p: [1.05, 0.02, 0] },
    { id: 'rayons', p: [-1.1, 0.02, -1] },
    { id: 'chambre', p: [-1.2, T.y, 0.3] },
    { id: 'pied-echelle', p: montee.pied },
    { id: 'tour-echelle', p: [0.55, T.y, -1.35] },
    { id: 'derriere-echelle', p: [0.95, T.y, -1.85] },
    { id: 'grenier', p: montee.haut },
    { id: 'balcon', p: [0.55, T.y, -3.95] },
  ],
  passages: [
    { de: 'entree.ar', vers: 'salle' },
    { de: 'entree.ar', vers: 'escalier.bas' },
    { de: 'salle', vers: 'rayons' },
    { de: 'escalier.haut', vers: 'chambre' },
    { de: 'chambre', vers: 'tour-echelle' },
    { de: 'tour-echelle', vers: 'derriere-echelle' },
    { de: 'derriere-echelle', vers: 'pied-echelle' },
    { de: 'pied-echelle', vers: 'grenier', saut: true },
    { de: 'tour-echelle', vers: 'porte-balcon.ar' },
    { de: 'porte-balcon.av', vers: 'balcon' },
  ],
};

// ---------------------------------------------------------------- La corderie
const K = { R: 4.4, y: 2.5 };
/** Brins tendus d'un poteau à l'autre : le cordage en cours. */
const BRINS = [-0.09, 0, 0.09].map((d, i): Element => ({ genre: 'tige', nom: `brin-${i}`, a: [-2.1 + d, 0.8, -2.6], b: [1.7, 0.8, -2.75], r: 0.018, matiere: (['corde', 'rouge', 'corde'] as const)[i]! })); // prettier-ignore

export const MAISON_CORDERIE: Plan = {
  id: 'maison-corderie',
  nom: 'La corderie',
  famille: 'vannier',
  pieces: [
    { id: 'atelier', nom: 'L’atelier', contour: disque(K.R), y0: -0.1, y1: K.y - 0.06 },
    { id: 'logis', nom: 'Le logis', contour: disque(K.R), y0: K.y - 0.06, y1: 8 },
  ],
  elements: [
    ...coque({
      R: K.R, etage: K.y, haut: 1.85, toit: 3.2, escalier: [28, 112],
      fenetresBas: [
        { nom: 'entree', a: 0, bas: 0, l: 1.5, h: 1.9, forme: 'arche', porte: { genre: 'battante', vers: 1, cote: -1, ouverte: true } },
        fenetre('fenetre-metier', -180, 0.7, 0.9),
        fenetre('fenetre-cordes', -80, 0.95, 0.7),
      ],
      fenetresHaut: [porteBalcon(-60, -1, 'rouge'), fenetre('lucarne-lit', -184, 0.6), fenetre('lucarne-escalier', 66, 0.6), fenetre('lucarne-table', -128, 0.6)],
    }), // prettier-ignore
    ...balcon(K.R, K.y, -60, 22),
    // L'atelier : filer, teindre, tordre, tisser
    { genre: 'tige', nom: 'poteau-a', a: [-2.1, 0, -2.6], b: [-2.1, 1.05, -2.6], r: 0.07 },
    { genre: 'tige', nom: 'poteau-b', a: [1.7, 0, -2.75], b: [1.7, 1.05, -2.75], r: 0.07 },
    ...BRINS,
    contre('metier', 'metier', K.R, 172, 0.02),
    contre('etagere-fils', 'etagere', K.R, -150, 0.02),
    contre('etabli', 'etabli', K.R, -30, 0.02),
    meuble('cuve-rouge', 'cuve_rouge', [-1.6, 0.02, 2.0]),
    meuble('cuve-indigo', 'cuve_indigo', [-0.75, 0.02, 2.35]),
    objet('rouet_fil', [-1.5, 0.02, -0.7], 30, 0.6),
    meuble('tabouret-rouet', 'tabouret', [-0.85, 0.02, -0.75], 180),
    objet('devidoir_fil', [-2.5, 0.02, -1.15], 0, 0.65),
    objet('pelotes', [-3.2, 0.02, 1.35], 0),
    objet('bobines', [2.9, 0.56, -1.95], 60, 0.8),
    objet('ecorces', [0.4, 0.02, -3.5], 10),
    meuble('lanterne-atelier', 'lanterne', [0, 2.38, -0.6]),
    meuble('lanterne-porte', 'lanterne', [4.65, 3.3, 1.2]),
    // Le palan qui monte les écheveaux au balcon
    {
      genre: 'tige',
      nom: 'bras-palan',
      a: [...xy(4.3, -78, 4.6)],
      b: [...xy(5.6, -78, 4.75)],
      r: 0.05,
    },
    { genre: 'tige', nom: 'corde-palan', a: [...xy(5.5, -78, 4.7)], b: [...xy(5.5, -78, 0.55)], r: 0.015, matiere: 'corde' }, // prettier-ignore
    meuble('panier-palan', 'panier', [...xy(5.5, -78, 0.25)]),
    // Le logis
    contre('fourneau', 'fourneau', K.R, -100, K.y),
    ...tablee('table', -1.35, K.y, -1.5, [20, 200]),
    objet('theiere', [-1.35, K.y + 0.49, -1.5], 40),
    contre('lit', 'lit', K.R, 160, K.y),
    contre('coffre', 'coffre', K.R, -178, K.y),
    contre('etagere-logis', 'etagere', K.R, -20, K.y),
    meuble('tapis', 'tapis', [-1.6, K.y, 0.9]),
    { genre: 'tige', nom: 'poincon', a: [0, 7.2, 0], b: [0, 5.2, 0], r: 0.03 },
    meuble('lanterne-logis', 'lanterne', [0, 5.2, 0]),
  ],
  noeuds: [
    { id: 'atelier', p: [1.6, 0.02, 0.5] },
    { id: 'fond', p: [-1.6, 0.02, 0.65] },
    { id: 'logis', p: [0.2, K.y, 1] },
    { id: 'cuisine', p: [0.55, K.y, -1.6] },
    { id: 'balcon', p: [2.6, K.y, -4.5] },
  ],
  passages: [
    { de: 'entree.ar', vers: 'atelier' },
    { de: 'entree.ar', vers: 'escalier.bas' },
    { de: 'atelier', vers: 'fond' },
    { de: 'escalier.haut', vers: 'logis' },
    { de: 'logis', vers: 'cuisine' },
    { de: 'cuisine', vers: 'porte-balcon.ar' },
    { de: 'porte-balcon.av', vers: 'balcon' },
  ],
};

function xy(r: number, a: number, y: number): [number, number, number] {
  const [x, z] = autour(r, a);
  return [x, y, z];
}
