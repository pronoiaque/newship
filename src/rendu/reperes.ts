import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Epingle, TeinteEpingle } from '../jeu/epingles';
import type { Nacelle } from '../jeu/nacelle';
import {
  COULEURS_EPINGLE,
  COULEURS_REPERE,
  type MatiereRepere,
  modeleEpingle,
  modeleNacelle,
} from '../modeles/reperes';
import { type Vec3, normalize } from '../physics/vec3';
import { batir } from './diegese/support';
import type { VueCorps } from './vueCorps';

/** Épingles plantées par le joueur et nacelles d'ascenseur : des objets, rien d'affiché. */
export class VueReperes {
  private readonly mats = new Map<string, StandardMaterial>();
  private readonly epingles = new Map<number, TransformNode>();
  private readonly nacelles = new Map<Nacelle, TransformNode>();

  constructor(
    private readonly scene: Scene,
    private readonly corps: ReadonlyMap<string, VueCorps>,
  ) {}

  mettreAJour(epingles: readonly Epingle[], nacelles: readonly Nacelle[]): void {
    for (const [id, n] of this.epingles)
      if (!epingles.some((e) => e.id === id)) {
        n.dispose();
        this.epingles.delete(id);
      }
    for (const e of epingles)
      if (!this.epingles.has(e.id)) {
        const n = this.poser(e.corps, e.p);
        if (!n) continue;
        batir(this.scene, modeleEpingle(), 'epingle', n, (m) => this.mat(m, e.teinte));
        this.epingles.set(e.id, n);
      }
    for (const x of nacelles) {
      let n = this.nacelles.get(x);
      if (!n) {
        const cree = this.poser(x.acces.corps, x.plancher);
        if (!cree) continue;
        n = cree;
        batir(this.scene, modeleNacelle(), 'nacelle', n, (m) => this.mat(m));
        this.nacelles.set(x, n);
      }
      const p = x.plancher;
      n.position.set(p.x, p.y, p.z);
    }
  }

  private poser(corps: string, p: Vec3): TransformNode | null {
    const racine = this.corps.get(corps)?.racine;
    if (!racine) return null;
    const n = new TransformNode('repere', this.scene);
    n.parent = racine;
    n.position.set(p.x, p.y, p.z);
    const h = normalize(p);
    n.rotationQuaternion = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(
      Vector3.UpReadOnly,
      new Vector3(h.x, h.y, h.z),
      n.rotationQuaternion,
    );
    return n;
  }

  private mat(m: MatiereRepere, teinte: TeinteEpingle = 'ocre'): StandardMaterial {
    const hex = m === 'tete' ? COULEURS_EPINGLE[teinte] : COULEURS_REPERE[m];
    let x = this.mats.get(hex);
    if (!x) {
      x = new StandardMaterial(`mat-repere-${hex}`, this.scene);
      x.diffuseColor = Color3.FromHexString(hex);
      x.specularColor = Color3.Black();
      // La tête d'une épingle se devine la nuit, comme les signes des secrets.
      if (m === 'tete') x.emissiveColor = x.diffuseColor.scale(0.35);
      this.mats.set(hex, x);
    }
    return x;
  }
}
