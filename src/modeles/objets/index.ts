/**
 * Fabrique d'objets simples : une recette de quelques lignes par objet, tout le reste (mise au sol,
 * niveaux de détail, collision, palette, fichier) est commun. Aucune dépendance à Babylon.
 */
import { hachage } from '../../monde/forme/bruit';
import { ARTISANAT } from './artisanat';
import { Etabli, type Recette } from './kit';
import { NATURE } from './nature';
import { QUOTIDIEN } from './quotidien';
import { RECUPERATION } from './recuperation';

export type { Couleur, Famille, Recette } from './kit';

export const RECETTES: Readonly<Record<string, Recette>> = {
  ...QUOTIDIEN,
  ...ARTISANAT,
  ...RECUPERATION,
  ...NATURE,
};

/** Fabrique l'objet `nom` : toujours le même résultat pour le même nom. */
export function fabriquer(nom: string): Etabli {
  const r = RECETTES[nom];
  if (!r) throw new Error(`Objet inconnu : ${nom}`);
  const e = new Etabli(hachage(nom));
  r.faire(e);
  return e;
}
