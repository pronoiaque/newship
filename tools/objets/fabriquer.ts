/**
 * Fabrique en masse les objets simples de `src/modeles/objets/` : un glb par recette (LOD0 à LOD2,
 * couleurs de la palette en COLOR_0, nœud de collision), les entrées du registre et les poids de
 * tirage des quartiers. Relançable sans risque : même entrée, mêmes fichiers.
 *   npx tsx tools/objets/fabriquer.ts [filtre]
 * Ensuite : tools/assets/credits.ts --ecrire et tools/village/extraire-prefabs.ts.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import palette from '../../content/palette-claie.json';
import { ASSETS } from '../../src/config/valeurs';
import { RECETTES, fabriquer, type Couleur } from '../../src/modeles/objets';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const lineaire = (o: number): number => {
  const c = o / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

export interface Brut {
  positions: Float32Array;
  normales: Float32Array;
  couleurs: Float32Array;
  indices: Uint32Array;
  min: number[];
  max: number[];
}

/** Maillage unique, posé à y = 0, en repère glTF (z inversé). */
export function assembler(nom: string): Brut {
  const parts = [...fabriquer(nom).m.parts];
  const P: number[] = [];
  const N: number[] = [];
  const C: number[] = [];
  const I: number[] = [];
  for (const [c, d] of parts) {
    const base = P.length / 3;
    const hex = palette.couleurs[c as Couleur];
    const rgb = [1, 3, 5].map((k) => lineaire(parseInt(hex.slice(k, k + 2), 16)));
    for (let i = 0; i < d.positions.length; i += 3) {
      P.push(d.positions[i]!, d.positions[i + 1]!, -d.positions[i + 2]!);
      N.push(d.normales[i]!, d.normales[i + 1]!, -d.normales[i + 2]!);
      C.push(rgb[0]!, rgb[1]!, rgb[2]!);
    }
    for (let i = 0; i < d.indices.length; i += 3) {
      const [a, b, e] = [d.indices[i]!, d.indices[i + 1]!, d.indices[i + 2]!];
      // Triangles réduits à une ligne (pôles des boules, pointes des tours) : inutiles.
      const u = [0, 1, 2].map((k) => d.positions[b * 3 + k]! - d.positions[a * 3 + k]!);
      const v = [0, 1, 2].map((k) => d.positions[e * 3 + k]! - d.positions[a * 3 + k]!);
      const aire = Math.hypot(
        u[1]! * v[2]! - u[2]! * v[1]!,
        u[2]! * v[0]! - u[0]! * v[2]!,
        u[0]! * v[1]! - u[1]! * v[0]!,
      );
      if (aire > 1e-9) I.push(base + a, base + b, base + e);
    }
  }
  const min = [0, 1, 2].map((k) => P.reduce((m, x, i) => (i % 3 === k ? Math.min(m, x) : m), 1e9));
  const max = [0, 1, 2].map((k) => P.reduce((m, x, i) => (i % 3 === k ? Math.max(m, x) : m), -1e9));
  for (let i = 1; i < P.length; i += 3) P[i]! -= min[1]!;
  max[1]! -= min[1]!;
  min[1] = 0;
  return {
    positions: new Float32Array(P),
    normales: new Float32Array(N),
    couleurs: new Float32Array(C),
    indices: new Uint32Array(I),
    min,
    max,
  };
}

/** Réduit à `cible` triangles au plus, en gardant couleurs et normales. */
export function reduire(b: Brut, max: number, erreur: number): Uint32Array {
  const cible = Math.floor(max);
  if (b.indices.length <= cible * 3) return b.indices;
  const n = b.positions.length / 3;
  const attr = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    attr.set(b.normales.subarray(i * 3, i * 3 + 3), i * 6);
    attr.set(b.couleurs.subarray(i * 3, i * 3 + 3), i * 6 + 3);
  }
  const fin = MeshoptSimplifier.simplifyWithAttributes(
    b.indices, b.positions, 3, attr, 6, [0.1, 0.1, 0.1, 0.5, 0.5, 0.5], null, cible * 3, erreur,
  )[0]; // prettier-ignore
  if (fin.length <= cible * 3) return fin;
  // Simplification libre ; trop brutale, elle peut tout effacer : on relâche alors la cible.
  for (let k = cible; k < b.indices.length / 3; k = Math.ceil(k * 1.4)) {
    const s = MeshoptSimplifier.simplifySloppy(b.indices, b.positions, 3, null, k * 3, 1)[0];
    if (s.length >= Math.min(36, cible * 1.5)) return s;
  }
  return fin;
}

