/**
 * Les salles habitables de la Balise des Confins (EVO-17e) :
 * - La Salle d'émission (`ba2`), un entonnoir de fils posé au fond intérieur de la tour creuse
 *   (l'axe central du tube reste grand ouvert pour le faisceau et le vol en apesanteur) ;
 * - La Chambre de veille (`ba5`), accrochée à la peau −Z de l'anneau face au vide étoilé : une seule
 *   couche, une table, une fenêtre panoramique, une tasse oubliée, une lampe encore allumée, le fil
 *   roux enroulé autour du clou d'ivoire, et les encoches des siècles d'attente.
 */
import { BALISE_SALLES } from '../../config/valeurs';
import { v3 } from '../../physics/vec3';
import { Bati, Batis, poseBati } from '../batir/batis';
import type { Element, Matiere, Plan, XYZ, XZ } from '../batir/types';

const EM = BALISE_SALLES.emission;
const VE = BALISE_SALLES.veille;
const O: XZ = [0, 0];

/** Anneau polygonal de `n` tiges. */
function anneau(
  nom: string,
  c: XYZ,
  u: XYZ,
  v: XYZ,
  r: number,
  n: number,
  ep: number,
  matiere: Matiere,
): Element[] {
  const pt = (k: number): XYZ => {
    const a = (k / n) * 2 * Math.PI;
    const [ca, sa] = [Math.cos(a) * r, Math.sin(a) * r];
    return [c[0] + u[0] * ca + v[0] * sa, c[1] + u[1] * ca + v[1] * sa, c[2] + u[2] * ca + v[2] * sa]; // prettier-ignore
  };
  return Array.from({ length: n }, (_, k): Element => ({
    genre: 'tige',
    nom: `${nom}-${k}`,
    a: pt(k),
    b: pt(k + 1),
    r: ep,
    matiere,
  }));
}

/** Arche-nervure parabolique dans le plan (y, z) à l'abscisse `x`. */
function archeX(nom: string, x: number, demiZ: number, hBase: number, hSommet: number): Element[] {
  const n = 6;
  const pt = (i: number): XYZ => {
    const k = -1 + (2 * i) / n;
    return [x, hBase + (hSommet - hBase) * (1 - k * k), k * demiZ];
  };
  return Array.from({ length: n }, (_, i): Element => ({
    genre: 'tige',
    nom: `${nom}-${i}`,
    a: pt(i),
    b: pt(i + 1),
    r: 0.055,
    matiere: i === 2 || i === 3 ? 'cyan' : 'ivoire',
  }));
}

/**
 * La Salle d'émission (`ba2`) : repère local où +x regarde −Z (la bouche vers les étoiles).
 * Le plancher est à y = −12,4 m dans la tour (rayon interne 13,2 m) ; son socle descend à −13,3 m.
 */
