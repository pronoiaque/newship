/**
 * La Tour d'écoute inverse (re7, Reflux) : trois pièces l'une sur l'autre, un escalier qui tourne entre
 * deux murs, et la conque au sommet. Ici le bruit précède le geste : chaque porte claque quand on
 * arrive, avant qu'on l'ait touchée. On l'ouvre ensuite, et elle reste ouverte.
 */
import { DEMEURES_REFLUX } from '../../config/valeurs';
import { type Vec3, length, sub, v3 } from '../../physics/vec3';
import type { Bati } from '../batir/batis';
import type { Contour, Element, Plan, XYZ } from '../batir/types';

const H = 4.5;
/** Mur des pièces, mur du dehors. */
const [DEDANS, DEHORS] = [3.4, 5.65];
const NIVEAUX = [0, 1, 2] as const;
/** Angle de la porte du niveau `k` : l'escalier fait 150°, le palier 60°. */
const porteA = (k: number): number => 210 * k;
const RAD = Math.PI / 180;
const autour = (r: number, a: number): [number, number] => [
  r * Math.cos(a * RAD),
  r * Math.sin(a * RAD),
];
const pt = (r: number, a: number, y: number): XYZ => {
  const [x, z] = autour(r, a);
  return [x, y, z];
};
const disque = (r: number): Contour => ({ forme: 'disque', c: [0, 0], r });

const NOMS = ['La chambre de qui écoute', 'La salle des cordes', 'Le rayon des bruits'] as const;

function niveau(k: 0 | 1 | 2): Element[] {
  const [y, a] = [k * H, porteA(k)];
  // Des volées pleines : mince, une marche se glisserait entre les pieds et la tête du joueur.
  const out: Element[] = [
    {
      genre: 'murCourbe', nom: `chambre-${k}`, c: [0, 0], r: DEDANS, a0: a - 170, a1: a + 190, y, h: H - 0.12,
      ouvertures: [{ nom: `porte-${k}`, a, bas: 0, l: 1.4, h: 3, forme: 'arche', porte: { genre: 'coulissante', vers: -1, cote: k === 1 ? -1 : 1, ouverte: true, duree_s: DEMEURES_REFLUX.tour.claque_s } }],
    }, // prettier-ignore
    { genre: 'escalier', nom: `volee-${k}`, forme: 'helice', c: [0, 0], r0: 3.5, r1: 5.54, a0: a + 30, a1: a + 180, y0: k ? y : 0.02, y1: y + H, marche_m: 0.5 }, // prettier-ignore
  ];
  if (k) {
    out.push({ genre: 'plancher', nom: `sol-${k}`, contour: disque(DEDANS + 0.06), y });
    out.push({ genre: 'plancher', nom: `palier-${k}`, contour: { forme: 'secteur', c: [0, 0], r0: DEDANS, r1: DEHORS - 0.06, a0: a - 30, a1: a + 30 }, y }); // prettier-ignore
  }
  return out;
}

/** Sept cordes de longueurs inégales, du plancher à un arc : on les tendait pour écouter. */
const cordes = [0, 1, 2, 3, 4, 5, 6].flatMap((i): Element[] => {
  const a = -30 + i * 20;
  const haut = H + 1.6 + 1.9 * (1 - ((i - 3) / 3.6) ** 2);
  return [
    { genre: 'tige', nom: `corde-${i}`, a: pt(2.75, a, H), b: pt(2.75, a, haut), r: 0.022, matiere: 'fil' }, // prettier-ignore
    ...(i < 6 ? [{ genre: 'tige' as const, nom: `arc-${i}`, a: pt(2.75, a, haut), b: pt(2.75, a + 20, H + 1.6 + 1.9 * (1 - ((i - 2) / 3.6) ** 2)), r: 0.06, matiere: 'ivoire' as const }] : []), // prettier-ignore
  ];
});

