/**
 * Mécanismes tisserands à l'écran : le modèle est chargé à l'approche de l'astre, puis chaque
 * groupe de pièces tourne, glisse ou s'étire selon l'heure de la boucle (jamais selon l'image :
 * deux passages à la même heure montrent la même chose).
 */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import donnees from '../../content/mecanismes.json';
import { MECANISMES } from '../config/valeurs';
import {
  type Groupe,
  type MecanismePose,
  type Mouvement,
  type NomMecanisme,
  placerMecanismes,
  sdMecanismes,
  valeur,
} from '../monde/mecanismes';
import type { Monde } from '../monde/monde';
import { type Vec3, cross, length, sub } from '../physics/vec3';
import { chargerAsset } from './assets/chargeur';
import type { VueCorps } from './vueCorps';

export const MOUVEMENTS = donnees as unknown as Record<NomMecanisme, Mouvement>;

interface Machine {
  pose: MecanismePose;
  racine: TransformNode;
  groupes: { g: Groupe; n: TransformNode; repos: Vector3; axe: Vector3 }[];
}

export class VueMecanismes {
  readonly poses: MecanismePose[];
  private readonly machines = new Map<MecanismePose, Machine | 'attente'>();
  private readonly mats: Record<'mat' | 'lueur', StandardMaterial>;
  private corps = '';
  private ici: MecanismePose[] = [];

  constructor(
    private readonly scene: Scene,
    monde: Monde,
    lieux: readonly { id: string; corps: string; p: Vec3 }[],
  ) {
    this.poses = placerMecanismes(lieux, (c) => monde.formes.get(c), MOUVEMENTS);
    const creer = (nom: 'mat' | 'lueur'): StandardMaterial => {
      const m = new StandardMaterial(`mecanisme-${nom}`, scene);
      m.specularColor = new Color3(0.34, 0.29, 0.22);
      m.specularPower = 28;
      if (nom === 'lueur') m.emissiveColor = new Color3(0.9, 0.9, 0.9);
      return m;
    };
    this.mats = { mat: creer('mat'), lueur: creer('lueur') };
  }

  /** Distance du joueur aux machines de l'astre. */
  sdf(corps: string, p: Vec3): number {
    return corps === this.corps ? sdMecanismes(p, this.ici) : Infinity;
  }

  /** Appelé à chaque image : `vue` = corps proche ou null. */
  mettreAJour(vue: VueCorps | null, t: number): void {
    const id = vue?.forme?.id ?? '';
    if (id !== this.corps) {
      for (const p of this.ici) this.montrer(p, false);
      this.corps = id;
      this.ici = this.poses.filter((p) => p.corps === id);
    }
    if (!vue) return;
    for (const p of this.ici) {
      const proche = length(sub(p.p, vue.camLocal)) < MECANISMES.vue_m;
      if (proche && !this.machines.has(p)) void this.charger(p, vue);
      this.montrer(p, proche);
      const m = this.machines.get(p);
      if (proche && m && m !== 'attente') animer(m, t);
    }
  }

  private montrer(p: MecanismePose, oui: boolean): void {
    const m = this.machines.get(p);
    if (m && m !== 'attente' && m.racine.isEnabled(false) !== oui) m.racine.setEnabled(oui);
  }

  private async charger(pose: MecanismePose, vue: VueCorps): Promise<void> {
    this.machines.set(pose, 'attente');
    const boite = await chargerAsset(this.scene, `mecanismes/${pose.nom}.glb`);
    const inst = boite.instantiateModelsToScene((n) => `mecanisme-${n}`);
    const racine = new TransformNode(`mecanisme-${pose.nom}-${pose.lieu}`, this.scene);
    racine.parent = vue.racine;
    racine.position.set(pose.p.x, pose.p.y, pose.p.z);
    // Repère direct de Babylon (main gauche) : x × y = z.
    const x = cross(pose.haut, pose.face);
    const v = (a: Vec3): Vector3 => new Vector3(a.x, a.y, a.z);
    racine.rotationQuaternion = Quaternion.FromRotationMatrix(
      Matrix.FromXYZAxesToRef(v(x), v(pose.haut), v(pose.face), new Matrix()),
    );
    const noeuds = new Map<string, TransformNode>();
    for (const r of inst.rootNodes) {
      r.parent = racine;
      for (const n of [r, ...r.getDescendants(false)] as TransformNode[]) {
        const nom = n.name.replace('mecanisme-', '');
        if (!noeuds.has(nom)) noeuds.set(nom, n);
        const mesh = n as AbstractMesh;
        if (!mesh.getTotalVertices?.()) continue;
        mesh.material = this.mats[mesh.material?.name.includes('lueur') ? 'lueur' : 'mat'];
        mesh.isPickable = false;
      }
    }
    const groupes = MOUVEMENTS[pose.nom].groupes.flatMap((g) => {
      const n = noeuds.get(g.nom);
      return n ? [{ g, n, repos: n.position.clone(), axe: new Vector3(...g.axe).normalize() }] : [];
    });
    racine.setEnabled(false);
    this.machines.set(pose, { pose, racine, groupes });
  }
}

function animer(m: Machine, t: number): void {
  const { periode_s } = MOUVEMENTS[m.pose.nom];
  for (const { g, n, repos, axe } of m.groupes) {
    const x = valeur(g, periode_s, t);
    if (g.type === 'tourne') {
      n.rotationQuaternion ??= new Quaternion();
      Quaternion.RotationAxisToRef(axe, x, n.rotationQuaternion);
    } else if (g.type === 'glisse') repos.addToRef(axe.scale(x), n.position);
    else {
      const e = (a: number): number => (Math.abs(a) > 0.5 ? x : 1);
      n.scaling.set(e(axe.x), e(axe.y), e(axe.z));
    }
  }
}
