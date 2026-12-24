/**
 * Pièces du T.16000M modelées dans Claude 3D Builds (STL en mm, Z en haut) → un glb léger pour la
 * miniature du menu : un nœud par pièce, centième de millimètre en entiers, repère glTF (Y en haut).
 *   npx tsx tools/objets/joystick.ts <dossier des STL>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMeshQuantization } from '@gltf-transform/extensions';
import { lireStl } from './stl';

const [dossier] = process.argv.slice(2);
if (!dossier) throw new Error('Usage : npx tsx tools/objets/joystick.ts <dossier des STL>');
const doc = new Document();
doc.createExtension(KHRMeshQuantization).setRequired(true);
const buffer = doc.createBuffer();
const scene = doc.createScene('t16000m');
const PIECES = ['socle', 'lisere', 'manche', 'chapeau', 'gaz', ...Array.from({ length: 16 }, (_, i) => `b${i + 1}`)]; // prettier-ignore
let total = 0;
for (const nom of PIECES) {
  const m = lireStl(join(dossier, `${nom}.stl`));
  const yHaut = (a: number[], k: number): number[] =>
    a.map((_, i) => {
      const [x, y, z] = a.slice(i - (i % 3), i - (i % 3) + 3) as [number, number, number];
      return Math.round([x, z, -y][i % 3]! * k);
    });
  total += m.indices.length / 3;
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Int16Array(yHaut(m.positions, 100))).setBuffer(buffer)) // prettier-ignore
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setNormalized(true).setArray(new Int8Array(yHaut(m.normales, 127))).setBuffer(buffer)) // prettier-ignore
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(m.indices)).setBuffer(buffer)); // prettier-ignore
  scene.addChild(
    doc
      .createNode(nom)
      .setMesh(doc.createMesh(nom).addPrimitive(prim))
      .setScale([1e-5, 1e-5, 1e-5]),
  );
}
mkdirSync('public/assets/ui', { recursive: true });
await new NodeIO().registerExtensions(ALL_EXTENSIONS).write('public/assets/ui/t16000m.glb', doc);
console.log(`t16000m : ${total} triangles`);
