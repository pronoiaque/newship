import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { NAVETTE } from '../config/valeurs';
import type { Amarre } from '../monde/mondes/amarres';
import { type Boite, type Fuseau, HUBLOT, baie, verre } from '../monde/mondes/navette';
import type { Segment } from '../monde/mondes/structures';
import { type Vec3, add, scale, v3 } from '../physics/vec3';
import { dessinerOuvrages, tubes } from './structures';

/** Le fuseau de la Navette et ses quais (EVO-08), sur les mêmes mesures que le contact. */

const N = NAVETTE;
type RVB = [number, number, number];
const TEINTES: Record<Boite['teinte'], RVB> = {
  ivoire: [0.74, 0.72, 0.65],
  bois: [0.52, 0.38, 0.26],
  sombre: [0.27, 0.22, 0.2],
};

/** Une nappe de triangles, que l'on peut trancher le long d'une courbe. */
class Nappe {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  idx: number[] = [];

  sommet(p: Vec3, c: RVB): number {
    this.pos.push(p.x, p.y, p.z);
    this.col.push(...c, 1);
    return this.pos.length / 3 - 1;
  }

  grille(n: number, m: number, f: (i: number, j: number) => [Vec3, RVB]): this {
    const b = this.pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) this.sommet(...f(i, j));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = b + i * (m + 1) + j;
        this.idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1);
      }
    return this;
  }

  /** Ne garde que le côté où `g` est positif. */
  trancher(g: (p: Vec3) => number): this {
    const val = (i: number): number => g(v3(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2])); // prettier-ignore
    const v = Array.from({ length: this.pos.length / 3 }, (_, i) => val(i));
    const out: number[] = [];
    const couper = (a: number, b: number): number => {
      const t = v[a]! / (v[a]! - v[b]!);
      const i = this.pos.length / 3;
      for (let k = 0; k < 3; k++) this.pos.push(this.pos[a * 3 + k]! + (this.pos[b * 3 + k]! - this.pos[a * 3 + k]!) * t); // prettier-ignore
      for (let k = 0; k < 4; k++) this.col.push(this.col[a * 4 + k]!);
      return i;
    };
    for (let i = 0; i < this.idx.length; i += 3) {
      const t = [this.idx[i]!, this.idx[i + 1]!, this.idx[i + 2]!];
      const poly: number[] = [];
      for (let e = 0; e < 3; e++) {
        const [a, b] = [t[e]!, t[(e + 1) % 3]!];
        if (v[a]! >= 0) poly.push(a);
        if (v[a]! >= 0 !== v[b]! >= 0) poly.push(couper(a, b));
      }
      for (let e = 1; e + 1 < poly.length; e++) out.push(poly[0]!, poly[e]!, poly[e + 1]!);
    }
    this.idx = out;
    return this;
  }

  boite(b: Boite): this {
    const [x, y, z] = b.axes ?? [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)];
    const axes = [scale(x, b.h.x), scale(y, b.h.y), scale(z, b.h.z)];
    const t = TEINTES[b.teinte];
    for (let k = 0; k < 3; k++)
      for (const s of [-1, 1]) {
        const [u, w] = [axes[(k + 1) % 3]!, axes[(k + 2) % 3]!];
        const c = add(b.c, scale(axes[k]!, s));
        // De longues faces se découpent en dalles, d'une teinte à peine différente.
        const [nu, nw] = [u, w].map((a) => Math.max(1, Math.round(Math.hypot(a.x, a.y, a.z) / 1.2))) as [number, number]; // prettier-ignore
        for (let i = 0; i < nu; i++)
          for (let j = 0; j < nw; j++) {
            const e = 0.93 + 0.1 * (((i * 7 + j * 13 + k) % 5) / 4);
            const coin = (a: number, d: number): number =>
              this.sommet(
                add(c, add(scale(u, -1 + (2 * (i + a)) / nu), scale(w, -1 + (2 * (j + d)) / nw))),
                [t[0] * e, t[1] * e, t[2] * e],
              );
            const q = [coin(0, 0), coin(1, 0), coin(1, 1), coin(0, 1)];
            this.idx.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!);
          }
      }
    return this;
  }

  donnees(): VertexData {
    const v = new VertexData();
    const nor: number[] = [];
    VertexData.ComputeNormals(this.pos, this.idx, nor);
    v.positions = this.pos;
    v.normals = nor;
    v.colors = this.col;
    v.indices = this.idx;
    return v;
  }
}

