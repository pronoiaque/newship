/**
 * Inspection des assets (EVO-06 S0) : lecture du registre, mesure des glb (triangles du LOD0,
 * matériaux, tailles de textures, nœuds de collision) et règles de conformité. Utilisé par
 * `verifier.ts` (CI), `credits.ts` et les tests.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { ASSETS } from '../../src/config/valeurs';
import {
  type EntreeAsset,
  LICENCES_AUTORISEES,
  type Registre,
  RegistreSchema,
} from '../../src/content/assetsSchema';
import { CastingSchema, type Casting } from '../voix/casting';

export interface Mesure {
  trianglesLod0: number;
  trianglesTotal: number;
  materiaux: number;
  textures: { nom: string; largeur: number; hauteur: number; type: string }[];
  collisions: string[];
  lods: string[];
}

export function lireRegistre(racine: string): Registre {
  const brut: unknown = JSON.parse(readFileSync(join(racine, 'assets', 'registre.json'), 'utf8'));
  return RegistreSchema.parse(brut);
}

/** Tous les fichiers sous `public/assets/` (chemins relatifs, séparateur /). */
export function fichiersAssets(racine: string): string[] {
  const base = join(racine, 'public', 'assets');
  if (!existsSync(base)) return [];
  const out: string[] = [];
  const parcourir = (d: string): void => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) parcourir(p);
      else if (n !== '.gitkeep') out.push(relative(base, p).split('\\').join('/'));
    }
  };
  parcourir(base);
  return out.sort();
}

/** Largeur et hauteur lues dans l'en-tête de l'image (PNG, JPEG, KTX2), sans décoder. */
export function tailleImage(octets: Uint8Array): {
  largeur: number;
  hauteur: number;
  type: string;
} {
  const dv = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  if (octets[0] === 0xab && octets[1] === 0x4b && octets[2] === 0x54 && octets[3] === 0x58) {
    // KTX2 : identifiant (12) + vkFormat (4) + typeSize (4) + pixelWidth (4) + pixelHeight (4).
    return { largeur: dv.getUint32(20, true), hauteur: dv.getUint32(24, true), type: 'ktx2' };
  }
  if (octets[0] === 0x89 && octets[1] === 0x50) {
    return { largeur: dv.getUint32(16), hauteur: dv.getUint32(20), type: 'png' };
  }
  if (octets[0] === 0xff && octets[1] === 0xd8) {
    let i = 2;
    while (i + 9 < octets.length) {
      if (octets[i] !== 0xff) {
        i++;
        continue;
      }
      const marque = octets[i + 1]!;
      const long = dv.getUint16(i + 2);
      if (
        marque >= 0xc0 &&
        marque <= 0xcf &&
        marque !== 0xc4 &&
        marque !== 0xc8 &&
        marque !== 0xcc
      ) {
        return { largeur: dv.getUint16(i + 7), hauteur: dv.getUint16(i + 5), type: 'jpeg' };
      }
      i += 2 + long;
    }
  }
  return { largeur: 0, hauteur: 0, type: 'inconnu' };
}

let io: NodeIO | null = null;
async function lecteur(): Promise<NodeIO> {
  if (!io) {
    await MeshoptDecoder.ready;
    io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  }
  return io;
}

export async function lireGlb(chemin: string): Promise<Document> {
  return (await lecteur()).read(chemin);
}

const RE_COL = /^COL_(box|capsule|cyl|sphere)_[A-Za-z0-9_]+$/;
const RE_LOD = /(^|_)LOD([0-9])$/;

export function mesurer(doc: Document): Mesure {
  const racine = doc.getRoot();
  let trianglesLod0 = 0;
  let trianglesTotal = 0;
  const collisions: string[] = [];
  const lods = new Set<string>();
  const parcourir = (
    node: ReturnType<typeof racine.listNodes>[number],
    lod: number,
    col: boolean,
  ): void => {
    const nom = node.getName();
    const mLod = RE_LOD.exec(nom);
    const niveau = mLod ? Number(mLod[2]) : lod;
    if (mLod) lods.add(`LOD${niveau}`);
    const estCol = col || nom.startsWith('COL_');
    if (nom.startsWith('COL_')) collisions.push(nom);
    const mesh = node.getMesh();
    if (mesh && !estCol) {
      for (const prim of mesh.listPrimitives()) {
        const idx = prim.getIndices();
        const pos = prim.getAttribute('POSITION');
        const n = idx ? idx.getCount() : (pos?.getCount() ?? 0);
        const tris = prim.getMode() === 4 ? Math.floor(n / 3) : Math.max(0, n - 2);
        trianglesTotal += tris;
        if (niveau === 0) trianglesLod0 += tris;
      }
    }
    for (const enfant of node.listChildren()) parcourir(enfant, niveau, estCol);
  };
  for (const scene of racine.listScenes()) {
    for (const n of scene.listChildren()) parcourir(n, 0, false);
  }
  const textures = racine.listTextures().map((t) => {
    const img = t.getImage();
    const taille = img ? tailleImage(img) : { largeur: 0, hauteur: 0, type: 'vide' };
    return { nom: t.getName() || t.getURI() || '(sans nom)', ...taille };
  });
  return {
    trianglesLod0,
    trianglesTotal,
    materiaux: racine.listMaterials().length,
    textures,
    collisions,
    lods: [...lods].sort(),
  };
}

const EXTENSIONS: Record<EntreeAsset['categorie'], readonly string[]> = {
  prop: ['.glb'],
  maison: ['.glb'],
  batiment: ['.glb'],
  personnage: ['.glb'],
  arbre: ['.glb'],
  decor: ['.glb'],
  animation: ['.glb'],
  texture: ['.ktx2', '.png', '.jpg'],
  son: ['.ogg', '.opus', '.mp3'],
};

