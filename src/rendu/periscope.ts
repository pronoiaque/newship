import type { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Constants } from '@babylonjs/core/Engines/constants';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PERISCOPE as P } from '../config/valeurs';
import { OCULAIRE, axesOculaire, construirePeriscope } from '../modeles/periscope';
import type { MatieresNasse } from './matieresNasse';

/** Dessinés de haut pour rien : lueurs, balises, herbe. */
const IGNORES = /^(atm-|imp-|balises-|veg-|COL_)/;

/**
 * Périscope d'atterrissage : une tige de cuivre sort derrière le pupitre près du sol ; son écran
 * rond montre ce qu'il y a sous la Nasse (avant en haut). Replié, il n'existe pas : ni objet dessiné,
 * ni passe de rendu.
 */
export class Periscope {
  readonly noeud: TransformNode;
  readonly meshes: Mesh[];
  private readonly rtt: RenderTargetTexture;
  private readonly camera: FreeCamera;
  private readonly plans = Array.from({ length: 6 }, () => new Plane(0, 0, 0, 0));
  private readonly liste: AbstractMesh[] = [];
  private racine: TransformNode | null = null;
  /** 0 = replié, 1 = sorti. */
  sortie = 0;
  private voulu = false;
  private dernier = -Infinity;
  /** Passes de rendu faites (mesure). */
  passes = 0;

  constructor(
    private readonly scene: Scene,
    support: TransformNode,
    vaisseau: TransformNode,
    matieres: MatieresNasse,
  ) {
    this.noeud = new TransformNode('v-periscope', scene);
    this.noeud.parent = support;
    this.meshes = matieres.poser(construirePeriscope(), 'v-int-periscope', this.noeud);

    this.camera = new FreeCamera('periscope', Vector3.Zero(), scene, false);
    this.camera.inputs.clear();
    this.camera.parent = vaisseau;
    this.camera.position.set(OCULAIRE.objectif.x, OCULAIRE.objectif.y, OCULAIRE.objectif.z);
    this.camera.rotationQuaternion = Quaternion.RotationAxis(new Vector3(1, 0, 0), Math.PI / 2);
    this.camera.minZ = 0.3;
    this.camera.maxZ = P.portee_m;
    this.camera.fov = (P.champ_deg * Math.PI) / 180;

    this.rtt = new RenderTargetTexture('periscope', P.taille_px, scene, {
      generateMipMaps: false,
      type: Constants.TEXTURETYPE_HALF_FLOAT,
    });
    this.rtt.activeCamera = this.camera;
    this.rtt.clearColor = new Color4(0.02, 0.03, 0.05, 1);
    this.rtt.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    this.rtt.renderList = this.liste;
    this.rtt.onAfterRenderObservable.add(() => this.passes++);

    const verre = CreateDisc(
      'v-int-ecran',
      { radius: OCULAIRE.rayon + 0.013, tessellation: 40 },
      scene,
    );
    // Le disque de Babylon met v = 0 en haut ; l'image rendue, en bas. L'avant doit être en haut.
    const uv = verre.getVerticesData('uv')!;
    verre.setVerticesData(
      'uv',
      Float32Array.from(uv, (x, i) => (i % 2 ? 1 - x : x)),
    );
    const m = new PBRMaterial('mat-periscope', scene);
    m.unlit = true;
    m.albedoTexture = this.rtt;
    this.rtt.gammaSpace = false;
    m.backFaceCulling = false;
    verre.material = m;
    verre.parent = this.noeud;
    const { centre } = OCULAIRE;
    const { n, haut } = axesOculaire;
    verre.position.set(centre.x, centre.y, centre.z);
    verre.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(
      Vector3.Cross(new Vector3(haut.x, haut.y, haut.z), new Vector3(-n.x, -n.y, -n.z)),
      new Vector3(haut.x, haut.y, haut.z),
      new Vector3(-n.x, -n.y, -n.z),
    );
    this.meshes.push(verre);
    for (const x of this.meshes) x.isPickable = false;
    this.noeud.setEnabled(false);
  }

  /**
   * `altitude` au-dessus du relief ; `actif` : pilote aux commandes, en vol, œil dans la cabine ;
   * `racine` : nœud du monde survolé.
   */
  mettreAJour(
    dt: number,
    maintenant: number,
    actif: boolean,
    altitude: number,
    racine: TransformNode | null,
  ): void {
    this.voulu = actif && !!racine && altitude < (this.voulu ? P.altitude_repli_m : P.altitude_m);
    const pas = dt / P.deploiement_s;
    this.sortie = Math.max(0, Math.min(1, this.sortie + (this.voulu ? pas : -pas)));
    const visible = this.sortie > 0;
    if (this.noeud.isEnabled(false) !== visible) this.noeud.setEnabled(visible);
    const cibles = this.scene.customRenderTargets;
    const i = cibles.indexOf(this.rtt);
    if (!visible) {
      if (i >= 0) cibles.splice(i, 1);
      this.liste.length = 0;
      return;
    }
    if (i < 0) cibles.push(this.rtt);
    const k = this.sortie * this.sortie * (3 - 2 * this.sortie);
    this.noeud.position.y = -OCULAIRE.course * (1 - k);
    this.racine = racine ?? this.racine;
    if (maintenant - this.dernier < 1 / P.cadence_hz - 0.004) return;
    this.dernier = maintenant;
    this.choisir();
    this.rtt.resetRefreshCounter();
  }

  /** Ce que voit l'objectif : Babylon ne trie pas la liste d'une texture de rendu. */
  private choisir(): void {
    this.liste.length = 0;
    if (!this.racine) return;
    this.camera.computeWorldMatrix();
    const mat = this.camera.getViewMatrix(true).multiply(this.camera.getProjectionMatrix());
    Frustum.GetPlanesToRef(mat, this.plans);
    for (const m of this.racine.getChildMeshes(false)) {
      if (!m.isEnabled() || !m.isVisible || IGNORES.test(m.name)) continue;
      const s = m.getBoundingInfo().boundingSphere;
      if (this.plans.every((p) => p.dotCoordinate(s.centerWorld) > -s.radiusWorld))
        this.liste.push(m);
    }
  }

  /** Maillages dessinés à la dernière passe (mesure). */
  get dessines(): number {
    return this.liste.length;
  }
}
