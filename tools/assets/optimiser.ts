/**
 * Optimise un asset livré (glb exporté de Blender) pour le jeu (EVO-06 §8.2) :
 * dédoublonnage, soudure, élagage, compression meshopt (avec quantification), textures en KTX2
 * (ETC1S pour la couleur, UASTC pour les normales et les cartes linéaires), mipmaps.
 * Les noms de nœuds (LOD*, COL_*, ANC_*) sont conservés.
 *
 * Usage : npx tsx tools/assets/optimiser.ts <entrée.glb> <sortie.glb> [--sans-ktx2]
 * (local, pas en CI ; tourne aussi sur pcob : aucun binaire natif, Basis en WebAssembly).
 */
import { mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { ktx2 } from 'ktx2-encoder/gltf-transform';
import sharp from 'sharp';
import { mesurer } from './inspection';

const decodeurImage = async (b: Uint8Array) => {
  const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
};

export async function optimiser(entree: string, sortie: string, avecKtx2 = true): Promise<void> {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });
  const doc = await io.read(entree);
  const avant = mesurer(doc);
  // keepLeaves : les nœuds vides ANC_* (ancrages) et COL_* ne doivent pas être élagués.
  await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: false }), weld());
  if (avecKtx2) {
    await doc.transform(
      ktx2({
        slots: /^(baseColorTexture|emissiveTexture)$/,
        isUASTC: false,
        qualityLevel: 160,
        generateMipmap: true,
        imageDecoder: decodeurImage,
      }),
      ktx2({
        slots: /^normalTexture$/,
        isUASTC: true,
        isNormalMap: true,
        isPerceptual: false,
        needSupercompression: true,
        generateMipmap: true,
        imageDecoder: decodeurImage,
      }),
      ktx2({
        slots: /^(occlusionTexture|metallicRoughnessTexture)$/,
        isUASTC: true,
        isPerceptual: false,
        needSupercompression: true,
        generateMipmap: true,
        imageDecoder: decodeurImage,
      }),
    );
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  mkdirSync(dirname(sortie), { recursive: true });
  await io.write(sortie, doc);
  const apres = mesurer(await io.read(sortie));
  const ko = (f: string) => `${(statSync(f).size / 1024).toFixed(1)} Ko`;
  console.log(
    `${entree} (${ko(entree)}) → ${sortie} (${ko(sortie)}) · LOD0 ${avant.trianglesLod0} → ${apres.trianglesLod0} triangles · ` +
      `${apres.materiaux} matériau(x) · textures ${apres.textures.map((t) => `${t.largeur}×${t.hauteur} ${t.type}`).join(', ') || 'aucune'} · ` +
      `collisions ${apres.collisions.length} · LOD ${apres.lods.join('/') || 'aucun'}`,
  );
}

if (process.argv[1]?.endsWith('optimiser.ts')) {
  const [entree, sortie] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!entree || !sortie) {
    console.error(
      'Usage : npx tsx tools/assets/optimiser.ts <entrée.glb> <sortie.glb> [--sans-ktx2]',
    );
    process.exit(2);
  }
  await optimiser(entree, sortie, !process.argv.includes('--sans-ktx2'));
}
