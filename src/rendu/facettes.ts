import type { Scene } from '@babylonjs/core/scene';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { type Vec3, cross, normalize, scale, sub } from '../physics/vec3';

export type Teinte = readonly [number, number, number];

/** Triangles à facettes franches, une couleur par face. */
export class Facettes {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly idx: number[] = [];

  constructor(private readonly o: Vec3) {}

  /** Face convexe, tournée du côté de `dehors`. */
  face(ps: readonly Vec3[], dehors: Vec3, c: Teinte): void {
    let n = normalize(cross(sub(ps[1]!, ps[0]!), sub(ps[2]!, ps[0]!)));
    const endroit = n.x * dehors.x + n.y * dehors.y + n.z * dehors.z > 0;
    if (!endroit) n = scale(n, -1);
    const b = this.pos.length / 3;
    for (const p of ps) {
      this.pos.push(p.x - this.o.x, p.y - this.o.y, p.z - this.o.z);
      this.nor.push(n.x, n.y, n.z);
      this.col.push(...c, 1);
    }
    // Babylon : la face avant tourne dans le sens opposé à sa normale.
    for (let k = 1; k + 1 < ps.length; k++)
      this.idx.push(b, b + (endroit ? k + 1 : k), b + (endroit ? k : k + 1));
  }

  mesh(nom: string, scene: Scene, mat: StandardMaterial, parent: TransformNode): Mesh {
    const m = new Mesh(nom, scene);
    const vd = new VertexData();
    vd.positions = this.pos;
    vd.normals = this.nor;
    vd.colors = this.col;
    vd.indices = this.idx;
    vd.applyToMesh(m);
    m.position.set(this.o.x, this.o.y, this.o.z);
    m.material = mat;
    m.parent = parent;
    m.isPickable = false;
    return m;
  }
}
