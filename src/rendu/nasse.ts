import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import {
  CADRANS_NASSE,
  type Matiere,
  NASSE,
  PASSERELLE,
  cadran,
  construireManche,
  construireNasse,
  construirePasserelle,
  construirePorte,
} from '../modeles/nasse';
import type { Modele } from '../modeles/maillage';
import { vannerie } from '../modeles/textures';
import { PENTE_PASSERELLE } from '../physique/coqueNasse';
import { VAISSEAU } from '../config/valeurs';
import type { Vec3 } from '../physics/vec3';

/** Couleur, rugosité, métal, tressage. */
const MATIERES: Record<Matiere, [string, number, number, boolean?]> = {
  osier: ['#c39452', 0.75, 0, true],
  doublure: ['#d3aa70', 0.8, 0, true],
  osier_fonce: ['#6b4526', 0.7, 0],
  bois: ['#7d5433', 0.65, 0],
  cuivre: ['#c4703f', 0.42, 0.55],
  laiton: ['#d2a04a', 0.38, 0.55],
  toile: ['#9a9b76', 0.85, 0],
  tissu_rouge: ['#a2402f', 0.95, 0],
  tissu_bleu: ['#3f6076', 0.95, 0],
  tissu_creme: ['#e2d3b0', 0.95, 0],
  fer: ['#3b3734', 0.5, 0.4],
  feuille: ['#5d8a45', 0.7, 0],
  verre: ['#cfeaf0', 0.1, 0],
  lueur: ['#ffb765', 1, 0],
};

export interface EtatNasse {
  poussee: number;
  /** Portes ouvertes (vaisseau posé). */
  ouverte: boolean;
  /** Commandes du pilote : tangage, lacet, roulis, vertical, avant. */
  manches: { tangage: number; roulis: number; avant: number; vertical: number };
  /** Aiguilles de 0 à 1, dans l'ordre des cadrans. */
  aiguilles: readonly number[];
  /** Distance de la caméra (m) : l'aménagement n'est dessiné que de près. */
  distance: number;
}

const NOMS_CADRANS = ['VITESSE', 'ALTITUDE', 'GRAVITÉ', 'ESSENCE', 'COQUE', 'HEURE'];

/**
 * La Nasse à l'écran : un seul objet, le même dehors et dedans. On y entre à pied, on s'y assied,
 * on décolle, sans changement de décor.
 */
export class VueNasse {
  private readonly mats = new Map<Matiere, PBRMaterial>();
  private readonly dedans: TransformNode;
  private readonly porte: TransformNode;
  private readonly passerelle: TransformNode;
  private readonly manches: TransformNode[] = [];
  private readonly aiguilles: { n: TransformNode; base: Quaternion; axe: Vector3; v: number }[] =
    [];
  private readonly flammes: Mesh[] = [];
  private readonly lampe: PointLight;
  private ouverture = 1;

  constructor(
    private readonly scene: Scene,
    readonly racine: TransformNode,
  ) {
    this.creerMatieres();
    const { dehors, dedans } = construireNasse();
    this.poser(dehors, 'v-coque', racine);
    this.dedans = new TransformNode('v-dedans', scene);
    this.dedans.parent = racine;
    this.poser(dedans, 'v-int', this.dedans);
    this.porte = new TransformNode('v-porte', scene);
    this.porte.parent = racine;
    this.poser(construirePorte(), 'v-porte', this.porte);
    this.passerelle = new TransformNode('v-passerelle', scene);
    this.passerelle.parent = racine;
    const p = PASSERELLE.pivot;
    this.passerelle.position.set(p.x, p.y, p.z);
    this.poser(construirePasserelle(), 'v-passerelle', this.passerelle);
    for (const x of [-0.42, 0.42]) {
      const m = new TransformNode('v-manche', scene);
      m.parent = this.dedans;
      m.position.set(x, NASSE.plancher + 0.7, 1.66);
      this.poser(construireManche(), 'v-int-manche', m);
      this.manches.push(m);
    }
    this.creerCadrans();
    const mfl = new StandardMaterial('mat-flamme', scene);
    mfl.disableLighting = true;
    mfl.emissiveColor = Color3.FromHexString('#ffb46b');
    mfl.alpha = 0.7;
    for (const c of [-1, 1]) {
      const f = CreateCylinder(
        'v-flamme',
        { height: 2.4, diameterTop: 0.62, diameterBottom: 0, tessellation: 16 },
        scene,
      );
      f.setPivotPoint(new Vector3(0, 1.2, 0));
      f.rotation.x = Math.PI / 2;
      f.position.set(c * 2.35, 0.35 - 1.2, -2.75);
      f.material = mfl;
      f.parent = racine;
      this.flammes.push(f);
    }
    // La lanterne du plafond n'éclaire que la Nasse.
    this.lampe = new PointLight('v-lanterne', new Vector3(0, 0.75, -0.3), scene);
    this.lampe.parent = racine;
    this.lampe.diffuse = Color3.FromHexString('#ffc27d');
    this.lampe.specular = this.lampe.diffuse.scale(0.3);
    this.lampe.intensity = 4.5;
    this.lampe.range = 9;
    this.lampe.includedOnlyMeshes = racine.getChildMeshes(false);
    for (const m of racine.getChildMeshes(false)) m.isPickable = false;
  }