async function ecrire(nom: string, io: NodeIO): Promise<{ id: string; tris: number[] }> {
  const r = RECETTES[nom]!;
  const id = `claie_prop_${nom}`;
  const b = assembler(nom);
  const doc = new Document();
  const buf = doc.createBuffer();
  const mat = doc
    .createMaterial('claie_palette')
    .setRoughnessFactor(0.85)
    .setMetallicFactor(0)
    .setDoubleSided(true);
  const racine = doc.createNode(id).setExtras({ famille: r.famille });
  doc.getRoot().setDefaultScene(doc.createScene(id).addChild(racine));
  const lod0 = reduire(b, ASSETS.triangles.prop, 0.05);
  const n0 = lod0.length / 3;
  const niveaux = [lod0, reduire(b, Math.min(600, n0 * 0.5), 0.3), reduire(b, Math.min(200, n0 * 0.18), 1)]; // prettier-ignore
  niveaux.forEach((idx, k) => {
    const neuf = new Map<number, number>();
    const ordre: number[] = [];
    const I = idx.map((v) => {
      if (!neuf.has(v)) {
        neuf.set(v, ordre.length);
        ordre.push(v);
      }
      return neuf.get(v)!;
    });
    const tri = (src: Float32Array): Float32Array<ArrayBuffer> =>
      new Float32Array(ordre.flatMap((v) => [src[v * 3]!, src[v * 3 + 1]!, src[v * 3 + 2]!]));
    const acc = (t: 'VEC3' | 'SCALAR', a: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>) =>
      doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
    const prim = doc
      .createPrimitive()
      .setMaterial(mat)
      .setIndices(acc('SCALAR', new Uint32Array(I)))
      .setAttribute('POSITION', acc('VEC3', tri(b.positions)))
      .setAttribute('NORMAL', acc('VEC3', tri(b.normales)))
      .setAttribute('COLOR_0', acc('VEC3', tri(b.couleurs)));
    racine.addChild(
      doc.createNode(`LOD${k}`).setMesh(doc.createMesh(`LOD${k}`).addPrimitive(prim)),
    );
  });
  if (r.solide) {
    const [cx, cz] = [(b.min[0]! + b.max[0]!) / 2, (b.min[2]! + b.max[2]!) / 2];
    const d = [0, 1, 2].map((k) => (b.max[k]! - b.min[k]!) / 2);
    const col = doc.createNode(`COL_${r.solide}_1`);
    if (r.solide === 'box')
      col
        .setTranslation([cx, d[1]!, cz])
        // Extras en axes « z en haut », comme les autres objets du registre.
        .setExtras({ forme: 'box', demi_dimensions_m: [d[0]! * 0.94, d[2]! * 0.94, d[1]!] });
    else
      col
        .setTranslation([cx, 0, cz])
        .setExtras({ forme: 'cyl', rayon_m: ((d[0]! + d[2]!) / 2) * 0.92, hauteur_m: b.max[1]! });
    racine.addChild(col);
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${RACINE}public/assets/claie/props/${id}.glb`, doc);
  return { id, tris: niveaux.map((x) => x.length / 3) };
}

interface Entree {
  id: string;
}

if (process.argv[1]?.endsWith('fabriquer.ts')) {
  const t0 = performance.now();
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });
  mkdirSync(`${RACINE}public/assets/claie/props`, { recursive: true });
  const noms = Object.keys(RECETTES).filter((n) => n.includes(process.argv[2] ?? ''));
  const cheminReg = `${RACINE}assets/registre.json`;
  const reg = JSON.parse(readFileSync(cheminReg, 'utf8')) as { assets: Entree[] };
  const cheminDisp = `${RACINE}content/disposition-claie.json`;
  const disp = JSON.parse(readFileSync(cheminDisp, 'utf8')) as {
    quartiers: { id: string; familles: Record<string, number> }[];
  };
  for (const nom of noms) {
    const { id, tris } = await ecrire(nom, io);
    const entree = {
      id,
      chemin: `claie/props/${id}.glb`,
      categorie: 'prop',
      titre: RECETTES[nom]!.titre,
      source: 'création originale (src/modeles/objets, tools/objets/fabriquer.ts)',
      auteur: 'NewShip',
      licence: 'CC0-1.0',
      modifications: 'aucune (création) : modelé par code, palette de Claie en COLOR_0, LOD0/1/2',
      produitPar: 'NewShip',
    };
    const i = reg.assets.findIndex((a) => a.id === id);
    if (i < 0) reg.assets.push(entree);
    else reg.assets[i] = entree;
    for (const q of disp.quartiers) {
      const poids = RECETTES[nom]!.ou[q.id];
      if (poids) q.familles[nom] = poids;
    }
    console.log(`${id} : ${tris.join(' / ')} triangles`);
  }
  writeFileSync(cheminReg, JSON.stringify(reg, null, 2) + '\n');
  writeFileSync(cheminDisp, JSON.stringify(disp, null, 2) + '\n');
  console.log(`${noms.length} objets en ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
