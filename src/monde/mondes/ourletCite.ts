/**
 * La Cité enfouie (ou7, Ourlet, EVO-17e) : sous le puits de 17:30 (ou6).
 * Deux rues couvertes (la Rue des Anneaux et la Rue du Feutre) convergent vers la Placette des Épingles,
 * où le mur nu garde les trous d'une immense tapisserie détissée. Six maisons mitoyennes sur deux niveaux,
 * brodées d'anneaux et pleines de portes tisserandes lentes : trop de portes pour une seule fin de boucle.
 */
import { OURLET_DEMEURES } from '../../config/valeurs';
import type {
  Element,
  Matiere,
  Noeud,
  Ouverture,
  Passage,
  PieceMaison,
  Plan,
  XYZ,
  XZ,
} from '../batir/types';

const C = OURLET_DEMEURES.cite;
const E = C.etage_m;
const H_MAISON = 6.4;
const VOUTE = C.voute_m;
const DUREE = C.porte_s;
const MARCHE = OURLET_DEMEURES.marche_m;

/** Petit anneau brodé sur une façade (motif distinctif par maison). */
function anneauBrod(
  nom: string,
  cx: number,
  cy: number,
  cz: number,
  ax: XYZ,
  ay: XYZ,
  r: number,
  nb: number,
  trous: number,
  matiere: Matiere,
): Element[] {
  const out: Element[] = [];
  const pt = (k: number): XYZ => {
    const a = (k / nb) * 2 * Math.PI;
    const [ca, sa] = [Math.cos(a) * r, Math.sin(a) * r];
    return [cx + ax[0] * ca + ay[0] * sa, cy + ax[1] * ca + ay[1] * sa, cz + ax[2] * ca + ay[2] * sa]; // prettier-ignore
  };
  for (let k = 0; k < nb - trous; k++) {
    out.push({ genre: 'tige', nom: `${nom}-${k}`, a: pt(k), b: pt(k + 1), r: 0.025, matiere });
  }
  return out;
}

/** Arche-nervure parabolique couvrant une rue d'un mur à l'autre. */
function nervureRue(
  nom: string,
  axe: 'x' | 'z',
  pos: number,
  demi: number,
  hBase: number,
  hSommet: number,
): Element[] {
  const n = 6;
  const pt = (i: number): XYZ => {
    const k = -1 + (2 * i) / n;
    const c = k * demi;
    const y = hBase + (hSommet - hBase) * (1 - k * k);
    return axe === 'x' ? [pos, y, c] : [c, y, pos];
  };
  return Array.from({ length: n }, (_, i): Element => ({
    genre: 'tige',
    nom: `${nom}-${i}`,
    a: pt(i),
    b: pt(i + 1),
    r: 0.06,
    matiere: i === 2 || i === 3 ? 'cyan' : 'ivoire',
  }));
}

interface ConfigMaison {
  id: string;
  nom: string;
  /** Coin min et max au sol ; la façade sur rue est celle qui porte la porte. */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Face sur rue : 'sud' (+z), 'nord' (−z), ou 'est' (+x). */
  face: 'sud' | 'nord' | 'est';
  /** Genre des portes (rdc, étage), et nombre de brins manquants dans l'anneau brodé. */
  porteBas: 'iris' | 'coulissante' | 'battante';
  porteHaut: 'iris' | 'coulissante' | 'battante';
  trousAnneau: number;
  /** Vrai si la maison possède un escalier tisserand ; faux pour une échelle. */
  escalier: boolean;
  /** Décor propre à la maison (un métier, une couche, des rayonnages…). */
  decor: 'couture' | 'lecture' | 'veilleur' | 'mesures' | 'metier' | 'reserve';
}

/**
 * Construit une maison mitoyenne sur deux niveaux, dans un repère local interne où :
 * - `u ∈ [0, L]` longe la façade sur rue (la porte est au milieu) ;
 * - `w ∈ [0, P]` s'enfonce depuis la rue vers l'arrière.
 */
