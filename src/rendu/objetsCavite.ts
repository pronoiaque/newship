import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MODELES, type ObjetsCavite } from '../monde/mondes/objetsCavite';
import { v3 } from '../physics/vec3';
import { tubes } from './structures';

/** Objets de la face interne : un dessin par modèle, un second pour ce qui luit. */
export class VueObjetsCavite {
  private meshes: Mesh[] | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly objets: ObjetsCavite,
    private readonly parent: TransformNode,
  ) {}

  mettreAJour(visible: boolean): void {
    if (visible) this.meshes ??= this.fabriquer();
    for (const m of this.meshes ?? []) m.setEnabled(visible);
  }

  private fabriquer(): Mesh[] {
    const mat = (nom: string, lueur: boolean): StandardMaterial => {
      const m = new StandardMaterial(nom, this.scene);
      m.specularColor = Color3.Black();
      m.disableLighting = lueur;
      m.emissiveColor = lueur ? Color3.White() : new Color3(0.3, 0.28, 0.4);
      m.backFaceCulling = false;
      return m;
    };
    const mats = [mat('mat-cavite-objets', false), mat('mat-cavite-lueurs', true)] as const;
    return MODELES.flatMap((modele, k) => {
      const siens = this.objets.objets.filter((o) => o.modele === k);
      const inst = new Float32Array(siens.length * 16);
      siens.forEach(({ x, y, z, p, echelle: e }, i) =>
        inst.set([x.x * e, x.y * e, x.z * e, 0, y.x * e, y.y * e, y.z * e, 0, z.x * e, z.y * e, z.z * e, 0, p.x, p.y, p.z, 1], i * 16)); // prettier-ignore
      return [false, true].flatMap((lueur) => {
        const segs = modele.segments.filter((g) => (g.matiere === 'lueur') === lueur);
        if (!segs.length || !siens.length) return [];
        const m = new Mesh(`balises-cavite-${modele.nom}${lueur ? '-lueur' : ''}`, this.scene);
        tubes(segs, v3()).applyToMesh(m);
        m.material = mats[lueur ? 1 : 0];
        m.parent = this.parent;
        m.isPickable = false;
        m.alwaysSelectAsActiveMesh = true;
        m.thinInstanceSetBuffer('matrix', inst, 16, true);
        return [m];
      });
    });
  }
}
