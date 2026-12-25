import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import {
  CADRANS_NASSE,
  type EntreesManches,
  NASSE,
  PASSERELLE,
  type PoseManche,
  angleAiguille,
  cadran,
  construireManche,
  construireNasse,
  construireNasseLointaine,
  construirePasserelle,
  construirePorte,
  poserManches,
} from '../modeles/nasse';
import { orientationManche } from '../modeles/pilote';
import { PENTE_PASSERELLE } from '../physique/coqueNasse';
import { BORD, NASSE_LOIN, VAISSEAU } from '../config/valeurs';
import type { Vec3 } from '../physics/vec3';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Matiere } from '../modeles/nasse';
import { MatieresNasse } from './matieresNasse';

export interface EtatNasse {
  poussee: number;
  /** Portes ouvertes (vaisseau posé). */
  ouverte: boolean;
  /** Commandes du pilote : tangage, roulis, lacet, avant, côté, vertical. */
  manches: EntreesManches;
  /** Aiguilles de 0 à 1, dans l'ordre des cadrans. */
  aiguilles: readonly number[];
  /** Distance de la caméra (m) : l'aménagement n'est dessiné que de près. */
  distance: number;
  /** 0 = on est dehors, 1 = dans la cabine : la lanterne prend le relais du jour. */
  interieur?: number;
}

const NOMS_CADRANS = ['VITESSE', 'ALTITUDE', 'GRAVITÉ', 'ESSENCE', 'COQUE', 'HEURE'];

/**
 * La Nasse à l'écran : un seul objet, le même dehors et dedans. On y entre à pied, on s'y assied,
 * on décolle, sans changement de décor.
 */
export class VueNasse {
  readonly matieres: MatieresNasse;
  /** Aménagement et tout ce qu'on ne voit que de près. */
  private readonly dedans: TransformNode;
  private readonly pres: TransformNode;
  private readonly loin: Mesh[];
  private readonly porte: TransformNode;
  private readonly passerelle: TransformNode;
  private readonly manches: TransformNode[] = [];
  private entrees: Required<EntreesManches> = {
    tangage: 0,
    roulis: 0,
    lacet: 0,
    avant: 0,
    lateral: 0,
    vertical: 0,
  };
  /** Poses affichées des manches (gauche, droit) : les mains du pilote les suivent. */
  posesManches: [PoseManche, PoseManche] = poserManches(this.entrees);
  private aiguille!: Mesh;
  private readonly aiguilles: { p: Vector3; base: Quaternion; v: number }[] = [];
  private readonly matAiguilles = new Float32Array(CADRANS_NASSE.length * 16);
  private readonly flammes: Mesh;
  private readonly lampe: PointLight;
  private ouverture = 1;
  private estLoin = false;

  constructor(
    private readonly scene: Scene,
    readonly racine: TransformNode,
  ) {
    this.matieres = new MatieresNasse(scene);
    const noeud = (nom: string, parent: TransformNode): TransformNode => {
      const n = new TransformNode(nom, scene);
      n.parent = parent;
      return n;
    };
    this.pres = noeud('v-pres', racine);
    this.dedans = noeud('v-dedans', this.pres);
    const { dehors, dedans } = construireNasse();
    this.matieres.poser(dehors, 'v-coque', this.pres);
    this.matieres.poser(dedans, 'v-int', this.dedans);
    this.porte = noeud('v-porte', this.pres);
    this.matieres.poser(construirePorte(), 'v-porte', this.porte);
    this.loin = this.matieres.poser(construireNasseLointaine(), 'v-loin', racine, true);
    for (const m of this.loin) m.setEnabled(false);
    // La passerelle se voit de loin (le joueur la cherche) : hors des deux modèles.
    this.passerelle = noeud('v-passerelle', racine);
    const p = PASSERELLE.pivot;
    this.passerelle.position.set(p.x, p.y, p.z);
    this.matieres.poser(construirePasserelle(), 'v-passerelle', this.passerelle);
    const manche = construireManche();
    for (const c of ['g', 'd']) {
      const m = noeud(`v-manche-${c}`, this.dedans);
      m.rotationQuaternion = Quaternion.Identity();
      this.matieres.poser(manche, 'v-int-manche', m);
      this.manches.push(m);
    }
    this.creerCadrans();
    this.creerAiguilles();
    const mfl = new StandardMaterial('mat-flamme', scene);
    mfl.disableLighting = true;
    mfl.emissiveColor = Color3.FromHexString('#ffb46b');
    mfl.alpha = 0.7;
    // Les deux flammes en un maillage, origine à la tuyère : l'étirement se fait vers l'arrière.
    const flammes = [-1, 1].map((c) => {
      const f = CreateCylinder(
        'v-flamme',
        { height: 2.4, diameterTop: 0.62, diameterBottom: 0, tessellation: 16 },
        scene,
      );
      f.bakeTransformIntoVertices(
        Matrix.Translation(0, -1.2, 0)
          .multiply(Matrix.RotationX(Math.PI / 2))
          .multiply(Matrix.Translation(c * 2.35, 0, 0)),
      );
      return f;
    });
    this.flammes = Mesh.MergeMeshes(flammes, true)!;
    this.flammes.name = 'v-flamme';
    this.flammes.position.set(0, 0.35, -2.75);
    this.flammes.material = mfl;
    this.flammes.parent = racine;
    // La lanterne du plafond n'éclaire que la Nasse.
    this.lampe = new PointLight('v-lanterne', new Vector3(0, 0.75, -0.3), scene);
    this.lampe.parent = racine;
    this.lampe.diffuse = Color3.FromHexString('#ffc27d');
    this.lampe.specular = this.lampe.diffuse.scale(0.3);
    this.lampe.intensity = 4.5;
    this.lampe.range = 9;
    this.eclairer(racine.getChildMeshes(false));
  }

