import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { GROUPE_MAINS } from './support';

/**
 * Buée de la visière quand l'air manque : un voile qui gagne depuis les bords, au rythme du
 * souffle. Pas un texte ni une jauge : ce que voit quelqu'un qui étouffe. Le froid y pose du givre
 * et la chaleur un roussi, la brume de Soufflet y colle, toujours par les bords et sans jamais cacher le centre.
 */
const BUEE = Color3.FromHexString('#c9d6d8');
const GIVRE = Color3.FromHexString('#e6f2ff');
const ROUSSI = Color3.FromHexString('#8a4a22');
const BRUME = Color3.FromHexString('#7d8c66');

/** Ce que le dehors fait à la visière, de 0 à 1. */
export interface Climat {
  froid: number;
  chaud: number;
  pression: number;
}

export class Visiere {
  private readonly voile: Mesh;
  private readonly mat: StandardMaterial;
  private force = 0;

  constructor(scene: Scene, parent: TransformNode) {
    const NA = 48;
    const NR = 6;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    for (let r = 0; r <= NR; r++)
      for (let a = 0; a <= NA; a++) {
        const k = r / NR;
        const t = (a / NA) * 2 * Math.PI;
        // Ovale plus large que haut ; bord irrégulier.
        const R = 0.5 + 1.1 * k + 0.05 * Math.sin(t * 5) + 0.03 * Math.sin(t * 11 + 1);
        pos.push(Math.cos(t) * R * 0.3, Math.sin(t) * R * 0.2, 0.2);
        col.push(1, 1, 1, Math.min(1, k * k * 1.5));
        if (r < NR && a < NA) {
          const b = r * (NA + 1) + a;
          idx.push(b, b + 1, b + NA + 2, b, b + NA + 2, b + NA + 1);
        }
      }
    this.voile = new Mesh('v-verre-buee', scene);
    const v = new VertexData();
    v.positions = pos;
    v.colors = col;
    v.indices = idx;
    v.applyToMesh(this.voile);
    this.voile.hasVertexAlpha = true;
    this.mat = new StandardMaterial('mat-buee', scene);
    this.mat.disableLighting = true;
    this.mat.emissiveColor = BUEE.clone();
    this.mat.backFaceCulling = false;
    this.mat.disableDepthWrite = true;
    this.voile.material = this.mat;
    this.voile.parent = parent;
    this.voile.isPickable = false;
    this.voile.renderingGroupId = GROUPE_MAINS;
    this.voile.setEnabled(false);
  }

  /** `manque` ∈ [0, 1] : 0 à l'aise, 1 à bout de souffle. */
  mettreAJour(
    dt: number,
    manque: number,
    climat: Climat = { froid: 0, chaud: 0, pression: 0 },
  ): void {
    const bord = Math.max(0.42 * climat.froid, 0.36 * climat.chaud, 0.6 * climat.pression);
    const voulu = Math.max(manque, bord);
    this.force += (voulu - this.force) * Math.min(1, dt * 2);
    this.mat.emissiveColor.copyFrom(
      manque >= bord ? BUEE : climat.pression > 0 ? BRUME : climat.froid >= climat.chaud ? GIVRE : ROUSSI, // prettier-ignore
    );
    const actif = this.force > 0.01;
    this.voile.setEnabled(actif);
    if (!actif) return;
    // Le givre ne respire pas ; la buée, si.
    const souffle = manque >= bord ? Math.sin(performance.now() * (0.002 + 0.003 * this.force)) : 0;
    this.voile.visibility = Math.min(0.92, this.force * (0.75 + 0.2 * souffle));
    const s = 1.15 - 0.3 * this.force - 0.03 * souffle;
    this.voile.scaling.set(s, s, 1);
  }
}
