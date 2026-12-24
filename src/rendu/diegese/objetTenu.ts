import type { Scene } from '@babylonjs/core/scene';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';
import { DIEGESE } from '../../config/valeurs';
import {
  type MatiereObjet,
  construireCarnet,
  construireCarte,
  construireCornet,
} from '../../modeles/portes';
import { CARNET_PX } from '../../ui/journal';
import type { Ctx } from '../../ui/dessin';
import type { CornetJoue } from '../../jeu/seuil';
import { GesteDuCornet } from './cornetJoue';
import { GROUPE_MAINS, Toile, adoucir, batir, glisser } from './support';

export type GenreObjet = 'carnet' | 'apercu' | 'carte' | 'cornet';

/** Où l'objet est tenu, et d'où il monte. */
const POSES: Record<GenreObjet, { p: Vector3; r: Vector3 }> = {
  carnet: { p: new Vector3(0, -0.012, 0.445), r: new Vector3(0, 0, 0) },
  carte: { p: new Vector3(0, -0.03, 0.48), r: new Vector3(0.04, 0, 0) },
  cornet: { p: new Vector3(0.36, -0.2, 0.72), r: new Vector3(0.05, 0.12, -0.03) },
  apercu: { p: new Vector3(0.66, -0.6, 0.95), r: new Vector3(0.1, 0.16, -0.05) },
};
const ECHELLE = 2.4;
const maison = (g: GenreObjet): 'carnet' | 'carte' | 'cornet' => (g === 'apercu' ? 'carnet' : g);

/**
 * Ce que le joueur tient en main : carnet, carte de toile ou cornet d'écoute, un seul à la fois,
 * sur une seule texture. L'objet redescend avant qu'un autre ne monte.
 */
export class ObjetTenu {
  readonly toile: Toile;
  private readonly racine: TransformNode;
  private readonly objets: Record<'carnet' | 'carte' | 'cornet', TransformNode>;
  private genre: GenreObjet | null = null;
  private monte = 0;
  private readonly p = POSES.carnet.p.clone();
  private readonly r = POSES.carnet.r.clone();
  private readonly geste: GesteDuCornet;

  constructor(scene: Scene, parent: TransformNode, materiau: (m: MatiereObjet) => Material) {
    this.racine = new TransformNode('v-objet-tenu', scene);
    this.racine.parent = parent;
    this.racine.scaling.setAll(ECHELLE);
    this.racine.rotationQuaternion = Quaternion.Identity();
    this.toile = new Toile(scene, 'objet-tenu', CARNET_PX.l, CARNET_PX.h);
    const objet = (nom: string, m: ReturnType<typeof construireCarnet>): TransformNode => {
      const n = new TransformNode(`v-${nom}`, scene);
      n.parent = this.racine;
      batir(scene, m.objet, nom, n, materiau, GROUPE_MAINS);
      batir(scene, m.feuille, `${nom}-feuille`, n, () => this.toile.mat, GROUPE_MAINS);
      n.setEnabled(false);
      return n;
    };
    this.objets = {
      carnet: objet('carnet', construireCarnet()),
      carte: objet('carte', construireCarte()),
      cornet: objet('cornet', construireCornet()),
    };
    this.geste = new GesteDuCornet(scene, this.objets.cornet);
  }

  /** Objet visible en ce moment. */
  get enMain(): GenreObjet | null {
    return this.monte > 0 ? this.genre : null;
  }

  mettreAJour(
    dt: number,
    voulu: GenreObjet | null,
    dessin: { cle: string; f: (ctx: Ctx) => void } | null,
    joue: CornetJoue | null = null,
  ): void {
    const change = voulu !== null && this.genre !== null && maison(voulu) !== maison(this.genre);
    if (voulu && (!this.genre || (change && this.monte === 0))) {
      this.genre = voulu;
      this.p.copyFrom(POSES[voulu].p);
      this.r.copyFrom(POSES[voulu].r);
    } else if (voulu && !change) this.genre = voulu;
    this.monte = glisser(this.monte, voulu && !change ? 1 : 0, dt, DIEGESE.geste_s);
    if (this.monte === 0 && !voulu) this.genre = null;
    const g = this.genre;
    this.racine.setEnabled(this.monte > 0);
    if (!g || this.monte === 0) return;
    for (const [n, o] of Object.entries(this.objets)) o.setEnabled(n === maison(g));
    const k = Math.min(1, dt * 9);
    Vector3.LerpToRef(this.p, POSES[g].p, k, this.p);
    Vector3.LerpToRef(this.r, POSES[g].r, k, this.r);
    const bas = 1 - adoucir(this.monte);
    const [p, r] = [this.p.clone(), this.r.clone()];
    if (g === 'cornet') this.geste.poser(dt, joue, p, r);
    this.racine.position.set(p.x, p.y - bas * p.z * 1.1, p.z);
    Quaternion.RotationYawPitchRollToRef(
      r.y,
      r.x + bas * 0.7,
      r.z,
      this.racine.rotationQuaternion!,
    );
    if (dessin && voulu && !change) this.toile.peindre(`${voulu}|${dessin.cle}`, dessin.f);
  }
}
