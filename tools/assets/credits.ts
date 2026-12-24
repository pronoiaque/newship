/** Génère CREDITS.md depuis assets/registre.json (`--ecrire`), ou l'affiche. */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { genererCredits, lireModelesVoix, lireRegistre } from './inspection';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const texte = genererCredits(lireRegistre(racine), lireModelesVoix(racine));
if (process.argv.includes('--ecrire')) {
  writeFileSync(join(racine, 'CREDITS.md'), texte);
  console.log('CREDITS.md écrit.');
} else {
  process.stdout.write(texte);
}
