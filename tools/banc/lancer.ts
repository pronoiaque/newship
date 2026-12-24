/**
 * Lance le banc de performance (EVO-06 S0) dans Chrome et enregistre le résultat.
 *
 *   npm run build && npx vite preview &      # servir le build (port 4173)
 *   npm run banc -- --scene claie --preset haut --visible
 *
 * Options :
 *   --url <url>        jeu à mesurer (défaut http://localhost:4173/)
 *   --scene <nom>      claie | foule | temoin | orbite | lisiere (défaut claie)
 *   --preset <niveau>  bas | moyen | haut | ultra (défaut haut)
 *   --visible          fenêtre visible : **recommandé sur pcob** (vrai GPU, pas de rendu logiciel)
 *   --webgl2           forcer WebGL2 au lieu de WebGPU
 *   --navigateur <n>   chrome | chromium | <chemin d'exécutable> (défaut : Chrome s'il est installé,
 *                      sinon le Chromium du système, sinon celui de Playwright)
 *   --accepter-logiciel  garder une mesure faite en rendu logiciel (sinon : erreur, code 3)
 *   --sortie <fichier> JSON de sortie (défaut docs/bancs/<date>_<machine>_<scène>_<préréglage>.json)
 *
 * Sous Linux, Vulkan est activé (`--enable-features=Vulkan`) : sans lui, Chromium sert un WebGPU
 * logiciel (SwiftShader) et la mesure ne vaut rien (constat de pcob, LIVRAISON-S0 §1).
 *
 * Sur le S25 Ultra, ouvrir simplement <url>?banc=claie&preset=moyen : le résultat s'affiche dans
 * un panneau, avec un bouton « Copier le JSON ».
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { hostname, platform } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const opt = (nom: string, defaut: string): string => {
  const i = args.indexOf(`--${nom}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : defaut;
};
const url = opt('url', 'http://localhost:4173/');
const scene = opt('scene', 'claie');
const preset = opt('preset', 'haut');
const visible = args.includes('--visible');
const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const jour = new Date().toISOString().slice(0, 10);
const sortie = opt(
  'sortie',
  join(racine, 'docs', 'bancs', `${jour}_${hostname()}_${scene}_${preset}.json`),
);

const drapeaux = ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
if (platform() === 'linux') drapeaux.push('--enable-features=Vulkan');

/** Chrome installé, sinon Chromium du système, sinon le Chromium embarqué de Playwright. */
async function lancerNavigateur() {
  const choix = opt('navigateur', '');
  const base = { headless: !visible, args: drapeaux };
  if (choix && choix !== 'chrome' && choix !== 'chromium') {
    return chromium.launch({ ...base, executablePath: choix });
  }
  if (choix !== 'chromium') {
    try {
      return await chromium.launch({ ...base, channel: 'chrome' });
    } catch (e) {
      if (choix === 'chrome') throw e;
    }
  }
  const systeme = ['/usr/bin/chromium-browser', '/usr/bin/chromium', '/snap/bin/chromium'].find(
    (f) => existsSync(f),
  );
  return chromium.launch(systeme ? { ...base, executablePath: systeme } : base);
}

const navigateur = await lancerNavigateur();
console.log(`Navigateur : ${navigateur.browserType().name()} ${navigateur.version()}`);
const page = await navigateur.newPage({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
});
page.on('pageerror', (e) => console.error('[page]', e.message));
const params = new URLSearchParams({ banc: scene, preset, nosw: '1' });
if (args.includes('--webgl2')) params.set('rendu', 'webgl2');
const cible = `${url}${url.includes('?') ? '&' : '?'}${params}`;
console.log(`Banc « ${scene} » (${preset}) sur ${cible}${visible ? ' — fenêtre visible' : ''}`);
await page.goto(cible);
await page.waitForFunction(
  () => {
    const n = (window as unknown as { __newship?: { banc?: () => { phase: string } | null } })
      .__newship;
    const e = n?.banc?.();
    return e && (e.phase === 'fini' || e.phase === 'erreur');
  },
  null,
  { timeout: 240_000, polling: 1000 },
);
const etat = (await page.evaluate(() =>
  (window as unknown as { __newship: { banc: () => unknown } }).__newship.banc(),
)) as {
  phase: string;
  erreur?: string;
  resultat?: {
    rendu: string;
    gpu: string;
    logiciel: boolean;
    resolution: string;
    ipsCible: number;
    atteint: boolean;
    segments: {
      nom: string;
      ips: number;
      p95Ms: number;
      p99Ms: number;
      drawCallsMoyen: number;
      drawCallsParFamille?: Record<string, { moyenne: number; max: number }>;
      maillagesNonClasses?: string[];
    }[];
  };
};
await navigateur.close();

if (etat.phase === 'erreur' || !etat.resultat) {
  console.error(`Banc en erreur : ${etat.erreur ?? 'inconnue'}`);
  process.exit(1);
}
const r = etat.resultat;
console.log(`${r.rendu} · ${r.gpu} · ${r.resolution} · cible ${r.ipsCible} i/s`);
console.table(
  r.segments.map((s) => ({
    segment: s.nom,
    'i/s': s.ips,
    'p95 ms': s.p95Ms,
    'p99 ms': s.p99Ms,
    'draw calls': s.drawCallsMoyen,
  })),
);
for (const s of r.segments) {
  if (!s.drawCallsParFamille) continue;
  const top = Object.entries(s.drawCallsParFamille)
    .slice(0, 8)
    .map(([nom, st]) => `${nom} ${st.moyenne}`)
    .join(' · ');
  if (top) console.log(`  [${s.nom}] ${top}`);
  if (s.maillagesNonClasses?.length) {
    console.log(`  [${s.nom}] non classés : ${s.maillagesNonClasses.join(', ')}`);
  }
}
console.log(r.atteint ? '✓ cible atteinte' : '✗ cible manquée');
if (r.logiciel && !args.includes('--accepter-logiciel')) {
  console.error(
    `✗ Rendu LOGICIEL détecté (${r.gpu}) : mesure sans valeur, non enregistrée.\n` +
      '  Lancer en --visible, vérifier les pilotes Vulkan, ou forcer --accepter-logiciel.',
  );
  process.exit(3);
}
mkdirSync(dirname(sortie), { recursive: true });
writeFileSync(sortie, `${JSON.stringify(r, null, 2)}\n`);
console.log(`Résultat : ${sortie}`);
