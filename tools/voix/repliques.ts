import { VOIX_JOURNAL, cleReplique } from '../../src/audio/repliques';
import type { Universe } from '../../src/content/schema';
import { VOIX_VILLAGE, type DonneesPnj } from '../../src/pnj/habitants';

export interface Replique {
  cle: string;
  voix: string;
  texte: string;
}

/** Tout ce que le jeu peut dire à voix haute aujourd'hui, sans doublon. */
export function listerRepliques(u: Universe, d: DonneesPnj): Replique[] {
  const out = new Map<string, Replique>();
  const ajouter = (voix: string, texte: string): void => {
    const cle = cleReplique(voix, texte);
    const deja = out.get(cle);
    if (deja && (deja.voix !== voix || deja.texte !== texte))
      throw new Error(`collision de clés : « ${deja.texte} » et « ${texte} »`);
    out.set(cle, { cle, voix, texte });
  };
  const textes = new Map(u.connaissances.map((c) => [c.id, c.texte]));

  // Habitants nommés : bavardage, et rumeurs de vive voix (sinon le texte du journal).
  for (const n of d.nommes) {
    for (const r of n.repliques) ajouter(n.id, r);
    for (const id of u.personnages.find((p) => p.id === n.id)?.donne ?? [])
      ajouter(n.id, n.paroles[id] ?? textes.get(id) ?? id);
  }
  // Villageois : n'importe qui peut dire n'importe quelle réplique.
  for (const voix of [VOIX_VILLAGE.enfant, VOIX_VILLAGE.ancien, ...VOIX_VILLAGE.adultes])
    for (const r of [...d.villageois.repliques, ...d.villageois.repliquesSoir]) ajouter(voix, r);
  // Voix du journal : noms de lieux, connaissances, fins.
  ajouter(VOIX_JOURNAL, 'Lieu pressenti');
  for (const l of u.lieux) ajouter(VOIX_JOURNAL, l.nom);
  for (const c of u.connaissances) ajouter(VOIX_JOURNAL, c.texte);
  for (const f of u.fins) ajouter(VOIX_JOURNAL, f.resume);
  return [...out.values()];
}