export function planEmission(): Plan {
  const L = 5.6;
  const W = EM.rayon_m;
  const H = EM.haut_m;
  const elements: Element[] = [
    // Socle épais qui épouse le fond concave de la tour creuse sans laisser de jour dessous.
    {
      genre: 'plancher',
      nom: 'sol',
      contour: { forme: 'rect', de: [-L, -W], a: [L, W] },
      y: 0.02,
      e: 0.9,
      matiere: 'nacre',
    },
    {
      genre: 'plafond',
      nom: 'plafond',
      contour: { forme: 'rect', de: [-L, -W], a: [L, W] },
      y: H - 0.15,
      e: 0.22,
      matiere: 'ivoire',
    },
    // Murs avant (côté vide) et arrière (côté ba3), fermés jusqu'au plafond.
    {
      genre: 'mur',
      nom: 'mur-entree',
      de: [-L, -W],
      a: [-L, W],
      y: 0,
      h: H,
      e: 0.24,
      sommet: 'droit',
      ouvertures: [
        {
          nom: 'entree',
          u: W,
          bas: 0,
          l: 2.2,
          h: 3.5,
          forme: 'arche',
          porte: { genre: 'iris', duree_s: 1.4 },
        },
      ],
    },
    {
      genre: 'mur',
      nom: 'mur-emission',
      de: [L, -W],
      a: [L, W],
      y: 0,
      h: H,
      e: 0.24,
      sommet: 'droit',
      ouvertures: [
        {
          nom: 'sortie-vide',
          u: W,
          bas: 0,
          l: 2.6,
          h: 3.6,
          forme: 'arche',
          porte: { genre: 'iris', duree_s: 1.6 },
        },
      ],
    },
    // Murs latéraux ajourés de grandes fenêtres hexagonales.
    {
      genre: 'mur',
      nom: 'mur-gauche',
      de: [-L, -W],
      a: [L, -W],
      y: 0,
      h: H,
      e: 0.22,
      ouvertures: [
        { nom: 'fen-g1', u: 3.2, bas: 1.4, l: 1.7, h: 1.7, forme: 'hexagone', croisillons: true },
        { nom: 'fen-g2', u: 8.0, bas: 1.4, l: 1.7, h: 1.7, forme: 'hexagone', croisillons: true },
      ],
    },
    {
      genre: 'mur',
      nom: 'mur-droit',
      de: [-L, W],
      a: [L, W],
      y: 0,
      h: H,
      e: 0.22,
      ouvertures: [
        { nom: 'fen-d1', u: 3.2, bas: 1.4, l: 1.7, h: 1.7, forme: 'hexagone', croisillons: true },
        { nom: 'fen-d2', u: 8.0, bas: 1.4, l: 1.7, h: 1.7, forme: 'hexagone', croisillons: true },
      ],
    },
    ...archeX('arche-1', -2.8, W - 0.15, 3.0, H - 0.2),
    ...archeX('arche-2', 0, W - 0.15, 3.0, H - 0.2),
    ...archeX('arche-3', 2.8, W - 0.15, 3.0, H - 0.2),

    // L'entonnoir de fils : large côté entrée, étroit vers la bouche d'émission (+x).
    ...anneau('ent-0', [-2.6, 2.75, 0], [0, 0, 1], [0, 1, 0], 2.1, 10, 0.032, 'cyan'),
    ...anneau('ent-1', [0.0, 2.75, 0], [0, 0, 1], [0, 1, 0], 1.55, 10, 0.03, 'fil'),
    ...anneau('ent-2', [2.6, 2.75, 0], [0, 0, 1], [0, 1, 0], 1.05, 8, 0.028, 'fil'),
    ...anneau('ent-3', [4.8, 2.75, 0], [0, 0, 1], [0, 1, 0], 0.65, 8, 0.028, 'resine'),
    ...Array.from({ length: 8 }, (_, k): Element => {
      const a = (k / 8) * 2 * Math.PI;
      return {
        genre: 'tige',
        nom: `ent-fil-${k}`,
        a: [-2.6, 2.75 + Math.sin(a) * 2.1, Math.cos(a) * 2.1],
        b: [4.8, 2.75 + Math.sin(a) * 0.65, Math.cos(a) * 0.65],
        r: 0.018,
        matiere: k % 2 ? 'cyan' : 'fil',
      };
    }),

    // Le berceau du journal : piédestal, trace de chaleur et pupitre.
    ...anneau('berceau-anneau', [-1.2, 0.08, 0], [1, 0, 0], [0, 0, 1], 1.1, 12, 0.03, 'cyan'),
    {
      genre: 'bloc',
      nom: 'berceau-socle',
      p: [-1.2, 0.02, 0],
      t: [0.95, 0.2, 0.95],
      arrondi: 0.09,
      matiere: 'ivoire',
    },
    {
      genre: 'bloc',
      nom: 'berceau-chaud',
      p: [-1.2, 0.2, 0],
      t: [0.36, 0.06, 0.36],
      arrondi: 0.025,
      matiere: 'resine',
    },
    { genre: 'meuble', nom: 'pupitre-ba2', type: 'pupitre', p: [-2.4, 0.02, -2.5], cap: 45 },
    { genre: 'meuble', nom: 'siege-ba2', type: 'siege_haut', p: [-1.2, 0.02, -3.15], cap: 90 },
    { genre: 'meuble', nom: 'rayon-ba2-a', type: 'rayonnage', p: [0.8, 0.02, 3.85], cap: -90 },
    { genre: 'meuble', nom: 'rayon-ba2-b', type: 'rayonnage', p: [-2.8, 0.02, 3.85], cap: -90 },
    { genre: 'meuble', nom: 'lampe-ba2-a', type: 'lampe_fil', p: [-3.8, 0.02, -3.4], cap: 0 },
    { genre: 'meuble', nom: 'lampe-ba2-b', type: 'lampe_fil', p: [3.6, 0.02, 3.2], cap: 0 },
  ];

  return {
    id: 'balise-emission',
    nom: 'La Salle d’émission',
    famille: 'tisserand',
    pieces: [
      {
        id: 'emission',
        nom: 'La Salle d’émission',
        contour: { forme: 'rect', de: [-L, -W], a: [L, W] },
        y0: -0.1,
        y1: H,
      },
    ],
    secrets: [{ lieu: 'ba2', p: [-1.2, 0.02, -1.6], cap: 0 }],
    elements,
    noeuds: [
      { id: 'dehors-entree', p: [-7.0, 0.02, 0] },
      { id: 'centre', p: [-3.2, 0.02, 0] },
      { id: 'cote-ba2', p: [-3.0, 0.02, -1.6] },
      { id: 'devant-ba2', p: [-1.2, 0.02, -1.6] },
      { id: 'couloir-g', p: [1.5, 0.02, -1.6] },
      { id: 'fond', p: [3.8, 0.02, 0] },
      { id: 'dehors-vide', p: [7.0, 0.02, 0] },
    ],
    passages: [
      { de: 'entree.av', vers: 'dehors-entree' },
      { de: 'entree.ar', vers: 'centre' },
      { de: 'centre', vers: 'cote-ba2' },
      { de: 'cote-ba2', vers: 'devant-ba2' },
      { de: 'devant-ba2', vers: 'couloir-g' },
      { de: 'couloir-g', vers: 'fond' },
      { de: 'fond', vers: 'sortie-vide.av' },
      { de: 'sortie-vide.ar', vers: 'dehors-vide' },
    ],
  };
}

