import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { CornetJoue } from '../../jeu/seuil';
import { GROUPE_MAINS } from './support';

/** Aux lèvres : plus près, plus haut, le pavillon vers l'avant. */
const LEVRES = { p: new Vector3(0.12, -0.17, 0.62), r: new Vector3(-0.1, -0.06, 0) };
const OR = new Color3(1, 0.72, 0.28);

/**
 * Le cornet que l'on joue (J-1) : il monte aux lèvres, se lève avec la note, tremble quand elle bat
 * contre la bonne, et le bord de son pavillon s'éclaire quand elle sert un accord.
 */
export class GesteDuCornet {
  private readonly bord: Mesh;
  private readonly mat: StandardMaterial;
  private temps = 0;

  constructor(scene: Scene, cornet: TransformNode) {
    this.mat = new StandardMaterial('mat-cornet-lueur', scene);
    this.mat.disableLighting = true;
    this.bord = CreateTorus('v-cornet-lueur', { diameter: 0.226, thickness: 0.011, tessellation: 40 }, scene); // prettier-ignore
    this.bord.material = this.mat;
    this.bord.parent = cornet;
    this.bord.renderingGroupId = GROUPE_MAINS;
    this.bord.isPickable = false;
    // Dans l'axe du pavillon (`construireCornet`).
    const axe = new Vector3(0.12, 0.3, 1).normalize();
    this.bord.position.copyFrom(new Vector3(0.12, 0.005, 0.03).add(axe.scale(0.24)));
    this.bord.rotation.set(Math.acos(axe.y), Math.atan2(axe.x, axe.z), 0);
  }

  /** Ajoute le geste à la place où l'objet est tenu. */
  poser(dt: number, j: CornetJoue | null, p: Vector3, r: Vector3): void {
    this.temps += dt;
    const lueur = j?.lueur ?? 0;
    this.bord.setEnabled(lueur > 0.02);
    OR.scaleToRef(lueur, this.mat.emissiveColor);
    if (!j || j.leve <= 0) return;
    const k = j.leve * j.leve * (3 - 2 * j.leve);
    Vector3.LerpToRef(p, LEVRES.p, k, p);
    Vector3.LerpToRef(r, LEVRES.r, k, r);
    r.x -= k * 0.32 * (j.hauteur - 0.4);
    // Le battement : deux sons voisins, une main qui tremble.
    const b = j.battement * Math.sin(this.temps * (24 + 30 * j.battement));
    p.y += 0.007 * b;
    r.z += 0.035 * b;
  }
}
