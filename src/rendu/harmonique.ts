import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { HARMONIQUE } from '../config/valeurs';
import type { Grain, Harmonique } from '../monde/mondes/harmonique';
import { type CleCellule, celluleDe, cellulesAutour } from '../monde/vegetation';
import { type Vec3, add, cross, length, normalize, scale, sub, v3 } from '../physics/vec3';

const P = HARMONIQUE.poussiere;

/** Harmonique (EVO-08) : la poussière suspendue autour de l'œil, et les dalles de l'Écho. */
export class VueHarmonique {
  private readonly poussiere: Mesh;
  private readonly dalles: Mesh;
  private readonly cache = new Map<string, Grain[]>();
  private grains: Grain[] = [];
  private mats = new Float32Array(0);
  private cle = '';
  private origine: Vec3 = v3();
  private avant: { p: Vec3; t: number } | null = null;
  private v: Vec3 = v3();

  constructor(
    scene: Scene,
    private readonly h: Harmonique,
    parent: TransformNode,
  ) {
    const poser = (nom: string, v: VertexData, teinte: Color3): Mesh => {
      const m = new Mesh(`balises-${nom}`, scene);
      v.applyToMesh(m);
      const mat = new StandardMaterial(`mat-${nom}`, scene);
      mat.specularColor = Color3.Black();
      mat.disableLighting = true;
      mat.emissiveColor = teinte;
      mat.backFaceCulling = false;
      m.material = mat;
      m.parent = parent;
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      return m;
    };
    this.poussiere = poser('poussiere', eclat(), new Color3(0.8, 0.82, 0.98));
    // Les dalles : un seul maillage, dont on n'écrit que les couleurs.
    this.dalles = poser('echo', this.rosace(), Color3.White());
  }

  private rosace(): VertexData {
    const [pos, col, idx]: number[][] = [[], [], []];
    for (const d of this.h.dalles) {
      const n = normalize(d.p);
      const x = normalize(cross(Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), n));
      const z = cross(n, x);
      const b = pos!.length / 3;
      for (const [r, y] of [
        [HARMONIQUE.echo.dalle_m, 0.05],
        [HARMONIQUE.echo.dalle_m + 0.12, -0.2],
      ] as const)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 2 * Math.PI;
          const p = add(scale(n, length(d.p) + y), add(scale(x, r * Math.cos(a)), scale(z, r * Math.sin(a)))); // prettier-ignore
          pos!.push(p.x, p.y, p.z);
          col!.push(0, 0, 0, 1);
        }
      for (let i = 1; i < 5; i++) idx!.push(b, b + i, b + i + 1);
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        idx!.push(b + i, b + 6 + i, b + j, b + j, b + 6 + i, b + 6 + j);
      }
    }
    const v = new VertexData();
    v.positions = pos!;
    v.colors = col!;
    v.indices = idx!;
    return v;
  }

  mettreAJour(cam: Vec3, t: number): void {
    const pres = this.h.pres(cam);
    this.poussiere.setEnabled(pres);
    this.dalles.setEnabled(pres);
    if (!pres) return;
    this.eclairer(cam, t);
    this.remplir(cam);
    const m = this.mats;
    const o = this.origine;
    this.grains.forEach((g, i) => {
      const r = g.sol + this.h.hauteur(g.y0, t, g.phase);
      m[i * 16 + 12] = g.d.x * r - o.x;
      m[i * 16 + 13] = g.d.y * r - o.y;
      m[i * 16 + 14] = g.d.z * r - o.z;
    });
    this.poussiere.thinInstanceBufferUpdated('matrix');
  }

  /** Grains des cellules voisines : on ne les refait qu'en changeant de cellule. */
  private remplir(cam: Vec3): void {
    const R = this.h.e.rayon;
    const dir = normalize(cam);
    const nom = (c: CleCellule): string => `${c.face}/${c.i}/${c.j}`;
    const cle = nom(celluleDe(dir, R, P.cellule_m));
    if (cle === this.cle) return;
    this.cle = cle;
    const voulues = cellulesAutour(dir, R, P.vue_m, P.cellule_m);
    this.grains = voulues.flatMap((c) => {
      const k = nom(c);
      const deja = this.cache.get(k) ?? this.h.grains(c);
      this.cache.set(k, deja);
      return deja;
    });
    if (this.cache.size > 600) this.cache.clear();
    this.origine = scale(dir, R);
    this.poussiere.position.set(this.origine.x, this.origine.y, this.origine.z);
    this.mats = new Float32Array(this.grains.length * 16);
    this.grains.forEach((g, i) => {
      const [c, s, e] = [Math.cos(g.phase), Math.sin(g.phase), g.taille];
      this.mats.set([c * e, s * e, 0, 0, -s * e, c * e, 0, 0, 0, 0, e, 0, 0, 0, 0, 1], i * 16);
    });
    this.poussiere.thinInstanceSetBuffer('matrix', this.mats, 16, false);
  }

  private eclairer(cam: Vec3, t: number): void {
    const n = normalize(cam);
    const pied = scale(n, this.h.e.rayon + this.h.h3);
    const dt = this.avant ? t - this.avant.t : 0;
    if (dt > 0 && dt < 0.5) {
      const brute = scale(sub(pied, this.avant!.p), 1 / dt);
      const k = Math.min(1, dt * 8);
      this.v = add(scale(this.v, 1 - k), scale(brute, k));
    } else if (dt) this.v = v3();
    this.avant = { p: pied, t };
    const col = new Float32Array(this.h.dalles.length * 48);
    this.h.dalles.forEach((d, i) => {
      const k = this.h.echo(d, t, pied, this.v);
      for (let j = 0; j < 12; j++)
        col.set([0.24 + 0.76 * k, 0.24 + 0.6 * k, 0.38 + 0.2 * k, 1], (i * 12 + j) * 4);
    });
    if (this.dalles.isVerticesDataPresent('color')) this.dalles.setVerticesData('color', col, true);
  }
}

/** Un éclat de graphite : deux pyramides aplaties. */
function eclat(): VertexData {
  const v = new VertexData();
  v.positions = [1, 0, 0, 0, 0, 0.7, -1, 0, 0.1, 0, 0, -0.8, 0, 0.45, 0, 0, -0.45, 0];
  v.indices = [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4, 1, 0, 5, 2, 1, 5, 3, 2, 5, 0, 3, 5];
  return v;
}