function batirMaison(m: ConfigMaison): {
  pieces: Plan['pieces'];
  elements: Element[];
  noeuds: Noeud[];
  passages: Passage[];
} {
  const L = m.face === 'est' ? m.z1 - m.z0 : m.x1 - m.x0;
  const P = m.face === 'est' ? m.x1 - m.x0 : m.z1 - m.z0;
  // Transformation (u, w) → (x, z) dans le repère de la Cité.
  const vers = (u: number, w: number): XZ => {
    if (m.face === 'sud') return [m.x0 + u, m.z1 - w];
    if (m.face === 'nord') return [m.x1 - u, m.z0 + w];
    return [m.x1 - w, m.z0 + u];
  };
  const pt3 = (u: number, y: number, w: number): XYZ => {
    const [x, z] = vers(u, w);
    return [x, y, z];
  };
  // Cap (degrés) regardant vers +w (fond), +u.
  const capW = m.face === 'sud' ? -90 : m.face === 'nord' ? 90 : 180;
  const capU = m.face === 'sud' ? 0 : m.face === 'nord' ? 180 : 90;
  // Axe tangent +u pour les anneaux brodés.
  const axU: XYZ = m.face === 'sud' ? [1, 0, 0] : m.face === 'nord' ? [-1, 0, 0] : [0, 0, 1];
  const contour = { forme: 'rect' as const, de: [m.x0, m.z0] as XZ, a: [m.x1, m.z1] as XZ };
  const elements: Element[] = [
    // Planchers et plafond.
    { genre: 'plancher', nom: `${m.id}-sol`, contour, y: 0.02, e: 0.24 },
    { genre: 'plafond', nom: `${m.id}-plaf`, contour, y: H_MAISON, e: 0.22, matiere: 'ivoire' },
  ];
  // Trémie de l'escalier (ou de l'échelle) le long du mur du fond (`w ∈ [P-1.22, P-0.12]`).
  const trou: XZ[] = m.escalier
    ? [vers(1.1, P - 1.22), vers(3.6, P - 1.22), vers(3.6, P - 0.12), vers(1.1, P - 0.12)]
    : [vers(0.65, P - 1.2), vers(1.55, P - 1.2), vers(1.55, P - 0.18), vers(0.65, P - 0.18)];
  elements.push({
    genre: 'plancher',
    nom: `${m.id}-etage`,
    contour,
    y: E,
    e: 0.2,
    matiere: 'nacre',
    trous: [{ forme: 'points', points: trou }],
  });

  // Façade sur rue : porte d'entrée + fenêtre hexagonale à l'étage + anneau brodé.
  const ouv: Ouverture[] = [
    {
      nom: `${m.id}-porte`,
      u: L * 0.5,
      bas: 0,
      l: 1.35,
      h: 2.7,
      forme: 'arche',
      porte: { genre: m.porteBas, vers: 1, cote: 1, duree_s: DUREE },
    },
    {
      nom: `${m.id}-fen`,
      u: L * 0.5,
      bas: E + 1.0,
      l: 1.1,
      h: 1.1,
      forme: 'hexagone',
      croisillons: true,
    },
  ];
  // En orientant la façade de `u=0` à `u=L`, `n = (uz, 0, -ux)` pointe vers la rue (−w).
  elements.push({
    genre: 'mur',
    nom: `${m.id}-facade`,
    de: vers(0, 0),
    a: vers(L, 0),
    y: 0,
    h: H_MAISON,
    e: 0.2,
    ouvertures: ouv,
  });
  // Anneau brodé juste au-dessus de la porte (côté rue : w = -0.14).
  const [ax, , az] = pt3(L * 0.5, 3.35, -0.14);
  elements.push(
    ...anneauBrod(
      `${m.id}-brod`,
      ax,
      3.35,
      az,
      axU,
      [0, 1, 0],
      0.52,
      8,
      m.trousAnneau,
      m.trousAnneau > 2 ? 'cyan' : 'fil',
    ),
  );

  // Cloison d'étage qui sépare le palier d'arrivée (fond) de la chambre à l'étage (côté rue).
  const cloisonW = P - 1.4;
  elements.push({
    genre: 'mur',
    nom: `${m.id}-cloison-haut`,
    de: vers(0.05, cloisonW),
    a: vers(L - 0.05, cloisonW),
    y: E,
    h: H_MAISON - E,
    e: 0.16,
    matiere: 'ivoire',
    ouvertures: [
      {
        nom: `${m.id}-porte-haut`,
        u: L - 0.95,
        bas: 0,
        l: 1.3,
        h: 2.45,
        forme: 'arche',
        porte: { genre: m.porteHaut, vers: -1, cote: -1, duree_s: DUREE + 0.2 },
      },
    ],
  });

  // Escalier tisserand ou échelle.
  const noeuds: Noeud[] = [];
  const passages: Passage[] = [];
  if (m.escalier) {
    // Monte de u=1.1 à u=3.6 le long du mur du fond ; la cloison d'étage ferme le côté rue.
    const pEsc = vers(1.1, P - 0.68);
    elements.push({
      genre: 'escalier',
      nom: `${m.id}-esc`,
      forme: 'droit',
      pied: pEsc,
      cap: capU,
      largeur: 0.9,
      y0: 0.02,
      y1: E,
      longueur: 2.5,
      marche_m: MARCHE,
    });
  } else {
    // Échelle à la tisserande le long du mur de côté.
    elements.push({
      genre: 'echelle',
      nom: `${m.id}-ech`,
      pied: vers(0.7, P - 0.68),
      cap: capU + 180,
      y0: 0.02,
      y1: E,
      largeur: 0.62,
      matiere: 'ivoire',
    });
    noeuds.push(
      { id: `${m.id}-ech-bas`, p: pt3(1.25, 0.02, P - 0.68) },
      { id: `${m.id}-ech-haut`, p: pt3(1.65, E, P - 0.68) },
    );
  }

  // Lampes (une en bas, une en haut).
  elements.push(
    {
      genre: 'meuble',
      nom: `${m.id}-lampe-b`,
      type: 'lampe_fil',
      p: pt3(0.65, 0.02, 0.65),
      cap: 0,
    },
    { genre: 'meuble', nom: `${m.id}-lampe-h`, type: 'lampe_fil', p: pt3(0.7, E, 0.65), cap: 0 },
  );

  // Mobilier varié par maison (contre le mur opposé à l'escalier pour garder le couloir libre).
  if (m.decor === 'couture') {
    elements.push(
      {
        genre: 'meuble',
        nom: `${m.id}-table`,
        type: 'table_haute',
        p: pt3(L - 1.15, 0.02, 1.55),
        cap: capU,
      },
      {
        genre: 'meuble',
        nom: `${m.id}-siege`,
        type: 'siege_haut',
        p: pt3(L - 0.7, 0.02, 0.6),
        cap: capW,
      },
      { genre: 'meuble', nom: `${m.id}-couche`, type: 'couche', p: pt3(1.65, E, 0.75), cap: capU },
      {
        genre: 'objet',
        nom: `${m.id}-pelotes`,
        recette: 'pelotes',
        p: pt3(L - 1.15, 1.22, 1.55),
        cap: 20,
      },
    );
  } else if (m.decor === 'lecture') {
    elements.push(
      {
        genre: 'meuble',
        nom: `${m.id}-rayon`,
        type: 'rayonnage',
        p: pt3(L - 0.48, 0.02, 1.65),
        cap: capU + 180,
      },
      {
        genre: 'meuble',
        nom: `${m.id}-pupitre`,
        type: 'pupitre',
        p: pt3(L - 1.35, 0.02, 1.4),
        cap: capU + 180,
      },
      {
        genre: 'meuble',
        nom: `${m.id}-siege`,
        type: 'siege_haut',
        p: pt3(1.15, E, 0.9),
        cap: capW,
      },
      { genre: 'objet', nom: `${m.id}-carnets`, recette: 'carnets', p: pt3(2.2, E, 0.6), cap: 40 },
    );
  } else if (m.decor === 'veilleur') {
    elements.push(
      { genre: 'meuble', nom: `${m.id}-couche-h`, type: 'couche', p: pt3(1.5, E, 0.78), cap: capU },
      {
        genre: 'meuble',
        nom: `${m.id}-pupitre`,
        type: 'pupitre',
        p: pt3(L - 0.85, 0.02, 1.55),
        cap: capU + 180,
      },
      {
        genre: 'bloc',
        nom: `${m.id}-veille`,
        p: pt3(L - 0.75, 0.02, 0.65),
        t: [0.22, 0.24, 0.22],
        arrondi: 0.08,
        matiere: 'resine',
      },
    );
  } else if (m.decor === 'mesures') {
    elements.push(
      {
        genre: 'meuble',
        nom: `${m.id}-table`,
        type: 'table_haute',
        p: pt3(L - 1.15, 0.02, 1.55),
        cap: 0,
      },
      { genre: 'meuble', nom: `${m.id}-rayon`, type: 'rayonnage', p: pt3(1.6, E, 0.48), cap: capW },
      {
        genre: 'tige',
        nom: `${m.id}-regle`,
        a: pt3(L - 0.4, 0.2, 2.55),
        b: pt3(L - 0.4, 2.8, 2.55),
        r: 0.04,
        matiere: 'cyan',
      },
    );
  } else if (m.decor === 'metier') {
    elements.push(
      {
        genre: 'meuble',
        nom: `${m.id}-rayon`,
        type: 'rayonnage',
        p: pt3(L - 0.52, 0.02, 1.65),
        cap: capU + 180,
      },
      {
        genre: 'tige',
        nom: `${m.id}-cadre-a`,
        a: pt3(0.45, 0.1, 0.9),
        b: pt3(0.45, 2.5, 0.9),
        r: 0.045,
        matiere: 'ivoire',
      },
      {
        genre: 'tige',
        nom: `${m.id}-cadre-b`,
        a: pt3(0.45, 0.1, 2.1),
        b: pt3(0.45, 2.5, 2.1),
        r: 0.045,
        matiere: 'ivoire',
      },
      {
        genre: 'tige',
        nom: `${m.id}-trame`,
        a: pt3(0.45, 1.4, 0.9),
        b: pt3(0.45, 1.4, 2.1),
        r: 0.03,
        matiere: 'fil',
      },
      { genre: 'meuble', nom: `${m.id}-couche`, type: 'couche', p: pt3(1.5, E, 0.78), cap: capU },
    );
  } else {
    elements.push(
      {
        genre: 'meuble',
        nom: `${m.id}-rayon`,
        type: 'rayonnage',
        p: pt3(L - 0.52, 0.02, 1.6),
        cap: capU + 180,
      },
      {
        genre: 'meuble',
        nom: `${m.id}-siege`,
        type: 'siege_haut',
        p: pt3(0.85, 0.02, 1.55),
        cap: capU,
      },
      { genre: 'meuble', nom: `${m.id}-table`, type: 'table_haute', p: pt3(1.2, E, 0.95), cap: 0 },
      {
        genre: 'objet',
        nom: `${m.id}-cruche`,
        recette: 'cruche',
        p: pt3(1.2, E + 1.22, 0.95),
        cap: 15,
      },
    );
  }

  // Nœuds et passages de la maison (du seuil de la porte à la pièce du bas, puis à l'étage).
  noeuds.push(
    { id: `${m.id}-rdc`, p: pt3(L * 0.5, 0.02, 1.75) },
    ...(m.escalier
      ? [
          { id: `${m.id}-cote`, p: pt3(0.65, 0.02, 2.0) },
          { id: `${m.id}-approche`, p: pt3(0.65, 0.02, P - 1.35) },
        ]
      : [{ id: `${m.id}-approche`, p: pt3(L * 0.5, 0.02, P - 1.55) }]),
    { id: `${m.id}-palier`, p: pt3(L - 0.68, E, P - 0.68) },
    { id: `${m.id}-chambre`, p: pt3(L - 1.15, E, 1.65) },
  );
  passages.push(
    { de: `${m.id}-porte.ar`, vers: `${m.id}-rdc` },
    ...(m.escalier
      ? [
          { de: `${m.id}-rdc`, vers: `${m.id}-cote` },
          { de: `${m.id}-cote`, vers: `${m.id}-approche` },
          { de: `${m.id}-approche`, vers: `${m.id}-esc.bas` },
          { de: `${m.id}-esc.haut`, vers: `${m.id}-palier` },
        ]
      : [
          { de: `${m.id}-rdc`, vers: `${m.id}-approche` },
          { de: `${m.id}-rdc`, vers: `${m.id}-ech-bas` },
          { de: `${m.id}-ech-bas`, vers: `${m.id}-ech-haut`, saut: true },
          { de: `${m.id}-ech-haut`, vers: `${m.id}-palier` },
        ]),
    { de: `${m.id}-palier`, vers: `${m.id}-porte-haut.av` },
    { de: `${m.id}-porte-haut.ar`, vers: `${m.id}-chambre` },
  );

  return {
    pieces: [
      { id: `${m.id}-bas`, nom: `${m.nom} (bas)`, contour, y0: -0.1, y1: E - 0.1 },
      { id: `${m.id}-haut`, nom: `${m.nom} (étage)`, contour, y0: E - 0.1, y1: H_MAISON + 0.1 },
    ],
    elements,
    noeuds,
    passages,
  };
}