  private creerMatieres(): void {
    const px = vannerie();
    const tex = (d: Uint8Array, gamma: boolean): RawTexture => {
      const t = RawTexture.CreateRGBATexture(
        d,
        px.taille,
        px.taille,
        this.scene,
        true,
        false,
        Texture.TRILINEAR_SAMPLINGMODE,
      );
      t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
      t.anisotropicFilteringLevel = 8;
      t.gammaSpace = gamma;
      return t;
    };
    const couleur = tex(px.couleur, true);
    const relief = tex(px.normale, false);
    for (const [k, [c, r, me, tresse]] of Object.entries(MATIERES) as [
      Matiere,
      (typeof MATIERES)[Matiere],
    ][]) {
      const m = new PBRMaterial(`nasse-${k}`, this.scene);
      m.albedoColor = Color3.FromHexString(c).toLinearSpace();
      m.roughness = r;
      m.metallic = me;
      m.maxSimultaneousLights = 5;
      if (tresse) {
        m.albedoTexture = couleur;
        m.bumpTexture = relief;
      }
      if (k === 'verre') {
        m.alpha = 0.1;
        m.backFaceCulling = false;
      }
      if (k === 'lueur') m.emissiveColor = m.albedoColor.scale(1.6);
      this.mats.set(k, m);
    }
  }

  /** Matière partagée avec les objets du joueur (bracelet, carnet…). */
  matiere(m: Matiere): PBRMaterial {
    return this.mats.get(m)!;
  }

  private poser(modele: Modele<Matiere>, nom: string, parent: TransformNode): void {
    for (const [k, d] of modele.parts) {
      // « v-verre » : ne porte pas d'ombre (lumiere.ts).
      const mesh = new Mesh(k === 'verre' ? 'v-verre' : `${nom}-${k}`, this.scene);
      const v = new VertexData();
      v.positions = d.positions;
      v.normals = d.normales;
      v.uvs = d.uvs;
      v.indices = d.indices;
      v.applyToMesh(mesh);
      mesh.material = this.mats.get(k)!;
      mesh.parent = parent;
    }
  }

  private creerCadrans(): void {
    const fer = this.mats.get('tissu_rouge')!;
    CADRANS_NASSE.forEach(([v, r], i) => {
      const { p, n } = cadran(v);
      const N = new Vector3(n.x, n.y, n.z);
      const haut = new Vector3(0, 1, 0).subtract(N.scale(N.y)).normalize();
      // Repère du cadran : z vers le fond (à l'opposé de l'œil), y vers le haut.
      const q = Quaternion.RotationQuaternionFromAxis(
        Vector3.Cross(haut, N.negate()),
        haut,
        N.negate(),
      );
      const face = CreateDisc('v-int-cadran', { radius: r * 0.98, tessellation: 28 }, this.scene);
      face.parent = this.dedans;
      face.position.set(p.x + n.x * 0.021, p.y + n.y * 0.021, p.z + n.z * 0.021);
      face.rotationQuaternion = q;
      face.material = this.graduer(NOMS_CADRANS[i]!, i);
      const pivot = new TransformNode('v-aiguille', this.scene);
      pivot.parent = this.dedans;
      pivot.position.set(p.x + n.x * 0.027, p.y + n.y * 0.027, p.z + n.z * 0.027);
      pivot.rotationQuaternion = q.clone();
      const a = CreateCylinder(
        'v-int-aiguille',
        { height: r * 0.95, diameterTop: 0, diameterBottom: 0.011, tessellation: 6 },
        this.scene,
      );
      a.bakeTransformIntoVertices(Matrix.Translation(0, r * 0.3, 0));
      a.material = fer;
      a.parent = pivot;
      this.aiguilles.push({ n: pivot, base: q, axe: new Vector3(0, 0, 1), v: 0 });
    });
  }

