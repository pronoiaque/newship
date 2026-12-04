/**
 * Génération narrative (EVO-03, portage du générateur) — **squelette**.
 *
 * Le jeu est entièrement hors ligne : tout le texte affiché vient de content/universe.json
 * (indices des lieux, textes des connaissances, résumés des fins). Ce script servira à
 * **enrichir** ce fichier en amont (dialogues longs, variantes d'indices) avec un modèle de
 * langage, puis à revalider l'univers ; il n'est jamais appelé par le jeu.
 *
 * Plan :
 * 1. Lire universe.json ; pour chaque lieu sans dialogue long, construire une consigne (lore de
 *    l'arc, indice, connaissances révélées, ton du peuple).
 * 2. Appeler l'API (clé dans ANTHROPIC_API_KEY, modèle claude-opus-5-5), en lot, avec cache.
 * 3. Écrire content/dialogues.json (lieu → texte), relu par l'auteur avant commit.
 * 4. Relancer `npm run check:universe`.
 *
 * Usage : `npx tsx tools/generate-content.ts --dry-run`
 */
import { readFileSync } from 'node:fs';
import { UniverseSchema } from '../src/content/schema';

const u = UniverseSchema.parse(
  JSON.parse(readFileSync(new URL('../content/universe.json', import.meta.url), 'utf8')),
);
const aEcrire = u.lieux.filter((l) => l.revele.length > 0);
console.log(`${aEcrire.length} lieux à doter d'un dialogue long (sur ${u.lieux.length}).`);
if (!process.env.ANTHROPIC_API_KEY || process.argv.includes('--dry-run')) {
  console.log('Mode essai : aucune requête envoyée (pas de clé, ou --dry-run).');
  for (const l of aEcrire.slice(0, 3)) console.log(`  ${l.id} « ${l.nom} » — ${l.indice}`);
} else {
  console.error('Appel réel non implémenté dans ce squelette (voir EVO-03).');
  process.exitCode = 1;
}
