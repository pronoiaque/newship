/**
 * Crée l'asset témoin de la chaîne (EVO-06 S0) : une caisse-panier de 0,8 m, texture d'osier
 * tressé (motif généré, palette du lore), un nœud LOD0, une collision COL_box_caisse et un
 * ancrage ANC_support_dessus. Entièrement produit ici : CC0, aucun téléchargement.
 *
 * Usage : npx tsx tools/assets/creer-temoin.ts  (écrit public/assets/temoin/temoin_caisse.glb)
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { optimiser } from './optimiser';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Motif de vannerie : brins horizontaux et verticaux alternés, osier #8a6a3f / #c9a66b. */
function svgOsier(px: number): string {
  const n = 8;
  const pas = px / n;
  let rects = '';
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const dessus = (i + j) % 2 === 0;
      const x = i * pas;
      const y = j * pas;
      rects += dessus
        ? `<rect x="${x + 2}" y="${y + pas * 0.18}" width="${pas - 4}" height="${pas * 0.64}" rx="${pas * 0.3}" fill="#c9a66b"/>`
        : `<rect x="${x + pas * 0.18}" y="${y + 2}" width="${pas * 0.64}" height="${pas - 4}" rx="${pas * 0.3}" fill="#b8a17a"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}"><rect width="${px}" height="${px}" fill="#8a6a3f"/>${rects}</svg>`;
}

/** Cube centré en (0, h/2, 0), normales et UV par face. */
function cube(
  doc: Document,
  cote: number,
  materiau: ReturnType<Document['createMaterial']> | null,
) {
  const h = cote / 2;
  const faces: [number[], number[], number[], number[]][] = [
    [
      [1, 0, 0],
      [0, 0, -1],
      [0, 1, 0],
      [h, 0, 0],
    ],
    [
      [-1, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      [-h, 0, 0],
    ],
    [
      [0, 1, 0],
      [1, 0, 0],
      [0, 0, -1],
      [0, h, 0],
    ],
    [
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
      [0, -h, 0],
    ],
    [
      [0, 0, 1],
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, h],
    ],
    [
      [0, 0, -1],
      [-1, 0, 0],
      [0, 1, 0],
      [0, 0, -h],
    ],
  ];
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  faces.forEach(([n, u, v, c], f) => {
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      pos.push(
        c[0]! + (u[0]! * a + v[0]! * b) * h,
        c[1]! + h + (u[1]! * a + v[1]! * b) * h,
        c[2]! + (u[2]! * a + v[2]! * b) * h,
      );
      nor.push(...n);
      uv.push((a + 1) / 2, 1 - (b + 1) / 2);
    }
    const o = f * 4;
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const buf = doc.getRoot().listBuffers()[0]!;
  const prim = doc
    .createPrimitive()
    .setAttribute(
      'POSITION',
      doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf),
    )
    .setAttribute(
      'NORMAL',
      doc.createAccessor().setType('VEC3').setArray(new Float32Array(nor)).setBuffer(buf),
    )
    .setAttribute(
      'TEXCOORD_0',
      doc.createAccessor().setType('VEC2').setArray(new Float32Array(uv)).setBuffer(buf),
    )
    .setIndices(
      doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(buf),
    );
  if (materiau) prim.setMaterial(materiau);
  return doc.createMesh().addPrimitive(prim);
}

const doc = new Document();
doc.createBuffer();
const png = await sharp(Buffer.from(svgOsier(512)))
  .png()
  .toBuffer();
const tex = doc
  .createTexture('osier_tresse')
  .setImage(new Uint8Array(png))
  .setMimeType('image/png');
const mat = doc
  .createMaterial('osier')
  .setBaseColorTexture(tex)
  .setRoughnessFactor(0.85)
  .setMetallicFactor(0);
const racineNode = doc.createNode('temoin_caisse');
racineNode.addChild(doc.createNode('LOD0').setMesh(cube(doc, 0.8, mat)));
racineNode.addChild(doc.createNode('COL_box_caisse').setMesh(cube(doc, 0.8, null)));
racineNode.addChild(doc.createNode('ANC_support_dessus').setTranslation([0, 0.8, 0]));
doc.createScene('scene').addChild(racineNode);

const tmp = join(mkdtempSync(join(tmpdir(), 'newship-temoin-')), 'temoin_brut.glb');
await new NodeIO().write(tmp, doc);
await optimiser(tmp, join(racine, 'public', 'assets', 'temoin', 'temoin_caisse.glb'));
