/**
 * Copie les décodeurs KTX2 (Basis/UASTC) et meshopt dans public/decodeurs/, pour que le jeu les
 * serve lui-même (PWA hors ligne, aucun CDN). Lancé en `postinstall` ; le dossier est ignoré par git.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const nm = join(racine, 'node_modules');
const dest = join(racine, 'public', 'decodeurs');
mkdirSync(join(dest, 'ktx2'), { recursive: true });

// KTX2 : module UMD chargé par les workers de Babylon, plus ses transcodeurs wasm.
copyFileSync(
  join(nm, 'babylonjs-ktx2decoder', 'babylon.ktx2Decoder.js'),
  join(dest, 'ktx2', 'babylon.ktx2Decoder.js'),
);
const wasm = join(nm, '@babylonjs', 'ktx2decoder', 'wasm');
for (const f of readdirSync(wasm)) {
  if (f.endsWith('.wasm') || f.endsWith('.js')) copyFileSync(join(wasm, f), join(dest, 'ktx2', f));
}

// meshopt : Babylon charge un script classique qui doit définir `MeshoptDecoder` en global.
const mjs = readFileSync(join(nm, 'meshoptimizer', 'meshopt_decoder.mjs'), 'utf8');
const umd = mjs.replace(
  /export\s*\{\s*MeshoptDecoder\s*\};?/,
  'self.MeshoptDecoder = MeshoptDecoder;',
);
if (umd === mjs) throw new Error('meshopt_decoder.mjs : export introuvable, format changé ?');
writeFileSync(join(dest, 'meshopt_decoder.js'), umd);

console.log(`Décodeurs copiés dans ${dest}`);
