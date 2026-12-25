import { VOIX_JOURNAL, cleReplique } from '../../src/audio/repliques';
import type { Universe } from '../../src/content/schema';
import type { FichiersRecits } from '../../src/content/schemaRecits';
import type { FichierDialogue } from '../../src/pnj/bavardage';
import { VOIX_VILLAGE, type DonneesPnj } from '../../src/pnj/habitants';
import type { FichierArc, SceneFin } from '../../src/recits/recits';

export interface Replique {
  cle: string;
  voix: string;
  texte: string;
}

/** Le socle, déjà enregistré : bavardages et rumeurs de `pnj.json`, lieux, savoirs, fins. */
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

/**
 * Récits, dialogues et fins (M5), **à enregistrer** à la prochaine génération ; d'ici là, babil ou
 * Web Speech. Les fragments tisserands n'y sont pas : leur voix est le babil. Les fragments de
 * Vime attendent sa voix au casting.
 */
export function listerRecits(f: FichiersRecits): Replique[] {
  const out = new Map<string, Replique>();
  const ajouter = (voix: string, texte: string): void => {
    const cle = cleReplique(voix, texte);
    out.set(cle, { cle, voix, texte });
  };
  for (const arc of Object.values(f.recits) as FichierArc[])
    for (const r of arc.lieux)
      for (const v of [r, ...r.variantes]) {
        ajouter(VOIX_JOURNAL, v.description);
        if (r.voix !== 'tisserand') ajouter(r.voix === 'vime' ? 'vime' : VOIX_JOURNAL, v.fragment);
      }
  const village = {
    enfant: [VOIX_VILLAGE.enfant],
    ancien: [VOIX_VILLAGE.ancien],
    adulte: [...VOIX_VILLAGE.adultes],
  };
  for (const d of Object.values(f.dialogues) as FichierDialogue[])
    for (const r of d.repliques)
      if (d.id !== 'villageois') ajouter(d.id, r.texte);
      else
        for (const v of r.qui ? village[r.qui] : Object.values(village).flat()) ajouter(v, r.texte);
  for (const s of (f.fins as { fins: SceneFin[] } | null)?.fins ?? [])
    for (const t of s.temps) ajouter(VOIX_JOURNAL, t.texte);
  return [...out.values()];
}
