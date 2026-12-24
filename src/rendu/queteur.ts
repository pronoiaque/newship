import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import {
  FACES,
  POSE_QUETEUR,
  QUETEUR as Q,
  angleTambour,
  construireAiguille,
  construireDoigt,
  construireQueteur,
  ecartAngle,
  surArceau,
} from '../modeles/queteur';
import { type Quat, qRegard, qSlerp } from '../physics/quat';
import { type Vec3, length } from '../physics/vec3';
import type { EtatPilote, Prise } from '../pilotage/etats';
import { Toile } from './diegese/support';
import type { MatieresNasse } from './matieresNasse';

export interface EtatQueteur {
  /** Direction de la cible, repère du vaisseau ; null : rien sous le regard. */
  dir: Vec3 | null;
  prise: Prise;
  etat: EtatPilote;
  rapprochement_ms: number;
  permise_ms: number;
  urgence: boolean;
}

/** Ce qui vient de bouger : l'oreille l'apprend en même temps que l'œil. */
export interface Declics {
  cran: boolean;
  griffe: 'fermee' | 'ouverte' | null;
}

const LIGNE = { l: 384, h: 70 } as const;

/** Le Quêteur à l'écran (modèle : `modeles/queteur.ts`). */
export class Queteur {
  readonly meshes: Mesh[] = [];
  private readonly aiguille: TransformNode;
  private readonly doigts: { n: TransformNode; base: Quaternion }[] = [];
  private readonly tambour: Mesh;
  private readonly perles: { verre: Mesh; permise: Mesh; propre: Mesh };
  private readonly mats: Record<'verre' | 'permise' | 'propre', StandardMaterial>;
  private q: Quat | null = null;
  private angle = angleTambour('MANUAL');
  private etat: EtatPilote = 'MANUAL';
  private ferme = false;
  /** 0 = griffe ouverte, 1 = refermée. */
  prise = 0;
  private lueur = 0;

  constructor(scene: Scene, support: TransformNode, matieres: MatieresNasse) {
    const noeud = (nom: string, parent: TransformNode): TransformNode => {
      const n = new TransformNode(nom, scene);
      n.parent = parent;
      n.rotationQuaternion = Quaternion.Identity();
      return n;
    };
    const racine = noeud('v-queteur', support);
    racine.position.set(Q.centre.x, Q.centre.y, Q.centre.z);
    const o = POSE_QUETEUR;
    racine.rotationQuaternion!.set(o.x, o.y, o.z, o.w);
    this.meshes.push(...matieres.poser(construireQueteur(), 'v-int-queteur', racine));
    // L'aiguille répète la direction de la cible comme si l'on regardait par la bague : dans l'axe
    // du nez, la perle est au centre.
    this.aiguille = noeud('v-queteur-aiguille', racine);
    this.meshes.push(...matieres.poser(construireAiguille(), 'v-int-queteur-aig', this.aiguille));

    for (const deg of [-90, 30, 150]) {
      const a = (deg * Math.PI) / 180;
      const d = noeud('v-queteur-doigt', racine);
      d.position.set(Q.bague * Math.cos(a), Q.bague * Math.sin(a), 0);
      // Le doigt a son dehors en y ; −z regarde l'œil.
      const base = Quaternion.RotationAxis(new Vector3(0, 0, 1), a - Math.PI / 2);
      this.meshes.push(...matieres.poser(construireDoigt(), 'v-int-queteur-doigt', d));
      d.scaling.setAll(1.35);
      this.doigts.push({ n: d, base });
    }

    const mat = (nom: string): StandardMaterial => {
      const m = new StandardMaterial(`mat-queteur-${nom}`, scene);
      m.specularColor = new Color3(0.5, 0.5, 0.5);
      return m;
    };
    this.mats = { verre: mat('verre'), permise: mat('permise'), propre: mat('propre') };
    this.mats.permise.diffuseColor = Color3.FromHexString('#efe0ba');
    this.mats.permise.emissiveColor = Color3.FromHexString('#6e654e');
    const perle = (nom: keyof Queteur['mats'], d: number, parent: TransformNode): Mesh => {
      const s = CreateSphere('v-int-queteur-perle', { diameter: d, segments: 10 }, scene);
      s.material = this.mats[nom];
      s.parent = parent;
      s.isPickable = false;
      this.meshes.push(s);
      return s;
    };
    this.perles = {
      verre: perle('verre', Q.perle * 2.9, this.aiguille),
      permise: perle('permise', Q.perle * 1.6, racine),
      propre: perle('propre', Q.perle * 1.4, racine),
    };
    this.perles.verre.position.z = 0.045;

    this.tambour = this.creerTambour(scene, racine);
    this.meshes.push(this.tambour);
  }

