import type { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VILLAGE } from '../config/valeurs';
import type { AnneauxEau } from '../monde/village/anneauxEau';
import type { Village } from '../monde/village/village';
import { add, normalize, scale } from '../physics/vec3';
import type { PluginEau } from './materiaux/eau';

/** L'eau debout dans ses anneaux, et les lanternes flottantes qui repassent sans fin. */
export class VueAnneauxEau {
  private readonly disques: Mesh[];
  private readonly coques: Mesh;
  private readonly flammes: Mesh;
  private readonly matrices: Float32Array;
  private t = 0;

  constructor(
    scene: Scene,
    racine: TransformNode,
    private readonly village: Village,
    anneaux: AnneauxEau,
    /** La matière de la rivière : la même eau, debout. */
    eau: { materiau: StandardMaterial; greffon: PluginEau },
  ) {
    const R = VILLAGE.anneaux.rayon_m;
    this.disques = anneaux.anneaux.map((a, i) => {
      const [RAYONS, TOURS] = [6, 36];
      const pos: number[] = [];
      const nor: number[] = [];
      const eaux: number[] = [];
      const sens: number[] = [];
      const ind: number[] = [];
      for (let k = 0; k <= RAYONS; k++)
        for (let j = 0; j <= TOURS; j++) {
          const b = (j / TOURS) * 2 * Math.PI;
          const r = (R * k) / RAYONS;
          const [x, y] = [r * Math.cos(b), r * Math.sin(b)];
          const p = add(a.c, add(scale(a.cote, x), scale(a.haut, y)));
          pos.push(p.x, p.y, p.z);
          // Tournée vers celui qui arrive : en aval vers l'amont, en amont vers l'aval.
          const n = scale(a.aval, i === 0 ? -1 : 1);
          nor.push(n.x, n.y, n.z);
          eaux.push(-y, x, 0.25 + 0.5 * (k / RAYONS) ** 6, 1.35);
          sens.push(-a.haut.x, -a.haut.y, -a.haut.z);
          if (k < RAYONS && j < TOURS) {
            const o = k * (TOURS + 1) + j;
            ind.push(o, o + TOURS + 1, o + 1, o + 1, o + TOURS + 1, o + TOURS + 2);
          }
        }
      const m = new Mesh(`eau-debout-${i}`, scene);
      const vd = new VertexData();
      vd.positions = pos;
      vd.normals = nor;
      vd.indices = ind;
      vd.applyToMesh(m);
      m.setVerticesData('eau', eaux, false, 4);
      m.setVerticesData('courant', sens, false, 3);
      m.material = eau.materiau;
      m.alphaIndex = 2;
      m.parent = racine;
      m.isPickable = false;
      return m;
    });
    const matiere = (nom: string, couleur: string, luit: boolean): StandardMaterial => {
      const mat = new StandardMaterial(nom, scene);
      mat.diffuseColor = Color3.FromHexString(couleur);
      mat.specularColor = Color3.Black();
      if (luit) mat.emissiveColor = Color3.FromHexString(couleur);
      mat.disableLighting = luit;
      return mat;
    };
    const n = VILLAGE.anneaux.lanternes;
    this.matrices = new Float32Array(16 * n);
    this.coques = CreateCylinder('lanternes-coque', { height: 0.12, diameterTop: 0.62, diameterBottom: 0.34, tessellation: 10 }, scene); // prettier-ignore
    this.coques.material = matiere('mat-lanterne-coque', '#8a5a34', false);
    this.flammes = CreateCylinder('balises-lanternes', { height: 0.34, diameterTop: 0.2, diameterBottom: 0.3, tessellation: 8 }, scene); // prettier-ignore
    this.flammes.bakeTransformIntoVertices(Matrix.Translation(0, 0.22, 0));
    this.flammes.material = matiere('mat-lanterne-flamme', '#ffbe6a', true);
    for (const m of [this.coques, this.flammes]) {
      m.parent = racine;
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      m.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
    }
  }

  mettreAJour(dt: number, visible: boolean): void {
    for (const m of [...this.disques, this.coques, this.flammes]) m.setEnabled(visible);
    if (!visible) return;
    this.t += dt;
    const v = this.village;
    const c = v.combe;
    const A = VILLAGE.anneaux;
    const long = c.longueurRiviere - 2 * A.bout_m;
    for (let i = 0; i < A.lanternes; i++) {
      // D'un anneau à l'autre, et de nouveau : la même lanterne repasse toujours.
      const u = A.bout_m + ((this.t * A.derive_ms + (i * long) / A.lanternes) % long);
      const [x, z] = c.pointRiviere(u);
      const [x2, z2] = c.pointRiviere(u + 0.5);
      const l = Math.hypot(x2 - x, z2 - z) || 1;
      const s = 1.1 * Math.sin(u * 0.11 + i * 2.1);
      const d = v.repere.dir(x - ((z2 - z) / l) * s, z + ((x2 - x) / l) * s);
      const p = scale(d, v.rayon + c.niveauEau(u) + 0.04 + 0.02 * Math.sin(this.t * 1.7 + i));
      const b = v.repere.base(x, z);
      const tangue = 0.06 * Math.sin(this.t * 1.3 + i * 1.7);
      const haut = normalize(add(b.n, scale(b.e1, tangue)));
      this.matrices.set(
        [b.e1.x, b.e1.y, b.e1.z, 0, haut.x, haut.y, haut.z, 0, b.e2.x, b.e2.y, b.e2.z, 0, p.x, p.y, p.z, 1], // prettier-ignore
        i * 16,
      );
    }
    this.coques.thinInstanceBufferUpdated('matrix');
    this.flammes.thinInstanceBufferUpdated('matrix');
  }
}
