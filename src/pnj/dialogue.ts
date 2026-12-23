import { PNJ } from '../config/valeurs';
import { donneesPnj, type Habitant } from './habitants';

/** Ce qu'un habitant répond quand on lui parle (EVO-06 S4). */
export interface Replique {
  texte: string;
  /** Rumeur apprise avec cette réplique. */
  apprend: string | null;
}

/**
 * Un personnage nommé livre d'abord ses rumeurs, une par échange, tant que le joueur ne les connaît
 * pas ; ensuite, ou s'il manque un savoir au lieu où il se tient, il bavarde. `n` = nombre
 * d'échanges déjà tenus avec lui dans cette boucle.
 */
export function repondre(
  h: Habitant,
  rumeurs: readonly string[],
  connait: (id: string) => boolean,
  texte: (id: string) => string,
  peutLivrer: boolean,
  n: number,
  t: number,
): Replique {
  const neuve = peutLivrer ? rumeurs.find((r) => !connait(r)) : undefined;
  // De vive voix (première personne) si c'est écrit, sinon le texte du journal.
  const dire = (r: string): string => h.paroles[r] ?? texte(r);
  if (neuve) return { texte: dire(neuve), apprend: neuve };
  const soir = donneesPnj().villageois.repliquesSoir;
  if (!h.nomme && t > PNJ.retour_s)
    return { texte: soir[(h.id.length + n) % soir.length]!, apprend: null };
  const l = h.repliques;
  // Une rumeur déjà connue revient de temps en temps : on peut la réentendre.
  const k = (Math.floor(h.phase * l.length) + n) % (l.length + (peutLivrer ? rumeurs.length : 0));
  return { texte: k < l.length ? l[k]! : dire(rumeurs[k - l.length]!), apprend: null };
}