  private creerTambour(scene: Scene, support: TransformNode): Mesh {
    const N = 72;
    const { rayon: r, longueur: l, centre: c } = Q.tambour;
    const v = new VertexData();
    const [pos, nor, uvs, idx]: number[][] = [[], [], [], []];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 2 * Math.PI;
      for (const s of [-0.5, 0.5]) {
        pos!.push(s * l, r * Math.sin(a), -r * Math.cos(a));
        nor!.push(0, Math.sin(a), -Math.cos(a));
        uvs!.push(s + 0.5, i / N);
      }
      if (i) {
        const b = i * 2 - 2;
        idx!.push(b, b + 1, b + 3, b, b + 3, b + 2);
      }
    }
    v.positions = pos!;
    v.normals = nor!;
    v.uvs = uvs!;
    v.indices = idx!;
    const mesh = new Mesh('v-int-queteur-tambour', scene);
    v.applyToMesh(mesh);
    const toile = new Toile(scene, 'queteur-tambour', LIGNE.l, LIGNE.h * FACES.length);
    toile.peindre('faces', (ctx) => {
      FACES.forEach(([, mot], i) => {
        const y = i * LIGNE.h;
        ctx.fillStyle = i ? '#2a1a0e' : '#5a2a1a';
        ctx.fillRect(0, y, LIGNE.l, LIGNE.h);
        ctx.fillStyle = '#7d5a2c';
        ctx.fillRect(0, y, LIGNE.l, 3);
        ctx.fillStyle = '#ffe2ad';
        ctx.font = 'bold 58px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(mot, LIGNE.l / 2, y + LIGNE.h / 2 + 3);
      });
    });
    mesh.material = toile.mat;
    mesh.parent = support;
    mesh.isPickable = false;
    mesh.position.set(c.x, c.y, c.z);
    mesh.rotation.x = this.angle;
    return mesh;
  }

  mettreAJour(dt: number, e: EtatQueteur): Declics {
    const d: Declics = { cran: false, griffe: null };
    const etat = e.etat === 'ABORT' ? 'MANUAL' : e.etat;
    if (etat !== this.etat) {
      this.etat = etat;
      d.cran = true;
    }
    // Le tambour part vite et tombe dans son cran.
    this.angle += ecartAngle(this.angle, angleTambour(etat)) * (1 - Math.exp(-dt * 11));
    this.tambour.rotation.x = this.angle;

    const ferme = e.prise === 'ferme' || e.prise === 'fantome';
    if (ferme !== this.ferme) {
      this.ferme = ferme;
      d.griffe = ferme ? 'fermee' : 'ouverte';
    }
    this.prise += ((ferme ? 1 : 0) - this.prise) * (1 - Math.exp(-dt * 16));
    const tourne = Quaternion.RotationAxis(new Vector3(1, 0, 0), 0.55 - 1.35 * this.prise);
    for (const { n, base } of this.doigts) base.multiplyToRef(tourne, n.rotationQuaternion!);

    // Sans cible, l'aiguille se repose droit devant.
    const dir = e.dir && length(e.dir) > 1e-6 ? e.dir : { x: 0, y: 0, z: 1 };
    const vise = qRegard(dir, { x: 0, y: 1, z: 0 });
    this.q = this.q ? qSlerp(this.q, vise, 1 - Math.exp(-dt * 9)) : vise;
    this.aiguille.rotationQuaternion!.set(this.q.x, this.q.y, this.q.z, this.q.w);

    // Verre : éteint sans cible, veille quand elle est proposée, brille accrochée, bat si cachée.
    const s = performance.now() / 1000;
    const but = !e.dir
      ? 0.05
      : e.prise === 'fantome'
        ? 0.16 + 0.1 * Math.sin(s * 3)
        : ferme
          ? 1
          : 0.4;
    this.lueur += (but - this.lueur) * (1 - Math.exp(-dt * 8));
    const k = this.lueur;
    this.mats.verre.diffuseColor.set(0.5, 0.3, 0.1);
    if (e.prise === 'fantome') this.mats.verre.emissiveColor.set(0.45 * k, 0.6 * k, 0.9 * k);
    else this.mats.verre.emissiveColor.set(k, 0.62 * k, 0.2 * k);

    const montre = !!e.dir;
    this.perles.permise.setEnabled(montre);
    this.perles.propre.setEnabled(montre);
    if (montre) {
      const a = surArceau(e.permise_ms);
      const b = surArceau(e.rapprochement_ms);
      this.perles.permise.position.set(a.x, a.y, a.z);
      this.perles.propre.position.set(b.x, b.y, b.z - 0.006);
      // Trop vite pour s'arrêter : la perle rougit.
      const trop = e.urgence || e.rapprochement_ms > Math.max(4, e.permise_ms * 1.08);
      this.mats.propre.diffuseColor.set(trop ? 0.7 : 0.15, trop ? 0.1 : 0.45, trop ? 0.05 : 0.6);
      this.mats.propre.emissiveColor.set(trop ? 0.9 : 0.1, trop ? 0.12 : 0.55, trop ? 0.05 : 0.75);
    }
    return d;
  }
}
