/** Les pas déjà là de re5 (Reflux) : une semelle sombre par trace. Logique : `monde/mondes/refluxTraces.ts`. */
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { TRACES } from '../config/valeurs';
import type { Traces } from '../monde/mondes/refluxTraces';
import { type Vec3, cross, scale, sub } from '../physics/vec3';

const MAX = 192;
const m = new Matrix();

/** Une semelle et un talon, à plat, longs de 30 cm : l'avant est z. */
function semelle(): VertexData {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [z, a, b] of [
    [0.05, 0.055, 0.1],
    [-0.115, 0.042, 0.045],
  ] as const) {
    // prettier-ignore
    const k = pos.length / 3;
    pos.push(0, 0, z);
    for (let i = 0; i < 14; i++) {
      const an = (i / 14) * 2 * Math.PI;
      pos.push(a * Math.cos(an), 0, z + b * Math.sin(an));
      idx.push(k, k + 1 + i, k + 1 + ((i + 1) % 14));
    }
  }
  const vd = new VertexData();
  vd.positions = pos;
  vd.normals = pos.map((_, i) => (i % 3 === 1 ? 1 : 0));
  vd.indices = idx;
  return vd;
}

export class VueTraces {
  readonly mesh: Mesh;
  private readonly tampon = new Float32Array(MAX * 16);
  private version = -1;
  private finFondu = -Infinity;

  constructor(
    scene: Scene,
    private readonly traces: Traces,
    private readonly centre: Vec3,
    parent: TransformNode,
  ) {
    const mat = new StandardMaterial('mat-reflux-traces', scene);
    mat.disableLighting = true;
    // Reflux est souvent dans la nuit : une trace garde une lueur pâle.
    mat.emissiveColor = new Color3(0.42, 0.66, 0.8);
    mat.alpha = 0.6;
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.zOffset = -2;
    // Le préfixe « balises » : ni ombre portée, ni collision de décor.
    this.mesh = new Mesh('balises-reflux-traces', scene);
    semelle().applyToMesh(this.mesh);
    this.mesh.material = mat;
    this.mesh.parent = parent;
    this.mesh.position.set(centre.x, centre.y, centre.z);
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.thinInstanceSetBuffer('matrix', this.tampon, 16, false);
  }

  mettreAJour(t: number): void {
    const { liste, version } = this.traces;
    // Rien n'a changé et plus rien ne se fond : le tampon est juste.
    if (version === this.version && t > this.finFondu) return;
    if (version !== this.version) this.finFondu = t + TRACES.fondu_s;
    this.version = version;
    this.tampon.fill(0);
    let i = 0;
    for (const x of liste) {
      const k = Math.min((t - x.nee) / TRACES.fondu_s, 1, 1 - (t - x.fin) / TRACES.fondu_s);
      if (k <= 0 || i >= MAX) continue;
      const g = scale(x.cap, 1.15 * k);
      const d = scale(cross(x.haut, x.cap), (x.gauche ? -1.15 : 1.15) * k);
      const p = sub(sub(x.p, this.centre), scale(x.haut, -0.025));
      Matrix.FromXYZAxesToRef(vec(d), vec(x.haut), vec(g), m);
      m.setTranslationFromFloats(p.x, p.y, p.z);
      m.copyToArray(this.tampon, i++ * 16);
    }
    this.mesh.thinInstanceBufferUpdated('matrix');
  }
}
const vec = (a: Vec3): Vector3 => new Vector3(a.x, a.y, a.z);
