import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { SOUVENANCES } from '../config/valeurs';
import { type FilTrace, NB_POINTS, filVide, tracer } from '../monde/souvenances/fil';
import { lisse } from '../monde/souvenances/squelette';
import type { Silhouette } from '../monde/souvenances/souvenances';
import { qConj, qRot } from '../physics/quat';
import { type Vec3, length, sub } from '../physics/vec3';

const S = SOUVENANCES;

/**
 * Les Souvenances à l'écran : un ruban par silhouette, tourné vers l'œil, en un seul dessin. Il n'a
 * jamais moins d'un pixel de large, sans quoi il clignoterait de loin.
 */
export class VueSouvenances {
  private readonly rubans = new Map<string, Ruban>();
  private readonly mat: StandardMaterial;

  constructor(
    private readonly scene: Scene,
    private readonly racine: (corps: string) => TransformNode | undefined,
  ) {
    const m = new StandardMaterial('mat-souvenances', scene);
    m.disableLighting = true;
    m.specularColor = Color3.Black();
    m.emissiveColor = Color3.White();
    m.backFaceCulling = false;
    this.mat = m;
  }

  /** `oeil` : la caméra, dans le repère d'un corps. */
  mettreAJour(visibles: readonly Silhouette[], oeil: (corps: string) => Vec3): void {
    const vus = new Set<string>();
    for (const x of visibles) {
      const parent = this.racine(x.corps);
      const o = parent && oeil(x.corps);
      if (!o || length(sub(o, x.p)) > S.vue_m) continue;
      let r = this.rubans.get(x.id);
      if (!r) this.rubans.set(x.id, (r = new Ruban(this.scene, x.id, parent, this.mat)));
      r.tracer(x, o);
      vus.add(x.id);
    }
    for (const [id, r] of this.rubans)
      if (!vus.has(id)) {
        r.mesh.dispose();
        this.rubans.delete(id);
      }
  }
}

const IVOIRE = Color3.FromHexString(S.ivoire);
const CYAN = Color3.FromHexString(S.cyan);

class Ruban {
  readonly mesh: Mesh;
  private readonly fil: FilTrace = filVide();
  private readonly pos = new Float32Array(NB_POINTS * 6);
  private readonly teinte = new Float32Array(NB_POINTS * 8).fill(1);

  constructor(scene: Scene, id: string, parent: TransformNode, mat: StandardMaterial) {
    // « balises- » : le fil ne porte pas d'ombre (lumiere.ts).
    this.mesh = new Mesh(`balises-souvenance-${id}`, scene);
    const indices: number[] = [];
    for (let i = 0; i + 1 < NB_POINTS; i++) {
      const a = 2 * i;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const v = new VertexData();
    v.positions = this.pos;
    v.normals = new Float32Array(NB_POINTS * 6).map((_, i) => (i % 3 === 1 ? 1 : 0));
    v.colors = this.teinte;
    v.indices = indices;
    v.applyToMesh(this.mesh, true);
    this.mesh.parent = parent;
    this.mesh.material = mat;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.rotationQuaternion = Quaternion.Identity();
  }

  tracer(x: Silhouette, oeil: Vec3): void {
    const { p, k, c } = tracer(x.cibles, x.fil, this.fil);
    const o = qRot(qConj(x.q), sub(oeil, x.p));
    const { pos, teinte } = this;
    for (let i = 0; i < NB_POINTS; i++) {
      const [a, b] = [3 * Math.max(0, i - 1), 3 * Math.min(NB_POINTS - 1, i + 1)];
      const [px, py, pz] = [p[3 * i]!, p[3 * i + 1]!, p[3 * i + 2]!];
      const [tx, ty, tz] = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!];
      const [vx, vy, vz] = [o.x - px, o.y - py, o.z - pz];
      // En travers du fil, et face à l'œil.
      let [nx, ny, nz] = [ty * vz - tz * vy, tz * vx - tx * vz, tx * vy - ty * vx];
      const l = Math.hypot(nx, ny, nz) || 1;
      // Contre l'œil il s'amincit : un fil ne barre jamais la vue.
      const d = Math.hypot(vx, vy, vz);
      const voile = lisse((d - 0.3) / 0.9);
      const large = (0.5 * k[i]! * voile * Math.max(S.fil_m, S.fil_part * d)) / l;
      [nx, ny, nz] = [nx * large, ny * large, nz * large];
      pos.set([px + nx, py + ny, pz + nz, px - nx, py - ny, pz - nz], 6 * i);
      const h = c[i]!;
      for (const j of [8 * i, 8 * i + 4]) {
        teinte[j] = IVOIRE.r + (CYAN.r - IVOIRE.r) * h;
        teinte[j + 1] = IVOIRE.g + (CYAN.g - IVOIRE.g) * h;
        teinte[j + 2] = IVOIRE.b + (CYAN.b - IVOIRE.b) * h;
      }
    }
    this.mesh.position.set(x.p.x, x.p.y, x.p.z);
    this.mesh.rotationQuaternion!.set(x.q.x, x.q.y, x.q.z, x.q.w);
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, pos);
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, teinte);
  }
}
