import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import palette from '../../content/palette-claie.json';
import { GESTES, PNJ } from '../config/valeurs';
import type { Batis } from '../monde/batir/batis';
import { type Vec3, distance, v3 } from '../physics/vec3';
import type { Couche } from '../pnj/gestes/pose';
import { FOYERS_ECRITS, allumeurDe, heureLanterne } from '../pnj/foyers/soiree';

/** Centre du globe au-dessus du milieu de la table (m). */
const GLOBE: readonly [number, number, number] = [0.12, 0.55, 0];

/** Profil de la couverture, de la taille aux pieds : z, demi-largeur, hauteur (m, repère du dormeur). */
const COUVERTURE: readonly (readonly [number, number, number])[] = [
  [-0.06, 0.18, 0.2], [0, 0.2, 0.28], [0.1, 0.205, 0.31], [0.24, 0.205, 0.295], [0.38, 0.19, 0.24], [0.47, 0.17, 0.2], [0.53, 0.15, 0.02],
]; // prettier-ignore
const ARCS = 10;
/** On la tire sur soi une fois couché (s). */
const COUVRIR_S = 2;

/** La couverture d'un dormeur : une toile bombée, posée sur le lit. */
function toile(): VertexData {
  const positions: number[] = [];
  const indices: number[] = [];
  const normals: number[] = [];
  COUVERTURE.forEach(([z, l, h], i) => {
    for (let k = 0; k <= ARCS; k++) {
      const a = (k / ARCS) * Math.PI;
      // Un bord qui tombe droit, un dessus presque plat : plus près d'une couverture que d'un tonneau.
      const doux = (x: number): number => Math.sign(x) * Math.abs(x) ** 0.65;
      positions.push(l * doux(Math.cos(a)), h * doux(Math.sin(a)), z);
      if (i && k) {
        const [d, c] = [i * (ARCS + 1) + k, (i - 1) * (ARCS + 1) + k];
        indices.push(c - 1, d - 1, d, c - 1, d, c);
      }
    }
  });
  VertexData.ComputeNormals(positions, indices, normals);
  const vd = new VertexData();
  Object.assign(vd, { positions, indices, normals });
  return vd;
}

/** Les lanternes des maisons-paniers (EVO-18e), un globe que l'on allume le soir, et les couvertures. */
export class VueFoyers {
  private readonly eteint: StandardMaterial;
  private readonly allume: StandardMaterial;
  private readonly lanternes: { m: Mesh; p: Vec3; habitant: string; allumeA: number }[] = [];

  private readonly laine: StandardMaterial;
  private readonly couvertures = new Map<string, Mesh>();

  constructor(
    private readonly scene: Scene,
    batis: Batis,
    private readonly racine: () => TransformNode | null,
  ) {
    const c = Color3.FromHexString(palette.couleurs.toile_ecrue);
    this.eteint = new StandardMaterial('lanterne-eteinte', scene);
    this.eteint.diffuseColor = c;
    this.eteint.emissiveColor = c.scale(0.35);
    this.eteint.specularColor = new Color3(0.1, 0.1, 0.1);
    this.allume = new StandardMaterial('lanterne-allumee', scene);
    this.allume.disableLighting = true;
    this.allume.emissiveColor = new Color3(1, 0.78, 0.42);
    this.laine = new StandardMaterial('couverture', scene);
    this.laine.diffuseColor = Color3.FromHexString(palette.couleurs.teinture_indigo);
    this.laine.emissiveColor = this.laine.diffuseColor.scale(PNJ.appointNuit);
    this.laine.specularColor = new Color3(0.03, 0.03, 0.03);
    this.laine.backFaceCulling = false;
    this.laine.twoSidedLighting = true;
    FOYERS_ECRITS.forEach((f, i) => {
      const a = allumeurDe(f);
      const b = batis.bati(f.maison);
      if (!b || !f.maison.startsWith('panier-')) return;
      const m = CreateSphere(`lanterne-${f.id}`, { diameter: 0.13, segments: 6 }, scene);
      m.isPickable = false;
      m.setEnabled(false);
      this.lanternes.push({ m, p: b.versCorps(v3(...GLOBE)), habitant: a?.habitant ?? '', allumeA: a ? heureLanterne(i) : Infinity }); // prettier-ignore
    });
  }

  mettreAJour(camera: { corps: string; p: Vec3 }, heure: (habitant: string) => number): void {
    const racine = this.racine();
    for (const { m, p, habitant, allumeA } of this.lanternes) {
      const vu = !!racine && camera.corps === 'osier' && distance(p, camera.p) < GESTES.objetVisible_m; // prettier-ignore
      m.setEnabled(vu);
      if (!vu) continue;
      m.parent = racine;
      m.position.set(p.x, p.y, p.z);
      m.material = heure(habitant) >= allumeA ? this.allume : this.eteint;
    }
  }

  /** La couverture d'un habitant à l'écran : sur lui s'il dort. */
  couvrir(id: string, pivot: TransformNode, couche: Couche | null): void {
    let m = this.couvertures.get(id);
    const dort = !!couche?.geste.dort && couche.t > COUVRIR_S;
    if (dort && !m) {
      m = new Mesh(`couverture-${id}`, this.scene);
      toile().applyToMesh(m);
      m.material = this.laine;
      m.isPickable = false;
      m.parent = pivot;
      this.couvertures.set(id, m);
    }
    if (m && m.isEnabled(false) !== dort) m.setEnabled(dort);
  }

  dispose(): void {
    this.laine.dispose();
    for (const m of this.couvertures.values()) m.dispose();
    for (const { m } of this.lanternes) m.dispose();
    this.eteint.dispose();
    this.allume.dispose();
  }
}
