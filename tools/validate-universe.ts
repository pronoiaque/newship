/**
 * Valide content/universe.json (lancé en CI) : `npm run check:universe`.
 * Code de sortie 1 si une erreur est trouvée.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { verifierUnivers } from './lib/universeCheck';

const chemin = fileURLToPath(new URL('../content/universe.json', import.meta.url));
const rapport = verifierUnivers(JSON.parse(readFileSync(chemin, 'utf8')));

if (rapport.erreurs.length > 0) {
  console.error(`universe.json : ${rapport.erreurs.length} erreur(s)`);
  for (const e of rapport.erreurs) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(
  `universe.json OK : ${rapport.corps} corps, ${rapport.lieux} lieux, ${rapport.connaissances} connaissances ` +
    `${JSON.stringify(rapport.parType)} ; chemin critique ${rapport.critique.length} lieux ; ` +
    `ambiance ${rapport.ambiance} ; fins ${rapport.finsAtteignables.join(', ')}`,
);