/** Les six maisons mitoyennes (4 le long de la Rue des Anneaux, 2 le long de la Rue du Feutre). */
const MAISONS: readonly ConfigMaison[] = [
  {
    id: 'm1',
    nom: 'Maison des brins',
    x0: 8.8,
    x1: 13.4,
    z0: -6.2,
    z1: -1.9,
    face: 'sud',
    porteBas: 'iris',
    porteHaut: 'coulissante',
    trousAnneau: 0,
    escalier: true,
    decor: 'couture',
  },
  {
    id: 'm2',
    nom: 'Maison des rouleaux',
    x0: 4.2,
    x1: 8.8,
    z0: -6.2,
    z1: -1.9,
    face: 'sud',
    porteBas: 'iris',
    porteHaut: 'iris',
    trousAnneau: 1,
    escalier: true,
    decor: 'lecture',
  },
  {
    id: 'm3',
    nom: 'Maison du veilleur',
    x0: 8.8,
    x1: 13.4,
    z0: 1.9,
    z1: 6.2,
    face: 'nord',
    porteBas: 'battante',
    porteHaut: 'iris',
    trousAnneau: 1,
    escalier: true,
    decor: 'veilleur',
  },
  {
    id: 'm4',
    nom: 'Maison des mesures',
    x0: 4.2,
    x1: 8.8,
    z0: 1.9,
    z1: 6.2,
    face: 'nord',
    porteBas: 'iris',
    porteHaut: 'coulissante',
    trousAnneau: 2,
    escalier: true,
    decor: 'mesures',
  },
  {
    id: 'm5',
    nom: 'Maison du métier défait',
    x0: -6.2,
    x1: -1.9,
    z0: -8.8,
    z1: -4.2,
    face: 'est',
    porteBas: 'iris',
    porteHaut: 'battante',
    trousAnneau: 3,
    escalier: false,
    decor: 'metier',
  },
  {
    id: 'm6',
    nom: 'Maison de la réserve',
    x0: -6.2,
    x1: -1.9,
    z0: -13.4,
    z1: -8.8,
    face: 'est',
    porteBas: 'iris',
    porteHaut: 'iris',
    trousAnneau: 4,
    escalier: false,
    decor: 'reserve',
  },
];

