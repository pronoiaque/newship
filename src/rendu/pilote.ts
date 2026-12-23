import type { Scene } from '@babylonjs/core/scene';
import { Bone } from '@babylonjs/core/Bones/bone';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { PoseManche } from '../modeles/nasse';
import { OS_PILOTE, type Segment, poserBras, sculpterPilote } from '../modeles/pilote';
import type { MatieresNasse } from './matieresNasse';

/**
 * Le pilote en première personne : un seul maillage à sept os. Les mains tiennent les manches là
 * où ils sont à l'image, donc elles suivent toutes les commandes. Affiché quand l'œil est au siège.
 */
export class PiloteNasse {
  readonly mesh: Mesh;
  private readonly noeuds: TransformNode[];

  constructor(scene: Scene, support: TransformNode, matieres: MatieresNasse) {
    const m = sculpterPilote();
    const n = m.os.length;
    this.mesh = new Mesh('v-int-pilote', scene);
    const v = new VertexData();
    v.positions = m.positions;
    v.normals = m.normales;
    v.colors = m.couleurs;
    v.indices = m.indices;
    v.uvs = new Float32Array(n * 2);
    v.uvs2 = matieres.palette('tissu_creme', n);
    v.matricesIndices = Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : m.os[i / 4]!));
    v.matricesWeights = Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1));
    v.applyToMesh(this.mesh);
    this.mesh.numBoneInfluencers = 1;
    const squelette = new Skeleton('v-pilote', 'v-pilote', scene);
    this.noeuds = OS_PILOTE.map((nom) => {
      const t = new TransformNode(`v-os-${nom}`, scene);
      t.rotationQuaternion = Quaternion.Identity();
      const os = new Bone(nom, squelette, null, Matrix.Identity(), Matrix.Identity());
      os.linkTransformNode(t);
      return t;
    });
    this.mesh.skeleton = squelette;
    this.mesh.material = matieres.groupes.uni;
    this.mesh.parent = support;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
  }

  mettreAJour(visible: boolean, manches: readonly [PoseManche, PoseManche]): void {
    if (this.mesh.isEnabled(false) !== visible) this.mesh.setEnabled(visible);
    if (!visible) return;
    const poser = (i: number, s: Segment): void => {
      const t = this.noeuds[i]!;
      t.position.set(s.p.x, s.p.y, s.p.z);
      t.rotationQuaternion!.set(s.q.x, s.q.y, s.q.z, s.q.w);
      t.computeWorldMatrix(true);
    };
    const [g, d] = manches;
    for (const [i, b] of [
      [1, poserBras(1, d)],
      [4, poserBras(-1, g)],
    ] as const) {
      poser(i, b.bras);
      poser(i + 1, b.avantBras);
      poser(i + 2, b.main);
    }
  }
}
