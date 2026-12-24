import type { Scene } from '@babylonjs/core/scene';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Allure } from '../../jeu/corps';
import { poserBrasDroit } from '../../modeles/brasDroit';
import { BRAS_DROIT, type MatiereObjet, construireBrasDroit } from '../../modeles/portes';
import type { Quat } from '../../physics/quat';
import type { Vec3 } from '../../physics/vec3';
import { GROUPE_MAINS, batir } from './support';

/** Agrandi autour de l'œil : la même image, mais loin du plan de coupe proche. */
const ECHELLE = 2.4;

/** Bras droit du joueur à pied : épaule fixe, coude déduit, main menée par `CorpsJoueur`. */
export class BrasDroit {
  private readonly racine: TransformNode;
  private readonly n: Record<'bras' | 'avant' | 'main' | 'doigts' | 'bouts', TransformNode>;

  constructor(scene: Scene, parent: TransformNode, materiau: (m: MatiereObjet) => Material) {
    this.racine = new TransformNode('v-bras-droit', scene);
    this.racine.parent = parent;
    this.racine.scaling.setAll(ECHELLE);
    const m = construireBrasDroit();
    const noeud = (nom: keyof typeof m, p: TransformNode): TransformNode => {
      const t = new TransformNode(`v-bras-droit-${nom}`, scene);
      t.parent = p;
      t.rotationQuaternion = Quaternion.Identity();
      batir(scene, m[nom], `bras-droit-${nom}`, t, materiau, GROUPE_MAINS);
      return t;
    };
    const main = noeud('main', this.racine);
    const doigts = noeud('doigts', main);
    doigts.position.z = BRAS_DROIT.phalange1;
    const bouts = noeud('bouts', doigts);
    bouts.position.z = BRAS_DROIT.phalange2;
    this.n = { bras: noeud('bras', this.racine), avant: noeud('avant', this.racine), main, doigts, bouts }; // prettier-ignore
  }

  mettreAJour(visible: boolean, a: Allure): void {
    this.racine.setEnabled(visible);
    if (!visible) return;
    const p = poserBrasDroit(a.mainDroite, a.leve);
    const poser = (n: TransformNode, s: { p: Vec3; q: Quat }): void => {
      n.position.set(s.p.x, s.p.y, s.p.z);
      n.rotationQuaternion!.set(s.q.x, s.q.y, s.q.z, s.q.w);
    };
    poser(this.n.bras, p.bras);
    poser(this.n.avant, p.avant);
    poser(this.n.main, p.main);
    // Vers la paume (à gauche).
    Quaternion.RotationYawPitchRollToRef(-1.25 * a.poing, 0, 0, this.n.doigts.rotationQuaternion!);
    Quaternion.RotationYawPitchRollToRef(-1.35 * a.poing, 0, 0, this.n.bouts.rotationQuaternion!);
  }
}
