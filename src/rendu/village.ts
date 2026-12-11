import type { Scene } from '@babylonjs/core/scene';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { VILLAGE } from '../config/valeurs';
import type { Village, PosePrefab } from '../monde/village/village';
import type { PrefabDef } from '../monde/village/prefabs';
import { type Vec3, length, sub } from '../physics/vec3';
import { chargerAsset } from './assets/chargeur';
import type { VueCorps } from './vueCorps';
import { Eau } from './eau';

/**
 * Rendu du village de Claie (EVO-06 S2). Le village est statique : il est découpé en secteurs
 * (le fond, puis 8 secteurs angulaires sur deux anneaux) et, au chargement, chaque secteur fusionne
 * ses prefabs en **un maillage par matériau et par niveau de détail**. À l'affichage, chaque
 * secteur montre un seul niveau selon sa distance à la caméra (LOD0, LOD1, LOD2, puis LOD2 avec les
 * saules en imposteur). Seuls les secteurs en LOD0 portent des ombres. Le nombre de draw calls ne
 * dépend plus du nombre de types de prefabs (S3 en ajoutera beaucoup).
 *
 * Repère : le chargeur glTF de Babylon passe du glTF au repère gaucher en inversant x ; le
 * catalogue des collisions (`content/prefabs-claie.json`) inverse z. Les deux diffèrent d'une
 * rotation de 180° autour de y, appliquée ici à chaque pose : visuel et collisions coïncident.
 */
interface Source {
  def: PrefabDef;
  /** Maillages par LOD (0, 1, 2), avec leur matrice dans le repère du prefab. */
  lods: { mesh: Mesh; local: Matrix }[][];
}

interface Secteur {
  centre: Vec3;
  rayon: number;
  /** Maillages fusionnés par niveau (0, 1, 2, 3 = loin). */
  niveaux: Mesh[][];
  actif: number;
}

const DEMI_TOUR = Matrix.RotationY(Math.PI);

export class VueVillage {
  private readonly secteurs: Secteur[] = [];
  private readonly observateur: Observer<Scene>;
  private images = 0;
  readonly eau: Eau;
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