/**
 * La Chambre de veille (`ba5`) : accrochée à la peau −Z de l'anneau, +x vers le vide étoilé.
 * Une seule personne vivait ici : une couche, une table, une fenêtre vers le vide, des signes d'attente.
 */
export function planVeille(): Plan {
  const R = VE.rayon_m;
  const H = VE.haut_m;
  // Encoches de siècles le long de l'allège de la fenêtre panoramique.
  const encoches: Element[] = Array.from({ length: 14 }, (_, i): Element => {
    const a = (-24 + i * 3.7) * (Math.PI / 180);
    const [x, z] = [Math.cos(a) * (R - 0.14), Math.sin(a) * (R - 0.14)];
    const haut = i % 5 === 4 ? 0.36 : 0.24;
    return {
      genre: 'tige',
      nom: `encoche-${i}`,
      a: [x, 0.56, z],
      b: [x, 0.56 + haut, z],
      r: 0.018,
      matiere: i === 13 ? 'resine' : 'cyan',
    };
  });
  const elements: Element[] = [
    // Disque de sol prolongé vers l'arrière pour s'ancrer solidement dans le tore de l'anneau.
    {
      genre: 'plancher',
      nom: 'sol',
      contour: { forme: 'disque', c: O, r: R },
      y: 0.02,
      e: 0.36,
      matiere: 'nacre',
    },
    {
      genre: 'plancher',
      nom: 'socle-anneau',
      contour: { forme: 'rect', de: [-5.4, -2.6], a: [0, 2.6] },
      y: 0.01,
      e: 0.6,
      matiere: 'ivoire',
    },
    // Palier d'entrée côté bâbord (+z).
    {
      genre: 'plancher',
      nom: 'palier',
      contour: { forme: 'rect', de: [-1.4, R - 0.1], a: [1.4, R + 1.4] },
      y: 0.02,
      e: 0.24,
      matiere: 'nacre',
    },
    {
      genre: 'murCourbe',
      nom: 'mur',
      c: O,
      r: R,
      a0: -180,
      a1: 180,
      y: 0,
      h: H,
      e: 0.26,
      ouvertures: [
        // Immense fenêtre panoramique face au vide (−Z de la Balise).
        { nom: 'fenetre-vide', a: 0, bas: 0.5, l: 4.0, h: 3.2, forme: 'arche', croisillons: false },
        // Porte d'entrée en iris côté bâbord.
        {
          nom: 'entree',
          a: 90,
          bas: 0,
          l: 1.9,
          h: 3.2,
          forme: 'arche',
          porte: { genre: 'iris', duree_s: 1.5 },
        },
      ],
    },
    {
      genre: 'toit',
      nom: 'voute',
      forme: 'voute',
      c: O,
      r: R + 0.14,
      y: H - 0.1,
      h: 1.5,
      e: 0.22,
      a0: -180,
      a1: 180,
      matiere: 'ivoire',
    },
    ...Array.from({ length: 6 }, (_, k): Element => {
      const a0 = (k / 6) * Math.PI;
      const a1 = ((k + 1) / 6) * Math.PI;
      return {
        genre: 'tige',
        nom: `porte-halo-${k}`,
        a: [Math.cos(a0) * 1.45, 2.0 + Math.sin(a0) * 1.45, R + 0.16],
        b: [Math.cos(a1) * 1.45, 2.0 + Math.sin(a1) * 1.45, R + 0.16],
        r: 0.032,
        matiere: 'fil',
      };
    }),
    ...encoches,

    // Une seule couche, tournée vers la fenêtre panoramique.
    { genre: 'meuble', nom: 'couche', type: 'couche', p: [0.3, 0.02, -1.85], cap: 0 },
    // Une seule table haute, un seul siège haut.
    { genre: 'meuble', nom: 'table', type: 'table_haute', p: [1.25, 0.02, 1.85], cap: 0 },
    { genre: 'meuble', nom: 'siege', type: 'siege_haut', p: [-0.85, 0.02, 1.45], cap: 15 },
    // Le rayonnage et le pupitre de Lisse.
    { genre: 'meuble', nom: 'rayonnage', type: 'rayonnage', p: [-2.95, 0.02, -1.05], cap: 20 },
    { genre: 'meuble', nom: 'pupitre', type: 'pupitre', p: [-2.3, 0.02, 0.7], cap: 0 },
    { genre: 'meuble', nom: 'lampe-veille', type: 'lampe_fil', p: [-2.3, 0.02, -2.5], cap: 0 },

    // Petits signes d'attente : la tasse oubliée, la lampe laissée allumée, les feuilles cousues.
    { genre: 'meuble', nom: 'tasse', type: 'bol', p: [1.6, 1.24, 1.55], cap: 0 },
    {
      genre: 'bloc',
      nom: 'lampe-table',
      p: [1.55, 1.22, 2.15],
      t: [0.2, 0.22, 0.2],
      arrondi: 0.08,
      matiere: 'resine',
    },
    { genre: 'objet', nom: 'feuilles', recette: 'carnets', p: [0.9, 1.24, 1.85], cap: 25 },
    { genre: 'objet', nom: 'pelotes-veille', recette: 'pelotes', p: [-2.9, 0.14, -1.55], cap: 0 },

    // Le clou d'ivoire et le fil roux enroulé autour.
    {
      genre: 'tige',
      nom: 'clou',
      a: [-3.52, 1.75, 0.0],
      b: [-3.22, 1.75, 0.0],
      r: 0.032,
      matiere: 'ivoire',
    },
    ...anneau('fil-roux-1', [-3.3, 1.75, 0.0], [0, 0, 1], [0, 1, 0], 0.16, 8, 0.022, 'rouge'),
    ...anneau('fil-roux-2', [-3.38, 1.75, 0.0], [0, 0, 1], [0, 1, 0], 0.12, 8, 0.02, 'rouge'),
    // Écheveaux roux en attente sur l'étagère.
    {
      genre: 'tige',
      nom: 'echev-1',
      a: [-3.1, 0.88, -0.55],
      b: [-2.82, 0.88, -0.55],
      r: 0.065,
      matiere: 'rouge',
    },
    {
      genre: 'tige',
      nom: 'echev-2',
      a: [-3.1, 0.88, -0.75],
      b: [-2.82, 0.88, -0.75],
      r: 0.065,
      matiere: 'fil',
    },
    {
      genre: 'tige',
      nom: 'echev-3',
      a: [-3.1, 1.5, -1.2],
      b: [-2.82, 1.5, -1.2],
      r: 0.065,
      matiere: 'rouge',
    },
  ];

  return {
    id: 'balise-veille',
    nom: 'La Chambre de veille',
    famille: 'tisserand',
    pieces: [
      {
        id: 'veille',
        nom: 'La Chambre de veille',
        contour: { forme: 'disque', c: O, r: R },
        y0: -0.1,
        y1: H + 1.5,
      },
    ],
    secrets: [{ lieu: 'ba5', p: [-1.4, 0.02, -0.2], cap: 0 }],
    elements,
    noeuds: [
      { id: 'dehors', p: [0, 0.02, R + 1.3] },
      { id: 'centre', p: [0.3, 0.02, 0.1] },
      { id: 'fenetre', p: [2.5, 0.02, -0.1] },
      { id: 'devant-ba5', p: [-1.0, 0.02, -0.2] },
    ],
    passages: [
      { de: 'entree.av', vers: 'dehors' },
      { de: 'entree.ar', vers: 'centre' },
      { de: 'centre', vers: 'fenetre' },
      { de: 'centre', vers: 'devant-ba5' },
    ],
  };
}

/** Installe les deux salles tisserandes sur le volume de la Balise et cale les ancres ba2 et ba5. */
export function habillerBalise(
  v: { batis?: Batis | undefined; ancres?: ReadonlyMap<string, ReturnType<typeof v3>> | undefined },
  R: number,
): Batis {
  const emission = new Bati(
    planEmission(),
    poseBati(v3(0, EM.y_m, EM.z_m), v3(0, 1, 0), v3(0, EM.y_m, EM.z_m - 10)),
  );
  const veille = new Bati(
    planVeille(),
    poseBati(v3(0, VE.y_m, VE.z_m), v3(0, 1, 0), v3(0, VE.y_m, VE.z_m - 10)),
  );
  const batis = new Batis([emission, veille], R);
  v.batis = batis;
  const ancres = new Map(v.ancres);
  for (const lieu of ['ba2', 'ba5']) {
    const s = batis.secret(lieu);
    if (s) ancres.set(lieu, s.p);
  }
  v.ancres = ancres;
  return batis;
}
