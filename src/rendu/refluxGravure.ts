/**
 * La gravure de la dalle qui passe devant re1 (Reflux) : un pont en morceaux, 15:00, le pont entier,
 * 19:00, le pont en morceaux. Les deux faces la portent. Trajet : `monde/mondes/refluxChantiers.ts`.
 */
import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { type Piece, poseEn } from '../monde/mobiles';
import type { Ctx } from '../ui/dessin';
import { Toile } from './diegese/support';

const [L, H] = [1024, 692];
const PIERRE = '#b3a68d';
const TRAIT = '#2e2a26';

/** Un pont à deux piles, entier ou par morceaux. */
function pont(c: Ctx, x: number, y: number, l: number, entier: boolean): void {
  const e = l / 22;
  const bloc = (bx: number, by: number, bl: number, bh: number, a = 0): void => {
    c.save();
    c.translate(x + bx * l, y + by * l);
    c.rotate(a);
    c.fillRect((-bl * l) / 2, (-bh * l) / 2, bl * l, bh * l);
    c.restore();
  };
  for (const s of [-1, 1]) {
    // Les rives et les piles, toujours là.
    bloc(s * 0.52, 0.16, 0.08, 0.4);
    bloc(s * 0.2, entier ? 0.18 : 0.27, 0.07, entier ? 0.34 : 0.17);
  }
  if (entier) {
    bloc(0, -0.02, 1.0, 0.06);
    c.lineWidth = e;
    c.beginPath();
    c.arc(x, y + 0.18 * l, 0.165 * l, Math.PI, 2 * Math.PI);
    c.stroke();
    return;
  }
  bloc(-0.42, -0.02, 0.14, 0.06);
  bloc(0.42, -0.02, 0.14, 0.06);
  bloc(-0.03, 0.32, 0.15, 0.06, 0.3);
  bloc(0.07, 0.24, 0.13, 0.06, -0.5);
}

function graver(c: Ctx): void {
  c.fillStyle = PIERRE;
  c.fillRect(0, 0, L, H);
  c.fillStyle = c.strokeStyle = TRAIT;
  c.lineWidth = 9;
  c.strokeRect(34, 34, L - 68, H - 68);
  pont(c, L / 2, 215, 470, true);
  pont(c, 160, 500, 170, false);
  pont(c, L - 160, 500, 170, false);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '700 128px Georgia, serif';
  c.fillText('15:00', L / 2 - 150 - 14, 455);
  c.fillText('19:00', L / 2 + 150 + 14, 575);
  // Du premier nombre au second : le temps pendant lequel on passe.
  c.beginPath();
  c.moveTo(L / 2 + 40, 455);
  c.lineTo(L / 2 + 164, 455);
  c.lineTo(L / 2 + 164, 500);
  c.stroke();
}

export class VueGravure {
  readonly mesh: Mesh;

  constructor(
    scene: Scene,
    private readonly piece: Piece,
    parent: TransformNode,
  ) {
    const { x, y, z } = piece.demi;
    const [a, b, e] = [x * 0.93, y * 0.93, z + 0.006];
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    // Vue de chaque côté, l'écriture va de gauche à droite.
    for (const s of [-1, 1]) {
      const k = pos.length / 3;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ] as const) {
        // prettier-ignore
        pos.push(-s * (2 * u - 1) * a, (2 * v - 1) * b, s * e);
        nor.push(0, 0, s);
        uv.push(u, v);
      }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const vd = new VertexData();
    vd.positions = pos;
    vd.normals = nor;
    vd.uvs = uv;
    vd.indices = idx;
    this.mesh = new Mesh('reflux-gravure', scene);
    vd.applyToMesh(this.mesh);
    const toile = new Toile(scene, 'reflux-gravure', L, H);
    toile.peindre('pont', graver);
    this.mesh.material = toile.mat;
    this.mesh.parent = parent;
    this.mesh.isPickable = false;
    this.mesh.rotationQuaternion = new Quaternion();
    this.mettreAJour(0);
  }

  mettreAJour(t: number): void {
    const { p, q } = poseEn(this.piece, t);
    this.mesh.position.set(p.x, p.y, p.z);
    this.mesh.rotationQuaternion!.set(q.x, q.y, q.z, q.w);
  }
}