  /** Secteur d'une pose : 0 = le fond, puis 8 secteurs angulaires × 2 anneaux. */
  private static secteurDe(p: PosePrefab): number {
    const s = Math.hypot(p.x, p.z);
    if (s < 30) return 0;
    const a = Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / (2 * Math.PI)) * 8) % 8;
    return 1 + a + (s < 65 ? 0 : 8);
  }

  private async charger(): Promise<void> {
    const sources = new Map<string, Source>();
    const ids = [...new Set(this.village.poses.map((p) => p.def.id))];
    await Promise.all(
      ids.map(async (id) => {
        const def = this.village.poses.find((p) => p.def.id === id)!.def;
        try {
          sources.set(id, { def, lods: await this.lods(def) });
        } catch (e) {
          console.warn(`village : ${def.chemin} introuvable`, e);
        }
      }),
    );
    // Regroupement des poses par secteur.
    const parSecteur = new Map<number, PosePrefab[]>();
    for (const p of this.village.poses) {
      const k = VueVillage.secteurDe(p);
      parSecteur.set(k, [...(parSecteur.get(k) ?? []), p]);
    }
    const materiaux = new Map<string, Material>();
    for (const [k, poses] of parSecteur) {
      const niveaux: Mesh[][] = [[], [], [], []];
      for (let niv = 0; niv < 4; niv++) {
        // Par matériau : liste des (géométrie, matrice).
        const lots = new Map<string, { mat: Material | null; vd: VertexData[] }>();
        for (const p of poses) {
          const src = sources.get(p.def.id);
          if (!src) continue;
          const P = Matrix.Compose(
            new Vector3(p.echelle, p.echelle, p.echelle),
            new Quaternion(p.q.x, p.q.y, p.q.z, p.q.w),
            new Vector3(p.origine.x, p.origine.y, p.origine.z),
          );
          if (niv === 3 && p.def.imposteur) {
            const imp = this.imposteur(p.def, materiaux);
            const l = lots.get(imp.mat.name) ?? { mat: imp.mat, vd: [] };
            const vd = new VertexData();
            vd.positions = imp.vd.positions!.slice();
            vd.normals = imp.vd.normals!.slice();
            vd.uvs = imp.vd.uvs!.slice();
            vd.indices = imp.vd.indices!.slice();
            vd.transform(P);
            l.vd.push(vd);
            lots.set(imp.mat.name, l);
            continue;
          }
          for (const { mesh, local } of src.lods[Math.min(niv, 2)]!) {
            const M = local.multiply(DEMI_TOUR).multiply(P);
            const sous = mesh.subMeshes ?? [];
            const multi = mesh.material && 'subMaterials' in mesh.material;
            for (const sm of sous.length ? sous : [null]) {
              const mat =
                multi && sm
                  ? ((mesh.material as unknown as { subMaterials: Material[] }).subMaterials[
                      sm.materialIndex
                    ] ?? null)
                  : mesh.material;
              const vd = extraire(mesh, sm);
              vd.transform(M);
              const cle = mat?.name ?? 'sans';
              const l = lots.get(cle) ?? { mat, vd: [] };
              l.vd.push(vd);
              lots.set(cle, l);
            }
          }
        }
        for (const [cle, { mat, vd }] of lots) {
          if (!vd.length) continue;
          const tout = vd[0]!;
          if (vd.length > 1) tout.merge(vd.slice(1), true);
          const ombre = niv === 0 && !cle.includes('feuillage');
          const m = new Mesh(`${ombre ? 'vil' : 'imp-vil'}-s${k}-l${niv}-${cle}`, this.scene);
          tout.applyToMesh(m);
          m.material = mat;
          m.parent = this.vue.racine;
          m.isPickable = false;
          m.setEnabled(false);
          niveaux[niv]!.push(m);
        }
      }
      let cx = 0,
        cy = 0,
        cz = 0;
      for (const p of poses) {
        cx += p.origine.x / poses.length;
        cy += p.origine.y / poses.length;
        cz += p.origine.z / poses.length;
      }
      const centre = { x: cx, y: cy, z: cz };
      const rayon = Math.max(...poses.map((p) => length(sub(p.origine, centre))));
      this.secteurs.push({ centre, rayon, niveaux, actif: -1 });
    }
    // Les sources ne servent plus : on libère leurs maillages.
    for (const s of sources.values())
      for (const l of s.lods) for (const { mesh } of l) mesh.dispose(false, false);
    this.pret = true;
  }

  /** Maillages LOD0/1/2 d'un prefab (instanciés une fois, hors scène visible). */
  private async lods(def: PrefabDef): Promise<{ mesh: Mesh; local: Matrix }[][]> {
    const c = await chargerAsset(this.scene, def.chemin);
    const inst = c.instantiateModelsToScene((n) => `src-${def.id}-${n}`, false, {
      doNotInstantiate: true,
    });
    const lods: { mesh: Mesh; local: Matrix }[][] = [[], [], []];
    for (const r of inst.rootNodes) r.computeWorldMatrix(true);
    for (const r of inst.rootNodes)
      for (const m of r.getChildMeshes(false) as AbstractMesh[]) {
        let n: { name: string; parent: unknown } | null = m;
        let niveau = -1;
        while (n) {
          const k = /LOD(\d)$/.exec(n.name);
          if (k) {
            niveau = Number(k[1]);
            break;
          }
          n = n.parent as { name: string; parent: unknown } | null;
        }
        m.setEnabled(false);
        if (niveau < 0 || niveau > 2 || !(m instanceof Mesh) || !m.getTotalVertices()) continue;
        lods[niveau]!.push({ mesh: m, local: m.computeWorldMatrix(true).clone() });
      }
    return lods;
  }

  /** Deux plans croisés texturés par l'atlas (vues 0 et 90°), pour les saules au loin. */
  private imposteur(
    def: PrefabDef,
    cache: Map<string, Material>,
  ): { vd: VertexData; mat: Material } {
    const im = def.imposteur!;
    const [l, h] = im.cadre_m;
    const pos: number[] = [];
    const uv: number[] = [];
    const ind: number[] = [];
    [0, 2].forEach((col, k) => {
      const b = pos.length / 3;
      for (const [s, t] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ] as const) {
        pos.push(k === 0 ? (s * l) / 2 : 0, t * h, k === 0 ? 0 : (s * l) / 2);
        uv.push((col + (s + 1) / 2) / 4, 0.5 + t * 0.5);
      }
      ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const vd = new VertexData();
    vd.positions = pos;
    vd.uvs = uv;
    vd.indices = ind;
    const nrm: number[] = [];
    VertexData.ComputeNormals(pos, ind, nrm);
    vd.normals = nrm;
    const nom = `imp-${def.id}`;
    let mat = cache.get(nom);
    if (!mat) {
      const m = new StandardMaterial(nom, this.scene);
      const tex = new Texture(`${import.meta.env.BASE_URL}assets/${im.fichier}`, this.scene);
      tex.hasAlpha = true;
      m.diffuseTexture = tex;
      m.useAlphaFromDiffuseTexture = true;
      m.backFaceCulling = false;
      m.specularColor = Color3.Black();
      m.transparencyMode = 1; // ALPHATEST
      cache.set(nom, (mat = m));
    }
    return { vd, mat };
  }

  private mettreAJour(): void {
    const cam = this.vue.camLocal;
    const loin =
      length(cam) - this.village.rayon > VILLAGE.visibleJusqua_m || !this.vue.racine.isEnabled();
    if (!this.eau.mesh.isDisposed()) this.eau.mesh.setEnabled(!loin);
    if (!this.pret) return;
    if (!loin) this.eau.animer(this.scene.getEngine().getDeltaTime() / 1000);
    if (++this.images % VILLAGE.majLod_images !== 0 && !loin) return;
    for (const s of this.secteurs) {
      const d = Math.max(0, length(sub(s.centre, cam)) - s.rayon);
      const niv = loin
        ? -1
        : d < VILLAGE.lod1_m
          ? 0
          : d < VILLAGE.lod2_m
            ? 1
            : d < VILLAGE.imposteur_m
              ? 2
              : 3;
      if (niv === s.actif) continue;
      s.niveaux.forEach((ms, i) => ms.forEach((m) => m.setEnabled(i === niv)));
      s.actif = niv;
    }
  }

  /** Draw calls du village affiché (hors ombres) : maillages actifs. */
  get maillagesActifs(): number {
    return (
      this.secteurs.reduce((n, s) => n + (s.actif >= 0 ? s.niveaux[s.actif]!.length : 0), 0) + 1
    );
  }

  dispose(): void {
    this.scene.onBeforeRenderObservable.remove(this.observateur);
  }
}

