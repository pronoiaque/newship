import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { DIEGESE } from '../../config/valeurs';
import type { Modele } from '../../modeles/maillage';
import type { Vec3 } from '../../physics/vec3';
import type { Case } from '../../ui/etiquettes';
import { ATLAS_PX } from '../../ui/etiquettes';
import type { Ctx } from '../../ui/dessin';

/** Groupe de rendu des objets tenus en main : la profondeur y repart de zéro (`jeu.ts`). */
export const GROUPE_MAINS = 1;

/** Texture dessinée et son matériau. Elle n'est refaite que si sa clé change. */
export class Toile {
  readonly tex: DynamicTexture;
  readonly mat: StandardMaterial;
  private cle: string | null = null;
  /** Nombre de dessins (mesure du coût). */
  dessins = 0;

  constructor(scene: Scene, nom: string, l: number, h: number, translucide = false) {
    // Canevas en mémoire ordinaire : sur la puce, l'envoi attendait qu'elle ait fini ses shaders, et le
    // jeu se figeait plus d'une seconde à l'arrivée.
    const toile = scene.getEngine().createCanvas(l, h) as HTMLCanvasElement;
    toile.getContext('2d', { willReadFrequently: true });
    this.tex = new DynamicTexture(`tex-${nom}`, toile, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
    this.tex.anisotropicFilteringLevel = 8;
    this.tex.wrapU = this.tex.wrapV = Texture.CLAMP_ADDRESSMODE;
    this.mat = new StandardMaterial(`mat-${nom}`, scene);
    this.mat.diffuseTexture = this.tex;
    this.mat.specularColor = Color3.Black();
    this.mat.backFaceCulling = false;
    if (translucide) {
      this.tex.hasAlpha = true;
      this.mat.useAlphaFromDiffuseTexture = true;
      this.mat.disableLighting = true;
      this.mat.emissiveColor = Color3.White();
    } else {
      // Un reste de lumière propre : le texte se lit la nuit et à contre-jour.
      const k = DIEGESE.lueurTextes;
      this.mat.emissiveColor = new Color3(k, k, k);
    }
  }

  peindre(cle: string, dessin: (ctx: Ctx) => void): void {
    if (cle === this.cle) return;
    this.cle = cle;
    this.dessins++;
    dessin(this.tex.getContext() as CanvasRenderingContext2D);
    this.tex.update();
  }
}

/** Un maillage par matière. Préfixe « v-int- » : reçoit les ombres sans en porter (lumiere.ts). */
export function batir<M extends string>(
  scene: Scene,
  modele: Modele<M>,
  nom: string,
  parent: TransformNode,
  materiau: (m: M) => Material,
  groupe = 0,
): Mesh[] {
  return [...modele.parts].map(([k, d]) => {
    const mesh = new Mesh(`v-int-${nom}-${k}`, scene);
    const v = new VertexData();
    v.positions = d.positions;
    v.normals = d.normales;
    v.uvs = d.uvs;
    v.indices = d.indices;
    if (d.couleurs) {
      const c = new Float32Array((d.positions.length / 3) * 4).fill(1);
      c.set(d.couleurs);
      v.colors = c;
    }
    v.applyToMesh(mesh);
    mesh.material = materiau(k);
    mesh.parent = parent;
    mesh.isPickable = false;
    mesh.renderingGroupId = groupe;
    return mesh;
  });
}

/** Rectangle de l'atlas posé dans le monde : centre, axes droite et haut (unitaires), taille. */
export interface Pose {
  c: Case;
  p: Vec3;
  droite: Vec3;
  haut: Vec3;
  l: number;
  h: number;
}

/** Toutes les étiquettes d'un même support en un seul maillage. */
export function coudre(
  scene: Scene,
  nom: string,
  poses: readonly Pose[],
  parent: TransformNode,
  mat: Material,
  groupe = 0,
): Mesh {
  const v = new VertexData();
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (const { c, p, droite: d, haut: u, l, h } of poses) {
    const b = pos.length / 3;
    // Face lue : vers −z quand droite = x et haut = y.
    const n = [d.z * u.y - d.y * u.z, d.x * u.z - d.z * u.x, d.y * u.x - d.x * u.y];
    for (const [i, j] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ] as const) {
      pos.push(
        p.x + d.x * i * l + u.x * j * h,
        p.y + d.y * i * l + u.y * j * h,
        p.z + d.z * i * l + u.z * j * h,
      );
      nor.push(...n);
      uvs.push((c.x + (i + 0.5) * c.l) / ATLAS_PX, 1 - (c.y + (0.5 - j) * c.h) / ATLAS_PX);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  v.positions = pos;
  v.normals = nor;
  v.uvs = uvs;
  v.indices = idx;
  const mesh = new Mesh(`v-int-${nom}`, scene);
  v.applyToMesh(mesh);
  mesh.material = mat;
  mesh.parent = parent;
  mesh.isPickable = false;
  mesh.renderingGroupId = groupe;
  return mesh;
}

/** Rapproche x de la cible, d'une fraction qui dépend du temps écoulé. */
export const glisser = (x: number, cible: number, dt: number, duree: number): number => {
  const pas = dt / duree;
  return x + Math.max(-pas, Math.min(pas, cible - x));
};
export const adoucir = (k: number): number => k * k * (3 - 2 * k);
