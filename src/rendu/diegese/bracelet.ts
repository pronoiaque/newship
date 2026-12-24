import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DIEGESE } from '../../config/valeurs';
import {
  CADRAN,
  type MatiereObjet,
  construireBracelet,
  construireCadran,
} from '../../modeles/portes';
import {
  type InfosBracelet,
  type LectureBracelet,
  cleBracelet,
  dessinerCadran,
  dessinerCouronne,
  lireBracelet,
} from '../../ui/cadran';
import type { Vec3 } from '../../physics/vec3';
import { caseEtiquette } from '../../ui/etiquettes';
import { GROUPE_MAINS, Toile, adoucir, batir, coudre, glisser } from './support';

type Rvb = readonly [number, number, number];
const ETEINTE: Rvb = [0.09, 0.06, 0.04];
const O2: Rvb = [0.35, 0.8, 1];
const JET: Rvb = [0.62, 0.9, 0.38];
const AMBRE: Rvb = [1, 0.62, 0.16];
const ROUGE: Rvb = [1, 0.2, 0.08];
const REPERES: Record<string, Rvb> = {
  vaisseau: [1, 1, 0.92],
  visite: [0.35, 0.75, 1],
  epingle: [1, 0.72, 0.25],
};

const rvb = (hex: string): Rvb => {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
};

/** Deux poses du bras : au repos dans le coin de l'œil, levé pour lire. */
const POSES = {
  repos: { p: new Vector3(-1.4, -0.86, 1.6), r: new Vector3(0.42, -0.5, 0.5) },
  leve: { p: new Vector3(-0.02, -0.035, 0.42), r: new Vector3(0, 0, 0.04) },
};
const ECHELLE = 2.4;

/**
 * Bracelet-instrument au poignet gauche. Ses perles (air à gauche, jet à droite) se lisent du coin
 * de l'œil ; levé, il donne la boussole (couronne qui tourne), le globe, la gravité, l'air, l'heure.
 */
export class Bracelet {
  readonly racine: TransformNode;
  readonly toile: Toile;
  private readonly couronne: Mesh;
  private readonly perles: Mesh;
  private readonly matrices: Float32Array;
  private readonly couleurs: Float32Array;
  private readonly n = 2 * DIEGESE.perlesJauge + DIEGESE.reperesMax + 1;
  private readonly tmp = Matrix.Identity();
  private leve = 0;
  private couronneFaite = false;
  private prochainDessin = 0;
  /** Le joueur tient le bras levé. */
  tenu = false;
  /** Coup d'œil : le bras se lève seul jusqu'à cette heure (ms). */
  private jusqua = 0;
  /** Dernière lecture affichée (tests, sonde). */
  lecture: LectureBracelet | null = null;

