/**
 * Extrait le catalogue des prefabs du village (EVO-06 S2) depuis les glb du registre :
 * primitives COL_*, ancrages ANC_*, boîte englobante du LOD0, points de sol du LOD0.
 *   npx tsx tools/village/extraire-prefabs.ts            # écrit content/prefabs-claie.json
 *   npx tsx tools/village/extraire-prefabs.ts --verifier # échoue s'il n'est pas à jour (CI)
 * Repère de sortie : Babylon (z inversé par rapport au glTF).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import type { Catalogue, PrefabDef, PrimitiveCol, Ancre } from '../../src/monde/village/prefabs';
import { lireRegistre } from '../assets/inspection';

const RACINE = join(fileURLToPath(import.meta.url), '..', '..', '..');
const SORTIE = join(RACINE, 'content', 'prefabs-claie.json');
/** Préfixes des assets du village. */
const PREFIXES = ['claie/', 'osier/osier_saule'];

type M4 = number[]; // colonne majeure (glTF)

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;

function mul(a: M4, b: M4): M4 {
  const o = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!;
      o[c * 4 + r] = s;
    }
  return o;
}

function trs(n: Node): M4 {
  const [tx, ty, tz] = n.getTranslation();
  const [x, y, z, w] = n.getRotation();
  const [sx, sy, sz] = n.getScale();
  const xx = x * x,
    yy = y * y,
    zz = z * z,
    xy = x * y,
    xz = x * z,
    yz = y * z,
    wx = w * x,
    wy = w * y,
    wz = w * z;
  return [
    (1 - 2 * (yy + zz)) * sx,
    2 * (xy + wz) * sx,
    2 * (xz - wy) * sx,
    0,
    2 * (xy - wz) * sy,
    (1 - 2 * (xx + zz)) * sy,
    2 * (yz + wx) * sy,
    0,
    2 * (xz + wy) * sz,
    2 * (yz - wx) * sz,
    (1 - 2 * (xx + yy)) * sz,
    0,
    tx,
    ty,
    tz,
    1,
  ];
}

/** Rotation (quaternion) d'une matrice, après normalisation des colonnes. */
function quatDe(m: M4): [number, number, number, number] {
  const col = (c: number) => {
    const v = [m[c * 4]!, m[c * 4 + 1]!, m[c * 4 + 2]!];
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
  };
  const [a, b, c] = [col(0), col(1), col(2)];
  const m00 = a[0]!,
    m10 = a[1]!,
    m20 = a[2]!,
    m01 = b[0]!,
    m11 = b[1]!,
    m21 = b[2]!,
    m02 = c[0]!,
    m12 = c[1]!,
    m22 = c[2]!;
  const tr = m00 + m11 + m22;
  let x, y, z, w;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = 0.25 * s;
    x = (m21 - m12) / s;
    y = (m02 - m20) / s;
    z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  return [x, y, z, w];
}

/** glTF (droitier) → Babylon (gaucher) : z inversé. */
const posB = (m: M4): [number, number, number] => [r4(m[12]!), r4(m[13]!), r4(-m[14]!)];
const quatB = (q: [number, number, number, number]): [number, number, number, number] => {
  const l = Math.hypot(...q);
  return [r4(-q[0] / l), r4(-q[1] / l), r4(q[2] / l), r4(q[3] / l)];
};
const appl = (m: M4, p: number[]): number[] => [
  m[0]! * p[0]! + m[4]! * p[1]! + m[8]! * p[2]! + m[12]!,
  m[1]! * p[0]! + m[5]! * p[1]! + m[9]! * p[2]! + m[13]!,
  m[2]! * p[0]! + m[6]! * p[1]! + m[10]! * p[2]! + m[14]!,
];

