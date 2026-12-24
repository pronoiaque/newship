/**
 * Copie les décodeurs KTX2 (Basis/UASTC) et meshopt dans public/decodeurs/, pour que le jeu les
 * serve lui-même (PWA hors ligne, aucun CDN). Lancé en `postinstall` et automatiquement par Vite
 * au démarrage / build ; le dossier est ignoré par git.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ResultatDecodeurs {
  copie: boolean;
  fichiers: number;
  dest: string;
}

function aJour(source: string, cible: string): boolean {
  return existsSync(cible) && statSync(cible).mtimeMs >= statSync(source).mtimeMs;
}

/**
 * Vérifie que les décodeurs KTX2 et meshopt sont présents et à jour dans `public/decodeurs/`.
 * Ne réécrit rien si tous les fichiers cibles sont déjà au moins aussi récents que leurs sources.
 */
export function assurerDecodeurs(
  racine: string = join(dirname(fileURLToPath(import.meta.url)), '..', '..'),
): ResultatDecodeurs {
  const nm = join(racine, 'node_modules');
  const dest = join(racine, 'public', 'decodeurs');
  const destKtx2 = join(dest, 'ktx2');

  const ktx2JsSrc = join(nm, 'babylonjs-ktx2decoder', 'babylon.ktx2Decoder.js');
  const wasmDir = join(nm, '@babylonjs', 'ktx2decoder', 'wasm');
  const meshoptSrc = join(nm, 'meshoptimizer', 'meshopt_decoder.mjs');

  for (const src of [ktx2JsSrc, wasmDir, meshoptSrc]) {
    if (!existsSync(src)) {
      throw new Error(
        `Source de décodeur introuvable (${src}). Lancer « npm ci » ou « npm install » dans ${racine}.`,
      );
    }
  }

  const wasmFichiers = readdirSync(wasmDir).filter((f) => f.endsWith('.wasm') || f.endsWith('.js'));
  const copiesDirectes: [string, string][] = [
    [ktx2JsSrc, join(destKtx2, 'babylon.ktx2Decoder.js')],
    ...wasmFichiers.map((f): [string, string] => [join(wasmDir, f), join(destKtx2, f)]),
  ];
  const meshoptDest = join(dest, 'meshopt_decoder.js');
  const total = copiesDirectes.length + 1;

  if (copiesDirectes.every(([s, c]) => aJour(s, c)) && aJour(meshoptSrc, meshoptDest)) {
    return { copie: false, fichiers: total, dest };
  }

  mkdirSync(destKtx2, { recursive: true });

  // KTX2 : module UMD chargé par les workers de Babylon, plus ses transcodeurs wasm.
  for (const [src, cible] of copiesDirectes) {
    if (!aJour(src, cible)) copyFileSync(src, cible);
  }

  // meshopt : Babylon charge un script classique qui doit définir `MeshoptDecoder` en global.
  if (!aJour(meshoptSrc, meshoptDest)) {
    const mjs = readFileSync(meshoptSrc, 'utf8');
    const umd = mjs.replace(
      /export\s*\{\s*MeshoptDecoder\s*\};?/,
      'self.MeshoptDecoder = MeshoptDecoder;',
    );
    if (umd === mjs) throw new Error('meshopt_decoder.mjs : export introuvable, format changé ?');
    writeFileSync(meshoptDest, umd);
  }

  return { copie: true, fichiers: total, dest };
}

const lanceDirectement =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (lanceDirectement) {
  const r = assurerDecodeurs();
  console.log(
    r.copie
      ? `Décodeurs copiés dans ${r.dest} (${r.fichiers} fichiers)`
      : `Décodeurs déjà à jour dans ${r.dest} (${r.fichiers} fichiers)`,
  );
}
