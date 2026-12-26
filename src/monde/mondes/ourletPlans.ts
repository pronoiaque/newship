/**
 * La Salle des plans (ou5, Ourlet, EVO-17e) : sous le puits de 06:30 (ou4).
 * Trois espaces tisserands sans angle vif :
 * - une antichambre où cinq cadres alignés montrent l'anneau qui se resserre jusqu'au point noir ;
 * - une salle ronde centrée sur la maquette en fil de la Graine, avec son plan d'ensemble et ses rouleaux ;
 * - une galerie en hauteur, accessible par de grandes marches tisserandes, d'où l'on lit en plongée
 *   le plan de la Graine face au grand cadre piqué d'épingles dorées.
 */
import { OURLET_DEMEURES } from '../../config/valeurs';
import type { Element, Matiere, Plan, XYZ, XZ } from '../batir/types';

const P = OURLET_DEMEURES.plans;
const R = P.rayon_m;
const H = P.hauteur_m;
const G = P.galerie_m;
const MARCHE = OURLET_DEMEURES.marche_m;
const RAD = Math.PI / 180;
const O: XZ = [0, 0];

/** Point à `r` du centre, à l'angle `a` (degrés), à la hauteur `y`. */
const autour = (r: number, a: number, y: number): XYZ => [
  r * Math.cos(a * RAD),
  y,
  r * Math.sin(a * RAD),
];

/** Cercle de `n` tiges fines dans un plan donné. */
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

/**
 * Un cadre d'étude accroché contre un mur longitudinal de l'antichambre (`z = murZ`).
 * `etape` de 0 (anneau large entier) à 4 (point noir).
 */
function cadreEtape(etape: number, x: number, murZ: number, cote: 1 | -1): Element[] {
  const z = murZ + cote * 0.14;
  const yc = 2.0;
  const w = 0.62;
  const h = 0.78;
  const out: Element[] = [
    {
      genre: 'tige',
      nom: `cadre-${etape}-h`,
      a: [x - w, yc + h, z],
      b: [x + w, yc + h, z],
      r: 0.035,
      matiere: 'ivoire',
    },
    {
      genre: 'tige',
      nom: `cadre-${etape}-b`,
      a: [x - w, yc - h, z],
      b: [x + w, yc - h, z],
      r: 0.035,
      matiere: 'ivoire',
    },
    {
      genre: 'tige',
      nom: `cadre-${etape}-g`,
      a: [x - w, yc - h, z],
      b: [x - w, yc + h, z],
      r: 0.035,
      matiere: 'ivoire',
    },
    {
      genre: 'tige',
      nom: `cadre-${etape}-d`,
      a: [x + w, yc - h, z],
      b: [x + w, yc + h, z],
      r: 0.035,
      matiere: 'ivoire',
    },
    {
      genre: 'bloc',
      nom: `cadre-${etape}-fond`,
      p: [x, yc - h + 0.04, murZ + cote * 0.08],
      t: [2 * w - 0.04, 2 * h - 0.08, 0.04],
      arrondi: 0.015,
      matiere: 'nacre',
    },
  ];
  // Progression : anneau large → anneau étroit → corde serrée → pelote → point noir.
  const rayons = [0.5, 0.36, 0.24, 0.15, 0];
  const r = rayons[etape]!;
  if (r > 0) {
    out.push(
      ...anneau(
        `cadre-${etape}-a`,
        [x, yc, z + cote * 0.03],
        [1, 0, 0],
        [0, 1, 0],
        r,
        10,
        etape === 2 ? 0.032 : 0.022,
        etape >= 2 ? 'cyan' : 'fil',
      ),
    );
    if (etape === 0) {
      out.push(
        ...anneau(
          `cadre-${etape}-in`,
          [x, yc, z + cote * 0.03],
          [1, 0, 0],
          [0, 1, 0],
          0.31,
          10,
          0.016,
          'cyan',
        ),
      );
    } else if (etape === 3) {
      for (const a of [30, 90, 150]) {
        const dx = Math.cos(a * RAD) * 0.22;
        const dy = Math.sin(a * RAD) * 0.22;
        out.push({
          genre: 'tige',
          nom: `cadre-3-croix-${a}`,
          a: [x - dx, yc - dy, z + cote * 0.03],
          b: [x + dx, yc + dy, z + cote * 0.03],
          r: 0.022,
          matiere: 'fil',
        });
      }
    }
  } else {
    out.push({
      genre: 'bloc',
      nom: 'cadre-4-point',
      p: [x, yc - 0.12, z + cote * 0.04],
      t: [0.24, 0.24, 0.1],
      arrondi: 0.05,
      matiere: 'suie',
    });
    out.push(
      ...anneau(
        'cadre-4-halo',
        [x, yc, z + cote * 0.04],
        [1, 0, 0],
        [0, 1, 0],
        0.22,
        8,
        0.016,
        'resine',
      ),
    );
  }
  return out;
}