/** Trous d'épingles sur le grand mur nu de la placette (x = -4.08). */
function murAuxEpingles(): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * Math.PI;
    const y = 3.2 + Math.sin(a) * 2.1;
    const z = Math.cos(a) * 2.6;
    out.push({
      genre: 'tige',
      nom: `epingle-trou-${i}`,
      a: [-4.16, y, z],
      b: [-4.02, y, z],
      r: i % 4 === 0 ? 0.05 : 0.032,
      matiere: i % 4 === 0 ? 'resine' : 'cyan',
    });
  }
  // Quelques trous d'attache en haut là où pendait la tapisserie.
  for (const z of [-2.4, -1.2, 0, 1.2, 2.4]) {
    out.push({
      genre: 'bloc',
      nom: `epingle-haut-${z}`,
      p: [-4.1, 5.4, z],
      t: [0.06, 0.14, 0.14],
      arrondi: 0.03,
      matiere: 'suie',
    });
  }
  return out;
}

export function planCiteEnfouie(): Plan {
  const built = MAISONS.map(batirMaison);
  const elements: Element[] = [
    // --- Sols et voûtes des deux rues couvertes et de la placette ---
    {
      genre: 'plancher',
      nom: 'sol-rue-anneaux',
      contour: { forme: 'rect', de: [4.1, -2.0], a: [13.5, 2.0] },
      y: 0.02,
      e: 0.28,
      matiere: 'nacre',
    },
    {
      genre: 'plafond',
      nom: 'plaf-rue-anneaux',
      contour: { forme: 'rect', de: [4.1, -2.0], a: [13.5, 2.0] },
      y: VOUTE,
      e: 0.24,
      matiere: 'ivoire',
    },
    {
      genre: 'plancher',
      nom: 'sol-placette',
      contour: { forme: 'rect', de: [-4.3, -4.3], a: [4.3, 4.3] },
      y: 0.02,
      e: 0.28,
      matiere: 'nacre',
    },
    {
      genre: 'plafond',
      nom: 'plaf-placette',
      contour: { forme: 'rect', de: [-4.3, -4.3], a: [4.3, 4.3] },
      y: VOUTE + 0.8,
      e: 0.24,
      matiere: 'ivoire',
    },
    {
      genre: 'plancher',
      nom: 'sol-rue-feutre',
      contour: { forme: 'rect', de: [-2.0, -13.5], a: [2.0, -4.1] },
      y: 0.02,
      e: 0.28,
      matiere: 'nacre',
    },
    {
      genre: 'plafond',
      nom: 'plaf-rue-feutre',
      contour: { forme: 'rect', de: [-2.0, -13.5], a: [2.0, -4.1] },
      y: VOUTE,
      e: 0.24,
      matiere: 'ivoire',
    },

    // --- Portail d'entrée (x = 13.4), porte de la Placette (x = 4.2) et passage vers la Rue du Feutre (z = -4.2) ---
    {
      genre: 'mur',
      nom: 'mur-entree',
      de: [13.4, -2.0],
      a: [13.4, 2.0],
      y: 0,
      h: VOUTE,
      e: 0.24,
      sommet: 'droit',
      ouvertures: [
        {
          nom: 'entree',
          u: 2.0,
          bas: 0,
          l: 2.0,
          h: 3.4,
          forme: 'arche',
          porte: { genre: 'iris', duree_s: 2.0 },
        },
      ],
    },
    {
      genre: 'mur',
      nom: 'mur-placette-entree',
      de: [4.2, -2.0],
      a: [4.2, 2.0],
      y: 0,
      h: VOUTE + 0.8,
      e: 0.2,
      sommet: 'droit',
      ouvertures: [
        {
          nom: 'porte-placette',
          u: 2.0,
          bas: 0,
          l: 2.0,
          h: 3.4,
          forme: 'arche',
          porte: { genre: 'iris', duree_s: 2.0 },
        },
      ],
    },
    {
      genre: 'mur',
      nom: 'mur-feutre-entree',
      de: [-2.0, -4.2],
      a: [2.0, -4.2],
      y: 0,
      h: VOUTE + 0.8,
      e: 0.2,
      sommet: 'droit',
      ouvertures: [
        {
          nom: 'porte-feutre',
          u: 2.0,
          bas: 0,
          l: 2.0,
          h: 3.4,
          forme: 'arche',
          porte: { genre: 'iris', duree_s: 2.0 },
        },
      ],
    },
    // Bandeaux hauts fermant les rues couvertes et la placette au-dessus des toits des maisons (6,4 → 7,4 / 8,2 m).
    {
      genre: 'mur',
      nom: 'haut-rue-a-n',
      de: [4.2, -1.9],
      a: [13.4, -1.9],
      y: H_MAISON,
      h: VOUTE - H_MAISON + 0.05,
      e: 0.2,
      matiere: 'ivoire',
    },
    {
      genre: 'mur',
      nom: 'haut-rue-a-s',
      de: [4.2, 1.9],
      a: [13.4, 1.9],
      y: H_MAISON,
      h: VOUTE - H_MAISON + 0.05,
      e: 0.2,
      matiere: 'ivoire',
    },
    {
      genre: 'mur',
      nom: 'haut-rue-f-o',
      de: [-1.9, -13.4],
      a: [-1.9, -4.2],
      y: H_MAISON,
      h: VOUTE - H_MAISON + 0.05,
      e: 0.2,
      matiere: 'ivoire',
    },
    {
      genre: 'mur',
      nom: 'haut-placette-no',
      de: [-4.2, -4.2],
      a: [-1.9, -4.2],
      y: H_MAISON,
      h: VOUTE + 0.8 - H_MAISON + 0.05,
      e: 0.2,
      matiere: 'ivoire',
    },
    {
      genre: 'mur',
      nom: 'haut-placette-en',
      de: [4.2, -4.2],
      a: [4.2, -1.9],
      y: H_MAISON,
      h: VOUTE + 0.8 - H_MAISON + 0.05,
      e: 0.2,
      matiere: 'ivoire',
    },
    {
      genre: 'mur',
      nom: 'haut-placette-es',
      de: [4.2, 1.9],
      a: [4.2, 4.2],
      y: H_MAISON,
      h: VOUTE + 0.8 - H_MAISON + 0.05,
      e: 0.2,
      matiere: 'ivoire',
    },

    // --- Murs extérieurs des maisons (mitoyens : chacun écrit une seule fois) ---
    {
      genre: 'mur',
      nom: 'ext-nord-m12',
      de: [4.2, -6.2],
      a: [13.4, -6.2],
      y: 0,
      h: H_MAISON,
      e: 0.2,
    },
    {
      genre: 'mur',
      nom: 'ext-est-m1',
      de: [13.4, -6.2],
      a: [13.4, -1.9],
      y: 0,
      h: H_MAISON,
      e: 0.2,
    },
    {
      genre: 'mur',
      nom: 'ext-ouest-m2',
      de: [4.2, -6.2],
      a: [4.2, -1.9],
      y: 0,
      h: H_MAISON,
      e: 0.2,
    },
    { genre: 'mur', nom: 'mit-m1-m2', de: [8.8, -6.2], a: [8.8, -1.9], y: 0, h: H_MAISON, e: 0.18 },

    { genre: 'mur', nom: 'ext-sud-m34', de: [4.2, 6.2], a: [13.4, 6.2], y: 0, h: H_MAISON, e: 0.2 },
    { genre: 'mur', nom: 'ext-est-m3', de: [13.4, 1.9], a: [13.4, 6.2], y: 0, h: H_MAISON, e: 0.2 },
    { genre: 'mur', nom: 'ext-ouest-m4', de: [4.2, 1.9], a: [4.2, 6.2], y: 0, h: H_MAISON, e: 0.2 },
    { genre: 'mur', nom: 'mit-m3-m4', de: [8.8, 1.9], a: [8.8, 6.2], y: 0, h: H_MAISON, e: 0.18 },

    {
      genre: 'mur',
      nom: 'ext-ouest-m56',
      de: [-6.2, -13.4],
      a: [-6.2, -4.2],
      y: 0,
      h: H_MAISON,
      e: 0.2,
    },
    {
      genre: 'mur',
      nom: 'ext-nord-m6',
      de: [-6.2, -13.4],
      a: [-1.9, -13.4],
      y: 0,
      h: H_MAISON,
      e: 0.2,
    },
    {
      genre: 'mur',
      nom: 'ext-sud-m5',
      de: [-6.2, -4.2],
      a: [-1.9, -4.2],
      y: 0,
      h: H_MAISON,
      e: 0.2,
    },
    {
      genre: 'mur',
      nom: 'mit-m5-m6',
      de: [-6.2, -8.8],
      a: [-1.9, -8.8],
      y: 0,
      h: H_MAISON,
      e: 0.18,
    },

    // --- Murs de la placette et de la Rue du Feutre ---
    {
      genre: 'mur',
      nom: 'mur-epingles',
      de: [-4.2, -4.2],
      a: [-4.2, 4.2],
      y: 0,
      h: VOUTE + 0.8,
      e: 0.24,
    },
    {
      genre: 'mur',
      nom: 'mur-placette-sud',
      de: [-4.2, 4.2],
      a: [4.2, 4.2],
      y: 0,
      h: VOUTE + 0.8,
      e: 0.24,
    },
    {
      genre: 'mur',
      nom: 'mur-placette-ne',
      de: [1.9, -4.2],
      a: [4.2, -4.2],
      y: 0,
      h: VOUTE + 0.8,
      e: 0.2,
    },
    {
      genre: 'mur',
      nom: 'mur-feutre-est',
      de: [1.9, -13.4],
      a: [1.9, -4.2],
      y: 0,
      h: VOUTE,
      e: 0.2,
    },
    {
      genre: 'mur',
      nom: 'mur-feutre-fond',
      de: [-1.9, -13.4],
      a: [1.9, -13.4],
      y: 0,
      h: VOUTE,
      e: 0.22,
      matiere: 'treillis',
    },

    // --- L'escalier qui finit dans le feutre (clin d'œil au récit) ---
    {
      genre: 'escalier',
      nom: 'esc-feutre',
      forme: 'droit',
      pied: [0.3, -11.9],
      cap: -90,
      largeur: 1.3,
      y0: 0.02,
      y1: 1.7,
      longueur: 1.35,
      marche_m: 0.42,
      matiere: 'treillis',
    },

    // --- Arches paraboliques couvrant les deux rues et motif de la placette ---
    ...nervureRue('nerv-a1', 'x', 11.4, 1.9, 4.4, VOUTE - 0.12),
    ...nervureRue('nerv-a2', 'x', 8.8, 1.9, 4.4, VOUTE - 0.12),
    ...nervureRue('nerv-a3', 'x', 6.2, 1.9, 4.4, VOUTE - 0.12),
    ...nervureRue('nerv-f1', 'z', -6.6, 1.9, 4.4, VOUTE - 0.12),
    ...nervureRue('nerv-f2', 'z', -9.4, 1.9, 4.4, VOUTE - 0.12),
    ...nervureRue('nerv-f3', 'z', -12.0, 1.9, 4.4, VOUTE - 0.12),
    ...anneauBrod('placette-sol', 0, 0.04, 0, [1, 0, 0], [0, 0, 1], 2.5, 12, 0, 'cyan'),
    ...murAuxEpingles(),
    // Un anneau brisé sur le mur Sud de la placette.
    ...anneauBrod('placette-brise', 0, 3.6, 4.05, [1, 0, 0], [0, 1, 0], 1.8, 12, 3, 'fil'),

    // --- Mobilier des rues et de la placette ---
    { genre: 'meuble', nom: 'lamp-a1', type: 'lampe_fil', p: [8.8, 0.02, -1.25], cap: 0 },
    { genre: 'meuble', nom: 'lamp-a2', type: 'lampe_fil', p: [8.8, 0.02, 1.25], cap: 0 },
    { genre: 'meuble', nom: 'lamp-p1', type: 'lampe_fil', p: [-2.8, 0.02, -2.8], cap: 0 },
    { genre: 'meuble', nom: 'lamp-p2', type: 'lampe_fil', p: [-2.8, 0.02, 2.8], cap: 0 },
    { genre: 'meuble', nom: 'lamp-p3', type: 'lampe_fil', p: [2.8, 0.02, 2.8], cap: 0 },
    { genre: 'meuble', nom: 'lamp-f1', type: 'lampe_fil', p: [1.1, 0.02, -7.8], cap: 0 },
    { genre: 'meuble', nom: 'lamp-f2', type: 'lampe_fil', p: [1.1, 0.02, -10.4], cap: 0 },
    { genre: 'meuble', nom: 'pupitre-ou7', type: 'pupitre', p: [-3.35, 0.02, 1.3], cap: 0 },
    { genre: 'meuble', nom: 'siege-placette', type: 'siege_haut', p: [0.5, 0.02, 3.35], cap: -90 },
    {
      genre: 'bloc',
      nom: 'veille-placette',
      p: [-3.5, 0.02, -1.6],
      t: [0.24, 0.28, 0.24],
      arrondi: 0.08,
      matiere: 'resine',
    },
    {
      genre: 'bloc',
      nom: 'veille-rue-a1',
      p: [11.8, 0.02, -1.35],
      t: [0.22, 0.26, 0.22],
      arrondi: 0.08,
      matiere: 'resine',
    },
    {
      genre: 'bloc',
      nom: 'veille-rue-a2',
      p: [6.0, 0.02, 1.35],
      t: [0.22, 0.26, 0.22],
      arrondi: 0.08,
      matiere: 'resine',
    },
    {
      genre: 'bloc',
      nom: 'veille-rue-f1',
      p: [1.25, 0.02, -9.2],
      t: [0.22, 0.26, 0.22],
      arrondi: 0.08,
      matiere: 'resine',
    },
  ];

  const pieces: PieceMaison[] = [
    // Chaque rue englobe l'épaisseur de ses murs (±0,16 m) pour que les tranches des cadres soient éclairées.
    {
      id: 'rue-anneaux',
      nom: 'La rue des Anneaux',
      contour: { forme: 'rect', de: [4.04, -2.06], a: [13.56, 2.06] },
      y0: -0.1,
      y1: VOUTE,
    },
    {
      id: 'placette',
      nom: 'La placette des Épingles',
      contour: { forme: 'rect', de: [-4.36, -4.36], a: [4.36, 4.36] },
      y0: -0.1,
      y1: VOUTE + 0.8,
    },
    {
      id: 'rue-feutre',
      nom: 'La rue du Feutre',
      contour: { forme: 'rect', de: [-2.06, -13.56], a: [2.06, -4.04] },
      y0: -0.1,
      y1: VOUTE,
    },
  ];
  const noeuds: Noeud[] = [
    { id: 'dehors', p: [14.8, 0.02, 0] },
    { id: 'rue-a-est', p: [11.1, 0.02, 0] },
    { id: 'rue-a-ouest', p: [6.5, 0.02, 0] },
    { id: 'placette', p: [0, 0.02, 0] },
    { id: 'devant-ou7', p: [-2.4, 0.02, 0.2] },
    { id: 'placette-nord', p: [0, 0.02, -2.9] },
    { id: 'rue-f-sud', p: [0, 0.02, -6.5] },
    { id: 'rue-f-nord', p: [0, 0.02, -10.0] },
    { id: 'rue-f-fond', p: [0.3, 0.02, -11.1] },
  ];
  const passages: Passage[] = [
    { de: 'entree.av', vers: 'dehors' },
    { de: 'entree.ar', vers: 'rue-a-est' },
    { de: 'rue-a-est', vers: 'rue-a-ouest' },
    { de: 'rue-a-ouest', vers: 'porte-placette.av' },
    { de: 'porte-placette.ar', vers: 'placette' },
    { de: 'placette', vers: 'devant-ou7' },
    { de: 'placette', vers: 'placette-nord' },
    { de: 'placette-nord', vers: 'porte-feutre.av' },
    { de: 'porte-feutre.ar', vers: 'rue-f-sud' },
    { de: 'rue-f-sud', vers: 'rue-f-nord' },
    { de: 'rue-f-nord', vers: 'rue-f-fond' },
    { de: 'rue-f-fond', vers: 'esc-feutre.bas' },
    // Liens entre les rues et le seuil extérieur de chaque maison.
    { de: 'rue-a-est', vers: 'm1-porte.av' },
    { de: 'rue-a-ouest', vers: 'm2-porte.av' },
    { de: 'rue-a-est', vers: 'm3-porte.av' },
    { de: 'rue-a-ouest', vers: 'm4-porte.av' },
    { de: 'rue-f-sud', vers: 'm5-porte.av' },
    { de: 'rue-f-nord', vers: 'm6-porte.av' },
  ];

  for (const b of built) {
    pieces.push(...b.pieces);
    elements.push(...b.elements);
    noeuds.push(...b.noeuds);
    passages.push(...b.passages);
  }
  // Raccorde les murs-feutre-fond ? Pas de nœud bloqué.
  return {
    id: 'cite-enfouie',
    nom: 'La Cité enfouie',
    famille: 'tisserand',
    pieces,
    elements,
    secrets: [{ lieu: 'ou7', p: [-2.9, 0.02, 0], cap: 0 }],
    noeuds,
    passages,
  };
}

/** Retourne le nombre de portes de la Cité enfouie. */
export const NB_PORTES_CITE = 1 + 1 + 1 + MAISONS.length * 2;
