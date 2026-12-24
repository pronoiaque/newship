import type { Scene } from '@babylonjs/core/scene';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';
import { Modele } from '../../modeles/maillage';
import type { MatiereObjet, Surface } from '../../modeles/portes';
import { v3 } from '../../physics/vec3';
import { ARDOISE_PX, type TexteLecon, dessinerArdoise } from '../../ui/ardoiseEcole';
import type { Champ } from './ruban';
import { GROUPE_MAINS, Toile, batir } from './support';

const L = 0.39;
const H = (L * ARDOISE_PX.h) / ARDOISE_PX.l;
const Z = 0.72;

/** Ardoise de leçon, tenue à la ceinture en bas à droite du regard (apprentissage seulement). */
export class Ardoise {
  private readonly racine: TransformNode;
  private readonly toile: Toile;
  /** 1 : une leçon vient d'arriver, l'ardoise se hausse un instant. */
  private salut = 1;
  private titre = '';

  constructor(scene: Scene, parent: TransformNode, materiau: (m: MatiereObjet) => Material) {
    this.racine = new TransformNode('v-ardoise', scene);
    this.racine.parent = parent;
    this.racine.rotationQuaternion = Quaternion.Identity();
    this.toile = new Toile(scene, 'ardoise', ARDOISE_PX.l, ARDOISE_PX.h);
    // La craie luit un peu : elle se lit aussi la nuit, face au vide.
    this.toile.mat.emissiveColor.set(0.6, 0.6, 0.6);
    const f = new Modele<Surface>();
    f.nappe('dessin', 1, 1, (u, v) => v3((u - 0.5) * L, (v - 0.5) * H, 0), {
      envers: true,
      uv: (u, v) => [u, v],
    });
    batir(scene, f, 'ardoise', this.racine, () => this.toile.mat, GROUPE_MAINS);
    const b = new Modele<MatiereObjet>();
    const [x, y] = [L / 2 + 0.006, H / 2 + 0.006];
    b.tube('osier_fonce', [v3(-x, -y, 0), v3(x, -y, 0)], 0.008, 7);
    b.tube('osier_fonce', [v3(-x, y, 0), v3(x, y, 0)], 0.008, 7);
    b.tube('osier_fonce', [v3(-x, -y - 0.01, 0), v3(-x, y + 0.01, 0)], 0.008, 7);
    b.tube('osier_fonce', [v3(x, -y - 0.01, 0), v3(x, y + 0.01, 0)], 0.008, 7);
    b.tube('tissu_rouge', [v3(-x, y, 0), v3(-x * 0.4, y + 0.02, 0.02), v3(x * 0.4, y + 0.02, 0.02), v3(x, y, 0)], 0.003, 5); // prettier-ignore
    batir(scene, b, 'ardoise-cadre', this.racine, materiau, GROUPE_MAINS);
  }

  mettreAJour(dt: number, t: TexteLecon | null, champ: Champ, echelle: number): void {
    this.racine.setEnabled(!!t);
    if (!t) return;
    if (t.titre !== this.titre) this.salut = 1;
    this.titre = t.titre;
    this.salut = Math.max(0, this.salut - dt / 2.5);
    const s = Math.sin(Math.min(1, this.salut * 1.4) * Math.PI) * 0.05;
    // Écran étroit : plus petite et toujours dans le coin.
    const k = Math.min(1, (champ.h * Z * 0.95) / L);
    this.racine.scaling.setAll(k);
    this.racine.position.set(
      champ.h * Z - (L / 2 + 0.025) * k,
      -champ.v * Z + (H / 2 + 0.03) * k + s,
      Z,
    );
    Quaternion.RotationYawPitchRollToRef(0.1, 0.06, -0.02, this.racine.rotationQuaternion!);
    const cran = { ...t, part: Math.round(t.part * 10), aiguille: t.aiguille === null ? null : Math.round(t.aiguille * 12) }; // prettier-ignore
    this.toile.peindre(`${JSON.stringify(cran)}|${echelle}`, (ctx) =>
      dessinerArdoise(ctx, t, echelle),
    );
  }
}
