import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Boite } from '../monde/mondes/boites';
import { qRot } from '../physics/quat';
import { type Vec3, add, scale, sub, v3 } from '../physics/vec3';

const AXES = [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)] as const;
const D = ['x', 'y', 'z'] as const;

/**
 * Un seul maillage pour tout un lot de boîtes : 24 sommets chacune, une couleur par boîte.
 * `jour` : alpha des sommets (jour des salles). `solLocal` : place dans le repère du corps, pour les
 * matériaux qui en ont besoin.
 */
export function maillerBoites(
  nom: string,
  boites: readonly Boite[],
  scene: Scene,
  parent: TransformNode,
  materiau: Material,
  jour: (p: Vec3) => number = () => 1,
): Mesh {
  const n = boites.length;
  const centre = scale(boites.reduce((s, b) => add(s, b.p), v3()), 1 / Math.max(1, n)); // prettier-ignore
  const pos = new Float32Array(n * 72);
  const nor = new Float32Array(n * 72);
  const col = new Float32Array(n * 96);
  const loc = new Float32Array(n * 96);
  const idx = new Uint32Array(n * 36);
  let i = 0;
  let k = 0;
  for (const b of boites) {
    const base = AXES.map((a) => qRot(b.q, a)) as [Vec3, Vec3, Vec3];
    const clair = jour(b.p);
    for (let f = 0; f < 6; f++) {
      const [u, v, w] = [f % 3, (f + 1) % 3, (f + 2) % 3] as [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2];
      const s = f < 3 ? 1 : -1;
      const normale = scale(base[u], s);
      const c = add(b.p, scale(normale, b.demi[D[u]]));
      const [ev, ew] = [scale(base[v], b.demi[D[v]]), scale(base[w], b.demi[D[w]])];
      const i0 = i;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const p = add(c, add(scale(ev, x), scale(ew, y)));
        const r = sub(p, centre);
        pos.set([r.x, r.y, r.z], i * 3);
        nor.set([normale.x, normale.y, normale.z], i * 3);
        col.set([...b.teinte, clair], i * 4);
        // La lueur propre voyage dans w : le bois et la pierre n'y lisent pas d'altitude.
        loc.set([p.x, p.y, p.z, b.lueur ?? 0], i * 4);
        i++;
      } // prettier-ignore
      const sens = s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const q of sens) idx[k++] = i0 + q;
    }
  }
  const vd = new VertexData();
  vd.positions = pos;
  vd.normals = nor;
  vd.colors = col;
  vd.indices = idx;
  const m = new Mesh(nom, scene);
  vd.applyToMesh(m);
  m.setVerticesData('solLocal', loc, false, 4);
  m.position.set(centre.x, centre.y, centre.z);
  m.material = materiau;
  m.parent = parent;
  m.isPickable = false;
  return m;
}

/** Range des boîtes par tranches le long d'un axe : la carte graphique écarte celles qu'on ne voit pas. */
export function parTranches(
  boites: readonly Boite[],
  rang: (b: Boite) => number,
): Map<number, Boite[]> {
  const out = new Map<number, Boite[]>();
  for (const b of boites) {
    const r = rang(b);
    const l = out.get(r);
    if (l) l.push(b);
    else out.set(r, [b]);
  }
  return out;
}
