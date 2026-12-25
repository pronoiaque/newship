import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Breche } from '../monde/mondes/breche';

/** Peau de la Brèche (di12) : le profil même du contact, promené autour de la fente. */
export function dessinerBreche(scene: Scene, b: Breche, parent: TransformNode): Mesh {
  const profil = b.profil();
  const N = 72;
  const c = { x: b.n.x * b.R, y: b.n.y * b.R, z: b.n.z * b.R };
  const [pos, col, idx, nor]: number[][] = [[], [], [], []];
  const milieu = b.R + (b.dehors + b.dedans) / 2;
  const demi = (b.dehors - b.dedans) / 2;
  for (const { o, r } of profil) {
    const tour = b.tour(o, N);
    for (let i = 0; i <= N; i++) {
      const d = tour[i % N]!;
      pos!.push(d.x * r - c.x, d.y * r - c.y, d.z * r - c.z);
      // Le quartz s'éclaire vers le milieu de la fente : on voit qu'elle traverse.
      const k = o < 4 ? 1.3 - Math.min(1, Math.abs(r - milieu) / demi) : 0;
      const strie = 0.92 + 0.08 * Math.sin(i * 2.4);
      col!.push((0.5 + 0.3 * k) * strie, (0.52 + 0.3 * k) * strie, (0.62 + 0.34 * k) * strie, 1);
    }
  }
  for (let j = 0; j + 1 < profil.length; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i;
      idx!.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1);
    }
  VertexData.ComputeNormals(pos!, idx!, nor!);
  const v = new VertexData();
  v.positions = pos!;
  v.normals = nor!;
  v.colors = col!;
  v.indices = idx!;
  const m = new Mesh('balises-breche', scene);
  v.applyToMesh(m);
  const mat = new StandardMaterial('mat-breche', scene);
  mat.specularColor = new Color3(0.2, 0.2, 0.24);
  mat.emissiveColor = new Color3(0.42, 0.38, 0.52);
  mat.backFaceCulling = false;
  mat.twoSidedLighting = true;
  m.material = mat as Material;
  m.position.set(c.x, c.y, c.z);
  m.parent = parent;
  m.isPickable = false;
  return m;
}
