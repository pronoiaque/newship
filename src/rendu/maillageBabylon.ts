import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Maillage } from '../monde/forme/maillage';

/** Convertit un maillage pur (positions, normales, couleurs, indices) en Mesh Babylon. */
export function versMesh(nom: string, m: Maillage, scene: Scene): Mesh {
  const mesh = new Mesh(nom, scene);
  const vd = new VertexData();
  vd.positions = m.positions;
  vd.normals = m.normales;
  vd.colors = m.couleurs;
  vd.indices = m.indices;
  vd.applyToMesh(mesh, false);
  mesh.position.set(m.centre.x, m.centre.y, m.centre.z);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = false;
  return mesh;
}