  /** Ajoute des objets de la cabine à ceux qu'éclaire la lanterne. */
  eclairer(meshes: AbstractMesh[]): void {
    for (const m of meshes) m.isPickable = false;
    this.lampe.includedOnlyMeshes = [...this.lampe.includedOnlyMeshes, ...meshes];
  }

  /** Matière partagée avec les objets du joueur (bracelet, carnet…). */
  matiere(m: Matiere): PBRMaterial {
    return this.matieres.matiere(m);
  }

  /** Les six cadrans d'émail : un maillage, un atlas peint une fois. */
  private creerCadrans(): void {
    const v = { positions: [], normals: [], uvs: [], indices: [] } as Record<string, number[]>;
    const COTES = 32;
    CADRANS_NASSE.forEach(([t, r], i) => {
      const { p, n } = cadran(t);
      const N = new Vector3(n.x, n.y, n.z);
      const haut = new Vector3(0, 1, 0).subtract(N.scale(N.y)).normalize();
      // Repère du cadran : z vers le fond (à l'opposé de l'œil), y vers le haut.
      const droite = Vector3.Cross(haut, N.negate());
      const q = Quaternion.RotationQuaternionFromAxis(droite, haut, N.negate());
      const c = new Vector3(p.x, p.y, p.z);
      const base = v.positions!.length / 3;
      for (let k = 0; k <= COTES; k++) {
        const a = (k / COTES) * 2 * Math.PI;
        const [x, y] = k ? [Math.cos(a), Math.sin(a)] : [0, 0];
        const s = c
          .add(N.scale(0.021))
          .add(droite.scale(x * r * 0.98))
          .add(haut.scale(y * r * 0.98));
        v.positions!.push(s.x, s.y, s.z);
        v.normals!.push(N.x, N.y, N.z);
        v.uvs!.push(((i % 3) + 0.5 + x / 2) / 3, 1 - (Math.floor(i / 3) + 0.5 - y / 2) / 2);
        if (k) v.indices!.push(base, base + (k % COTES) + 1, base + k);
      }
      this.aiguilles.push({ p: c.add(N.scale(0.027)), base: q, v: 0 });
    });
    const face = new Mesh('v-int-cadrans', this.scene);
    Object.assign(new VertexData(), v).applyToMesh(face);
    face.parent = this.dedans;
    face.material = this.graduer();
  }

  /** Aiguilles : instances d'une seule forme, longueur propre à chaque cadran. */
  private creerAiguilles(): void {
    const a = CreateCylinder(
      'v-int-aiguille',
      { height: 0.95, diameterTop: 0, diameterBottom: 0.011, tessellation: 6 },
      this.scene,
    );
    a.bakeTransformIntoVertices(Matrix.Translation(0, 0.3, 0));
    const n = a.getTotalVertices();
    a.setVerticesData('uv2', this.matieres.palette('tissu_rouge', n));
    const c = Color3.FromHexString('#a2402f').toLinearSpace();
    a.setVerticesData(
      'color',
      Float32Array.from({ length: n * 4 }, (_, i) => [c.r, c.g, c.b, 1][i % 4]!),
    );
    a.material = this.matieres.groupes.uni;
    a.parent = this.dedans;
    a.alwaysSelectAsActiveMesh = true;
    this.aiguille = a;
    this.tournerAiguilles();
    a.thinInstanceSetBuffer('matrix', this.matAiguilles, 16, false);
  }

