import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { DIAPASON } from '../config/valeurs';
import type { EtatChant } from '../monde/chant';
import type { Lueur, OuvragesDiapason } from '../monde/mondes/ouvragesDiapason';
import { type Vec3, add, scale } from '../physics/vec3';
import { tubes } from './structures';

/** Une couleur par figure : la même sur les fourches et sur le Pont. */
const TEINTES = ['#7fd6ff', '#c79bff', '#ffd27a', '#8dffb0', '#ff8f7a'].map((h) =>
  Color3.FromHexString(h),
);
const BLANC = Color3.FromHexString('#e8f4ff');

/** Éclat (0 à 1) d'une fourche : elle répond au Chant en cours et annonce le suivant. */
export function eclat(l: Lueur, e: EtatChant): number {
  return Math.max(l.repos ?? 0, reponse(l, e));
}

function reponse(l: Lueur, e: EtatChant): number {
  const F = DIAPASON.figures;
  if (l.figure === null) return e.actif ? 1 : 0.08 + 0.5 * e.frisson;
  if (e.actif) return e.figure === F[l.figure] ? 1 : 0.14;
  return e.suivante === F[l.figure] ? 0.3 + 0.35 * e.frisson : 0.14;
}

/** Ce qui s'allume avec le Chant sur Diapason : fourches, Orgues, tablier du Pont. */
export class VueLueursChant {
  private readonly parts: { l: Lueur; mesh: Mesh; mat: StandardMaterial; teinte: Color3 }[] = [];
  private readonly tablier: Mesh;
  private readonly prisme: StandardMaterial;

  constructor(scene: Scene, o: OuvragesDiapason, parent: TransformNode) {
    const matiere = (nom: string): StandardMaterial => {
      const m = new StandardMaterial(nom, scene);
      m.disableLighting = true;
      m.specularColor = Color3.Black();
      return m;
    };
    const poser = (nom: string, segs: Lueur['segments'], mat: StandardMaterial): Mesh => {
      const c = scale(segs.reduce((s, g) => add(s, g.a), { x: 0, y: 0, z: 0 } as Vec3), 1 / segs.length); // prettier-ignore
      const m = new Mesh(`balises-${nom}`, scene);
      const vd = tubes(segs, c);
      vd.colors = null;
      vd.applyToMesh(m);
      m.position.set(c.x, c.y, c.z);
      m.material = mat;
      m.parent = parent;
      m.isPickable = false;
      return m;
    };
    for (const l of o.lueurs) {
      const nom = `chant-${this.parts.length}`;
      const mat = matiere(`mat-${nom}`);
      this.parts.push({
        l,
        mat,
        mesh: poser(nom, l.segments, mat),
        teinte: l.figure === null ? BLANC : TEINTES[l.figure]!,
      });
    }
    this.prisme = matiere('mat-pont-prismes');
    this.prisme.alpha = 0.5;
    this.tablier = poser('pont-prismes', o.pont.ouvrages[0]!.segments, this.prisme);
  }

  mettreAJour(e: EtatChant, reste: number, porte: boolean, t: number, visible: boolean): void {
    for (const p of this.parts) {
      p.mesh.setEnabled(visible);
      const k = eclat(p.l, e) * (e.actif ? 0.9 + 0.1 * Math.sin(t * 40) : 1);
      p.teinte.scaleToRef(k, p.mat.emissiveColor);
    }
    // Le Pont : plein pendant son Chant ; juste avant, une trace qui ne porte pas encore.
    const annonce = !porte && e.suivante === DIAPASON.figures[DIAPASON.ouvrages.pontFigure] ? e.frisson : 0; // prettier-ignore
    const force = porte ? 1 : annonce * 0.3;
    this.tablier.setEnabled(visible && force > 0.01);
    // Les dernières secondes, il clignote : il faut avoir fini de courir.
    const fin = DIAPASON.ouvrages.pontAlerte_s;
    const vacille = porte && reste < fin ? 0.55 + 0.45 * Math.cos((fin - reste) ** 2 * 5) : 1;
    this.prisme.alpha = porte ? 0.82 * vacille : force;
    TEINTES[DIAPASON.ouvrages.pontFigure]!.scaleToRef(porte ? 1 : 0.6, this.prisme.emissiveColor);
  }
}