  constructor(
    scene: Scene,
    parent: TransformNode,
    materiau: (m: MatiereObjet) => Material,
    etiquettes: Material,
  ) {
    this.racine = new TransformNode('v-bracelet', scene);
    this.racine.parent = parent;
    this.racine.scaling.setAll(ECHELLE);
    this.racine.rotationQuaternion = Quaternion.Identity();
    batir(scene, construireBracelet(), 'bracelet', this.racine, materiau, GROUPE_MAINS);
    this.toile = new Toile(scene, 'bracelet', 1024, 512);
    const [face, couronne] = batir(
      scene,
      construireCadran(),
      'cadran-porte',
      this.racine,
      () => this.toile.mat,
      GROUPE_MAINS,
    );
    void face;
    this.couronne = couronne!;
    const plaque = (nom: 'air' | 'jet', c: number) => ({
      c: caseEtiquette(nom),
      p: { x: c * 0.052, y: -0.094, z: -0.004 },
      droite: { x: 1, y: 0, z: 0 },
      haut: { x: 0, y: 1, z: 0 },
      l: 0.044,
      h: 0.011,
    });
    coudre(
      scene,
      'bracelet-plaques',
      [plaque('air', -1), plaque('jet', 1)],
      this.racine,
      etiquettes,
      GROUPE_MAINS,
    );
    this.perles = CreateSphere('v-int-perles', { diameter: 1, segments: 5 }, scene);
    this.perles.parent = this.racine;
    this.perles.isPickable = false;
    this.perles.renderingGroupId = GROUPE_MAINS;
    this.perles.alwaysSelectAsActiveMesh = true;
    const m = new StandardMaterial('mat-perles', scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    this.perles.material = m;
    this.matrices = new Float32Array(16 * this.n);
    this.couleurs = new Float32Array(4 * this.n);
    // Les jauges sont fixes ; seules leurs couleurs changent.
    const J = DIEGESE.perlesJauge;
    for (let i = 0; i < J; i++) {
      const a = ((212 + (i * 116) / (J - 1)) * Math.PI) / 180;
      this.poser(i, a, CADRAN.jauge, CADRAN.perle);
      this.poser(J + i, -a, CADRAN.jauge, CADRAN.perle);
    }
    this.perles.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
    this.perles.thinInstanceSetBuffer('color', this.couleurs, 4, false);
  }

  /** Perle i à l'angle a (depuis midi, sens horaire). */
  private poser(i: number, a: number, r: number, taille: number, z = -0.004): void {
    Matrix.ScalingToRef(taille * 2, taille * 2, taille * 2, this.tmp);
    this.tmp.setTranslationFromFloats(Math.sin(a) * r, Math.cos(a) * r, z);
    this.tmp.copyToArray(this.matrices, 16 * i);
  }

  private teindre(i: number, c: Rvb, k = 1): void {
    this.couleurs.set(
      [
        ETEINTE[0] + (c[0] - ETEINTE[0]) * k,
        ETEINTE[1] + (c[1] - ETEINTE[1]) * k,
        ETEINTE[2] + (c[2] - ETEINTE[2]) * k,
        1,
      ],
      4 * i,
    );
  }

  basculer(): void {
    this.tenu = !this.tenu;
    this.jusqua = 0;
  }

  /** Lève le bras un instant pour montrer un message. */
  montrer(): void {
    this.jusqua = performance.now() + DIEGESE.coupOeil_s * 1000;
  }

  /**
   * `visible` : à pied. `baisse` : les mains tiennent autre chose. `neuf` : le carnet a du neuf
   * (perle dorée, en bas).
   */
  mettreAJour(
    dt: number,
    i: InfosBracelet,
    e: { visible: boolean; baisse: boolean; neuf: boolean; echelle: number; elan: Vec3 },
  ): void {
    this.racine.setEnabled(e.visible && !e.baisse);
    if (e.baisse) this.tenu = false;
    this.leve = e.visible
      ? glisser(
          this.leve,
          this.tenu || performance.now() < this.jusqua ? 1 : 0,
          dt,
          DIEGESE.geste_s,
        )
      : 0;
    const l = lireBracelet(i);
    this.lecture = l;
    if (!e.visible || e.baisse) return;
    const k = adoucir(this.leve);
    // Au repos, le bras suit un peu la respiration.
    const souffle = Math.sin(performance.now() * 0.0016) * 0.006 * (1 - k);
    Vector3.LerpToRef(POSES.repos.p, POSES.leve.p, k, this.racine.position);
    // La foulée, le saut et le jetpack l'entraînent ; levé pour lire, il se cale.
    const suit = (1 - 0.92 * k) * ECHELLE;
    this.racine.position.addInPlaceFromFloats(
      e.elan.x * suit,
      e.elan.y * suit + souffle,
      e.elan.z * suit,
    );
    const r = Vector3.Lerp(POSES.repos.r, POSES.leve.r, k);
    Quaternion.RotationYawPitchRollToRef(r.y, r.x, r.z, this.racine.rotationQuaternion!);

    const J = DIEGESE.perlesJauge;
    const bat = 0.5 + 0.5 * Math.sin(performance.now() * (l.alerte === 2 ? 0.014 : 0.007));
    const air = l.alerte ? ROUGE : l.o2 < J / 3 ? AMBRE : O2;
    for (let p = 0; p < J; p++) {
      const o = Math.max(0, Math.min(1, l.o2 - p));
      this.teindre(p, air, l.alerte ? Math.max(o * (0.35 + 0.65 * bat), p < 2 ? bat : 0) : o);
      const j = Math.max(0, Math.min(1, l.jetpack - p));
      this.teindre(J + p, l.jetpack < J * 0.15 ? AMBRE : JET, j);
    }
    // Repères sur la couronne : dehors au-dessus, dedans au-dessous.
    const cap = (i.cap_deg * Math.PI) / 180;
    this.couronne.rotation.z = cap;
    for (let n = 0; n < DIEGESE.reperesMax; n++) {
      const rep = i.reperes[n];
      const q = 2 * J + n;
      const a = rep ? (rep.azimut_deg * Math.PI) / 180 - cap : 0;
      const taille = rep ? (rep.genre === 'vaisseau' ? 0.0052 : 0.0033) : 0;
      this.poser(q, a, CADRAN.repere + (rep?.niveau ?? 0) * 0.0052, taille, -0.003);
      this.teindre(q, rep?.couleur ? rvb(rep.couleur) : REPERES[rep?.genre ?? 'visite']!);
    }
    const c = this.n - 1;
    this.poser(c, Math.PI, CADRAN.jauge, e.neuf ? 0.0062 : 0.0045);
    this.teindre(
      c,
      [1, 0.78, 0.25],
      e.neuf ? 0.55 + 0.45 * Math.sin(performance.now() * 0.005) : 0,
    );
    this.perles.thinInstanceBufferUpdated('matrix');
    this.perles.thinInstanceBufferUpdated('color');

    if (!this.couronneFaite) {
      this.couronneFaite = true;
      this.toile.peindre('couronne', (ctx) => dessinerCouronne(ctx, 512));
    }
    // Bras baissé, le cadran se lit à peine : on le tient à jour de loin en loin.
    const now = performance.now();
    if (this.leve > 0.05 || now > this.prochainDessin) {
      this.prochainDessin = now + 5000;
      this.toile.peindre(cleBracelet(l, i.globe, e.echelle), (ctx) =>
        dessinerCadran(ctx, l, i.globe, e.echelle, i.avertissement),
      );
    }
  }
}
