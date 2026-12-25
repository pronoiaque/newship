/**
 * Deux petites demeures de Reflux : la maison de la Cité (re4), dont le repas tombé remonte sur la
 * table, et la Chambre de lecture (re12). Tout y est à la taille des Tisserands.
 */
import { DEMEURES_REFLUX } from '../../config/valeurs';
import { qAxeAngle, qMul, qRot } from '../../physics/quat';
import { type Vec3, normalize, v3 } from '../../physics/vec3';
import type { Bati } from '../batir/batis';
import type { Element, Plan, XYZ } from '../batir/types';
import { type Piece, type Pose, chute } from '../mobiles';

const RAD = Math.PI / 180;
/** Table du repas : son centre, le dessus. */
const TABLE = { x: 1, z: -1.5, y: 1.23 };

/** Métier : un arc parabolique et ses fils, une étoffe commencée. */
const metier: Element[] = [
  ...Array.from({ length: 8 }, (_, i): Element => {
    const p = (k: number): XYZ => [0.2 + 0.3 * k, 0.05 + 2.5 * (1 - (k / 4) ** 2), 3.3];
    return { genre: 'tige', nom: `arc-${i}`, a: p(i - 4), b: p(i - 3), r: 0.06, matiere: 'ivoire' };
  }),
  ...[-2, -1, 0, 1, 2].map((k): Element => ({ genre: 'tige', nom: `trame-${k}`, a: [0.2 + 0.3 * k, 0.05, 3.3], b: [0.2 + 0.3 * k, 0.05 + 2.5 * (1 - (k / 4) ** 2), 3.3], r: 0.014, matiere: 'fil' })), // prettier-ignore
  { genre: 'bloc', nom: 'etoffe', p: [0.2, 0.25, 3.3], t: [1.3, 0.7, 0.05], arrondi: 0.02, matiere: 'nacre' }, // prettier-ignore
];