  private tournerAiguilles(): void {
    this.aiguilles.forEach((a, i) => {
      const r = CADRANS_NASSE[i]![1];
      const q = a.base.multiply(Quaternion.RotationAxis(new Vector3(0, 0, 1), -angleAiguille(a.v)));
      Matrix.Compose(new Vector3(1, r, 1), q, a.p).copyToArray(this.matAiguilles, i * 16);
    });
  }

  /** Atlas des cadrans : nom et graduations. */
  private graduer(): StandardMaterial {
    const t = new DynamicTexture('tex-cadrans', { width: 768, height: 512 }, this.scene, true);
    const c = t.getContext() as CanvasRenderingContext2D;
    c.fillStyle = '#efe2c2';
    c.fillRect(0, 0, 768, 512);
    c.font = 'bold 30px system-ui, sans-serif';
    c.textAlign = 'center';
    NOMS_CADRANS.forEach((nom, i) => {
      c.save();
      c.translate((i % 3) * 256 + 128, Math.floor(i / 3) * 256 + 128);
      for (let k = 0; k <= 20; k++) {
        const a = angleAiguille(k / 20);
        const gros = k % 5 === 0;
        c.lineWidth = gros ? 7 : 3;
        // Essence et coque : le bas de l'échelle est rouge ; vitesse et heure : le haut.
        const rouge = i === 3 || i === 4 ? k <= 4 : i === 0 || i === 5 ? k >= 17 : false;
        c.strokeStyle = rouge ? '#b8371f' : '#3a2a1c';
        c.beginPath();
        c.moveTo(Math.sin(a) * (gros ? 88 : 98), -Math.cos(a) * (gros ? 88 : 98));
        c.lineTo(Math.sin(a) * 116, -Math.cos(a) * 116);
        c.stroke();
      }
      c.fillStyle = '#3a2a1c';
      c.fillText(nom, 0, 68);
      c.restore();
    });
    t.update();
    const m = new StandardMaterial('mat-cadrans', this.scene);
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
    this.estLoin = e.distance > (this.estLoin ? NASSE_LOIN.retour_m : NASSE_LOIN.distance_m);
    if (this.pres.isEnabled(false) === this.estLoin) {
      this.pres.setEnabled(!this.estLoin);
      for (const m of this.loin) m.setEnabled(this.estLoin);
    }
    // Rien si rien ne change : `setEnabled` fait revoir ses lumières à chaque objet de la scène.
    if (this.lampe.isEnabled(false) === this.estLoin) this.lampe.setEnabled(!this.estLoin);
    // Dedans, l'œil s'accoutume : la lanterne éclaire plus fort que vue du pré.
    this.lampe.intensity = 4.5 + (BORD.lanterne - 4.5) * (e.interieur ?? 0);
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
    this.flammes.setEnabled(e.poussee > 0.05);
    this.flammes.scaling.z =
      (0.35 + e.poussee) * (0.92 + 0.08 * Math.sin(performance.now() * 0.05));
    if (this.estLoin) return;
    const k = Math.min(1, dt * 9);
    for (const c of Object.keys(this.entrees) as (keyof EntreesManches)[])
      this.entrees[c] += (Math.max(-1, Math.min(1, e.manches[c] ?? 0)) - this.entrees[c]) * k;
    this.posesManches = poserManches(this.entrees);
    this.posesManches.forEach((m, i) => {
      const n = this.manches[i]!;
      const q = orientationManche(m);
      n.position.set(m.p.x, m.p.y, m.p.z);
      n.rotationQuaternion!.set(q.x, q.y, q.z, q.w);
    });
    this.aiguilles.forEach((a, i) => {
      a.v += (Math.max(0, Math.min(1, e.aiguilles[i] ?? 0)) - a.v) * Math.min(1, dt * 6);
    });
    this.tournerAiguilles();
    this.aiguille.thinInstanceBufferUpdated('matrix');
  }

  /** Point du vaisseau (repère local) — pour la caméra du pilote. */
  static readonly oeil: Vec3 = NASSE.oeil;
}
