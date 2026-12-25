import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { Light } from '@babylonjs/core/Lights/light';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { RENDU } from '../config/valeurs';
import type { PreReglages } from '../config/preReglages';
import type { Vec3 } from '../physics/vec3';

/** Bit de couche des maillages du corps proche (hors du masque de la caméra, 0x0FFFFFFF). */
export const MASQUE_PROCHE = 0x10000000;
const MASQUE_NORMAL = 0x0fffffff;

/** Maillages qui ne projettent pas d'ombre (voiles, lueurs, balises). */
const SANS_OMBRE = /^(atm-|nuages-|imp-|balises-|halo|fond-|v-flamme|v-verre|COL_|jet-)/;
const PROCHE_SEULEMENT = /^(tuile-|galets-)/;
const RECOIT_SEULEMENT =
  /^(veg-|galets-loin|lit-riviere|eau-riviere|v-int-|grotte-|tuile-lisiere-)/;

/**
 * Lumière du corps proche (EVO-06 S1) : la Veilleuse est une lumière ponctuelle pour tout le
 * système, mais le corps où se trouve le joueur est éclairé par une **directionnelle** de même
 * couleur, la seule qui porte des ombres en cascades (CSM). Le partage se fait par masque de
 * couche : la ponctuelle exclut `MASQUE_PROCHE`, la directionnelle ne touche que lui.
 */
/** Profondeur (m) où commence à servir une cascade, fondu compris ; 0 si Babylon ne la donne plus. */
function debutCascade(csm: CascadedShadowGenerator, passe: number): number {
  if (!passe) return 0;
  const { _viewSpaceFrustumsZ: z } = csm as unknown as { _viewSpaceFrustumsZ?: number[] };
  const [avant, fin] = [passe > 1 ? z?.[passe - 2] : 0, z?.[passe - 1]];
  if (avant === undefined || !fin) return 0;
  return fin - (fin - avant) * csm.cascadeBlendPercentage * 2;
}

export class LumiereProche {
  readonly soleil: DirectionalLight;
  private csm: CascadedShadowGenerator | null = null;
  private racine: TransformNode | null = null;
  private readonly observateur: Observer<AbstractMesh>;
  private enAttente = new Set<AbstractMesh>();

  constructor(
    private readonly scene: Scene,
    private readonly camera: Camera,
    private readonly ponctuelle: Light,
    private readonly preReglages: PreReglages,
  ) {
    this.soleil = new DirectionalLight('soleil-proche', new Vector3(0, -1, 0), scene);
    this.soleil.intensity = ponctuelle.intensity;
    this.soleil.diffuse = ponctuelle.diffuse.clone();
    this.soleil.specular = Color3.Black();
    this.soleil.includeOnlyWithLayerMask = MASQUE_PROCHE;
    ponctuelle.excludeWithLayerMask = MASQUE_PROCHE;
    this.creerOmbres();
    preReglages.surChangement(() => this.creerOmbres());
    // Les tuiles et assets créés plus tard : leur parent est posé juste après la création.
    this.observateur = scene.onNewMeshAddedObservable.add((m) => this.enAttente.add(m));
  }

  private creerOmbres(): void {
    this.csm?.dispose();
    this.csm = null;
    const p = this.preReglages.valeurs;
    if (p.cascades <= 0) return;
    const csm = new CascadedShadowGenerator(p.tailleOmbre, this.soleil, true, this.camera);
    csm.numCascades = p.cascades;
    csm.shadowMaxZ = RENDU.ombreDistance;
    csm.lambda = RENDU.ombreLambda;
    csm.stabilizeCascades = true;
    csm.depthClamp = true;
    csm.usePercentageCloserFiltering = true;
    csm.filteringQuality =
      p.tailleOmbre >= 2048 ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_LOW;
    csm.bias = RENDU.ombreBiais;
    csm.normalBias = RENDU.ombreBiaisNormal;
    csm.transparencyShadow = false;
    // Babylon ne trie pas les projeteurs par cascade : sans filtre, toutes les tuiles actives du
    // corps (des centaines) seraient redessinées dans chaque cascade. On garde, par cascade, ce
    // qui est actif et dans son volume de lumière (plans latéraux et lointain ; pas le plan proche,
    // pour qu'un objet entre la Veilleuse et la cascade porte toujours son ombre).
    const carte = csm.getShadowMap()!;
    const plans = Array.from({ length: 6 }, () => new Plane(0, 0, 0, 0));
    const caches = new Map<number, { frame: number; liste: AbstractMesh[] }>();
    carte.getCustomRenderList = (passe, liste, n) => {
      const id = this.scene.getRenderId();
      const cache = caches.get(passe);
      if (cache?.frame === id) return cache.liste;
      const mat = csm.getCascadeTransformMatrix(passe);
      const garde: AbstractMesh[] = [];
      const oeil = this.camera.globalPosition;
      const debut = debutCascade(csm, passe);
      const portee = this.porteeOmbre(oeil);
      if (mat) Frustum.GetPlanesToRef(mat, plans);
      for (let i = 0; i < n; i++) {
        const m = liste?.[i];
        if (!m || !m.isEnabled() || !m.isVisible || !m.subMeshes?.length) continue;
        // Le relief et les galets ne portent d'ombre que dans les cascades proches (coût : des centaines
        // de tuiles, 1 800 galets).
        if (passe >= RENDU.ombreCascadesRelief && PROCHE_SEULEMENT.test(m.name)) continue;
        // Sans boîte tenue à jour, pas de tri possible.
        if (mat && !m.doNotSyncBoundingInfo) {
          const s = m.getBoundingInfo().boundingSphere;
          // Une ombre de quelques pixels ne vaut pas un dessin.
          const loin = Vector3.Distance(s.centerWorld, oeil);
          const seuil = m.name.startsWith('pnj-') ? RENDU.ombreAnglePnj : RENDU.ombreAngleMin;
          if (s.radiusWorld < loin * seuil) continue;
          // Sa silhouette et son ombre tiennent dans les cascades plus proches : celle-ci ne servirait pas.
          if (loin + s.radiusWorld * (1 + portee) < debut) continue;
          let dedans = true;
          for (let k = 1; k < 6 && dedans; k++) {
            if (plans[k]!.dotCoordinate(s.centerWorld) < -s.radiusWorld) dedans = false;
          }
          if (!dedans) continue;
        }
        garde.push(m);
      }
      caches.set(passe, { frame: id, liste: garde });
      return garde;
    };
    this.csm = csm;
    if (this.racine) this.marquer(this.racine, true);
  }