export const MAISON_CITE: Plan = {
  id: 'maison-cite',
  nom: 'La maison du repas',
  famille: 'tisserand',
  pieces: [
    { id: 'chambre', nom: 'La chambre', contour: { forme: 'rect', de: [-4.8, -4.6], a: [-1.6, 4.6] }, y0: -0.1, y1: 3.1 }, // prettier-ignore
    { id: 'salle', nom: 'La salle', contour: { forme: 'disque', c: [0, 0], r: 4.8 }, y0: -0.1, y1: 6 }, // prettier-ignore
  ],
  elements: [
    { genre: 'plancher', nom: 'sol', contour: { forme: 'disque', c: [0, 0], r: 4.8 }, y: 0.02, e: 0.3 }, // prettier-ignore
    {
      genre: 'murCourbe', nom: 'mur', c: [0, 0], r: 4.8, a0: -200, a1: 160, y: 0, h: 3.3,
      ouvertures: [
        { nom: 'entree', a: 0, bas: 0, l: 1.6, h: 3, forme: 'arche', porte: { genre: 'coulissante', vers: 1, cote: 1, ouverte: true } },
        { nom: 'jour-table', a: -65, bas: 1.7, l: 1.2, h: 1.1, forme: 'hexagone', croisillons: true },
        { nom: 'jour-metier', a: 95, bas: 1.7, l: 1.2, h: 1.1, forme: 'hexagone', croisillons: true },
        { nom: 'jour-lits', a: -180, bas: 1.8, l: 1.1, h: 1, forme: 'hexagone', croisillons: true },
      ],
    }, // prettier-ignore
    {
      genre: 'mur', nom: 'cloison', de: [-1.6, -4.5], a: [-1.6, 4.5], y: 0, h: 5.4, epaule: 3.2, sommet: 'arche', e: 0.14,
      ouvertures: [{ nom: 'porte-chambre', u: 4.5, bas: 0, l: 1.3, h: 2.8, forme: 'arche', porte: { genre: 'coulissante', vers: 1, cote: 1 } }],
    }, // prettier-ignore
    { genre: 'toit', nom: 'toit', forme: 'voute', c: [0, 0], r: 5.2, y: 3.2, h: 2.8 },
    // La salle : trois couverts, un métier, ce qu'on range.
    { genre: 'meuble', nom: 'table', type: 'table_haute', p: [TABLE.x, 0.02, TABLE.z], cap: 0 },
    { genre: 'meuble', nom: 'siege-a', type: 'siege_haut', p: [1, 0.02, -3], cap: 90 },
    { genre: 'meuble', nom: 'siege-b', type: 'siege_haut', p: [2.45, 0.02, -1.85], cap: 170 },
    { genre: 'meuble', nom: 'siege-c', type: 'siege_haut', p: [-0.4, 0.02, -1.15], cap: -10 },
    { genre: 'meuble', nom: 'rayon', type: 'rayonnage', p: [2.55, 0.02, 3.5], cap: 234 },
    { genre: 'meuble', nom: 'lampe', type: 'lampe_fil', p: [2.9, 0.02, 1.75], cap: 0 },
    ...metier,
    // La chambre : deux grandes couches et une petite, entre elles.
    { genre: 'meuble', nom: 'couche-a', type: 'couche', p: [-2.85, 0.02, 1.9], cap: 90 },
    { genre: 'meuble', nom: 'couche-b', type: 'couche', p: [-2.85, 0.02, -1.9], cap: -90 },
    { genre: 'bloc', nom: 'petite-couche', p: [-4.1, 0.02, 0], t: [0.7, 0.42, 1.2], arrondi: 0.12, matiere: 'nacre' }, // prettier-ignore
    { genre: 'tige', nom: 'veilleuse', a: [-4.55, 0.75, 0.2], b: [-4.55, 1.5, 0.2], r: 0.03, matiere: 'fil' }, // prettier-ignore
  ],
  noeuds: [
    { id: 'salle', p: [1.9, 0.02, 0.5] },
    { id: 'milieu', p: [-0.2, 0.02, 0.6] },
    { id: 'metier', p: [0.2, 0.02, 2.4] },
    { id: 'chambre', p: [-2.9, 0.02, 0] },
  ],
  passages: [
    { de: 'entree.ar', vers: 'salle' },
    { de: 'salle', vers: 'milieu' },
    { de: 'milieu', vers: 'porte-chambre.av' },
    { de: 'porte-chambre.ar', vers: 'chambre' },
    { de: 'milieu', vers: 'metier' },
  ],
};

/** Ce qui était sur la table : angle, place sur la table, place par terre, demi-tailles. */
const VAISSELLE: readonly (readonly [number, number, number, Vec3])[] = [
  [-90 + 24, 0.55, 1.5, v3(0.16, 0.03, 0.16)],
  [-90 - 26, 0.6, 1.75, v3(0.07, 0.08, 0.07)],
  [-13 + 26, 0.55, 1.6, v3(0.16, 0.03, 0.16)],
  [-13 - 26, 0.62, 1.8, v3(0.07, 0.08, 0.07)],
  [166 - 26, 0.55, 1.45, v3(0.16, 0.03, 0.16)],
  [166 + 28, 0.6, 1.7, v3(0.07, 0.08, 0.07)],
  [90, 0.5, 1.5, v3(0.1, 0.05, 0.1)],
  [60, 0.52, 1.9, v3(0.1, 0.05, 0.1)],
  [112, 0.58, 2, v3(0.08, 0.13, 0.08)],
  [45, 0.12, 1.35, v3(0.24, 0.12, 0.24)],
];

