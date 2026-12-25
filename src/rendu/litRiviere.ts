import type { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VILLAGE } from '../config/valeurs';
import { galets } from '../monde/village/galets';
import type { SurfaceEau } from '../monde/village/surfaceEau';
import type { Village } from '../monde/village/village';
import { type Vec3, normalize, scale } from '../physics/vec3';

/** Argile cuite, ocre, gris chaud, ardoise, quartz : les pierres d'Osier. */
const TEINTES = [
  [0.52, 0.36, 0.27],
  [0.6, 0.49, 0.34],
  [0.47, 0.44, 0.4],
  [0.3, 0.31, 0.33],
  [0.72, 0.68, 0.61],
] as const;

const N = 256;

/** Gravier répétable : la couleur de chaque pierre, et sa normale bombée. */
export function dessinerGravier(): { couleur: Uint8Array; normale: Uint8Array } {
  const h = (x: number, y: number, k: number): number => {
    const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const C = 14;
  const mod = (a: number): number => ((a % C) + C) % C;
  const H = new Float32Array(N * N);
  const couleur = new Uint8Array(N * N * 4);
  const normale = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const [u, v] = [(x / N) * C, (y / N) * C];
      let [d1, d2, id] = [9, 9, 0];
      let t = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const [i, j] = [Math.floor(u) + a, Math.floor(v) + b];
          const [ci, cj] = [mod(i), mod(j)];
          const d = Math.hypot(i + 0.15 + 0.7 * h(ci, cj, 1) - u, j + 0.15 + 0.7 * h(ci, cj, 2) - v) - 0.18 * h(ci, cj, 4); // prettier-ignore
          if (d < d1) [d2, d1, id, t] = [d1, d, h(ci, cj, 3), h(ci, cj, 5)];
          else if (d < d2) d2 = d;
        }
      const bord = Math.min(1, (d2 - d1) / 0.42);
      const bombe = Math.sqrt(1 - (1 - bord) ** 2);
      H[y * N + x] = bombe * (0.6 + 0.4 * t);
      const c = TEINTES[Math.floor(id * 5) % 5]!;
      const k = (0.22 + 0.78 * bombe) * (0.75 + 0.4 * t) * (0.94 + 0.12 * h(x, y, 6));
      const o = (y * N + x) * 4;
      for (let q = 0; q < 3; q++) couleur[o + q] = 255 * Math.min(1, c[q as 0 | 1 | 2] * k);
      couleur[o + 3] = 255;
    }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const lire = (a: number, b: number): number => H[((b + N) % N) * N + ((a + N) % N)]!;
      const dx = (lire(x + 1, y) - lire(x - 1, y)) * 2.2;
      const dy = (lire(x, y + 1) - lire(x, y - 1)) * 2.2;
      const l = Math.hypot(dx, dy, 1);
      const o = (y * N + x) * 4;
      normale.set([(0.5 - dx / l / 2) * 255, (0.5 - dy / l / 2) * 255, (0.5 + 0.5 / l) * 255, 255], o); // prettier-ignore
    }
  return { couleur, normale };
}