/** Géométrie (positions, normales, UV, couleurs) d'un maillage, ou d'un de ses sous-maillages. */
function extraire(mesh: Mesh, sm: { indexStart: number; indexCount: number } | null): VertexData {
  const vd = VertexData.ExtractFromMesh(mesh, true, true);
  if (!sm || (sm.indexStart === 0 && sm.indexCount === vd.indices!.length)) return vd;
  const ind = Array.from(vd.indices!).slice(sm.indexStart, sm.indexStart + sm.indexCount);
  // Ré-indexation compacte des sommets utilisés.
  const map = new Map<number, number>();
  const out = new VertexData();
  const att = (src: ArrayLike<number> | null | undefined, n: number): number[] | null => {
    if (!src) return null;
    const r: number[] = [];
    for (const [v] of map) for (let k = 0; k < n; k++) r.push(src[v * n + k]!);
    return r;
  };
  const ind2 = ind.map((v) => {
    let w = map.get(v);
    if (w === undefined) map.set(v, (w = map.size));
    return w;
  });
  out.positions = att(vd.positions, 3);
  out.normals = att(vd.normals, 3);
  out.uvs = att(vd.uvs, 2);
  out.colors = att(vd.colors, 4);
  out.tangents = att(vd.tangents, 4);
  out.indices = ind2;
  return out;
}