async function extraire(
  io: NodeIO,
  chemin: string,
  id: string,
  categorie: string,
): Promise<PrefabDef> {
  const doc = await io.read(join(RACINE, 'public', 'assets', chemin));
  const cols: PrimitiveCol[] = [];
  const ancres: Ancre[] = [];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const sols: [number, number, number][] = [];
  let imposteur: PrefabDef['imposteur'];
  let famille: string | undefined;
  const couleurs = new Set<string>();
  const visiter = (n: Node, parent: M4): void => {
    const m = mul(parent, trs(n));
    const nom = n.getName();
    const ex = n.getExtras() as Record<string, unknown>;
    if (typeof ex.famille === 'string') famille = ex.famille;
    if (typeof ex.imposteur === 'string') {
      const meta = JSON.parse(ex.imposteur) as {
        fichier: string;
        cadre_m: [number, number];
        centre_y_m: number;
      };
      imposteur = { fichier: meta.fichier, cadre_m: meta.cadre_m, centre_y_m: meta.centre_y_m };
    }
    if (nom.startsWith('COL_')) {
      const forme = String(ex.forme) as PrimitiveCol['forme'];
      const dims: [number, number, number] =
        forme === 'box'
          ? // extras en axes Blender (Z en haut) ; le nœud glTF a Y en haut : (x, z, y).
            ((([a, b, c]) => [a, c, b])((ex.demi_dimensions_m as number[]).map(r4)) as [
              number,
              number,
              number,
            ])
          : forme === 'sphere'
            ? [r4(Number(ex.rayon_m)), 0, 0]
            : [r4(Number(ex.rayon_m)), r4(Number(ex.hauteur_m)), 0];
      cols.push({ nom, forme, t: posB(m), q: quatB(quatDe(m)), dims });
    } else if (nom.startsWith('ANC_')) {
      ancres.push({ nom, t: posB(m), q: quatB(quatDe(m)) });
    } else if (nom === 'LOD0' && n.getMesh()) {
      for (const prim of n.getMesh()!.listPrimitives()) {
        const pos = prim.getAttribute('POSITION')!;
        const idx = prim.getIndices();
        const col = prim.getAttribute('COLOR_0');
        if (col) {
          const srgb = (c: number) =>
            Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
          for (let i = 0; i < col.getCount(); i++) {
            const c = col.getElement(i, [0, 0, 0, 0]);
            couleurs.add(
              '#' + [0, 1, 2].map((k) => srgb(c[k]!).toString(16).padStart(2, '0')).join(''),
            );
          }
        }
        const P: number[][] = [];
        for (let i = 0; i < pos.getCount(); i++) {
          const v = appl(m, pos.getElement(i, [0, 0, 0]));
          P.push(v);
          for (let k = 0; k < 3; k++) {
            min[k] = Math.min(min[k]!, v[k]!);
            max[k] = Math.max(max[k]!, v[k]!);
          }
        }
        const nTri = idx ? idx.getCount() / 3 : P.length / 3;
        for (let t = 0; t < nTri; t++) {
          const [a, b, c] = [0, 1, 2].map((k) => P[idx ? idx.getScalar(t * 3 + k) : t * 3 + k]!);
          const u = [b![0]! - a![0]!, b![1]! - a![1]!, b![2]! - a![2]!];
          const v = [c![0]! - a![0]!, c![1]! - a![1]!, c![2]! - a![2]!];
          const nx = u[1]! * v[2]! - u[2]! * v[1]!;
          const ny = u[2]! * v[0]! - u[0]! * v[2]!;
          const nz = u[0]! * v[1]! - u[1]! * v[0]!;
          const l = Math.hypot(nx, ny, nz);
          if (l < 1e-4 || ny / l < 0.97) continue;
          const g = [0, 1, 2].map((k) => (a![k]! + b![k]! + c![k]!) / 3);
          if (g[1]! < 0.2) continue;
          sols.push([r4(g[0]!), r4(g[1]!), r4(-g[2]!)]);
        }
      }
    }
    for (const c of n.listChildren()) visiter(c, m);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const n of doc.getRoot().getDefaultScene()!.listChildren()) visiter(n, I);
  // Sous-échantillon déterministe des points de sol (au plus 300).
  const pas = Math.max(1, Math.ceil(sols.length / 300));
  cols.sort((a, b) => a.nom.localeCompare(b.nom));
  ancres.sort((a, b) => a.nom.localeCompare(b.nom));
  return {
    id,
    chemin,
    categorie,
    cols,
    ancres,
    aabb: {
      min: [r4(min[0]!), r4(min[1]!), r4(-max[2]!)],
      max: [r4(max[0]!), r4(max[1]!), r4(-min[2]!)],
    },
    materiaux: doc.getRoot().listMaterials().length,
    nomsMateriaux: doc
      .getRoot()
      .listMaterials()
      .map((m) => m.getName())
      .sort(),
    sols: sols.filter((_, i) => i % pas === 0),
    ...(imposteur ? { imposteur } : {}),
    ...(famille ? { famille } : {}),
    ...(couleurs.size ? { couleurs: [...couleurs].sort() } : {}),
  };
}

export async function construireCatalogue(): Promise<Catalogue> {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const reg = lireRegistre(RACINE);
  const prefabs: PrefabDef[] = [];
  for (const e of reg.assets) {
    if (!e.chemin.endsWith('.glb') || !PREFIXES.some((p) => e.chemin.startsWith(p))) continue;
    prefabs.push(await extraire(io, e.chemin, e.id, e.categorie));
  }
  prefabs.sort((a, b) => a.id.localeCompare(b.id));
  return { version: 1, prefabs };
}

export const texteCatalogue = (c: Catalogue): string => `${JSON.stringify(c, null, 1)}\n`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const c = await construireCatalogue();
  const txt = texteCatalogue(c);
  if (process.argv.includes('--verifier')) {
    const actuel = readFileSync(SORTIE, 'utf8');
    if (actuel !== txt) {
      console.error(
        'content/prefabs-claie.json n’est pas à jour : npx tsx tools/village/extraire-prefabs.ts',
      );
      process.exit(1);
    }
    console.log(`prefabs : ${c.prefabs.length} à jour`);
  } else {
    writeFileSync(SORTIE, txt);
    console.log(`prefabs : ${c.prefabs.length} écrits dans content/prefabs-claie.json`);
  }
}