/** Le repas : renversé au réveil, chaque objet regagne sa place à son heure. */
export function repas(b: Bati): Piece[] {
  const { repas_debut_s: t0, repas_fin_s: t1 } = DEMEURES_REFLUX.maison;
  const haut = normalize(b.pose.p);
  return VAISSELLE.map(([angle, r, loin, demi], i) => {
    const [c, s] = [Math.cos(angle * RAD), Math.sin(angle * RAD)];
    const en = (k: number, y: number): Vec3 => b.versCorps(v3(TABLE.x + k * c, y + demi.y, TABLE.z + k * s)); // prettier-ignore
    const a: Pose = { p: en(r, TABLE.y), q: b.pose.q };
    // Renversé, posé sur son bord.
    const de: Pose = { p: en(loin, 0.02), q: qMul(b.pose.q, qAxeAngle(v3(c, 0, s), Math.PI)) };
    const glisse = qRot(b.pose.q, v3((1.16 - r) * c, 0, (1.16 - r) * s));
    const t = t0 + ((t1 - t0) * i) / (VAISSELLE.length - 1);
    return { site: 'repas', matiere: 'bol', demi, depart: de, trajets: [chute(de, a, haut, t, glisse)] }; // prettier-ignore
  });
}

export const CHAMBRE_LECTURE: Plan = {
  id: 'chambre-lecture',
  nom: 'La Chambre de lecture',
  famille: 'tisserand',
  pieces: [
    { id: 'chambre', nom: 'La chambre', contour: { forme: 'disque', c: [0, 0], r: 3.4 }, y0: -0.1, y1: 5 }, // prettier-ignore
  ],
  elements: [
    { genre: 'plancher', nom: 'sol', contour: { forme: 'disque', c: [0, 0], r: 3.4 }, y: 0.02, e: 0.3 }, // prettier-ignore
    {
      genre: 'murCourbe', nom: 'mur', c: [0, 0], r: 3.4, a0: -200, a1: 160, y: 0, h: 3.2,
      ouvertures: [
        { nom: 'entree', a: 0, bas: 0, l: 1.6, h: 3, forme: 'arche', porte: { genre: 'coulissante', vers: 1, cote: 1, ouverte: true } },
        { nom: 'jour-a', a: 90, bas: 1.8, l: 1.1, h: 1.1, forme: 'hexagone', croisillons: true },
        { nom: 'jour-b', a: -90, bas: 1.8, l: 1.1, h: 1.1, forme: 'hexagone', croisillons: true },
      ],
    }, // prettier-ignore
    { genre: 'toit', nom: 'toit', forme: 'voute', c: [0, 0], r: 3.8, y: 3.1, h: 2.2 },
    { genre: 'meuble', nom: 'pupitre', type: 'pupitre', p: [0, 0.02, 0], cap: 90 },
    // Le siège est perché sur un socle : d'un seul bond, un Vannier n'y arrive pas. Un marchepied y mène.
    { genre: 'bloc', nom: 'socle', p: [-0.3, 0.02, 1.75], t: [0.8, 0.34, 0.8], arrondi: 0.12, matiere: 'nacre' }, // prettier-ignore
    { genre: 'meuble', nom: 'siege', type: 'siege_haut', p: [-0.3, 0.36, 1.75], cap: -90 },
    { genre: 'bloc', nom: 'marchepied', p: [0.52, 0.02, 1.75], t: [0.84, 0.5, 0.8], arrondi: 0.06, matiere: 'ivoire' }, // prettier-ignore
    { genre: 'meuble', nom: 'rayon', type: 'rayonnage', p: [-2.9, 0.02, 0], cap: 0 },
    { genre: 'meuble', nom: 'lampe', type: 'lampe_fil', p: [-1.6, 0.02, -2], cap: 0 },
  ],
  noeuds: [
    { id: 'entre', p: [1.5, 0.02, 0] },
    { id: 'lecteur', p: [0.4, 0.02, -1.1] },
  ],
  passages: [
    { de: 'entree.ar', vers: 'entre' },
    { de: 'entre', vers: 'lecteur' },
  ],
};

/** re12 se lit debout, devant le pupitre (repère du plan). */
export const LIEU_RE12: Vec3 = v3(0.4, 0.03, -1.1);
