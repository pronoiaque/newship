/**
 * Génération des voix (docs/VOIX.md), hors ligne : Piper → ffmpeg → Opus mono dans `public/voix/`,
 * avec l'index lu par le jeu. Incrémental : seules les répliques nouvelles ou retouchées (texte,
 * casting, lexique) sont refaites. Sans `--piper`, liste seulement ce qui serait dit.
 *
 *   npx tsx tools/generate-voices.ts                                   # inventaire
 *   npx tsx tools/generate-voices.ts --piper piper --modeles ~/piper --essai --voix clisse,jonc
 *   npx tsx tools/generate-voices.ts --piper piper --modeles ~/piper   # tout, pour le jeu
 *
 * `--essai` : trois répliques par voix dans `assets-sources/voix-essai/` (ignoré par git), pour
 * juger le casting avant d'avoir vérifié les licences. `--limite n` : répliques par voix à l'essai.
 * `--socle` : laisse de côté les récits, bien plus longs (lieux, dialogues, fins).
 * `--jobs n` : générations en parallèle. `--casting`, `--sortie`, `--ffmpeg` : autres chemins.
 */
import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { IndexVoix } from '../src/audio/repliques';
import { VOIX } from '../src/config/valeurs';
import { UniverseSchema } from '../src/content/schema';
import { donneesPnj } from '../src/pnj/habitants';
import {
  CastingSchema,
  LexiqueSchema,
  ecartsLicence,
  empreinte,
  filtres,
  lireWav,
  prononcer,
} from './voix/casting';
import { lireFichiers } from './recits/lire';
import { listerRecits, listerRepliques } from './voix/repliques';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const { values: o } = parseArgs({
  options: {
    piper: { type: 'string' },
    modeles: { type: 'string', default: '.' },
    ffmpeg: { type: 'string', default: 'ffmpeg' },
    casting: { type: 'string', default: join(racine, 'content/voices/casting.json') },
    sortie: { type: 'string' },
    voix: { type: 'string' },
    essai: { type: 'boolean', default: false },
    socle: { type: 'boolean', default: false },
    limite: { type: 'string', default: '3' },
    jobs: { type: 'string', default: String(Math.min(4, availableParallelism())) },
  },
});
const json = (f: string): unknown => JSON.parse(readFileSync(f, 'utf8'));
const arreter = (lignes: string[]): never => {
  for (const l of lignes) console.error(`✗ ${l}`);
  process.exit(1);
};
const entier = (nom: string, v: string): number => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : arreter([`--${nom} : entier positif attendu`]);
};
const limite = entier('limite', o.limite);
const jobs = entier('jobs', o.jobs);

const casting = CastingSchema.parse(json(o.casting));
const lexique = LexiqueSchema.parse(json(join(racine, 'content/voices/lexique.json')));
const univers = UniverseSchema.parse(json(join(racine, 'content/universe.json')));
const recits = listerRecits(lireFichiers());
// Une voix nouvelle des récits (Vime) attend son réglage au casting sans bloquer les autres.
const enAttente = recits.filter((r) => !casting.voix[r.voix]);
const toutes = [
  ...listerRepliques(univers, donneesPnj()),
  ...recits.filter((r) => casting.voix[r.voix]),
];
if (enAttente.length)
  console.warn(
    `${enAttente.length} textes sans voix au casting : ${[...new Set(enAttente.map((r) => r.voix))].join(', ')}`,
  );
const noms = [...new Set(toutes.map((r) => r.voix))];
const voulues = o.voix?.split(',') ?? noms;
const inconnues = [
  ...voulues.filter((v) => !noms.includes(v)).map((v) => `voix inconnue « ${v} »`),
  ...noms.filter((v) => !casting.voix[v]).map((v) => `voix « ${v} » absente du casting`),
];
if (inconnues.length) arreter(inconnues);

console.log('Voix               répliques  caractères  ≈ durée');
for (const v of voulues) {
  const l = toutes.filter((r) => r.voix === v);
  const car = l.reduce((n, r) => n + r.texte.length, 0);
  // Débit moyen : environ 14 caractères par seconde.
  const min = (car / 14 / 60 / casting.voix[v]!.debit).toFixed(1);
  console.log(
    `${v.padEnd(18)} ${String(l.length).padStart(9)}  ${String(car).padStart(10)}  ${min} min`,
  );
}

if (o.piper) await generer(o.piper);
else console.log('Inventaire seul : ajouter --piper et --modeles pour générer.');