function matiere(scene: Scene, nom: string, clarte: RVB): StandardMaterial {
  const m = new StandardMaterial(nom, scene);
  m.specularColor = new Color3(0.06, 0.06, 0.05);
  m.emissiveColor = new Color3(...clarte);
  m.backFaceCulling = false;
  m.twoSidedLighting = true;
  return m;
}

function poser(
  scene: Scene,
  nom: string,
  n: Nappe,
  m: StandardMaterial,
  parent: TransformNode,
): Mesh {
  // prettier-ignore
  const x = new Mesh(nom, scene);
  n.donnees().applyToMesh(x);
  x.material = m;
  x.parent = parent;
  x.isPickable = false;
  return x;
}

/** Abscisses serrées près de la porte et du hublot. */
const ZS = ((): number[] => {
  const out = [-1];
  const L = N.coque.z;
  for (const f of [0.995, 0.98, 0.95, 0.9]) out.push(-f);
  for (let z = -92; z < -8; z += 6) out.push(z / L);
  for (let z = -8; z <= 8; z += 0.5) out.push(z / L);
  for (let z = 14; z <= 92; z += 6) out.push(z / L);
  for (const f of [0.9, 0.95, 0.98, 0.995, 1]) out.push(f);
  return out;
})();
const TOURS = 144;

function peau(marge: number, teinte: (p: Vec3, i: number) => RVB): Nappe {
  const [a, b, c] = [N.coque.x - marge, N.coque.y - marge, N.coque.z - marge];
  return new Nappe().grille(ZS.length - 1, TOURS, (i, j) => {
    const z = ZS[i]!;
    const r = Math.sqrt(Math.max(0, 1 - z * z));
    const f = (j / TOURS) * 2 * Math.PI;
    const p = v3(a * r * Math.cos(f), b * r * Math.sin(f), c * z);
    return [p, teinte(p, i)];
  });
}

export class VueNavette {
  private readonly panneau: Mesh;

