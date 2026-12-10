import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  genererCredits,
  lireGlb,
  lireRegistre,
  mesurer,
  tailleImage,
  verifierEntree,
  verifierTout,
} from '../../tools/assets/inspection';
import { EntreeAssetSchema } from '../../src/content/assetsSchema';
import { budgetsBlender } from '../../tools/blender/budgets';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

describe('en-têtes d’images (sans décodage)', () => {
  it('PNG, KTX2 et JPEG', () => {
    const png = new Uint8Array(24);
    png.set([0x89, 0x50, 0x4e, 0x47]);
    new DataView(png.buffer).setUint32(16, 512);
    new DataView(png.buffer).setUint32(20, 256);
    expect(tailleImage(png)).toEqual({ largeur: 512, hauteur: 256, type: 'png' });

    const ktx = new Uint8Array(32);
    ktx.set([0xab, 0x4b, 0x54, 0x58]);
    new DataView(ktx.buffer).setUint32(20, 1024, true);
    new DataView(ktx.buffer).setUint32(24, 1024, true);
    expect(tailleImage(ktx)).toEqual({ largeur: 1024, hauteur: 1024, type: 'ktx2' });

    const jpg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 128, 1, 0, 3, 0, 0, 0, 0, 0, 0,
    ]);
    expect(tailleImage(jpg)).toEqual({ largeur: 256, hauteur: 128, type: 'jpeg' });
  });
});

describe('asset témoin de la chaîne', () => {
  it('glb meshopt + KTX2 : LOD0, collision, texture 512² en KTX2', async () => {
    const m = mesurer(await lireGlb(join(racine, 'public/assets/temoin/temoin_caisse.glb')));
    expect(m.trianglesLod0).toBe(12);
    expect(m.lods).toEqual(['LOD0']);
    expect(m.collisions).toEqual(['COL_box_caisse']);
    expect(m.materiaux).toBe(1);
    expect(m.textures).toEqual([
      expect.objectContaining({ largeur: 512, hauteur: 512, type: 'ktx2' }),
    ]);
  });
});

describe('registre et conformité', () => {
  it('le dépôt est conforme (registre, budgets, orphelins)', async () => {
    expect(await verifierTout(racine)).toEqual([]);
  });

  it('refuse une licence hors liste blanche et un fichier absent', async () => {
    const e = EntreeAssetSchema.parse({
      id: 'faux',
      chemin: 'faux/faux.glb',
      categorie: 'prop',
      titre: 'Faux',
      source: 'Sketchfab',
      auteur: 'quelqu’un',
      licence: 'CC-BY-NC-4.0',
      modifications: 'aucune',
      produitPar: 'test',
    });
    const err = await verifierEntree(racine, e);
    expect(err.some((x) => x.includes('hors liste blanche'))).toBe(true);
    expect(err.some((x) => x.includes('fichier absent'))).toBe(true);
  });

  it('tools/blender/budgets.json est synchronisé avec valeurs.ts', () => {
    const fichier = readFileSync(join(racine, 'tools/blender/budgets.json'), 'utf8');
    expect(fichier).toBe(budgetsBlender());
  });

  it('CREDITS.md cite chaque asset', () => {
    const reg = lireRegistre(racine);
    const texte = genererCredits(reg);
    for (const a of reg.assets) expect(texte).toContain(a.titre);
  });
});
