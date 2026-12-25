/**
 * Contrôle des récits, dialogues et fins (M5, lancé en CI) : `npm run check:recits`.
 * Un arc non écrit est signalé sans échouer. `-- <nom>` ne montre que les erreurs d'un fichier ou
 * d'un lieu. Code de sortie 1 si une erreur est trouvée.
 */
import { controlerRecits } from '../../src/content/schemaRecits';
import { lireFichiers, lireUnivers } from './lire';

const { erreurs, avertissements, bilan } = controlerRecits(lireUnivers(), lireFichiers());
const filtre = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const vues = filtre.length ? erreurs.filter((e) => filtre.some((f) => e.includes(f))) : erreurs;
for (const a of avertissements) console.warn(`  à écrire — ${a}`);
let textes = 0;
let mots = 0;
for (const [f, b] of Object.entries(bilan)) {
  textes += b.textes;
  mots += b.mots;
  console.log(`  ${f} : ${b.textes} textes, ${b.mots} mots`);
}
if (vues.length) {
  console.error(`récits : ${vues.length} erreur(s)`);
  for (const e of vues) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`récits OK : ${textes} textes, ${mots} mots`);
