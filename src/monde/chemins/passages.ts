import { qRot } from '../../physics/quat';
import { type Vec3, add, dot, length, scale, sub, v3 } from '../../physics/vec3';
import type { Monde } from '../monde';

/**
 * Catalogue des passages (EVO-06 S5, docs/MONDE-VIVANT.md §5.2) : quatorze façons d'aller d'un
 * endroit à un autre, avec ce que chacune garantit. Un itinéraire est une suite de passages.
 */
export const TYPES_PASSAGE = {
  sentier: { nom: 'Sentier', garantie: 'pente ≤ 35°' },
  grotte: { nom: 'Grotte', garantie: 'hauteur libre ≥ 1,4 m, pente ≤ 35°' },
  canyon: { nom: 'Canyon', garantie: 'largeur ≥ 1,2 m, sans saut' },
  gue: { nom: 'Gué', garantie: 'eau peu profonde, berges marchables' },
  pont: { nom: 'Pont de corde', garantie: 'portée ≤ 40 m' },
  lianes: { nom: 'Escalade de lianes', garantie: 'hauteur ≤ 12 m par tronçon' },
  ascenseur: { nom: 'Ascenseur à contrepoids', garantie: 'cycle ≤ 20 s' },
  racines: { nom: 'Tunnel de racines', garantie: 'hauteur libre ≥ 1,4 m' },
  corniche: { nom: 'Corniche', garantie: 'largeur ≥ 0,8 m' },
  puits: { nom: 'Puits', garantie: 'profondeur ≤ 30 m, sortie à pied' },
  temporise: { nom: 'Passage temporisé', garantie: 'traversée < fenêtre − 2 s' },
  sas: { nom: 'Sas tisserand', garantie: 'chemin de repli sans la connaissance' },
  tyrolienne: { nom: 'Tyrolienne de fil', garantie: 'arrivée praticable' },
  habitation: { nom: 'Habitation', garantie: 'porte ≥ 1,5 m' },
  filaire: { nom: 'Gravité filaire', garantie: 'champ de gravité continu' },
} as const;

export type TypePassage = keyof typeof TYPES_PASSAGE;

/** Un passage réel d'un monde : il se prend dans les deux sens. */
export interface Passage {
  id: string;
  type: TypePassage;
  nom: string;
  /** Points au sol (repère du corps) : les deux bouts, et le milieu s'il faut y passer. */
  points: Vec3[];
  /** Transport : les bouts sont reliés sans marcher (ascenseur). */
  transport?: boolean;
}

/** Passages présents sur un corps, d'après sa forme (creusements) et son village. */
export function passagesDe(monde: Monde, corps: string): Passage[] {
  const f = monde.formes.get(corps);
  const e = f?.creusements?.etapes;
  const out: Passage[] = [];
  if (!f || !e) return out;
  const ajouter = (id: string, type: TypePassage, nom: string, noms: string[]): void => {
    const points = noms.map((n) => e[n]);
    if (points.every((p): p is Vec3 => p !== undefined)) out.push({ id, type, nom, points });
  };
  ajouter('lezarde', 'canyon', 'La Lézarde', ['lezarde-nord', 'lezarde-milieu', 'lezarde-sud']);
  ajouter('chas', 'grotte', 'Le Chas', ['chas-nord', 'chas-salle', 'chas-sud']);
  ajouter('corniche', 'corniche', 'La corniche de l’Écheveau', ['echeveau-pied', 'echeveau-cime']);
  ajouter('puits', 'puits', 'La galerie du Puits', ['puits-bouche', 'puits-galerie']);
  const v = corps === 'osier' ? monde.formes.village : null;
  if (v) {
    const [gx, gz] = v.plan.riviere.gue;
    out.push({
      id: 'gue',
      type: 'gue',
      nom: 'Le Gué',
      points: [v.pointSol(gx, gz + 7), v.pointSol(gx, gz), v.pointSol(gx, gz - 9)],
    });
    v.plan.liaisons.forEach((l, i) =>
      out.push({
        id: `ascenseur-${i}`,
        type: 'ascenseur',
        nom: 'L’ascenseur de la Hune',
        points: [v.ancre(l.de).p, v.ancre(l.vers).p],
        transport: true,
      }),
    );
  }
  return out;
}

export interface Ascenseur {
  corps: string;
  /** Où l'on se tient pour y monter. */
  bas: Vec3;
  haut: Vec3;
  /** Plancher de la nacelle, dans l'axe du puits, à chaque bout. */
  axe: readonly [Vec3, Vec3];
}

/** Ascenseurs à contrepoids du monde (liaisons du plan de Claie). */
export function ascenseursDe(monde: Monde): Ascenseur[] {
  const v = monde.formes.village;
  if (!v) return [];
  return v.plan.liaisons.map((l) => {
    const [a, b] = [v.ancre(l.de), v.ancre(l.vers)];
    const [bas, haut] = length(a.p) < length(b.p) ? [a, b] : [b, a];
    // Le puits est l'axe vertical du bâtiment, qui passe par son origine.
    const y = qRot(bas.pose.q, v3(0, 1, 0));
    const o = bas.pose.origine;
    const sur = (p: Vec3): Vec3 => add(o, scale(y, dot(sub(p, o), y)));
    return { corps: 'osier', bas: bas.p, haut: haut.p, axe: [sur(bas.p), sur(haut.p)] };
  });
}
