import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { abscisseFront } from '../monde/mondes/derive';
import { MUR, type OuvragesDerive, bordMur } from '../monde/mondes/ouvragesDerive';
import { hacher } from '../monde/vegetation';
import { type Vec3, add, length, scale, sub, v3 } from '../physics/vec3';
import { maillerBoites, parTranches } from './boites';
import { PluginBoisNoir } from './materiaux/boisNoir';
import { LAMPES_MAX, PluginLampes } from './materiaux/lampes';

const TRANCHE_M = 20;
/** Au-delà, les maisons ne se voient plus ; le mur, lui, se voit de partout. */
const VUE_M = 700;
const COTES_MUR = 96;
/** Un carreau de grain tous les neuf mètres. */
const GRAIN_M = 9;

/** Le mur de lumière : un seul maillage, le même contour que le contact. */
function mur(scene: Scene, parent: TransformNode): Mesh {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const pt = (a: number, x: number, y: number): void => {
    const p = add(scale(MUR.axe, a), add(scale(MUR.e1, x), scale(MUR.e2, y)));
    pos.push(p.x, p.y, p.z);
    uv.push(x / GRAIN_M, y / GRAIN_M);
  };
  pt(MUR.devant, 0, 0);
  pt(MUR.derriere, 0, 0);
  for (let i = 0; i <= COTES_MUR; i++) {
    const t = (i / COTES_MUR) * 2 * Math.PI;
    const r = bordMur(t);
    pt(MUR.devant, r * Math.cos(t), r * Math.sin(t));
    pt(MUR.derriere, r * Math.cos(t), r * Math.sin(t));
  }
  for (let i = 0; i < COTES_MUR; i++) {
    const [a, b, c, d] = [2 + 2 * i, 3 + 2 * i, 4 + 2 * i, 5 + 2 * i] as const;
    idx.push(0, a, c, 1, d, b, a, b, c, b, d, c);
  }
  const vd = new VertexData();
  vd.positions = pos;
  vd.uvs = uv;
  vd.indices = idx;
  const m = new Mesh('halo-mur-derive', scene);
  vd.applyToMesh(m);
  // Un léger grain, comme un papier tenu devant une lampe : on voit que rien n'y bouge.
  const n = 64;
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const [x, y] = [i % n, Math.floor(i / n)];
    const g = 0.955 + 0.045 * hacher(x, y, 3) - 0.035 * hacher(x >> 3, y >> 2, 4);
    px.set([255 * g, 250 * g, 232 * g, 255], i * 4);
  }
  const tex = RawTexture.CreateRGBATexture(px, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); // prettier-ignore
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  const mat = new StandardMaterial('mat-mur-derive', scene);
  mat.disableLighting = true;
  // La texture s'ajoute : le blanc du mur dépasse un, il éblouit.
  mat.emissiveColor = new Color3(0.1, 0.09, 0.07);
  mat.emissiveTexture = tex;
  mat.backFaceCulling = false;
  mat.fogEnabled = false;
  m.material = mat;
  m.parent = parent;
  m.isPickable = false;
  return m;
}

/**
 * Le mur est grand comme le ciel : il éclaire aussi ce qu'il ne voit que de biais. Remplace l'ambiance
 * du vide tant que l'on est sur la Dérive ; `versMur` : direction du mur (repère de la scène).
 */
export function eclaircir(ambiant: HemisphericLight, versMur: Vec3): void {
  ambiant.direction.set(versMur.x, versMur.y, versMur.z);
  ambiant.diffuse.set(1, 0.92, 0.8);
  ambiant.groundColor.set(0.1, 0.13, 0.24);
  ambiant.intensity = 0.55;
}

/** Maisons éclatées, éclats, métier, herbes et mur de lumière de la Dérive (EVO-13). */
export class VueDerive {
  private readonly lots: Mesh[] = [];
  private readonly tuile: Mesh;

  constructor(
    scene: Scene,
    private readonly o: OuvragesDerive,
    private readonly racine: TransformNode,
    private readonly lampes: Float32Array,
  ) {
    mur(scene, racine);
    const mat = new StandardMaterial('mat-derive', scene);
    mat.specularColor = Color3.Black();
    new PluginBoisNoir(mat, true);
    new PluginLampes(mat, lampes);
    const rang = (p: Vec3): number => Math.floor(abscisseFront(p) / TRANCHE_M);
    // Les brins ne portent pas d'ombre : ils sont des milliers, plus fins qu'un pixel d'ombre.
    for (const [nom, legere] of [['derive-pieces', false], ['veg-derive', true]] as const)
      for (const [r, l] of parTranches(o.boites.liste.filter((b) => !!b.legere === legere), (b) => rang(b.p)))
        this.lots.push(maillerBoites(`${nom}-${r}`, l, scene, racine, mat)); // prettier-ignore
    const b = o.tuileA(0);
    this.tuile = maillerBoites('derive-tuile', [{ ...b, p: v3(), q: { x: 0, y: 0, z: 0, w: 1 } }], scene, racine, mat); // prettier-ignore
    this.lots.push(this.tuile);
  }

  mettreAJour(cam: Vec3, t: number): void {
    const pres = length(cam) < VUE_M;
    for (const m of this.lots) m.setEnabled(pres);
    if (!pres) return;
    const { p, q } = this.o.tuileA(t);
    this.tuile.position.set(p.x, p.y, p.z);
    this.tuile.rotationQuaternion ??= this.racine.rotationQuaternion!.clone();
    this.tuile.rotationQuaternion.set(q.x, q.y, q.z, q.w);
    const w = this.racine.getWorldMatrix().m;
    this.lampes.fill(0);
    [...this.o.lanternes]
      .sort((a, b) => length(sub(a, cam)) - length(sub(b, cam)))
      .slice(0, LAMPES_MAX)
      .forEach((l, i) => {
        for (let k = 0; k < 3; k++)
          this.lampes[i * 4 + k] = l.x * w[k]! + l.y * w[4 + k]! + l.z * w[8 + k]! + w[12 + k]!;
        this.lampes[i * 4 + 3] = 2;
      });
  }
}