async function generer(piper: string): Promise<void> {
  const clesSocle = new Set(listerRepliques(univers, donneesPnj()).map((r) => r.cle));
  let liste = toutes.filter((r) => voulues.includes(r.voix) && (!o.socle || clesSocle.has(r.cle)));
  if (o.essai) {
    const vus = new Map<string, number>();
    liste = liste.filter((r) => {
      const n = vus.get(r.voix) ?? 0;
      vus.set(r.voix, n + 1);
      return n < limite;
    });
  }
  const modeles = new Set(voulues.map((v) => casting.voix[v]!.modele));
  const fichierModele = (m: string): string => resolve(o.modeles, `${m}.onnx`);
  const bloquants = [...modeles]
    .filter((m) => !existsSync(fichierModele(m)))
    .map((m) => `modèle absent : ${fichierModele(m)}`);
  if (!o.essai) bloquants.push(...ecartsLicence(casting, modeles));
  if (bloquants.length) arreter(bloquants);

  const sortie = resolve(
    o.sortie ?? join(racine, o.essai ? 'assets-sources/voix-essai' : 'public/voix'),
  );
  mkdirSync(sortie, { recursive: true });
  const fIndex = join(sortie, 'index.json');
  const ancien: IndexVoix['repliques'] =
    !o.essai && existsSync(fIndex) ? (json(fIndex) as IndexVoix).repliques : {};
  const index = new Map(Object.entries(ancien));
  const fichier = (cle: string, voix: string): string =>
    join(sortie, `${o.essai ? `${voix}-` : ''}${cle}.opus`);
  const enregistrer = (): void => {
    if (o.essai) return;
    const triees = [...index.keys()].sort();
    const lignes = triees.map((k) => `    ${JSON.stringify(k)}: ${JSON.stringify(index.get(k))}`);
    const corps = lignes.length ? `{\n${lignes.join(',\n')}\n  }` : '{}';
    writeFileSync(`${fIndex}.tmp`, `{\n  "version": 1,\n  "repliques": ${corps}\n}\n`);
    renameSync(`${fIndex}.tmp`, fIndex);
  };

  const file = liste
    .map((r) => {
      const v = casting.voix[r.voix]!;
      const dit = prononcer(r.texte, lexique).replace(/\s+/g, ' ').trim();
      return { ...r, v, dit, marque: empreinte(v, dit, VOIX.debit_kbits) };
    })
    .filter((r) => ancien[r.cle]?.[1] !== r.marque || !existsSync(fichier(r.cle, r.voix)));
  console.log(`${file.length} à générer, ${liste.length - file.length} à jour.`);

  const tmp = mkdtempSync(join(tmpdir(), 'newship-voix-'));
  const echecs: string[] = [];
  let faits = 0;
  const ouvrier = async (): Promise<void> => {
    for (let r = file.shift(); r; r = file.shift()) {
      const wav = join(tmp, `${r.cle}.wav`);
      const opus = join(tmp, `${r.cle}.opus`);
      try {
        const loc = r.v.locuteur === null ? [] : ['--speaker', String(r.v.locuteur)];
        const modele = ['--model', fichierModele(r.v.modele), '--output_file', wav];
        await lancer(piper, [...modele, '--length_scale', String(1 / r.v.debit), ...loc], r.dit);
        const { duree, hz } = lireWav(readFileSync(wav));
        const code = ['-c:a', 'libopus', '-b:a', `${VOIX.debit_kbits}k`, '-application', 'voip'];
        const af = ['-af', filtres(r.v, hz), '-ac', '1', '-ar', '48000'];
        const entree = ['-v', 'error', '-y', '-i', wav, '-map_metadata', '-1'];
        await lancer(o.ffmpeg, [...entree, ...af, ...code, opus]);
        writeFileSync(fichier(r.cle, r.voix), readFileSync(opus));
        index.set(r.cle, [Math.round(duree * 100) / 100, r.marque]);
        if (++faits % 25 === 0) {
          enregistrer();
          console.log(`  ${faits} générées…`);
        }
      } catch (e) {
        echecs.push(`${r.voix} « ${r.texte.slice(0, 50)} » : ${(e as Error).message}`);
        // Piper ou ffmpeg mal installé : inutile d'insister sur des centaines de répliques.
        if (echecs.length >= 5) file.length = 0;
      } finally {
        rmSync(wav, { force: true });
        rmSync(opus, { force: true });
      }
    }
  };
  await Promise.all(Array.from({ length: jobs }, ouvrier));
  rmSync(tmp, { recursive: true, force: true });

  if (!o.essai) {
    // Répliques disparues du jeu, ou sans fichier : seul ce que l'index connaît est retiré.
    const vivantes = new Set(toutes.map((r) => r.cle));
    for (const cle of [...index.keys()])
      if (!vivantes.has(cle) || !existsSync(fichier(cle, ''))) {
        rmSync(fichier(cle, ''), { force: true });
        index.delete(cle);
      }
    enregistrer();
    const cles = [...index.keys()];
    const mo = cles.reduce((n, k) => n + statSync(fichier(k, '')).size, 0) / 1024 / 1024;
    const min = cles.reduce((n, k) => n + index.get(k)![0], 0) / 60;
    console.log(
      `${cles.length}/${toutes.length} répliques, ${min.toFixed(1)} min, ${mo.toFixed(2)} Mo.`,
    );
    if (mo > VOIX.plafond_mo) echecs.push(`budget dépassé : ${VOIX.plafond_mo} Mo au plus`);
  }
  console.log(`${faits} générées dans ${sortie}`);
  if (echecs.length) arreter(echecs);
}

function lancer(cmd: string, args: string[], entree = ''): Promise<void> {
  return new Promise((ok, ko) => {
    const p = spawn(cmd, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err = (err + String(d)).slice(-500)));
    p.on('error', ko);
    p.stdin.on('error', () => {}); // Le code de sortie dit déjà l'échec.
    p.on('close', (c) => (c === 0 ? ok() : ko(new Error(`${cmd} (code ${c}) ${err.trim()}`))));
    p.stdin.end(entree ? `${entree}\n` : '');
  });
}