/** Le lit : un tapis de gravier qui épouse le sol et se perd dans l'herbe, et des galets en relief. */
export function dessinerLit(
  scene: Scene,
  racine: TransformNode,
  village: Village,
  surface: SurfaceEau,
  sol: (d: Vec3) => number,
  nombre: number,
): Mesh[] {
  const L = village.combe.longueurRiviere;
  const demi = VILLAGE.galets.bord_m + 0.9;
  const NL = Math.ceil(L / 0.75);
  const T = 16;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const ind: number[] = [];
  for (let i = 0; i <= NL; i++) {
    const u = (i / NL) * L;
    const bout = Math.min(1, Math.min(u, L - u) / 4);
    for (let k = 0; k <= T; k++) {
      const s = ((k / T) * 2 - 1) * demi;
      const d = village.repere.dir(...surface.point(u, s));
      const h = sol(d);
      const p = scale(d, village.rayon + h + 0.03);
      pos.push(p.x, p.y, p.z);
      uv.push(u / 1.9, s / 1.9);
      const sec = Math.min(1, Math.max(0, (h - surface.niveau(u, s) + 0.04) / 0.16));
      const m = 0.55 + 0.45 * sec;
      // Un bord qui ondule : la berge n'est pas tirée au cordeau.
      const large = demi - 0.7 + 0.45 * Math.sin(u * 0.9 + (s > 0 ? 2 : 0)) * Math.sin(u * 0.37);
      const a = Math.min(1, Math.max(0, (large - Math.abs(s)) / 0.9)) * bout;
      col.push(m, m, m, a);
    }
    if (i < NL)
      for (let k = 0; k < T; k++) {
        const a = i * (T + 1) + k;
        const b = a + T + 1;
        ind.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  const nrm: number[] = [];
  VertexData.ComputeNormals(pos, ind, nrm);
  for (let i = 0; i < nrm.length; i += 3) {
    const up = normalize({ x: pos[i]!, y: pos[i + 1]!, z: pos[i + 2]! });
    if (nrm[i]! * up.x + nrm[i + 1]! * up.y + nrm[i + 2]! * up.z < 0)
      for (let q = 0; q < 3; q++) nrm[i + q] = -nrm[i + q]!;
  }
  const lit = new Mesh('lit-riviere', scene);
  const vd = new VertexData();
  vd.positions = pos;
  vd.uvs = uv;
  vd.colors = col;
  vd.normals = nrm;
  vd.indices = ind;
  vd.applyToMesh(lit);
  const { couleur, normale } = dessinerGravier();
  const texture = (d: Uint8Array): RawTexture => {
    const t = RawTexture.CreateRGBATexture(d, N, N, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); // prettier-ignore
    t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
    t.anisotropicFilteringLevel = 4;
    return t;
  };
  const mat = new StandardMaterial('mat-lit-riviere', scene);
  mat.diffuseTexture = texture(couleur);
  mat.bumpTexture = texture(normale);
  mat.specularColor = new Color3(0.12, 0.12, 0.12);
  mat.specularPower = 40;
  mat.backFaceCulling = false;
  mat.zOffset = -2;
  lit.material = mat;
  lit.hasVertexAlpha = true;
  // Avant l'eau, qui est transparente elle aussi.
  lit.alphaIndex = 0;
  lit.receiveShadows = true;

  const pierre = CreateIcoSphere('galets-riviere', { radius: 1, subdivisions: 2, flat: false }, scene); // prettier-ignore
  const forme = pierre.getVerticesData(VertexBuffer.PositionKind)!;
  for (let i = 0; i < forme.length; i += 3) {
    const [x, y, z] = [forme[i]!, forme[i + 1]!, forme[i + 2]!];
    const k = 1 + 0.13 * Math.sin(3 * x + 1.7 * z + 0.6) + 0.09 * Math.sin(4.1 * y - 2.3 * x);
    forme[i] = x * k;
    forme[i + 1] = y * k;
    forme[i + 2] = z * k;
  }
  pierre.setVerticesData(VertexBuffer.PositionKind, forme);
  const nPierre: number[] = [];
  VertexData.ComputeNormals(forme, pierre.getIndices()!, nPierre);
  pierre.setVerticesData(VertexBuffer.NormalKind, nPierre);
  const gs = galets(village, surface, sol, nombre);
  const matrices = new Float32Array(gs.length * 16);
  const teintes = new Float32Array(gs.length * 4);
  const q = new Quaternion();
  gs.forEach((g, i) => {
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), new Vector3(g.haut.x, g.haut.y, g.haut.z), q);
    Matrix.Compose(
      new Vector3(g.taille[0], g.taille[2], g.taille[1]),
      q.multiply(Quaternion.RotationAxis(Vector3.Up(), g.angle)),
      new Vector3(g.p.x, g.p.y, g.p.z),
    ).copyToArray(matrices, i * 16);
    const t = TEINTES[g.teinte]!;
    const m = g.mouille ? 0.6 : 1;
    teintes.set([t[0] * m, t[1] * m, t[2] * m, 1], i * 4);
  });
  pierre.thinInstanceSetBuffer('matrix', matrices, 16, true);
  pierre.thinInstanceSetBuffer('color', teintes, 4, true);
  const mp = new StandardMaterial('mat-galets', scene);
  mp.specularColor = new Color3(0.22, 0.22, 0.22);
  mp.specularPower = 50;
  pierre.material = mp;
  pierre.receiveShadows = true;
  // Le long de toute la rivière : toujours dessinés. Sinon Babylon reprend les 1 800 boîtes à chaque
  // image, car l'origine flottante déplace le corps.
  pierre.alwaysSelectAsActiveMesh = true;
  pierre.doNotSyncBoundingInfo = true;
  for (const m of [lit, pierre]) {
    m.parent = racine;
    m.isPickable = false;
  }
  return [lit, pierre];
}
