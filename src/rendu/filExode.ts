import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { ancresFil } from '../jeu/voyageFil';
import type { Monde } from '../monde/monde';
import { qEntre } from '../physics/quat';
import { type Vec3, add, dot, length, scale, sub, v3 } from '../physics/vec3';

/** Vu d'aussi loin (m) ; au-delà, plus fin qu'un pixel. */
const VUE_M = 6000;

/**
 * Le fil de la Carène à la Dérive (EVO-13) : tendu là où `VoyageFil` fait glisser. Son pied reste face
 * à la Dérive : c'est la coque qui tourne dessous, sur son rail.
 */
export class FilExode {
  private readonly fil: Mesh;

  constructor(scene: Scene) {
    const mat = new StandardMaterial('mat-fil-exode', scene);
    mat.disableLighting = true;
    mat.emissiveColor = new Color3(0.86, 0.74, 0.5);
    this.fil = CreateCylinder('halo-fil-exode', { height: 1, diameter: 2, tessellation: 8, cap: 0 }, scene); // prettier-ignore
    this.fil.material = mat;
    this.fil.isPickable = false;
    this.fil.rotationQuaternion = Quaternion.Identity();
  }

  mettreAJour(monde: Monde, cam: Vec3, t: number): void {
    const pres = length(sub(monde.rails.position('derive', t), cam)) < VUE_M;
    this.fil.setEnabled(pres);
    if (!pres) return;
    const { departMonde, arriveeMonde } = ancresFil(monde, 'carene', 'derive', t);
    const a = sub(departMonde, cam);
    const ab = sub(arriveeMonde, departMonde);
    const l = length(ab);
    const d = scale(ab, 1 / l);
    // Une corde de près, un trait encore visible de loin.
    const u = Math.min(l, Math.max(0, -dot(a, d)));
    const ecart = length(add(a, scale(d, u)));
    const r = Math.min(0.7, 0.09 + ecart * 0.0016);
    const m = add(a, scale(d, l / 2));
    const q = qEntre(v3(0, 1, 0), d);
    this.fil.position.set(m.x, m.y, m.z);
    this.fil.scaling.set(r, l, r);
    this.fil.rotationQuaternion!.set(q.x, q.y, q.z, q.w);
  }
}
