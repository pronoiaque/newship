import type { Scene } from '@babylonjs/core/scene';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import palette from '../../content/palette-claie.json';
import { GESTES, SCENES } from '../config/valeurs';
import { type Vec3, add, distance, scale, sub, v3 } from '../physics/vec3';
import { qRegard } from '../physics/quat';
import { type Repere, compose } from '../pnj/gestes/squelette';
import type { Journees } from '../pnj/journee';
import { AXE_PERCHE, PERCHE_AU_SOL, PERCHE_TENUE, type ScenePrete, lever_s } from '../pnj/scenes';

/** Un porteur à l'écran : sa place, et l'anneau qu'il tient (repère du corps). */
interface Porteur {
  h: { echelle: number };
  p: Vec3;
  avant: Vec3;
  haut: Vec3;
  objet: Repere | null;
}

interface Perche {
  s: ScenePrete;
  mesh: Mesh;
  /** Où elle attend, puis où elle reste : un point par porteur. */
  depart: [Vec3, Vec3];
  arrivee: [Vec3, Vec3];
}

/** La perche ne s'allonge pas : dans un virage, elle dépasse un peu plus. */
const LONGUEUR = SCENES.ecartPorteurs_m + 2 * SCENES.depassePerche_m;
const IDENTITE = { x: 0, y: 0, z: 0, w: 1 };

/** Les perches portées à deux (EVO-18c) : tendues d'une main à l'autre, sinon couchées au sol. */
export class VuePerches {
  private readonly perches: Perche[];

  constructor(
    scene: Scene,
    journees: Journees,
    private readonly racine: () => TransformNode | null,
  ) {
    const c = Color3.FromHexString(palette.couleurs.osier_clair);
    const couleur = new Color4(c.r, c.g, c.b, 1);
    this.perches = journees.scenes.liste
      .filter((s) => s.duo)
      .map((s) => {
        const auSol = (t: number): [Vec3, Vec3] => {
          const l = s.duo!.porteurs.map((id) => {
            const h = journees.habitants.find((x) => x.id === id)!;
            const local = scale(add(PERCHE_AU_SOL, AXE_PERCHE), h.echelle);
            return compose(journees.repere(h, t), { p: local, q: IDENTITE }).p;
          });
          return [l[0]!, l[1]!];
        };
        const mesh = CreateCylinder(
          `geste-perche-${s.id}`,
          { height: 1, diameterTop: 0.042, diameterBottom: 0.056, tessellation: 7, faceColors: [couleur, couleur, couleur] },
          scene,
        ); // prettier-ignore
        // Le matériau des objets tenus : aucun de plus.
        mesh.material = scene.getMaterialByName('gestes-objets');
        mesh.isPickable = false;
        mesh.rotationQuaternion = Quaternion.Identity();
        mesh.setEnabled(false);
        return { s, mesh, depart: auSol(s.duo!.de - 0.01), arrivee: auSol(s.duo!.a + 0.01) };
      });
  }

  mettreAJour(
    camera: { corps: string; p: Vec3 },
    heure: (id: string) => number,
    porteur: (id: string) => Porteur | null,
  ): void {
    const racine = this.racine();
    for (const { s, mesh, depart, arrivee } of this.perches) {
      const d = s.duo!;
      const [a, b] = d.porteurs.map((id, i): Vec3 => {
        const t = heure(id);
        const g = porteur(id);
        const enMain = !!g && t > d.de - lever_s && t < d.a + lever_s;
        if (g && enMain && (g.objet || (t > d.de && t < d.a))) {
          const tenue = g.objet ?? { p: PERCHE_TENUE, q: IDENTITE };
          const local = compose(tenue, { p: AXE_PERCHE, q: IDENTITE }).p;
          const corps = { p: g.p, q: qRegard(g.avant, g.haut) };
          return compose(corps, { p: scale(local, g.h.echelle), q: IDENTITE }).p;
        }
        return (t < (d.de + d.a) / 2 ? depart : arrivee)[i]!;
      }) as [Vec3, Vec3];
      mesh.setEnabled(!!racine && camera.corps === 'osier' && distance(a, camera.p) < GESTES.objetVisible_m); // prettier-ignore
      if (!mesh.isEnabled(false)) continue;
      const l = distance(a, b);
      const axe = l > 0.01 ? scale(sub(a, b), 1 / l) : v3(0, 1, 0);
      const m = scale(add(a, b), 0.5);
      const q = qRegard(Math.abs(axe.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), axe);
      mesh.parent = racine;
      mesh.position.set(m.x, m.y, m.z);
      mesh.rotationQuaternion!.set(q.x, q.y, q.z, q.w);
      mesh.scaling.y = LONGUEUR;
    }
  }

  dispose(): void {
    for (const p of this.perches) p.mesh.dispose();
  }
}