/** Règles d'une entrée (fichier présent, licence, budgets). Renvoie la liste des erreurs. */
export async function verifierEntree(racine: string, e: EntreeAsset): Promise<string[]> {
  const err: string[] = [];
  const f = join(racine, 'public', 'assets', e.chemin);
  if (!(LICENCES_AUTORISEES as readonly string[]).includes(e.licence)) {
    err.push(
      `${e.id} : licence « ${e.licence} » hors liste blanche (${LICENCES_AUTORISEES.join(', ')})`,
    );
  }
  if (e.licence === 'CC-BY-4.0' && !e.url) err.push(`${e.id} : CC-BY exige l'URL de la source`);
  if (!EXTENSIONS[e.categorie].includes(extname(e.chemin))) {
    err.push(`${e.id} : extension ${extname(e.chemin)} inattendue pour « ${e.categorie} »`);
  }
  if (!existsSync(f)) {
    err.push(`${e.id} : fichier absent public/assets/${e.chemin} (LFS non récupéré ?)`);
    return err;
  }
  if (readFileSync(f).subarray(0, 40).toString('latin1').startsWith('version https://git-lfs')) {
    err.push(`${e.id} : pointeur LFS non résolu (lancer git lfs pull)`);
    return err;
  }
  if (extname(f) === '.glb') {
    const m = mesurer(await lireGlb(f));
    const budgetTris =
      e.derogation?.triangles ??
      (ASSETS.triangles as Record<string, number | undefined>)[e.categorie];
    if (budgetTris !== undefined && m.trianglesLod0 > budgetTris) {
      err.push(`${e.id} : ${m.trianglesLod0} triangles au LOD0 > budget ${budgetTris}`);
    }
    if (m.materiaux > ASSETS.materiauxMax && e.categorie !== 'personnage') {
      err.push(`${e.id} : ${m.materiaux} matériaux > ${ASSETS.materiauxMax}`);
    }
    const pxMax = (ASSETS.texturePx as Record<string, number | undefined>)[e.categorie];
    for (const t of m.textures) {
      if (pxMax !== undefined && Math.max(t.largeur, t.hauteur) > pxMax) {
        err.push(`${e.id} : texture ${t.nom} ${t.largeur}×${t.hauteur} > ${pxMax} px`);
      }
      const p2 = (n: number) => n > 0 && (n & (n - 1)) === 0;
      if (!p2(t.largeur) || !p2(t.hauteur)) {
        err.push(`${e.id} : texture ${t.nom} ${t.largeur}×${t.hauteur} pas en puissances de 2`);
      }
    }
    for (const c of m.collisions) {
      if (!RE_COL.test(c)) err.push(`${e.id} : nœud de collision mal nommé « ${c} »`);
    }
  }
  return err;
}

/** Vérification complète : registre, entrées, orphelins, doublons, volume total. */
export async function verifierTout(racine: string): Promise<string[]> {
  const reg = lireRegistre(racine);
  const err: string[] = [];
  const ids = new Set<string>();
  const chemins = new Set<string>();
  for (const e of reg.assets) {
    if (ids.has(e.id)) err.push(`id en double : ${e.id}`);
    if (chemins.has(e.chemin)) err.push(`chemin en double : ${e.chemin}`);
    ids.add(e.id);
    chemins.add(e.chemin);
    err.push(...(await verifierEntree(racine, e)));
  }
  const fichiers = fichiersAssets(racine);
  for (const f of fichiers)
    if (!chemins.has(f)) err.push(`fichier hors registre : public/assets/${f}`);
  const total = fichiers.reduce(
    (s, f) => s + statSync(join(racine, 'public', 'assets', f)).size,
    0,
  );
  if (total > ASSETS.totalMo * 1024 * 1024) {
    err.push(`volume des assets ${(total / 1048576).toFixed(1)} Mo > ${ASSETS.totalMo} Mo`);
  }
  return err;
}

/** Modèles de voix déclarés dans `content/voices/casting.json`. */
export const lireModelesVoix = (racine: string): Casting['modeles'] =>
  CastingSchema.parse(JSON.parse(readFileSync(join(racine, 'content/voices/casting.json'), 'utf8')))
    .modeles;

/** Texte de CREDITS.md, généré depuis le registre (trié par licence puis par titre). */
export function genererCredits(reg: Registre, voix: Casting['modeles'] = {}): string {
  const tri = [...reg.assets].sort(
    (a, b) => a.licence.localeCompare(b.licence) || a.titre.localeCompare(b.titre, 'fr'),
  );
  const lignes = tri.map(
    (e) =>
      `| ${e.titre} | ${e.auteur} | ${e.url ? `[${e.source}](${e.url})` : e.source} | ${e.licence} | ${e.modifications} |`,
  );
  // Modèles Piper des voix enregistrées, une fois leur licence vérifiée.
  for (const [id, m] of Object.entries(voix))
    if (m.licence && m.auteur && m.url)
      lignes.push(
        `| Voix ${id} | ${m.auteur} | [Piper](${m.url}) | ${m.licence} | Synthèse, hauteur et débit réglés |`,
      );
  return [
    '# Crédits des assets',
    '',
    '> Fichier **généré** par `npx tsx tools/assets/credits.ts --ecrire` depuis `assets/registre.json`.',
    '> Ne pas le modifier à la main : la CI vérifie qu’il est à jour.',
    '',
    '| Asset | Auteur | Source | Licence | Modifications |',
    '|---|---|---|---|---|',
    ...lignes,
    '',
  ].join('\n');
}