export const TOUR_ECOUTE: Plan = {
  id: 'tour-ecoute',
  nom: 'La Tour d’écoute inverse',
  famille: 'tisserand',
  pieces: [
    ...NIVEAUX.map((k) => ({ id: `piece-${k}`, nom: NOMS[k], contour: disque(DEDANS), y0: k * H - 0.05, y1: (k + 1) * H - 0.12 })), // prettier-ignore
    { id: 'escalier', nom: 'L’escalier', contour: disque(DEHORS), y0: -0.05, y1: 3 * H - 0.12 },
  ],
  elements: [
    { genre: 'plancher', nom: 'sol', contour: disque(DEHORS), y: 0.02, e: 0.3 },
    {
      genre: 'murCourbe', nom: 'mur', c: [0, 0], r: DEHORS, a0: -190, a1: 170, y: 0, h: 3 * H + 0.9, e: 0.2,
      ouvertures: [
        { nom: 'entree', a: 0, bas: 0, l: 1.8, h: 3.4, forme: 'arche' },
        ...([[70, 2.6], [125, 4.2], [-80, 6.6], [-30, 8], [110, 10.9], [-150, 6.4]] as const).map(([a, bas], i) => ({ nom: `jour-${i}`, a, bas, l: 1, h: 1.1, forme: 'hexagone' as const, croisillons: true })),
      ],
    }, // prettier-ignore
    ...NIVEAUX.flatMap(niveau),
    {
      genre: 'plancher', nom: 'terrasse', contour: disque(DEHORS - 0.05), y: 3 * H,
      trous: [{ forme: 'secteur', c: [0, 0], r0: DEDANS + 0.08, r1: DEHORS - 0.1, a0: 152, a1: 240 }],
    }, // prettier-ignore
    // En bas, on vivait ; au-dessus, on accordait ; en haut, on rangeait les bruits.
    { genre: 'meuble', nom: 'couche', type: 'couche', p: [-1, 0.02, 1.6], cap: 0 },
    { genre: 'meuble', nom: 'table', type: 'table_haute', p: [-0.9, 0.02, -1.5], cap: 0 },
    { genre: 'meuble', nom: 'siege-bas', type: 'siege_haut', p: [0.6, 0.02, -1.9], cap: 160 },
    { genre: 'meuble', nom: 'lampe-bas', type: 'lampe_fil', p: [-2.7, 0.02, 0], cap: 0 },
    ...cordes,
    { genre: 'meuble', nom: 'siege-cordes', type: 'siege_haut', p: [0.9, H, 0.55], cap: 30 },
    { genre: 'meuble', nom: 'pupitre', type: 'pupitre', p: [-0.6, H, 1.6], cap: -60 },
    { genre: 'meuble', nom: 'lampe-cordes', type: 'lampe_fil', p: [0.1, H, -2.4], cap: 0 },
    ...[180, 240, 300].map((a, i): Element => ({ genre: 'meuble', nom: `rayon-${i}`, type: 'rayonnage', p: pt(2.95, a, 2 * H), cap: a + 180 })), // prettier-ignore
    { genre: 'meuble', nom: 'lampe-bruits', type: 'lampe_fil', p: [-0.4, 2 * H, 0], cap: 0 },
    // La conque : une demi-coupole, ouverte vers qui monte.
    { genre: 'toit', nom: 'conque', forme: 'voute', c: [0, 0], r: 2.5, y: 3 * H, h: 3.3, e: 0.14, a0: -40, a1: 150, matiere: 'ivoire' }, // prettier-ignore
    { genre: 'tige', nom: 'fil-conque', a: [0, 3 * H + 0.05, 0], b: [0, 3 * H + 3.2, 0], r: 0.03, matiere: 'fil' }, // prettier-ignore
  ],
  noeuds: [
    { id: 'dehors', p: [7.2, 0.02, 0] },
    { id: 'parvis', p: [4.6, 0.02, 0] },
    { id: 'chambre', p: [1.4, 0.02, 0] },
    { id: 'cordes', p: pt(1.3, 210, H) },
    { id: 'bruits', p: pt(1.3, 60, 2 * H) },
    { id: 'terrasse', p: pt(4.5, 270, 3 * H) },
    { id: 'conque', p: pt(1.2, 235, 3 * H) },
  ],
  passages: [
    { de: 'dehors', vers: 'parvis' },
    { de: 'parvis', vers: 'porte-0.av' },
    { de: 'parvis', vers: 'volee-0.bas' },
    { de: 'porte-0.ar', vers: 'chambre' },
    { de: 'volee-0.haut', vers: 'porte-1.av' },
    { de: 'porte-1.av', vers: 'volee-1.bas' },
    { de: 'porte-1.ar', vers: 'cordes' },
    { de: 'volee-1.haut', vers: 'porte-2.av' },
    { de: 'porte-2.av', vers: 'volee-2.bas' },
    { de: 'porte-2.ar', vers: 'bruits' },
    { de: 'volee-2.haut', vers: 'terrasse' },
    { de: 'terrasse', vers: 'conque' },
  ],
};

/** re7 se lit au sommet, devant la conque (repère du plan). */
export const LIEU_RE7: Vec3 = v3(...pt(1.2, 235, 3 * H + 0.01));

/** Milieu de la trémie de la terrasse. */
export const TREMIE_TOUR: Vec3 = v3(...pt(4.5, 196, 3 * H));

/** Une porte que personne n'a touchée claque dès qu'on arrive. `p` : les pieds (repère du corps). */
export function claquer(b: Bati, p: Vec3, t: number): void {
  if (b.loin(p) > 0) return;
  const q = b.versPlan(p);
  for (const x of b.portes) {
    if (!x.intacte || Math.abs(q.y - x.c.c.y) > 1.6) continue;
    const d = length(sub(q, x.c.c));
    if (d < DEMEURES_REFLUX.tour.claque_m && !x.dansLePassage(q, 0.35, 1.2)) x.ordonner(t, false);
  }
}
