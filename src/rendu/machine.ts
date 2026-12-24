/** Modèle à pièces mobiles : un glb dont chaque groupe est un nœud posé sur son pivot. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { Groupe } from '../monde/mecanismes';
import { type Vec3, cross } from '../physics/vec3';
import { chargerAsset } from './assets/chargeur';

export interface Machine<G extends Groupe = Groupe> {
  racine: TransformNode;
  groupes: { g: G; n: TransformNode; repos: Vector3; axe: Vector3 }[];
}

export type MatieresMachine = Record<'mat' | 'lueur', StandardMaterial>;

export function matieresMachine(scene: Scene, nom: string): MatieresMachine {
  const creer = (genre: 'mat' | 'lueur'): StandardMaterial => {
    const m = new StandardMaterial(`${nom}-${genre}`, scene);
    m.specularColor = new Color3(0.34, 0.29, 0.22);
    m.specularPower = 28;
    if (genre === 'lueur') m.emissiveColor = new Color3(0.9, 0.9, 0.9);
    return m;
  };
  return { mat: creer('mat'), lueur: creer('lueur') };
}

/** Charge le modèle et le pose, caché, sous `parent`. */
export async function monterMachine<G extends Groupe>(
  scene: Scene,
  chemin: string,
  nom: string,
  pose: { p: Vec3; haut: Vec3; face: Vec3 },
  parent: TransformNode,
  mats: MatieresMachine,
  groupes: readonly G[],
): Promise<Machine<G>> {
  const boite = await chargerAsset(scene, chemin);
  const inst = boite.instantiateModelsToScene((n) => `machine-${n}`);
  const racine = new TransformNode(nom, scene);
  racine.parent = parent;
  racine.position.set(pose.p.x, pose.p.y, pose.p.z);
  // Repère de Babylon (main gauche) : x × y = z.
  const x = cross(pose.haut, pose.face);
  const v = (a: Vec3): Vector3 => new Vector3(a.x, a.y, a.z);
  racine.rotationQuaternion = Quaternion.FromRotationMatrix(
    Matrix.FromXYZAxesToRef(v(x), v(pose.haut), v(pose.face), new Matrix()),
  );
  const noeuds = new Map<string, TransformNode>();
  for (const r of inst.rootNodes) {
    r.parent = racine;
    for (const n of [r, ...r.getDescendants(false)] as TransformNode[]) {
      const cle = n.name.replace('machine-', '');
      if (!noeuds.has(cle)) noeuds.set(cle, n);
      const mesh = n as AbstractMesh;
      if (!mesh.getTotalVertices?.()) continue;
      mesh.material = mats[mesh.material?.name.includes('lueur') ? 'lueur' : 'mat'];
      mesh.isPickable = false;
    }
  }
  racine.setEnabled(false);
  return {
    racine,
    groupes: groupes.flatMap((g) => {
      const n = noeuds.get(g.nom);
      return n ? [{ g, n, repos: n.position.clone(), axe: new Vector3(...g.axe).normalize() }] : [];
    }),
  };
}

/** Met chaque groupe à sa valeur : radians, mètres ou facteur d'échelle. */
export function animerMachine<G extends Groupe>(m: Machine<G>, valeur: (g: G) => number): void {
  for (const { g, n, repos, axe } of m.groupes) {
    const x = valeur(g);
    if (g.type === 'tourne') {
      n.rotationQuaternion ??= new Quaternion();
      Quaternion.RotationAxisToRef(axe, x, n.rotationQuaternion);
    } else if (g.type === 'glisse') repos.addToRef(axe.scale(x), n.position);
    else {
      const e = (a: number): number => (Math.abs(a) > 0.5 ? x : 1);
      n.scaling.set(e(axe.x), e(axe.y), e(axe.z));
    }
  }
}
