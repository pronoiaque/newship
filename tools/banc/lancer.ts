/**
 * Lance le banc de performance (EVO-06 S0) dans Chrome et enregistre le résultat.
 *
 *   npm run build && npx vite preview &      # servir le build (port 4173)
 *   npm run banc -- --scene claie --preset haut --visible
 *
 * Options :
 *   --url <url>        jeu à mesurer (défaut http://localhost:4173/)
 *   --scene <nom>      claie | temoin | orbite (défaut claie)
 *   --preset <niveau>  bas | moyen | haut | ultra (défaut haut)
 *   --visible          fenêtre visible : **recommandé sur pcob** (vrai GPU, pas de rendu logiciel)
 *   --webgl2           forcer WebGL2 au lieu de WebGPU
 *   --sortie <fichier> JSON de sortie (défaut docs/bancs/<date>_<machine>_<scène>_<préréglage>.json)
 *
 * Sur le S25 Ultra, ouvrir simplement <url>?banc=claie&preset=moyen : le résultat s'affiche dans
 * un panneau, avec un bouton « Copier le JSON ».
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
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

const navigateur = await chromium.launch({
  channel: 'chrome',
  headless: !visible,
  args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
});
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
    resolution: string;
    ipsCible: number;
    atteint: boolean;
    segments: { nom: string; ips: number; p95Ms: number; p99Ms: number; drawCallsMoyen: number }[];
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
console.log(r.atteint ? '✓ cible atteinte' : '✗ cible manquée');
mkdirSync(dirname(sortie), { recursive: true });
writeFileSync(sortie, `${JSON.stringify(r, null, 2)}\n`);
console.log(`Résultat : ${sortie}`);
