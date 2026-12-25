/**
 * Les zones de Remous à l'écran (EVO-10) : une instance par pièce, un dessin par zone et par matière.
 * Rien n'est retenu d'une image à l'autre : tout se lit dans `poseEn`. Logique : `monde/mondes/remous.ts`.
 */
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { type Piece, poseEn } from '../monde/mobiles';
import type { OuvragesRemous, Zone } from '../monde/mondes/remous';
import { type Vec3, sub } from '../physics/vec3';
import { NUIT, TEINTES, bloc, ecrire } from './reflux';

interface Lot {
  mesh: Mesh;
  pieces: Piece[];
  centre: Vec3;
  tampon: Float32Array;
}

export class VueRemous {
  private readonly lots: Lot[] = [];
  private avant = NaN;

  constructor(scene: Scene, o: OuvragesRemous, parent: TransformNode) {
    const groupes = new Map<string, Piece[]>();
    for (const x of o.mobiles.pieces) {
      const c = `${x.site}-${x.matiere}`;
      groupes.set(c, [...(groupes.get(c) ?? []), x]);
    }
    for (const [nom, pieces] of groupes) {
      const { site, matiere } = pieces[0]!;
      const centre = o.sites[site as Zone].pt(0, 0);
      const mat = new StandardMaterial(`mat-remous-${nom}`, scene);
      mat.specularColor = Color3.Black();
      // La lune est souvent dans l'ombre : la craie y garde un peu de clarté.
      mat.emissiveColor = NUIT.scale(0.6);
      const mesh = new Mesh(`remous-${nom}`, scene);
      bloc(Color3.FromHexString(TEINTES[matiere]), false).applyToMesh(mesh);
      mesh.material = mat;
      mesh.parent = parent;
      mesh.position.set(centre.x, centre.y, centre.z);
      mesh.isPickable = false;
      const tampon = new Float32Array(pieces.length * 16);
      mesh.thinInstanceSetBuffer('matrix', tampon, 16, false);
      mesh.setBoundingInfo(new BoundingInfo(new Vector3(-18, -18, -18), new Vector3(18, 18, 18)));
      this.lots.push({ mesh, pieces, centre, tampon });
    }
  }

  mettreAJour(t: number, visible: boolean): void {
    for (const l of this.lots) l.mesh.setEnabled(visible);
    if (!visible || t === this.avant) return;
    for (const l of this.lots) {
      l.pieces.forEach((x, i) => {
        const { p, q } = poseEn(x, t);
        ecrire(l.tampon, i, x.demi, q, sub(p, l.centre));
      });
      l.mesh.thinInstanceBufferUpdated('matrix');
    }
    this.avant = t;
  }
}