  /** Longueur de l'ombre d'un objet au sol, en rayons de cet objet (`Infinity` : soleil rasant). */
  private porteeOmbre(oeil: Vector3): number {
    const c = this.racine?.getAbsolutePosition();
    if (!c) return Infinity;
    const haut = oeil.subtract(c).normalize();
    const s = -Vector3.Dot(this.soleil.direction, haut) / this.soleil.direction.length();
    // Le sol en pente peut l'allonger encore : on compte large, et rien sous 9 degrés.
    return s > 0.15 ? 4 / Math.tan(Math.asin(Math.min(1, s))) + 1 : Infinity;
  }

  /** Nombre de cascades actives (0 = pas d'ombres). */
  get cascades(): number {
    return this.csm?.numCascades ?? 0;
  }

  /**
   * À chaque frame : `racine` = nœud du corps proche (ou null dans l'espace), `dirLumiere` =
   * direction de propagation de la lumière (de la Veilleuse vers le corps), `porteurs` = nœuds
   * mobiles éclairés comme le corps (vaisseau).
   */
  mettreAJour(racine: TransformNode | null, dirLumiere: Vec3, porteurs: TransformNode[]): void {
    this.soleil.direction.set(dirLumiere.x, dirLumiere.y, dirLumiere.z);
    if (racine !== this.racine) {
      if (this.racine) this.marquer(this.racine, false);
      for (const n of porteurs) this.marquer(n, false);
      this.racine = racine;
      if (racine) {
        this.marquer(racine, true);
        for (const n of porteurs) this.marquer(n, true);
      }
    }
    // `setEnabled` fait revoir ses lumières à chaque objet de la scène, même sans changement.
    if (this.soleil.isEnabled(false) !== (racine !== null)) this.soleil.setEnabled(racine !== null);
    if (this.enAttente.size && this.racine) {
      for (const m of this.enAttente) {
        if (m.isDisposed()) continue;
        const proche = m.isDescendantOf(this.racine) || porteurs.some((n) => m.isDescendantOf(n));
        if (proche) this.marquerMaillage(m, true);
      }
      this.enAttente.clear();
    } else this.enAttente.clear();
  }

  private marquer(n: TransformNode, proche: boolean): void {
    for (const m of n.getChildMeshes(false)) this.marquerMaillage(m, proche);
  }

  private marquerMaillage(m: AbstractMesh, proche: boolean): void {
    m.layerMask = proche ? MASQUE_NORMAL | MASQUE_PROCHE : MASQUE_NORMAL;
    const ombre = proche && !SANS_OMBRE.test(m.name);
    m.receiveShadows = ombre;
    const carte = this.csm?.getShadowMap();
    if (!carte?.renderList) return;
    // La végétation reçoit les ombres sans en projeter (des milliers d'instances par cascade).
    const projette = ombre && !RECOIT_SEULEMENT.test(m.name);
    const i = carte.renderList.indexOf(m);
    if (projette && i < 0) carte.renderList.push(m);
    else if (!projette && i >= 0) carte.renderList.splice(i, 1);
  }

  dispose(): void {
    this.scene.onNewMeshAddedObservable.remove(this.observateur);
    this.csm?.dispose();
    this.soleil.dispose();
  }
}
