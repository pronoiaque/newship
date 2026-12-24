import type { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { SurfaceEau } from '../monde/village/surfaceEau';
import type { Village } from '../monde/village/village';
import { type Vec3, normalize, scale, sub } from '../physics/vec3';
import { PluginEau } from './materiaux/eau';

/**
 * L'eau de Claie (EVO-06 S2, venue de S1) : la rivière lente est un ruban posé sur la spline du
 * plan (`riviere.points`, lissée par la combe), au niveau d'eau calculé par la combe (jamais plus
 * haut que l'amont). Chaque sommet connaît la vraie profondeur : la berge se dessine d'elle-même.
 * Vagues, écume et transparence : `src/rendu/materiaux/eau.ts`.
 */
export class Eau {
  readonly mesh: Mesh;
  readonly greffon: PluginEau;
  readonly materiau: StandardMaterial;

  constructor(
    scene: Scene,
    racine: TransformNode,
    village: Village,
    surface: SurfaceEau,
    /** Hauteur du sol, lit compris. */
    sol: (d: Vec3) => number,
  ) {
    const c = village.combe;
    const L = c.longueurRiviere;
    const demi = surface.bord;
    const N = Math.ceil(L);
    const pos: number[] = [];
    /** Par sommet : le long du courant (m), en travers (m), chute 0 à 1, profondeur (m). */
    const eaux: number[] = [];
    const sens: number[] = [];
    const ind: number[] = [];
    const [gx, gz] = village.plan.riviere.gue;
    const TRAVERS = 12;
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * L;
      const [x, z] = c.pointRiviere(u);
      const [x2, z2] = c.pointRiviere(Math.min(L, u + 0.5));
      const [x0, z0] = c.pointRiviere(Math.max(0, u - 0.5));
      const niveau = c.niveauEau(u);
      const chute = Math.min(1, Math.abs(c.niveauEau(Math.min(L, u + 2)) - niveau) / 0.6);
      const gue = Math.max(0, 1 - Math.hypot(x - gx, z - gz) / 6);
      const da = village.repere.dir(x0, z0);
      const db = village.repere.dir(x2, z2);
      const courant = normalize(sub(db, da));
      for (let k = 0; k <= TRAVERS; k++) {
        const s = ((k / TRAVERS) * 2 - 1) * demi;
        const [px, pz] = surface.point(u, s);
        const d = village.repere.dir(px, pz);
        const h = surface.niveau(u, s);
        const p = scale(d, village.rayon + h);
        pos.push(p.x, p.y, p.z);
        // Le coin qui déborde sur le tronçon voisin ne se voit pas : profondeur négative.
        const fond = surface.deborde(px, pz, s) ? -1 : h - sol(d);
        eaux.push(u, s, Math.max(chute, gue * 0.6), fond);
        sens.push(courant.x, courant.y, courant.z);
      }
      if (i < N)
        for (let k = 0; k < TRAVERS; k++) {
          const a = i * (TRAVERS + 1) + k;
          const b = a + TRAVERS + 1;
          ind.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    const m = new Mesh('eau-riviere', scene);
    const vd = new VertexData();
    vd.positions = pos;
    vd.indices = ind;
    const nrm: number[] = [];
    VertexData.ComputeNormals(pos, ind, nrm);
    // Normales orientées vers le haut (le sens de la bande dépend du sens de la rivière).
    for (let i = 0; i < nrm.length; i += 3) {
      const up = normalize({ x: pos[i]!, y: pos[i + 1]!, z: pos[i + 2]! });
      if (nrm[i]! * up.x + nrm[i + 1]! * up.y + nrm[i + 2]! * up.z < 0) {
        nrm[i] = -nrm[i]!;
        nrm[i + 1] = -nrm[i + 1]!;
        nrm[i + 2] = -nrm[i + 2]!;
      }
    }
    vd.normals = nrm;
    vd.applyToMesh(m);
    m.setVerticesData('eau', eaux, false, 4);
    m.setVerticesData('courant', sens, false, 3);
    const mat = new StandardMaterial('eau-riviere', scene);
    mat.specularColor = new Color3(0.7, 0.72, 0.7);
    mat.specularPower = 140;
    // Moins que 1 : Babylon la dessine avec les matières transparentes. Le greffon fixe la vraie.
    mat.alpha = 0.99;
    mat.backFaceCulling = false;
    this.greffon = new PluginEau(mat);
    this.materiau = mat;
    m.material = mat;
    // Après le lit de gravier.
    m.alphaIndex = 1;
    m.parent = racine;
    m.isPickable = false;
    m.receiveShadows = true;
    this.mesh = m;
  }

  /** Le courant avance. */
  animer(dt: number): void {
    this.greffon.temps += dt;
  }
}
