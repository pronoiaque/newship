/**
 * Texture de détail du sol (EVO-06 S1) : quatre textures CC0 de Poly Haven, converties en
 * niveaux de gris normalisés (moyenne 0,5) et rangées dans les quatre canaux d'une seule image
 * (R herbe, G argile, B roche, A mousse), encodée en KTX2 UASTC (canaux indépendants) avec mipmaps.
 * La couleur vient du monde (couleurs de sommets) : la texture n'apporte que le grain.
 *
 * Entrées (hors git) : assets-sources/sol/{sparse_grass,brown_mud_leaves_01,rock_face,forest_floor}.jpg
 * (Poly Haven, diffuse 1k). Sortie : public/assets/sol/sol_details.ktx2.
 *
 * Usage : npx tsx tools/assets/creer-sol.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { encodeToKTX2 } from 'ktx2-encoder';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const COUCHES = ['sparse_grass', 'brown_mud_leaves_01', 'rock_face', 'forest_floor'] as const;
const PX = 1024;

/** Luminance d'une texture, recentrée sur 0,5 et contrastée (écart type cible 0,18). */
async function couche(nom: string): Promise<Uint8Array> {
  const { data } = await sharp(join(racine, 'assets-sources', 'sol', `${nom}.jpg`))
    .resize(PX, PX)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let somme = 0;
  for (const v of data) somme += v;
  const moy = somme / data.length;
  let var2 = 0;
  for (const v of data) var2 += (v - moy) ** 2;
  const ecart = Math.sqrt(var2 / data.length) || 1;
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const z = (data[i]! - moy) / ecart;
    out[i] = Math.max(0, Math.min(255, Math.round(255 * (0.5 + 0.18 * z))));
  }
  return out;
}

const canaux = await Promise.all(COUCHES.map(couche));
const rgba = new Uint8Array(PX * PX * 4);
for (let i = 0; i < PX * PX; i++) for (let c = 0; c < 4; c++) rgba[i * 4 + c] = canaux[c]![i]!;
const png = await sharp(Buffer.from(rgba), { raw: { width: PX, height: PX, channels: 4 } })
  .png()
  .toBuffer();
const ktx = await encodeToKTX2(new Uint8Array(png), {
  isUASTC: true,
  isPerceptual: false,
  // Sans supercompression : l'encodeur l'ignore de toute façon en UASTC (fichier identique).
  needSupercompression: false,
  generateMipmap: true,
  imageDecoder: async (b: Uint8Array) => {
    const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data: new Uint8Array(data), width: info.width, height: info.height };
  },
});
const sortie = join(racine, 'public', 'assets', 'sol', 'sol_details.ktx2');
mkdirSync(dirname(sortie), { recursive: true });
writeFileSync(sortie, ktx);
console.log(
  `${sortie} : ${(ktx.length / 1024).toFixed(0)} Ko (${PX}², 4 couches, UASTC + mipmaps)`,
);
