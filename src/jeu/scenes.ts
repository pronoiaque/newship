import type { Audio } from '../audio/audio';
import type { Universe } from '../content/schema';
import type { Diegese } from '../rendu/diegese/diegese';
import type { VueHabitants } from '../rendu/habitants';
import type { Interface } from '../ui/interface';
import type { Savoir } from './savoir';

/** Ce qu'il faut du jeu pour entendre une scène. */
export interface Oreille {
  readonly habitants: Pick<VueHabitants, 'scenes' | 'habitant' | 'noeud'> | null;
  readonly diegese: Pick<Diegese, 'locuteur'>;
  readonly ui: Pick<Interface, 'sousTitrer' | 'annoncer'>;
  readonly audio: Pick<Audio, 'parler' | 'carillon'>;
  readonly savoir: Pick<Savoir, 'connait' | 'apprendre' | 'texte'>;
  readonly univers: Pick<Universe, 'personnages' | 'lieux'>;
}

/**
 * Les phrases des scènes, entendues de près (EVO-18c) : sur le ruban de celui qui parle, et au babil.
 * Une rumeur s'apprend aux mêmes conditions que si le personnage l'avait dite au joueur.
 */
export function ecouterScenes(o: Oreille, t: number): void {
  for (const e of o.habitants?.scenes.entendre() ?? []) {
    const h = o.habitants?.habitant(e.habitant);
    if (!h) continue;
    if (e.sorte === 'phrase') {
      o.diegese.locuteur = o.habitants?.noeud(h) ?? null;
      o.audio.parler(h.id, h.voix, [e.texte]);
      o.ui.sousTitrer(`${h.nom} : ${e.texte}`, e.duree * 1000);
      continue;
    }
    const p = o.univers.personnages.find((x) => x.id === h.id);
    const lieu = o.univers.lieux.find((l) => l.id === p?.lieu);
    const sait = (r: string): boolean => o.savoir.connait(r) || r === `K-${lieu?.id}`;
    if (o.savoir.connait(e.id) || !p?.donne.includes(e.id) || !lieu?.requis.every(sait)) continue;
    o.savoir.apprendre([e.id], t, lieu.id);
    o.ui.annoncer(o.savoir.texte(e.id), 'savoir');
    o.audio.carillon();
  }
}
