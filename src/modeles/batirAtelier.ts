/**
 * Maillage d'un bâtiment dans un Web Worker (`src/monde/forme/travailleur.ts`) : une demi-seconde à une
 * seconde et demie de calcul par maison, qui faisait ramer l'arrivée à Claie. Sans dépendance à Babylon.
 */
import type { Monde } from '../monde/monde';
import { GROUPES, type Groupe, type MaillageBati, maillerBati } from './batir';

export interface DemandeBati {
  id: number;
  corps: string;
  /** Identifiant du bâtiment, dans `forme.batis`. */
  bati: string;
}

/** Les mêmes tableaux que `MaillageBati`, prêts à changer de fil sans copie. */
export interface MaillageCompact {
  positions: Float32Array;
  normales: Float32Array;
  couleurs: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

export interface BatiFabrique {
  id: number;
  groupes: Record<Groupe, MaillageCompact>;
}

const compacter = (m: MaillageBati): MaillageCompact => ({
  positions: Float32Array.from(m.positions),
  normales: Float32Array.from(m.normales),
  couleurs: Float32Array.from(m.couleurs),
  uvs: Float32Array.from(m.uvs),
  indices: Uint32Array.from(m.indices),
});

export function fabriquerBati(monde: Monde, d: DemandeBati): BatiFabrique {
  const b = monde.formes.get(d.corps)?.batis?.bati(d.bati);
  if (!b) throw new Error(`Bâtiment inconnu : ${d.corps}/${d.bati}`);
  const tout = maillerBati(b);
  const groupes = Object.fromEntries(GROUPES.map((g) => [g, compacter(tout[g])]));
  return { id: d.id, groupes: groupes as Record<Groupe, MaillageCompact> };
}

/** Tampons transférables (sans copie) d'un bâtiment. */
export const tamponsBati = (b: BatiFabrique): ArrayBuffer[] =>
  Object.values(b.groupes).flatMap((m) => Object.values(m).map((x) => x.buffer as ArrayBuffer)); // prettier-ignore
