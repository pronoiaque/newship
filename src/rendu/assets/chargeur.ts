import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { KhronosTextureContainer2 } from '@babylonjs/core/Misc/khronosTextureContainer2';
import { MeshoptCompression } from '@babylonjs/core/Meshes/Compression/meshoptCompression';
import '@babylonjs/core/Materials/Textures/Loaders/ktxTextureLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Scene } from '@babylonjs/core/scene';

export const DECODEURS_REQUIS = [
  'decodeurs/ktx2/babylon.ktx2Decoder.js',
  'decodeurs/meshopt_decoder.js',
] as const;

/**
 * Vérifie que les décodeurs requis sont bien servis (non 404, non remplacés par la page HTML de
 * repli SPA de Vite). Retourne la liste des chemins manquants.
 */
export async function verifierDecodeurs(
  base: string = import.meta.env.BASE_URL,
  fetcher: typeof fetch = fetch,
  baseUrl?: string,
): Promise<string[]> {
  const origine = baseUrl ?? (typeof location !== 'undefined' ? location.href : undefined);
  const manquants: string[] = [];
  for (const chemin of DECODEURS_REQUIS) {
    const url = origine ? new URL(`${base}${chemin}`, origine).href : `${base}${chemin}`;
    try {
      let res = await fetcher(url, { method: 'HEAD' });
      if (res.status === 405) res = await fetcher(url, { method: 'GET' });
      const type = res.headers.get('content-type') ?? '';
      if (!res.ok || type.toLowerCase().includes('text/html')) manquants.push(chemin);
    } catch {
      manquants.push(chemin);
    }
  }
  return manquants;
}

/**
 * Chargement des assets du jeu (EVO-06 S0) : glTF binaire compressé par meshopt, textures
 * KTX2 (Basis ETC1S / UASTC). Les décodeurs sont servis par le jeu (`public/decodeurs/`,
 * copiés au `postinstall` et par Vite) : aucun CDN, le jeu reste jouable hors ligne.
 */
let configure = false;

export function configurerChargeur(
  base: string = import.meta.env.BASE_URL,
  surErreur?: (message: string) => void,
): void {
  if (configure) return;
  configure = true;
  const abs = (chemin: string) => new URL(`${base}${chemin}`, location.href).href;
  registerBuiltInLoaders();
  const k = KhronosTextureContainer2.URLConfig;
  k.jsDecoderModule = abs('decodeurs/ktx2/babylon.ktx2Decoder.js');
  k.wasmUASTCToASTC = abs('decodeurs/ktx2/uastc_astc.wasm');
  k.wasmUASTCToBC7 = abs('decodeurs/ktx2/uastc_bc7.wasm');
  k.wasmUASTCToRGBA_UNORM = abs('decodeurs/ktx2/uastc_rgba8_unorm_v2.wasm');
  k.wasmUASTCToRGBA_SRGB = abs('decodeurs/ktx2/uastc_rgba8_srgb_v2.wasm');
  k.wasmUASTCToR8_UNORM = abs('decodeurs/ktx2/uastc_r8_unorm.wasm');
  k.wasmUASTCToRG8_UNORM = abs('decodeurs/ktx2/uastc_rg8_unorm.wasm');
  k.jsMSCTranscoder = abs('decodeurs/ktx2/msc_basis_transcoder.js');
  k.wasmMSCTranscoder = abs('decodeurs/ktx2/msc_basis_transcoder.wasm');
  k.wasmZSTDDecoder = abs('decodeurs/ktx2/zstddec.wasm');
  MeshoptCompression.Configuration = { decoder: { url: abs('decodeurs/meshopt_decoder.js') } };
  if (typeof fetch === 'function' && typeof location !== 'undefined') {
    void verifierDecodeurs(base).then((manquants) => {
      if (manquants.length === 0) return;
      const msg =
        `Décodeurs KTX2/meshopt absents (${manquants.join(', ')}) : sans eux, le sol et les modèles ` +
        `ne peuvent pas être dessinés. Lancer : npx tsx tools/assets/copier-decodeurs.ts`;
      console.error(`[chargeur] ${msg}`);
      surErreur?.(msg);
    });
  }
}

const conteneurs = new Map<string, Promise<AssetContainer>>();

/**
 * Charge un asset de `public/assets/` une seule fois par scène (les appels suivants réutilisent
 * le même conteneur : instancier avec `instantiateModelsToScene` ou des thin instances).
 */
export function chargerAsset(
  scene: Scene,
  chemin: string,
  base: string = import.meta.env.BASE_URL,
): Promise<AssetContainer> {
  configurerChargeur(base);
  const cle = `${scene.uid}:${chemin}`;
  let p = conteneurs.get(cle);
  if (!p) {
    p = LoadAssetContainerAsync(`${base}assets/${chemin}`, scene, {
      pluginExtension: '.glb',
    }).then((c) => {
      // Les primitives de collision (COL_*) servent au champ de distance, jamais à l'affichage.
      for (const m of c.meshes) {
        let n: { name: string; parent: unknown } | null = m;
        while (n) {
          if (n.name.startsWith('COL_')) {
            m.isVisible = false;
            m.isPickable = false;
            break;
          }
          n = n.parent as { name: string; parent: unknown } | null;
        }
      }
      return c;
    });
    conteneurs.set(cle, p);
  }
  return p;
}