/** Grand plan tendu en étoile : des fils partent d'un grand anneau vers un nœud central, piqués d'épingles dorées. */
function planTendu(nom: string, x: number, y: number, r: number, sens: 1 | -1): Element[] {
  const out: Element[] = [
    ...anneau(`${nom}-ext`, [x, y, 0], [0, 0, 1], [0, 1, 0], r, 12, 0.045, 'ivoire'),
    ...anneau(
      `${nom}-mid`,
      [x + sens * 0.04, y, 0],
      [0, 0, 1],
      [0, 1, 0],
      r * 0.56,
      8,
      0.025,
      'cyan',
    ),
    {
      genre: 'bloc',
      nom: `${nom}-noeud`,
      p: [x + sens * 0.06, y - 0.22, 0],
      t: [0.16, 0.44, 0.44],
      arrondi: 0.08,
      matiere: 'suie',
    },
    ...anneau(
      `${nom}-coeur`,
      [x + sens * 0.1, y, 0],
      [0, 0, 1],
      [0, 1, 0],
      0.34,
      8,
      0.02,
      'resine',
    ),
  ];
  const brins = 8;
  for (let i = 0; i < brins; i++) {
    const a = (i / brins) * 2 * Math.PI;
    const [z1, y1] = [Math.cos(a) * r, y + Math.sin(a) * r];
    out.push({
      genre: 'tige',
      nom: `${nom}-fil-${i}`,
      a: [x + sens * 0.03, y1, z1],
      b: [x + sens * 0.08, y, 0],
      r: 0.018,
      matiere: i % 2 === 0 ? 'fil' : 'cyan',
    });
    if (i % 2 === 0) {
      out.push({
        genre: 'tige',
        nom: `${nom}-epingle-${i}`,
        a: [x, y1, z1],
        b: [x + sens * 0.2, y1, z1],
        r: 0.038,
        matiere: 'resine',
      });
    }
  }
  return out;
}

/** Maquette suspendue de la Graine au cœur de la salle ronde. */
function maquetteGraine(): Element[] {
  const yc = 3.8;
  const out: Element[] = [
    {
      genre: 'bloc',
      nom: 'graine-coeur',
      p: [0, yc - 0.35, 0],
      t: [0.7, 0.7, 0.7],
      arrondi: 0.35,
      matiere: 'suie',
    },
    ...anneau('graine-or', [0, yc, 0], [1, 0, 0], [0, 0, 1], 0.52, 8, 0.024, 'resine'),
    ...anneau('graine-mer1', [0, yc, 0], [1, 0, 0], [0, 1, 0], 1.5, 10, 0.028, 'fil'),
    ...anneau('graine-mer2', [0, yc, 0], [0, 0, 1], [0, 1, 0], 1.5, 10, 0.028, 'cyan'),
    ...anneau('graine-eq', [0, yc, 0], [1, 0, 0], [0, 0, 1], 2.35, 12, 0.032, 'fil'),
    ...anneau('graine-anneau', [0, yc, 0], [0.85, 0.52, 0], [0, 0, 1], 3.3, 12, 0.04, 'ivoire'),
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * Math.PI;
    out.push({
      genre: 'tige',
      nom: `graine-lien-${i}`,
      a: [Math.cos(a) * 2.35, yc, Math.sin(a) * 2.35],
      b: [Math.cos(a) * 0.35, yc, Math.sin(a) * 0.35],
      r: 0.016,
      matiere: 'cyan',
    });
  }
  // Fils de suspension jusqu'à la voûte.
  for (const a of [0, 90, 180, 270]) {
    out.push({
      genre: 'tige',
      nom: `graine-susp-${a}`,
      a: autour(2.35, a, yc),
      b: autour(2.35, a, H - 0.1),
      r: 0.02,
      matiere: 'fil',
    });
  }
  return out;
}

