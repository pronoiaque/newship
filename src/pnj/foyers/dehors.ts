/**
 * Ceux qui passent le dernier soir dehors (EVO-18d) : ils ne rentrent pas dîner, et leur maison les
 * attend. La liste se déduit de `reactions.json`, pour que les deux ne puissent pas se contredire.
 */
import reactionsJson from '../../../content/pnj/reactions.json';
import type { FichierVivant } from '../reactions/types';

const { soir } = reactionsJson as unknown as FichierVivant;

export const DEHORS_LE_SOIR: ReadonlySet<string> = new Set([
  ...soir.etapes.map((e) => e.habitant),
  ...soir.tableaux.map((x) => x.habitant),
  ...soir.dehors,
]);
