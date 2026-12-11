import type { Scene } from '@babylonjs/core/scene';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VILLAGE } from '../config/valeurs';
import type { Village, PosePrefab } from '../monde/village/village';
import type { PrefabDef } from '../monde/village/prefabs';
import { length, sub } from '../physics/vec3';
import { chargerAsset } from './assets/chargeur';
import type { VueCorps } from './vueCorps';
import { Eau } from './eau';

/**
 * Rendu du village de Claie (EVO-06 S2) : un jeu de maillages par prefab et par niveau de détail,
 * instanciés par thin instances (un draw call par matériau et par LOD affiché, quel que soit le
 * nombre de maisons). Les LOD sont réattribués toutes les `majLod_images` images selon la
 * distance à la caméra ; au loin, les saules passent en imposteur (deux plans croisés, atlas
 * rendu par pcob). Tout est rangé sous la racine d'Osier : éclairé, et porteur d'ombres (S1).
 *
 * Repère : le chargeur glTF de Babylon passe du glTF au repère gaucher en inversant x ; le
 * catalogue des collisions (`content/prefabs-claie.json`) inverse z. Les deux diffèrent d'une
 * rotation de 180° autour de y, appliquée ici à chaque instance : visuel et collisions coïncident.
 */
interface Lot {
  def: PrefabDef;
  poses: PosePrefab[];
  /** Maillages par LOD (0, 1, 2), avec leur matrice dans le repère du prefab. */
  lods: { mesh: Mesh; local: Matrix }[][];
  imposteur: Mesh | null;
  /** Placement (prefab → corps) de chaque pose. */
  placements: Matrix[];
}

const DEMI_TOUR = Matrix.RotationY(Math.PI);

export class VueVillage {
  private readonly lots: Lot[] = [];
  private readonly observateur: Observer<Scene>;
  private images = 0;
  private derniere = new Vector3(Infinity, 0, 0);
  readonly eau: Eau;
  /** Draw calls attendus (lots non vides × matériaux), pour le banc et les tests. */
  pret = false;

  constructor(
    private readonly scene: Scene,
    private readonly vue: VueCorps,
    private readonly village: Village,
  ) {
    this.eau = new Eau(scene, vue.racine, village);
    this.observateur = scene.onBeforeRenderObservable.add(() => this.mettreAJour());
    void this.charger();
  }

  private async charger(): Promise<void> {
    const parPrefab = new Map<string, PosePrefab[]>();
    for (const p of this.village.poses) {
      const l = parPrefab.get(p.def.id) ?? [];
      l.push(p);
      parPrefab.set(p.def.id, l);
    }
    await Promise.all(
      [...parPrefab.values()].map(async (poses) => {
        const def = poses[0]!.def;
        try {
          const c = await chargerAsset(this.scene, def.chemin);
          const inst = c.instantiateModelsToScene((n) => `vil-${def.id}-${n}`, false, { doNotInstantiate: true });
          const lods: { mesh: Mesh; local: Matrix }[][] = [[], [], []];
          for (const racine of inst.rootNodes) racine.computeWorldMatrix(true);
          for (const racine of inst.rootNodes)
            for (const m of racine.getChildMeshes(false) as AbstractMesh[]) {
              let n: { name: string; parent: unknown } | null = m;
              let niveau = -1;
              while (n) {
                const k = /LOD(\d)$/.exec(n.name);
                if (k) {
                  niveau = Number(k[1]);
                  break;
                }
                if (n.name.includes('COL_')) break;
                n = n.parent as { name: string; parent: unknown } | null;
              }
              if (niveau < 0 || niveau > 2 || !(m instanceof Mesh) || !m.getTotalVertices()) continue;
              m.computeWorldMatrix(true);
              const local = m.getWorldMatrix().clone();
              lods[niveau]!.push({ mesh: m, local });
            }
          for (const l of lods)
            for (const { mesh } of l) {
              mesh.setParent(null);
              mesh.parent = this.vue.racine;
              mesh.position.setAll(0);
              mesh.rotationQuaternion = Quaternion.Identity();
              mesh.scaling.setAll(1);
              mesh.alwaysSelectAsActiveMesh = true;
              mesh.isPickable = false;
              // Seul le LOD0 projette des ombres : les LOD1/2 prennent le préfixe « imp- » que
              // lumiere.ts exclut des cartes d'ombre (3 cascades = 3 draw calls de plus chacun).
              mesh.name = `${l === lods[0] ? 'vil' : 'imp-vil'}-${def.id}-${mesh.name}`;
            }
          for (const r of inst.rootNodes) if (r.getChildMeshes().length === 0) r.dispose();
          const placements = poses.map((p) => {
            const s = p.echelle;
            return Matrix.Compose(
              new Vector3(s, s, s),
              new Quaternion(p.q.x, p.q.y, p.q.z, p.q.w),
              new Vector3(p.origine.x, p.origine.y, p.origine.z),
            );
          });
          this.lots.push({ def, poses, lods, imposteur: this.imposteur(def), placements });
        } catch (e) {
          console.warn(`village : ${def.chemin} introuvable`, e);
        }
      }),
    );
    this.pret = true;
    this.derniere.set(Infinity, 0, 0);
  }

