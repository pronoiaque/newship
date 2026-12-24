import type { FichierDialogue } from '../pnj/bavardage';
import type { FichierArc, Recits, SceneFin } from './recits';

/** Un paquet par fichier : rien n'entre dans le paquet principal du jeu. */
const recits = import.meta.glob<{ default: unknown }>('../../content/recits/*.json');
const dialogues = import.meta.glob<{ default: unknown }>('../../content/dialogues/*.json');

/**
 * Charge les textes après le démarrage. Un fichier qui manque ne bloque rien : le lieu garde son
 * indice, l'habitant ses répliques de `pnj.json`.
 */
export async function chargerTextes(r: Recits, d: Map<string, FichierDialogue>): Promise<void> {
  const lire = async (
    liste: typeof recits,
    suite: (nom: string, contenu: unknown) => void,
  ): Promise<void> => {
    await Promise.all(
      Object.entries(liste).map(async ([chemin, f]) => {
        try {
          suite(/([^/]+)\.json$/.exec(chemin)![1]!, (await f()).default);
        } catch (e) {
          console.warn(`[récits] ${chemin} illisible :`, e);
        }
      }),
    );
  };
  await Promise.all([
    lire(recits, (nom, c) => {
      if (nom === 'fins') r.ajouterFins((c as { fins: SceneFin[] }).fins);
      else r.ajouterArc(c as FichierArc);
    }),
    lire(dialogues, (nom, c) => d.set(nom, c as FichierDialogue)),
  ]);
}
