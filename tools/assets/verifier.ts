/**
 * `npm run check:assets` (CI) : registre conforme, licences en liste blanche, budgets tenus,
 * aucun fichier orphelin, CREDITS.md à jour. Code de sortie 1 au moindre écart.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fichiersAssets,
  genererCredits,
  lireModelesVoix,
  lireRegistre,
  verifierTout,
} from './inspection';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const erreurs = await verifierTout(racine);
const credits = join(racine, 'CREDITS.md');
const attendu = genererCredits(lireRegistre(racine), lireModelesVoix(racine));
if (!existsSync(credits) || readFileSync(credits, 'utf8') !== attendu) {
  erreurs.push('CREDITS.md pas à jour : lancer npx tsx tools/assets/credits.ts --ecrire');
}
if (erreurs.length) {
  console.error(`check:assets — ${erreurs.length} écart(s) :`);
  for (const e of erreurs) console.error(`  ✗ ${e}`);
  process.exitCode = 1;
} else {
  const n = lireRegistre(racine).assets.length;
  console.log(
    `check:assets OK : ${n} asset(s) au registre, ${fichiersAssets(racine).length} fichier(s).`,
  );
}