/** Garde-corps courbe en fils fins le long de la galerie (on voit la maquette à travers). */
function gardeCorpsGalerie(r: number, a0: number, a1: number, y: number): Element[] {
  const n = 8;
  const out: Element[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push({
      genre: 'tige',
      nom: `gal-poteau-${i}`,
      a: autour(r, a, y),
      b: autour(r, a, y + 0.78),
      r: 0.032,
      matiere: 'ivoire',
    });
    if (i < n) {
      const b = a0 + ((a1 - a0) * (i + 1)) / n;
      for (const h of [0.38, 0.78]) {
        out.push({
          genre: 'tige',
          nom: `gal-lisse-${i}-${h}`,
          a: autour(r, a, y + h),
          b: autour(r, b, y + h),
          r: h > 0.6 ? 0.036 : 0.02,
          matiere: h > 0.6 ? 'ivoire' : 'cyan',
        });
      }
    }
  }
  // Bout fermé de la galerie (a1) pour ne pas tomber par mégarde.
  for (const h of [0.38, 0.78]) {
    out.push({
      genre: 'tige',
      nom: `gal-bout-${h}`,
      a: autour(r, a1, y + h),
      b: autour(GAL_R1, a1, y + h),
      r: h > 0.6 ? 0.036 : 0.02,
      matiere: h > 0.6 ? 'ivoire' : 'cyan',
    });
  }
  return out;
}

/** Rouleaux de plans rangés sur un rayonnage tisserand. */
function rouleauxPlans(nom: string, r: number, a: number, y: number): Element[] {
  const [px, , pz] = autour(r, a, y);
  const out: Element[] = [
    { genre: 'meuble', nom, type: 'rayonnage', p: [px, y, pz], cap: a + 180 },
  ];
  const tangX = -Math.sin(a * RAD);
  const tangZ = Math.cos(a * RAD);
  const radX = Math.cos(a * RAD);
  const radZ = Math.sin(a * RAD);
  for (const [h, ks] of [
    [0.8, [-0.55, 0, 0.55]],
    [1.42, [-0.35, 0.35]],
  ] as const) {
    for (const [i, d] of ks.entries()) {
      out.push({
        genre: 'tige',
        nom: `${nom}-r-${h}-${i}`,
        a: [px + tangX * d - radX * 0.16, y + h + 0.08, pz + tangZ * d - radZ * 0.16],
        b: [px + tangX * d + radX * 0.14, y + h + 0.08, pz + tangZ * d + radZ * 0.14],
        r: 0.075,
        matiere: (i + Math.round(h)) % 2 === 0 ? 'ivoire' : 'fil',
      });
    }
  }
  return out;
}

/** Le mur de jonction coupe le cercle R = 8 à z = ±2,4 m → x = √(8² − 2,4²) ≈ 7,63 m. */
const ANTI_X0 = 7.62;
const ANTI_X1 = 13.4;
const ANTI_Z = 2.4;
const GAL_R0 = 5.65;
const GAL_R1 = R - 0.14;
const GAL_A0 = 145;
const GAL_A1 = 335;

