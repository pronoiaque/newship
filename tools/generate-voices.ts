/**
 * Génération des voix (docs/VOIX.md) — **squelette**, à lancer hors ligne sur la machine de
 * l'auteur. Le jeu fonctionne sans : il joue alors le babil procédural et, en option, Web Speech.
 *
 * Plan :
 * 1. Lister tous les textes dits à voix haute (personnages, connaissances, fins) depuis
 *    content/universe.json, avec une voix par personnage et la voix du journal pour le reste.
 * 2. Pour chaque texte, appeler Piper en local (`piper --model <voix>.onnx --output_file …`).
 * 3. Encoder en Opus 16 kbit/s (`ffmpeg -c:a libopus -b:a 16k`) dans public/voix/<id>.opus.
 * 4. Écrire public/voix/index.json (id → fichier, durée), lu par le jeu au chargement.
 *
 * Usage : `npx tsx tools/generate-voices.ts [--dry-run] [--piper /chemin/piper] [--voix fr_FR-…]`
 */
import { readFileSync } from 'node:fs';
import { UniverseSchema } from '../src/content/schema';

interface Ligne {
  id: string;
  voix: string;
  texte: string;
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run') || !args.includes('--piper');

const u = UniverseSchema.parse(
  JSON.parse(readFileSync(new URL('../content/universe.json', import.meta.url), 'utf8')),
);
const textes = new Map(u.connaissances.map((c) => [c.id, c.texte]));
const lignes: Ligne[] = [];
for (const p of u.personnages) {
  const texte = p.donne.map((d) => textes.get(d) ?? '').join(' ');
  lignes.push({ id: `pnj-${p.id}`, voix: `pnj-${p.id}`, texte: `${p.nom}. ${texte}` });
}
for (const c of u.connaissances) lignes.push({ id: `k-${c.id}`, voix: 'journal', texte: c.texte });
for (const f of u.fins) lignes.push({ id: `fin-${f.id}`, voix: 'journal', texte: f.resume });

const caracteres = lignes.reduce((n, l) => n + l.texte.length, 0);
console.log(
  `${lignes.length} répliques, ${caracteres} caractères, ${new Set(lignes.map((l) => l.voix)).size} voix.`,
);
// Débit moyen ~14 caractères/s, Opus 16 kbit/s = 2 Ko/s.
console.log(
  `Durée estimée ≈ ${Math.round(caracteres / 14 / 60)} min, poids ≈ ${Math.round(((caracteres / 14) * 2) / 1024)} Mo.`,
);

if (dryRun) {
  console.log('Mode essai (aucun --piper fourni) : rien n’est généré.');
  for (const l of lignes.slice(0, 5)) console.log(`  ${l.id} [${l.voix}] ${l.texte.slice(0, 70)}…`);
} else {
  // À implémenter sur la machine de l'auteur : spawnSync(piper, …) puis ffmpeg (voir l'en-tête).
  console.error('Génération réelle non implémentée dans ce squelette (voir docs/VOIX.md).');
  process.exitCode = 1;
}
