import reactionsJson from '../../../content/pnj/reactions.json';
import type { Monde } from '../../monde/monde';
import { qConj, qRot } from '../../physics/quat';
import { type Vec3, normalize, sub } from '../../physics/vec3';
import type { EtapeGeste } from '../gestes/types';
import type { Journees } from '../journee';
import type { Reseau } from '../reseau';
import { faitsDuCiel } from './ciel';
import { Reactions } from './moteur';
import { Soir } from './soir';
import type { FichierVivant } from './types';

export { GESTES_REACTIONS } from './gestes';
export { Reactions } from './moteur';
export { Soir } from './soir';

const donnees = (): FichierVivant => reactionsJson as unknown as FichierVivant;

/** Métiers finis pendant le dernier soir : ils se glissent dans la journée comme les autres. */
export const etapesDuSoir = (): EtapeGeste[] => donnees().soir.etapes;

/** Met en place les réactions et le dernier soir sur la journée du village. */
export function vivreEnsemble(monde: Monde, journees: Journees, reseau: Reseau): Reactions {
  const { reactions, soir } = donnees();
  const { rails } = monde;
  const village = monde.formes.village!;
  journees.soir = new Soir(journees, reseau, village, soir, (t) =>
    qRot(
      qConj(rails.rotation('osier', t)),
      normalize(sub(rails.position('veilleuse', t), rails.position('osier', t))),
    ),
  );
  // L'ouvrage du dernier soir se finit au moment où la main le repose, pas avant.
  for (const e of soir.etapes) {
    const o = journees.ouvrages.find((x) => x.objetId && x.objetId === e.objet?.id);
    if (o) o.duree_s = o.travaux.reduce((s, x) => s + x.a - x.de, 0);
  }
  const { batis } = monde.formes.get('osier')!;
  const dedans = (p: Vec3): boolean =>
    batis?.tous.some((b) => b.loin(p) < 0 && b.piece(p) !== null) ?? false;
  return new Reactions(village, reactions, faitsDuCiel(monde), dedans);
}