  /** Cadran d'émail : nom et graduations, peints une fois. */
  private graduer(nom: string, i: number): StandardMaterial {
    const t = new DynamicTexture(`tex-cadran-${i}`, { width: 256, height: 256 }, this.scene, true);
    const c = t.getContext() as CanvasRenderingContext2D;
    c.fillStyle = '#efe2c2';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#3a2a1c';
    c.fillStyle = '#3a2a1c';
    for (let k = 0; k <= 20; k++) {
      const a = (-0.75 + (k / 20) * 1.5) * Math.PI;
      const gros = k % 5 === 0;
      c.lineWidth = gros ? 7 : 3;
      // Essence et coque : le bas de l'échelle est rouge ; vitesse et heure : le haut.
      const rouge = i === 3 || i === 4 ? k <= 4 : i === 0 || i === 5 ? k >= 17 : false;
      c.strokeStyle = rouge ? '#b8371f' : '#3a2a1c';
      c.beginPath();
      c.moveTo(128 + Math.sin(a) * (gros ? 88 : 98), 128 - Math.cos(a) * (gros ? 88 : 98));
      c.lineTo(128 + Math.sin(a) * 116, 128 - Math.cos(a) * 116);
      c.stroke();
    }
    c.font = 'bold 30px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(nom, 128, 196);
    t.update(false);
    const m = new StandardMaterial(`mat-cadran-${i}`, this.scene);
    m.diffuseTexture = t;
    m.emissiveTexture = t;
    m.emissiveColor = new Color3(0.35, 0.35, 0.35);
    m.specularColor = Color3.Black();
    m.backFaceCulling = false;
    return m;
  }

  /** Support du tableau (la « console » peinte par `Cockpit`). */
  get tableau(): TransformNode {
    return this.dedans;
  }

  mettreAJour(dt: number, e: EtatNasse): void {
    this.dedans.setEnabled(e.distance < 90);
    this.lampe.setEnabled(e.distance < 60);
    const cible = e.ouverte ? 1 : 0;
    const pas = dt / VAISSEAU.ouverture_s;
    this.ouverture += Math.max(-pas, Math.min(pas, cible - this.ouverture));
    const o = this.ouverture * this.ouverture * (3 - 2 * this.ouverture);
    // La porte coulisse vers l'arrière en longeant la coque ; la passerelle se déplie.
    this.porte.position.set(-0.2 * o, 0, -1.12 * o);
    this.porte.rotation.y = -0.1 * o;
    this.passerelle.setEnabled(o > 0.02);
    this.passerelle.scaling.x = 0.1 + 0.9 * o;
    this.passerelle.rotation.z = -PENTE_PASSERELLE * o;
    this.flammes.forEach((f) => {
      f.setEnabled(e.poussee > 0.05);
      f.scaling.y = (0.35 + e.poussee) * (0.92 + 0.08 * Math.sin(performance.now() * 0.05));
    });
    const k = Math.min(1, dt * 9);
    const [g, d] = this.manches;
    const vers = (n: TransformNode, x: number, z: number): void => {
      n.rotation.x += (x * 0.35 - n.rotation.x) * k;
      n.rotation.z += (z * 0.35 - n.rotation.z) * k;
    };
    vers(d!, e.manches.tangage, -e.manches.roulis);
    vers(g!, e.manches.avant, -e.manches.vertical);
    this.aiguilles.forEach((a, i) => {
      a.v += (Math.max(0, Math.min(1, e.aiguilles[i] ?? 0)) - a.v) * Math.min(1, dt * 6);
      const angle = -(-0.75 + a.v * 1.5) * Math.PI;
      a.n.rotationQuaternion = a.base.multiply(Quaternion.RotationAxis(a.axe, angle));
    });
  }

  /** Point du vaisseau (repère local) — pour la caméra du pilote. */
  static readonly oeil: Vec3 = NASSE.oeil;
}
