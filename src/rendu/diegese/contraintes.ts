import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { GROUPE_MAINS } from './support';

/** Crans de la pression : un craquement et de nouvelles lignes à chacun. */
export const CRANS = [0.08, 0.25, 0.42, 0.58, 0.72, 0.86] as const;

/** Nombre de crans atteints pour une pression de 0 à 1. */
export const cransAtteints = (pression: number): number =>
  CRANS.filter((c) => pression >= c).length;

/**
 * La visière sous pression : des lignes de contrainte naissent aux bords et gagnent vers le centre,
 * cran par cran. À l'air libre elles se referment, comme le verre qui se détend.
 */
export class Contraintes {
  private readonly etapes: Mesh[];
  private crans = 0;

  constructor(scene: Scene, parent: TransformNode) {
    const mat = new StandardMaterial('mat-contraintes', scene);
    mat.disableLighting = true;
    mat.emissiveColor = new Color3(0.86, 0.95, 0.88);
    mat.alpha = 0.75;
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    let graine = 11;
    const alea = (): number => (graine = (graine * 16807) % 2147483647) / 2147483647;
    // Cinq points d'appui au bord ; à chaque cran, chaque pointe avance et se divise parfois.
    let pointes = [0.35, 1.5, 2.7, 3.9, 5.3].map((a) => ({
      x: Math.cos(a) * 0.23,
      y: Math.sin(a) * 0.165,
      cap: a + Math.PI + (alea() - 0.5) * 0.9,
    }));
    this.etapes = CRANS.map((_, cran) => {
      const pos: number[] = [];
      const idx: number[] = [];
      const suivantes: typeof pointes = [];
      for (const p of pointes) {
        const branches = cran > 0 && alea() < 0.45 ? [-0.5, 0.45] : [0];
        for (const b of branches) {
          let { x, y } = p;
          let cap = p.cap + b;
          for (let k = 0; k < 3; k++) {
            cap += (alea() - 0.5) * 0.8;
            const l = 0.009 + 0.006 * alea();
            const [x2, y2] = [x + Math.cos(cap) * l, y + Math.sin(cap) * l];
            const e = 0.00042 * (1 - 0.09 * (cran + k / 3));
            const [nx, ny] = [-Math.sin(cap) * e, Math.cos(cap) * e];
            const i = pos.length / 3;
            pos.push(x + nx, y + ny, 0.199, x - nx, y - ny, 0.199);
            pos.push(x2 - nx, y2 - ny, 0.199, x2 + nx, y2 + ny, 0.199);
            idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
            [x, y] = [x2, y2];
          }
          suivantes.push({ x, y, cap });
        }
      }
      pointes = suivantes;
      const m = new Mesh(`v-verre-contraintes-${cran}`, scene, parent);
      const vd = new VertexData();
      vd.positions = pos;
      vd.indices = idx;
      vd.applyToMesh(m);
      m.material = mat;
      m.isPickable = false;
      m.renderingGroupId = GROUPE_MAINS;
      m.setEnabled(false);
      return m;
    });
  }

  /** `pression` de 0 à 1 ; rend vrai quand le verre vient de craquer. */
  mettreAJour(pression: number): boolean {
    const n = cransAtteints(pression);
    const craque = n > this.crans;
    if (n !== this.crans) this.etapes.forEach((m, i) => m.setEnabled(i < n));
    this.crans = n;
    return craque;
  }
}
