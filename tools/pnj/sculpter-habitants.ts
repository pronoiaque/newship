/**
 * Sculpte les habitants (EVO-06 S4) : `src/modeles/personnage.ts` → un glb par personnage, avec
 * l'ossature du Vannier (mêmes noms d'os : les clips existants s'appliquent), LOD0, LOD1 et la
 * cible de morph `clin` (paupières). Aucun logiciel de modelage, aucune texture.
 *   npx tsx tools/pnj/sculpter-habitants.ts [filtre] [--part i/n]
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { ASSETS } from '../../src/config/valeurs';
import { APPARENCES, NB_VILLAGEOIS_TYPES, apparenceVillageois } from '../../src/modeles/apparences';
import { OS, type MaillagePerso, sculpter } from '../../src/modeles/personnage';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});
const RACINE = fileURLToPath(new URL('../../public/assets/personnages/', import.meta.url));
const source = await io.read(`${RACINE}vannier/vannier_base.glb`);
const osSource = source.getRoot().listSkins()[0]!.listJoints();

/** Réduit à `cible` triangles en respectant couleurs, normales et bords. */
function reduire(m: MaillagePerso, cible: number): Uint32Array {
  const n = m.positions.length / 3;
  const attr = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    attr.set(m.normales.subarray(i * 3, i * 3 + 3), i * 6);
    attr.set(m.couleurs.subarray(i * 4, i * 4 + 3), i * 6 + 3);
  }
  return MeshoptSimplifier.simplifyWithAttributes(
    m.indices,
    m.positions,
    3,
    attr,
    6,
    [0.05, 0.05, 0.05, 0.5, 0.5, 0.5],
    cible > 5000 ? m.verrous : null,
    cible * 3,
    0.2,
  )[0];
}

/** Inverse d'une matrice affine (colonne majeure). */
function inverse(m: readonly number[]): number[] {
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m as number[] & { length: 16 };
  const A = e! * i! - f! * h!;
  const B = f! * g! - d! * i!;
  const C = d! * h! - e! * g!;
  const k = 1 / (a! * A + b! * B + c! * C);
  const r = [
    A * k, (c! * h! - b! * i!) * k, (b! * f! - c! * e!) * k, 0,
    B * k, (a! * i! - c! * g!) * k, (c! * d! - a! * f!) * k, 0,
    C * k, (b! * g! - a! * h!) * k, (a! * e! - b! * d!) * k, 0,
  ]; // prettier-ignore
  for (let q = 0; q < 3; q++) r.push(-(r[q]! * x! + r[4 + q]! * y! + r[8 + q]! * z!));
  r.push(1);
  return r;
}

async function ecrire(id: string, m: MaillagePerso): Promise<void> {
  const doc = new Document();
  const buf = doc.createBuffer();
  const copies = new Map<Node, Node>();
  const copier = (n: Node): Node => {
    const c = doc
      .createNode(n.getName())
      .setTranslation(n.getTranslation())
      .setRotation(n.getRotation())
      .setScale(n.getScale());
    copies.set(n, c);
    for (const e of n.listChildren()) if (osSource.includes(e)) c.addChild(copier(e));
    return c;
  };
  const racineOs = osSource.find((j) => !osSource.includes(j.getParentNode()!))!;
  const armature = doc.createNode(id).addChild(copier(racineOs));
  const skin = doc.createSkin(id).setSkeleton(copies.get(racineOs)!);
  const ibm: number[] = [];
  const joints = OS.map((nom) => osSource.find((j) => j.getName() === nom)!);
  // Tous les os sont dans la peau (les clips les visent), ceux qui déforment en premier.
  for (const j of [...joints, ...osSource.filter((o) => !joints.includes(o))]) {
    const c = copies.get(j)!;
    skin.addJoint(c);
    ibm.push(...inverse(c.getWorldMatrix()));
  }
  skin.setInverseBindMatrices(
    doc.createAccessor().setType('MAT4').setArray(new Float32Array(ibm)).setBuffer(buf),
  );
  const mat = doc.createMaterial('habitant').setRoughnessFactor(0.68).setMetallicFactor(0);
  for (const [lod, cible] of [
    ['LOD0', ASSETS.triangles.personnage - 100],
    ['LOD1', 2600],
  ] as const) {
    const gros = reduire(m, cible);
    const [remap, n] = MeshoptEncoder.reorderMesh(gros, true, true);
    const prendre = (src: Float32Array | Uint8Array, k: number): Float32Array => {
      const out = new Float32Array(n * k);
      remap.forEach((v, i) => {
        if (v !== 0xffffffff) for (let q = 0; q < k; q++) out[v * k + q] = src[i * k + q]!;
      });
      return out;
    };
    const acc = (type: 'VEC3' | 'VEC4', a: Float32Array | Uint8Array | Uint16Array) =>
      doc
        .createAccessor()
        .setType(type)
        .setArray(a as Float32Array<ArrayBuffer>)
        .setBuffer(buf);
    const pos = prendre(m.positions, 3);
    const prim = doc
      .createPrimitive()
      .setMaterial(mat)
      .setIndices(
        doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(gros)).setBuffer(buf),
      )
      .setAttribute('POSITION', acc('VEC3', pos))
      .setAttribute('NORMAL', acc('VEC3', prendre(m.normales, 3)))
      .setAttribute('COLOR_0', acc('VEC4', prendre(m.couleurs, 4)))
      .setAttribute('JOINTS_0', acc('VEC4', Uint8Array.from(prendre(m.os, 4))))
      .setAttribute('WEIGHTS_0', acc('VEC4', prendre(m.poids, 4)));
    const mesh = doc.createMesh(lod).addPrimitive(prim);
    if (lod === 'LOD0') {
      const d = prendre(m.clin, 3).map((x, i) => x - pos[i]!);
      prim.addTarget(doc.createPrimitiveTarget('clin').setAttribute('POSITION', acc('VEC3', d)));
      mesh.setWeights([0]).setExtras({ targetNames: ['clin'] });
    }
    armature.addChild(doc.createNode(lod).setMesh(mesh).setSkin(skin));
    if (n > 65535) throw new Error(`${id} : trop de sommets`);
    console.log(`${id} ${lod} : ${gros.length / 3} triangles, ${n} sommets`);
  }
  doc.createScene('scene').addChild(armature);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizeColor: 10 }));
  mkdirSync(`${RACINE}habitants`, { recursive: true });
  await io.write(`${RACINE}habitants/${id}.glb`, doc);
}

const [, , ...args] = process.argv;
const k = args.indexOf('--part');
const [i, n] = k >= 0 ? args[k + 1]!.split('/').map(Number) : [0, 1];
const filtre = args[0]?.startsWith('--') ? undefined : args[0];
const tous: [string, () => MaillagePerso][] = [
  ...Object.entries(APPARENCES).map(
    ([id, a]) => [id, () => sculpter(a, 0.0145)] as [string, () => MaillagePerso],
  ),
  ...Array.from(
    { length: NB_VILLAGEOIS_TYPES },
    (_, q) =>
      [
        `villageois_${String(q + 1).padStart(2, '0')}`,
        () => sculpter(apparenceVillageois(q), 0.0145),
      ] as [string, () => MaillagePerso],
  ),
];
for (const [q, [id, f]] of tous.entries())
  if (q % n! === i && (!filtre || id.includes(filtre))) await ecrire(id, f());