  /** Deux plans croisés texturés par l'atlas (vues 0 et 90°), pour les saules au loin. */
  private imposteur(def: PrefabDef): Mesh | null {
    const im = def.imposteur;
    if (!im) return null;
    const [l, h] = im.cadre_m;
    const pos: number[] = [];
    const uv: number[] = [];
    const ind: number[] = [];
    // Atlas 4 × 2 : vue 0 en haut à gauche, vue 2 (90°) en haut, troisième colonne.
    const vues: [number, number][] = [
      [0, 0],
      [2, 0],
    ];
    vues.forEach(([col, lig], k) => {
      const ax = k === 0 ? [1, 0] : [0, 1];
      const b = pos.length / 3;
      for (const [s, t] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ] as const) {
        pos.push((ax[0]! * s * l) / 2, t * h, (ax[1]! * s * l) / 2);
        uv.push((col + (s + 1) / 2) / 4, 1 - (lig + 1 - t) / 2);
      }
      ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const m = new Mesh(`imp-${def.id}`, this.scene);
    const vd = new VertexData();
    vd.positions = pos;
    vd.uvs = uv;
    vd.indices = ind;
    const nrm: number[] = [];
    VertexData.ComputeNormals(pos, ind, nrm);
    vd.normals = nrm;
    vd.applyToMesh(m);
    const mat = new StandardMaterial(`imp-${def.id}`, this.scene);
    const tex = new Texture(`${import.meta.env.BASE_URL}assets/${im.fichier}`, this.scene);
    tex.hasAlpha = true;
    mat.diffuseTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.backFaceCulling = false;
    mat.specularColor = Color3.Black();
    mat.transparencyMode = 1; // ALPHATEST
    m.material = mat;
    m.parent = this.vue.racine;
    m.alwaysSelectAsActiveMesh = true;
    m.isPickable = false;
    return m;
  }

  private mettreAJour(): void {
    const racine = this.vue.racine;
    const cam = this.vue.camLocal;
    const loin = length(cam) - this.village.rayon > VILLAGE.visibleJusqua_m || !racine.isEnabled();
    for (const l of this.lots) {
      for (const niv of l.lods) for (const { mesh } of niv) mesh.setEnabled(!loin);
      l.imposteur?.setEnabled(!loin);
    }
    this.eau.mesh.setEnabled(!loin);
    if (loin || !this.pret) return;
    this.eau.animer(this.scene.getEngine().getDeltaTime() / 1000);
    this.images++;
    const c = new Vector3(cam.x, cam.y, cam.z);
    if (this.images % VILLAGE.majLod_images !== 0 && Vector3.Distance(c, this.derniere) < 4) return;
    this.derniere = c;
    for (const l of this.lots) this.repartir(l, cam);
  }

  /** Réattribue chaque pose à un LOD (ou à l'imposteur) selon sa distance à la caméra. */
  private repartir(l: Lot, cam: { x: number; y: number; z: number }): void {
    const seaux: Matrix[][] = [[], [], [], []];
    l.poses.forEach((p, i) => {
      const d = length(sub(p.origine, cam));
      const niveau =
        d < VILLAGE.lod1_m ? 0 : d < VILLAGE.lod2_m ? 1 : d < VILLAGE.imposteur_m || !l.imposteur ? 2 : 3;
      seaux[niveau]!.push(l.placements[i]!);
    });
    for (let niv = 0; niv < 3; niv++)
      for (const { mesh, local } of l.lods[niv]!) {
        const ms = seaux[niv]!;
        const buf = new Float32Array(ms.length * 16);
        ms.forEach((P, k) => local.multiply(DEMI_TOUR).multiply(P).copyToArray(buf, k * 16));
        mesh.thinInstanceSetBuffer('matrix', buf, 16, false);
        mesh.setEnabled(ms.length > 0);
      }
    if (l.imposteur) {
      const ms = seaux[3]!;
      const buf = new Float32Array(ms.length * 16);
      ms.forEach((P, k) => P.copyToArray(buf, k * 16));
      l.imposteur.thinInstanceSetBuffer('matrix', buf, 16, false);
      l.imposteur.setEnabled(ms.length > 0);
    }
  }

  dispose(): void {
    this.scene.onBeforeRenderObservable.remove(this.observateur);
  }
}