  constructor(scene: Scene, f: Fuseau, parent: TransformNode) {
    const coque = matiere(scene, 'mat-navette-coque', [0.1, 0.1, 0.09]);
    const dedans = matiere(scene, 'mat-navette-dedans', [0.6, 0.55, 0.48]);
    const trous = (p: Vec3): number => Math.min(baie(p), verre(p));
    // Dehors : ivoire usé, cerclé de fils sombres.
    poser(scene, 'navette-coque', peau(0, (p) => {
      const k = Math.abs(p.z % 14) < 1.2 ? 0.66 : 0.92 + 0.05 * Math.sin(p.z * 0.7 + p.y);
      return [0.85 * k, 0.83 * k, 0.76 * k];
    }).trancher(trous), coque, parent); // prettier-ignore
    // Dedans : des membrures de bois, une paroi claire.
    const sol = (z: number, y: number, e: number): number =>
      (N.coque.x - e) * Math.sqrt(Math.max(0, 1 - (y / (N.coque.y - e)) ** 2 - (z / (N.coque.z - e)) ** 2)); // prettier-ignore
    const int = peau(N.epaisseur_m, (p, i) => (i % 3 === 0 && Math.abs(p.z) > 8 ? [0.44, 0.33, 0.24] : [0.62, 0.57, 0.48])); // prettier-ignore
    poser(scene, 'balises-navette-paroi', int.trancher(trous).trancher((p) => p.y - N.sol_m + 0.05), dedans, parent); // prettier-ignore
    const bois = new Nappe();
    // Le plancher : des lattes en long.
    const lz = 104;
    bois.grille(104, 32, (i, j) => {
      const z = -lz + 2 * i;
      const x = -1 + j / 16;
      const k = 0.86 + 0.16 * (((j * 7) % 5) / 4);
      return [v3(x * sol(z, N.sol_m, N.epaisseur_m), N.sol_m, z), [0.5 * k, 0.38 * k, 0.27 * k]];
    });
    for (const z of N.cloisons_m) {
      for (const e of [-0.2, 0.2]) {
        const mur = new Nappe().grille(24, 40, (i, j) => {
          const y = N.sol_m + (N.coque.y - N.epaisseur_m - N.sol_m) * (i / 24) * 0.999;
          return [v3((-1 + j / 20) * sol(z, y, N.epaisseur_m), y, z + e), [0.58, 0.52, 0.43]];
        });
        mur.trancher((p) => Math.max(Math.abs(p.x) - 2.4, p.y - N.sol_m - 5));
        poser(scene, 'balises-navette-cloison', mur, dedans, parent);
      }
      for (const x of [-2.5, 2.5]) bois.boite({ c: v3(x, N.sol_m + 2.5, z), h: v3(0.12, 2.5, 0.32), teinte: 'bois' }); // prettier-ignore
      bois.boite({ c: v3(0, N.sol_m + 5.1, z), h: v3(2.62, 0.12, 0.32), teinte: 'bois' });
    }
    for (const b of f.boites) bois.boite(b);
    // Cadre de la porte.
    const { demi_m, haut_m } = N.porte;
    for (const z of [-demi_m - 0.12, demi_m + 0.12]) bois.boite({ c: v3(-N.coque.x + 1.35, N.sol_m + haut_m / 2, z), h: v3(1.3, haut_m / 2, 0.14), teinte: 'bois' }); // prettier-ignore
    bois.boite({ c: v3(-N.coque.x + 1.2, N.sol_m + haut_m + 0.14, 0), h: v3(1.3, 0.16, demi_m + 0.26), teinte: 'bois' }); // prettier-ignore
    poser(scene, 'balises-navette-bois', bois, dedans, parent);
    this.panneau = poser(scene, 'navette-porte', new Nappe().boite(f.panneau(0)), dedans, parent);
    // Le hublot en huit : un verre mince, cerclé d'un bourrelet de bois.
    const vitre = matiere(scene, 'mat-navette-verre', [0.1, 0.13, 0.16]);
    vitre.alpha = 0.08;
    vitre.specularColor = new Color3(0.5, 0.5, 0.5);
    poser(scene, 'balises-navette-verre', peau(0.5, () => [0.6, 0.75, 0.85]).trancher((p) => -verre(p) + 0.1), vitre, parent); // prettier-ignore
    const cercle: Segment[] = [];
    const bord = (z0: number, k: number): Vec3 => {
      const a = (k / 48) * 2 * Math.PI;
      const [y, z] = [HUBLOT.y + HUBLOT.r * Math.sin(a), z0 + HUBLOT.r * Math.cos(a)];
      return v3(sol(z, y, 0.5), y, z);
    };
    for (const z0 of HUBLOT.z) for (let k = 0; k < 48; k++) cercle.push({ a: bord(z0, k), b: bord(z0, k + 1), ra: 0.62, rb: 0.62, matiere: 'mat' }); // prettier-ignore
    const anneau = new Mesh('balises-navette-hublot', scene);
    tubes(cercle, v3()).applyToMesh(anneau);
    anneau.material = dedans;
    anneau.parent = parent;
    anneau.isPickable = false;
    for (const m of dessinerOuvrages(scene, f.meubles.ouvrages, parent))
      if (!m.name.startsWith('balises')) m.material = dedans;
  }

  mettreAJour(f: Fuseau, ouverture: number): void {
    this.panneau.position.z = f.panneau(ouverture).c.z - f.panneau(0).c.z;
  }
}

/** Un quai, sa rampe, ses piliers et ses lampes. */
export function dessinerQuai(scene: Scene, a: Amarre, parent: TransformNode): Mesh[] {
  const n = new Nappe();
  for (const b of a.dalles) n.boite(b);
  const pierre = matiere(scene, `mat-quai-${a.e.lieu}`, [0.3, 0.28, 0.27]);
  return [
    poser(scene, `quai-${a.e.lieu}`, n, pierre, parent),
    ...dessinerOuvrages(scene, a.poteaux.ouvrages, parent),
  ];
}
