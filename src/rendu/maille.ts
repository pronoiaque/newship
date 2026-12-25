import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MAILLE } from '../config/valeurs';
import type { Maille } from '../monde/mondes/maille';
import { dessinerOuvrages } from './structures';

const S = MAILLE.sas;

/** Maille (EVO-11) : les douze lames du sas, en instances, et la passerelle. */
export class VueMaille {
  private readonly lames: Mesh;
  private readonly ouvrages: Mesh[];
  private recul = -1;

  constructor(
    scene: Scene,
    private readonly m: Maille,
    parent: TransformNode,
  ) {
    const metal = new StandardMaterial('mat-sas-maille', scene);
    metal.diffuseColor = Color3.White();
    metal.specularColor = new Color3(0.22, 0.24, 0.26);
    metal.emissiveColor = new Color3(0.03, 0.035, 0.04);
    this.lames = new Mesh('sas-maille', scene, parent);
    lame().applyToMesh(this.lames);
    this.lames.material = metal;
    this.lames.isPickable = false;
    this.lames.alwaysSelectAsActiveMesh = true;
    this.ouvrages = dessinerOuvrages(scene, m.structures.ouvrages, parent);
  }

  mettreAJour(t: number, pres: boolean): void {
    this.lames.setEnabled(pres);
    for (const o of this.ouvrages) o.setEnabled(pres);
    const recul = this.m.sas.recul(t);
    if (!pres || recul === this.recul) return;
    this.recul = recul;
    const b = new Float32Array(16 * S.lames);
    for (let i = 0; i < S.lames; i++)
      // Même place que `SasMaille.sdf` : reculée le long de son axe, puis tournée autour du sas.
      Matrix.Translation(recul, S.altitude_m, 0)
        .multiply(Matrix.RotationY((-2 * Math.PI * i) / S.lames))
        .copyToArray(b, 16 * i);
    this.lames.thinInstanceSetBuffer('matrix', b, 16, false);
  }
}

/** Une lame : un douzième de disque, pointe à l'origine, tournée vers x ; un filet clair au bord. */
export function lame(): VertexData {
  const demi = Math.PI / S.lames;
  const h = S.epais_m / 2;
  const [L, l] = [S.lame_m, S.lame_m * Math.tan(demi)];
  const [positions, normals, colors, indices]: [number[], number[], number[], number[]] = [[], [], [], []]; // prettier-ignore
  const [acier, or] = [
    [0.42, 0.47, 0.52],
    [0.78, 0.6, 0.3],
  ];
  const face = (q: number[][], n: number[], c: number[]): void => {
    const b = positions.length / 3;
    for (const p of q) {
      positions.push(...p);
      normals.push(...n);
      colors.push(...c, 1);
    }
    // Main gauche de Babylon : face avant du côté de la normale.
    const [u, v] = [1, 2].map((k) => q[k]!.map((x, i) => x - q[0]![i]!)) as [number[], number[]];
    const s = (u[1]! * v[2]! - u[2]! * v[1]!) * n[0]! + (u[2]! * v[0]! - u[0]! * v[2]!) * n[1]! + (u[0]! * v[1]! - u[1]! * v[0]!) * n[2]!; // prettier-ignore
    for (let k = 1; k + 1 < q.length; k++)
      indices.push(b, ...(s > 0 ? [b + k + 1, b + k] : [b + k, b + k + 1]));
  };
  for (const y of [-h, h]) {
    const n = [0, Math.sign(y), 0];
    face([[0, y, 0], [L, y, -l], [L, y, l]], n, acier!); // prettier-ignore
    const e = y + Math.sign(y) * 0.01;
    for (const c of [-1, 1])
      face([[0, e, 0], [L, e, c * l], [L, e, c * (l - 0.35)], [1.4, e, 0]], n, or!); // prettier-ignore
  }
  const [c, s] = [Math.cos(demi), Math.sin(demi)];
  for (const k of [-1, 1])
    face([[0, -h, 0], [L, -h, k * l], [L, h, k * l], [0, h, 0]], [-s, 0, k * c], or!); // prettier-ignore
  face([[L, -h, -l], [L, -h, l], [L, h, l], [L, h, -l]], [1, 0, 0], acier!); // prettier-ignore
  const vd = new VertexData();
  Object.assign(vd, { positions, normals, colors, indices });
  return vd;
}
