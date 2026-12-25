import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { type Universe, UniverseSchema } from '../../src/content/schema';
import type { FichiersRecits } from '../../src/content/schemaRecits';

const contenu = fileURLToPath(new URL('../../content/', import.meta.url));
const json = (f: string): unknown => JSON.parse(readFileSync(contenu + f, 'utf8'));

export const lireUnivers = (): Universe => UniverseSchema.parse(json('universe.json'));

/** Tous les fichiers de récits et de dialogues, bruts. */
export function lireFichiers(): FichiersRecits {
  const dossier = (d: string): Record<string, unknown> =>
    !existsSync(contenu + d)
      ? {}
      : Object.fromEntries(
          readdirSync(contenu + d)
            .filter((f) => f.endsWith('.json'))
            .map((f) => [f.slice(0, -5), json(`${d}/${f}`)]),
        );
  const { fins = null, ...recits } = dossier('recits');
  return { recits, dialogues: dossier('dialogues'), fins };
}
