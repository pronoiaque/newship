import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Epave } from '../monde/mondes/carene';
import { type Vec3, length, sub } from '../physics/vec3';
import { maillerBoites, parTranches } from './boites';
import { PluginBoisNoir } from './materiaux/boisNoir';
import { LAMPES_MAX, PluginLampes } from './materiaux/lampes';

/** Tranche de meubles dessinée d'un bloc (m), et portée où on les montre. */
const TRANCHE_M = 40;
const VUE_M = 150;
/** Le bois noir boit la lumière : les outres y brûlent plus fort que les lampes du Reflux. */
const FORCE = 1.6;

/** Meubles cloués et outres lumineuses de la Carène (EVO-13). Le bois lui-même est dessiné par blocs. */
export class VueCarene {
  private readonly lots: { m: Mesh; p: Vec3 }[] = [];

  constructor(
    scene: Scene,
    private readonly epave: Epave,
    private readonly racine: TransformNode,
    /** Partagées avec le matériau de la coque. */
    private readonly lampes: Float32Array,
  ) {
    const mat = new StandardMaterial('mat-carene-meubles', scene);
    mat.specularColor = Color3.Black();
    new PluginBoisNoir(mat, true);
    new PluginLampes(mat, lampes);
    const jour = (p: Vec3): number => epave.jour(p);
    for (const [r, l] of parTranches(epave.meubles.liste, (b) => Math.floor(b.p.z / TRANCHE_M))) {
      const m = maillerBoites(`carene-meubles-${r}`, l, scene, racine, mat, jour);
      this.lots.push({ m, p: { x: m.position.x, y: m.position.y, z: m.position.z } });
    }
  }

  mettreAJour(cam: Vec3): void {
    for (const { m, p } of this.lots) m.setEnabled(length(sub(p, cam)) < VUE_M);
    // Les outres les plus proches éclairent ; au-delà de leur portée, on ne les verrait pas s'allumer.
    const pres = this.epave.outres
      .map((p) => ({ p, d: length(sub(p, cam)) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, LAMPES_MAX);
    const w = this.racine.getWorldMatrix().m;
    this.lampes.fill(0);
    pres.forEach(({ p }, i) => {
      for (let k = 0; k < 3; k++)
        this.lampes[i * 4 + k] = p.x * w[k]! + p.y * w[4 + k]! + p.z * w[8 + k]! + w[12 + k]!;
      this.lampes[i * 4 + 3] = FORCE;
    });
  }
}
