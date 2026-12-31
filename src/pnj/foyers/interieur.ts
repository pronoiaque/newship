/**
 * Les chemins des maisons habitées (EVO-18e) : prolongent les sentiers de Claie au-delà des seuils.
 * Calculés hors ligne par `tools/pnj/composer-foyers.ts`, d'après les plans de `src/monde/batir/`.
 */
import interieursJson from '../../../content/pnj/interieurs.json';
import type { Village } from '../../monde/village/village';
import { qConj, qRot } from '../../physics/quat';
import { type Vec3, scale, sub } from '../../physics/vec3';
import type { AreteSentier, PointSentier } from '../reseau';

/** Dans un escalier, chacun monte et descend à sa droite, à cette distance du milieu (m). */
export const DECALAGE_VOIE_M = 0.28;

export interface AreteInterieure extends AreteSentier {
  /** Porte à franchir, « maison/porte ». */
  porte?: string;
  /** Escalier : on s'y croise, chacun à sa droite. */
  voie?: boolean;
  /** Du bord du lit au lit : on enjambe le bois. */
  lit?: boolean;
}

export interface PlaceInterieure {
  /** Vers où regarde qui s'y tient (x, z de la combe). */
  cap: [number, number];
  /** Siège : son dessus au-dessus du sol, et sa distance derrière les pieds (m). */
  assise?: [dessus: number, recul: number];
  /** On y est couché, la tête à l'opposé du cap. */
  lit?: boolean;
}

export interface DonneesInterieurs {
  noeuds: Record<string, PointSentier>;
  places: Record<string, PlaceInterieure>;
  aretes: AreteInterieure[];
}

export const INTERIEURS = interieursJson as unknown as DonneesInterieurs;

/** Maison d'un point (« maison/place »), ou null au village. */
export const maisonDe = (id: string): string | null =>
  id.includes('/') ? id.slice(0, id.indexOf('/')) : null;

const PANIERS = [...new Set(Object.keys(INTERIEURS.places).map((x) => maisonDe(x)!))]
  .filter((x) => x.startsWith('panier-'))
  .map((x) => x.slice('panier-'.length));
/** Ce point du village est-il le seuil d'une maison-panier ? */
export const estSeuil = (id: string): boolean => PANIERS.includes(id);

/** Rayon d'une maison-panier, mur compris, et bas de sa pièce (m). */
const MUR_M = 1.95;
const DESSOUS_M = 2.6;

/** Ce point (repère du corps) est-il dans la pièce d'une maison-panier, ou dans son mur ? */
export function dansUnPanier(v: Village, p: Vec3): boolean {
  return PANIERS.some((id) => {
    const b = v.pose(id);
    const q = scale(qRot(qConj(b.q), sub(p, b.origine)), 1 / b.echelle);
    return Math.hypot(q.x, q.z) < MUR_M && q.y > DESSOUS_M && q.y < DESSOUS_M + 3;
  });
}