export function planSalleDesPlans(): Plan {
  return {
    id: 'salle-des-plans',
    nom: 'La Salle des plans',
    famille: 'tisserand',
    pieces: [
      { id: 'antichambre', nom: 'L’antichambre des cadres', contour: { forme: 'rect', de: [ANTI_X0, -ANTI_Z], a: [ANTI_X1, ANTI_Z] }, y0: -0.1, y1: 4.5 }, // prettier-ignore
      { id: 'salle-ronde', nom: 'La salle ronde', contour: { forme: 'disque', c: O, r: R }, y0: -0.1, y1: G - 0.1 }, // prettier-ignore
      { id: 'galerie', nom: 'La galerie des plans', contour: { forme: 'disque', c: O, r: R }, y0: G - 0.1, y1: H + 2.4 }, // prettier-ignore
    ],
    elements: [
      // --- Antichambre ---
      { genre: 'plancher', nom: 'sol-anti', contour: { forme: 'rect', de: [ANTI_X0 - 0.2, -ANTI_Z - 0.15], a: [ANTI_X1 + 0.2, ANTI_Z + 0.15] }, y: 0.02, e: 0.3 }, // prettier-ignore
      { genre: 'plafond', nom: 'plaf-anti', contour: { forme: 'rect', de: [ANTI_X0 - 0.2, -ANTI_Z - 0.15], a: [ANTI_X1 + 0.2, ANTI_Z + 0.15] }, y: 4.5, e: 0.24, matiere: 'ivoire' }, // prettier-ignore
      {
        genre: 'mur', nom: 'mur-entree', de: [ANTI_X1, -ANTI_Z], a: [ANTI_X1, ANTI_Z], y: 0, h: 4.5, e: 0.24, sommet: 'arche', epaule: 3.3,
        ouvertures: [
          { nom: 'entree', u: ANTI_Z, bas: 0, l: 2.0, h: 3.3, forme: 'arche', porte: { genre: 'iris', duree_s: 1.5 } },
        ],
      }, // prettier-ignore
      { genre: 'mur', nom: 'mur-anti-nord', de: [ANTI_X0 - 0.15, -ANTI_Z], a: [ANTI_X1, -ANTI_Z], y: 0, h: 4.5, e: 0.22 }, // prettier-ignore
      { genre: 'mur', nom: 'mur-anti-sud', de: [ANTI_X0 - 0.15, ANTI_Z], a: [ANTI_X1, ANTI_Z], y: 0, h: 4.5, e: 0.22 }, // prettier-ignore
      ...cadreEtape(0, 12.0, -ANTI_Z, 1),
      ...cadreEtape(1, 10.45, -ANTI_Z, 1),
      ...cadreEtape(2, 8.9, -ANTI_Z, 1),
      ...cadreEtape(3, 11.4, ANTI_Z, -1),
      ...cadreEtape(4, 9.5, ANTI_Z, -1),
      { genre: 'meuble', nom: 'lampe-anti-a', type: 'lampe_fil', p: [12.1, 0.02, 1.5], cap: 0 },
      { genre: 'meuble', nom: 'lampe-anti-b', type: 'lampe_fil', p: [8.6, 0.02, 1.65], cap: 0 },
      // --- Salle ronde ---
      { genre: 'plancher', nom: 'sol-salle', contour: { forme: 'disque', c: O, r: R }, y: 0.02, e: 0.3 }, // prettier-ignore
      {
        genre: 'murCourbe', nom: 'mur-salle', c: O, r: R, a0: -180, a1: 180, y: 0, h: H, e: 0.28,
        ouvertures: [
          { nom: 'porte-salle', a: 0, bas: 0, l: 2.2, h: 3.6, forme: 'arche', porte: { genre: 'iris', duree_s: 1.5 } },
        ],
      }, // prettier-ignore
      // Voûte complète mais bornée par `a0`/`a1` pour que l'intérieur reste classé `dedans`.
      { genre: 'toit', nom: 'coupole', forme: 'voute', c: O, r: R + 0.14, y: H - 0.1, h: 2.3, e: 0.24, a0: -180, a1: 180, matiere: 'ivoire' }, // prettier-ignore
      ...anneau('oculus', [0, H + 1.9, 0], [1, 0, 0], [0, 0, 1], 1.8, 12, 0.06, 'fil'),
      // Trois cercles concentriques incrustés au sol : la contraction de l'anneau.
      ...anneau('sol-ann-1', [0, 0.04, 0], [1, 0, 0], [0, 0, 1], 5.1, 20, 0.025, 'cyan'),
      ...anneau('sol-ann-2', [0, 0.04, 0], [1, 0, 0], [0, 0, 1], 3.3, 16, 0.025, 'cyan'),
      ...anneau('sol-ann-3', [0, 0.04, 0], [1, 0, 0], [0, 0, 1], 1.6, 12, 0.025, 'fil'),
      ...maquetteGraine(),
      // Plan d'ensemble à hauteur d'œil au fond, puis grand plan piqué d'épingles au-dessus de l'entrée.
      ...planTendu('plan-bas', -7.55, 2.0, 1.55, 1),
      ...planTendu('plan-haut', 7.52, 6.2, 2.35, -1),
      { genre: 'meuble', nom: 'pupitre-ou5', type: 'pupitre', p: [-5.1, 0.02, 0], cap: 0 },
      { genre: 'meuble', nom: 'table-etude', type: 'table_haute', p: [-1.4, 0.02, -3.5], cap: 20 },
      { genre: 'meuble', nom: 'siege-etude-a', type: 'siege_haut', p: [-2.8, 0.02, -3.8], cap: 15 },
      {
        genre: 'meuble',
        nom: 'siege-etude-b',
        type: 'siege_haut',
        p: [0.1, 0.02, -3.4],
        cap: -170,
      },
      { genre: 'meuble', nom: 'lampe-salle-a', type: 'lampe_fil', p: [4.2, 0.02, -4.5], cap: 0 },
      { genre: 'meuble', nom: 'lampe-salle-b', type: 'lampe_fil', p: [-4.0, 0.02, 4.6], cap: 0 },
      { genre: 'meuble', nom: 'lampe-salle-c', type: 'lampe_fil', p: [-5.8, 0.02, -2.5], cap: 0 },
      ...rouleauxPlans('rayons-nord', 7.35, -110, 0.02),
      ...rouleauxPlans('rayons-ouest', 7.35, 145, 0.02),
      // Petit signe chaud : une veilleuse à résine posée sur le bord du plancher au pied du plan.
      {
        genre: 'bloc',
        nom: 'lampe-ourdisse',
        p: [-6.1, 0.02, -1.2],
        t: [0.22, 0.24, 0.22],
        arrondi: 0.08,
        matiere: 'resine',
      },
      // --- Escalier tisserand et galerie en hauteur ---
      { genre: 'escalier', nom: 'escalier', forme: 'helice', c: O, r0: GAL_R0 + 0.05, r1: GAL_R1, a0: 25, a1: GAL_A0, y0: 0.02, y1: G, marche_m: MARCHE, plein: true }, // prettier-ignore
      { genre: 'plancher', nom: 'galerie-sol', contour: { forme: 'secteur', c: O, r0: GAL_R0, r1: GAL_R1, a0: GAL_A0, a1: GAL_A1 }, y: G, e: 0.22, matiere: 'nacre' }, // prettier-ignore
      ...gardeCorpsGalerie(GAL_R0 + 0.08, GAL_A0, GAL_A1, G),
      { genre: 'meuble', nom: 'pupitre-gal', type: 'pupitre', p: autour(7.35, -115, G), cap: 65 },
      { genre: 'meuble', nom: 'siege-gal', type: 'siege_haut', p: autour(7.35, -65, G), cap: 115 },
      { genre: 'meuble', nom: 'lampe-gal-a', type: 'lampe_fil', p: autour(7.35, 175, G), cap: 0 },
      { genre: 'meuble', nom: 'lampe-gal-b', type: 'lampe_fil', p: autour(7.35, -90, G), cap: 0 },
      { genre: 'meuble', nom: 'lampe-gal-c', type: 'lampe_fil', p: autour(7.35, -35, G), cap: 0 },
      { genre: 'objet', nom: 'carnets-table', recette: 'carnets', p: [-1.4, 1.24, -3.5], cap: 25 },
    ],
    secrets: [{ lieu: 'ou5', p: [-4.2, 0.02, 1.0], cap: 0 }],
    noeuds: [
      { id: 'dehors', p: [14.8, 0.02, 0] },
      { id: 'antichambre', p: [10.4, 0.02, 0] },
      { id: 'entree-salle', p: [5.4, 0.02, 0] },
      { id: 'salle-est', p: [3.2, 0.02, 2.2] },
      { id: 'salle-sud', p: [0, 0.02, 3.6] },
      { id: 'salle-nord', p: [2.2, 0.02, -3.1] },
      { id: 'salle-ouest', p: [-3.4, 0.02, 0] },
      { id: 'devant-ou5', p: [-4.1, 0.02, 0.6] },
      { id: 'galerie-ouest', p: autour(6.4, 175, G) },
      { id: 'galerie-no', p: autour(6.4, 210, G) },
      { id: 'galerie-nord', p: autour(6.4, 250, G) },
      { id: 'galerie-ne', p: autour(6.4, 290, G) },
      { id: 'galerie-est', p: autour(6.4, 322, G) },
    ],
    passages: [
      { de: 'entree.av', vers: 'dehors' },
      { de: 'entree.ar', vers: 'antichambre' },
      { de: 'antichambre', vers: 'porte-salle.av' },
      { de: 'porte-salle.ar', vers: 'entree-salle' },
      { de: 'entree-salle', vers: 'escalier.bas' },
      { de: 'entree-salle', vers: 'salle-est' },
      { de: 'entree-salle', vers: 'salle-nord' },
      { de: 'salle-est', vers: 'salle-sud' },
      { de: 'salle-sud', vers: 'salle-ouest' },
      { de: 'salle-nord', vers: 'salle-ouest' },
      { de: 'salle-ouest', vers: 'devant-ou5' },
      { de: 'escalier.haut', vers: 'galerie-ouest' },
      { de: 'galerie-ouest', vers: 'galerie-no' },
      { de: 'galerie-no', vers: 'galerie-nord' },
      { de: 'galerie-nord', vers: 'galerie-ne' },
      { de: 'galerie-ne', vers: 'galerie-est' },
    ],
  };
}
