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
import { emprise } from '../monde/village/disposition';
import { Lanternes } from './lanternes';
import { Faune } from './faune';
import { Brises } from './particules';
import { Ambiances, type SourceAmbiance } from '../audio/ambiances';
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { PreReglages } from '../config/preReglages';
import { normalize } from '../physics/vec3';

/** Ce que le jeu prête au village (S3) : préréglages (lanternes) et audio (ambiances). */
export interface OptionsVillage {
  preReglages?: PreReglages;
  audio?: { graphe: { ctx: AudioContext; maitre: GainNode } | null };
}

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
  /** Distances de bascule LOD0 → 1 → 2 → 3. */
  seuils: [number, number, number];
}

const DEMI_TOUR = Matrix.RotationY(Math.PI);

export class VueVillage {
  private readonly secteurs: Secteur[] = [];
  private readonly observateur: Observer<Scene>;
  private images = 0;
  readonly eau: Eau;
  readonly lanternes: Lanternes;
  readonly faune: Faune;
  readonly brises: Brises;
  readonly ambiances: Ambiances;
  /** 0 en plein jour, 1 la nuit (soleil sous l'horizon du village). */
  nuit = 0;
  pret = false;

  constructor(
    private readonly scene: Scene,
    private readonly vue: VueCorps,
    private readonly village: Village,
    private readonly options: OptionsVillage = {},
  ) {
    this.eau = new Eau(scene, vue.racine, village);
    const niveau = options.preReglages?.niveau ?? 'haut';
    this.lanternes = new Lanternes(scene, vue.racine, village, VILLAGE.lanternes[niveau]);
    this.faune = new Faune(scene, vue.racine, village);
    this.brises = new Brises(scene, vue.racine, village);
    const xz = (noms: string[]): [number, number][] =>
      village.props.filter((p) => noms.includes(p.def.id.slice(11))).map((p) => [p.x, p.z]);
    const sources: SourceAmbiance[] = [
      { type: 'riviere', points: village.plan.riviere.points as [number, number][] },
      {
        type: 'atelier',
        points: xz(['etabli', 'maillet_billot', 'metier_tresser', 'ratelier_outils']),
      },
      { type: 'carillons', points: xz(['carillon', 'mobile']) },
      { type: 'ruches', points: xz(['ruche']) },
    ];
    this.ambiances = new Ambiances(sources.filter((x) => x.points.length));
    this.observateur = scene.onBeforeRenderObservable.add(() => this.mettreAJour());
    void this.charger();
  }

  /** Cellule d'un prop : 0 = le fond (r < 30 m), puis secteurs angulaires. */
  private static celluleProp(p: PosePrefab): number {
    if (Math.hypot(p.x, p.z) < 30) return 0;
    const n = VILLAGE.secteursProps;
    return 1 + (Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / (2 * Math.PI)) * n) % n);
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
    const toutes = [...this.village.poses, ...this.village.props];
    const ids = [...new Set(toutes.map((p) => p.def.id))];
    await Promise.all(
      ids.map(async (id) => {
        const def = toutes.find((p) => p.def.id === id)!.def;
        try {
          sources.set(id, { def, lods: await this.lods(def) });
        } catch (e) {
          console.warn(`village : ${def.chemin} introuvable`, e);
        }
      }),
    );
    // Regroupement : les prefabs par secteur (fond + 8 × 2) ; les props par quartiers de la combe
    // (le fond, puis `secteursProps` secteurs angulaires), avec leurs propres distances de LOD.
    // Peu de cellules : chaque cellule coûte un draw call par matériau.
    const parSecteur = new Map<number, PosePrefab[]>();
    for (const p of toutes) {
      const k = p.type === 'prop' ? 1000 + VueVillage.celluleProp(p) : VueVillage.secteurDe(p);
      parSecteur.set(k, [...(parSecteur.get(k) ?? []), p]);
    }
    const materiaux = new Map<string, Material>();
    // Géométrie extraite une fois par maillage source (et sous-maillage), copiée à chaque pose.
    const extraits = new Map<string, VertexData>();
    for (const [k, poses] of parSecteur) {
      const niveaux: Mesh[][] = [[], [], [], []];
      // Les props n'ont pas de niveau 3 (au-delà de leur portée, ils ne sont plus affichés).
      for (let niv = 0; niv < (k >= 1000 ? 3 : 4); niv++) {
        // Par matériau : liste des (géométrie, matrice).
        const lots = new Map<string, { mat: Material | null; vd: VertexData[] }>();
        for (const p of poses) {
          const src = sources.get(p.def.id);
          if (!src) continue;
          // Les petits props disparaissent au-delà du LOD1 (invisibles à 100 m).
          if (niv >= 2 && p.type === 'prop' && emprise(p.def) < VILLAGE.propPetit_m) continue;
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
              const cleSrc = `${mesh.uniqueId}:${sm ? sm.materialIndex + ':' + sm.indexStart : '-'}`;
              let brut = extraits.get(cleSrc);
              if (!brut) extraits.set(cleSrc, (brut = extraire(mesh, sm)));
              const vd = copier(brut);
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
          // Couleurs de sommet : présentes partout ou nulle part (sinon la fusion échoue).
          if (vd.some((x) => x.colors) && vd.some((x) => !x.colors))
            for (const x of vd)
              x.colors ??= new Float32Array((x.positions!.length / 3) * 4).fill(1);
          const tout = vd[0]!;
          if (vd.length > 1) tout.merge(vd.slice(1), true);
          // Les props (palette, fil) reçoivent les ombres sans en projeter : trois cascades de
          // plus pour des objets bas coûtaient 4 i/s sur la GTX 960.
          const ombre = niv === 0 && !/feuillage|claie_palette|claie_fil/.test(cle);
          const m = new Mesh(`${ombre ? 'vil' : 'imp-vil'}-s${k}-l${niv}-${cle}`, this.scene);
          if (cle === 'claie_palette') {
            m.material = this.palette(mat);
            // glTF : COLOR_0 est linéaire ; le StandardMaterial attend du sRGB (sinon tout est noir).
            versSrgb(tout.colors);
          }
          tout.applyToMesh(m);
          m.material ??= mat;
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
      let rayon = 0;
      for (const p of poses) rayon = Math.max(rayon, length(sub(p.origine, centre)));
      const seuils: [number, number, number] =
        k >= 1000
          ? [VILLAGE.propsLod1_m, VILLAGE.propsLod2_m, VILLAGE.propsVisibles_m]
          : [VILLAGE.lod1_m, VILLAGE.lod2_m, VILLAGE.imposteur_m];
      this.secteurs.push({ centre, rayon, niveaux, actif: -1, seuils });
    }
    // Les sources ne servent plus : on libère leurs maillages.
    for (const s of sources.values())
      for (const l of s.lods) for (const { mesh } of l) mesh.dispose(false, false);
    this.lanternes.eclairer(
      this.secteurs.map((s) => ({ meshes: s.niveaux[0]!, centre: s.centre, rayon: s.rayon })),
    );
    this.pret = true;
  }

  private materiauPalette: Material | null = null;

  /**
   * Les props n'ont que des couleurs de sommet : un StandardMaterial (Lambert) suffit et coûte
   * bien moins, par pixel, que le PBR que crée le chargeur glTF.
   */
  private palette(source: Material | null): Material {
    if (!this.materiauPalette) {
      const m = new StandardMaterial('claie_palette_std', this.scene);
      m.specularColor = Color3.Black();
      m.diffuseColor = Color3.White();
      this.materiauPalette = m;
      void source;
    }
    return this.materiauPalette;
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
    const dt = Math.min(0.1, this.scene.getEngine().getDeltaTime() / 1000);
    this.nuit = this.calculerNuit();
    const l = this.village.repere.local(normalize(cam));
    const dansCombe = !loin && Math.hypot(l.x, l.z) < VILLAGE.rayonCombe_m + 60;
    this.faune.mettreAJour(dt, cam, this.nuit, !loin);
    this.brises.mettreAJour(cam, !loin);
    this.ambiances.mettreAJour(this.options.audio?.graphe ?? null, l.x, l.z, dansCombe, this.nuit);
    if (!this.pret) return;
    this.lanternes.mettreAJour(cam, this.nuit, dansCombe);
    if (!loin) this.eau.animer(dt);
    if (++this.images % VILLAGE.majLod_images !== 0 && !loin) return;
    for (const s of this.secteurs) {
      const d = Math.max(0, length(sub(s.centre, cam)) - s.rayon);
      const niv = loin ? -1 : d < s.seuils[0] ? 0 : d < s.seuils[1] ? 1 : d < s.seuils[2] ? 2 : 3;
      if (niv === s.actif) continue;
      s.niveaux.forEach((ms, i) => ms.forEach((m) => m.setEnabled(i === niv)));
      s.actif = niv;
    }
  }

  /** Nuit au village : hauteur du soleil (lumière directionnelle du corps proche) sur l'horizon. */
  private calculerNuit(): number {
    const soleil = this.scene.getLightByName('soleil-proche') as DirectionalLight | null;
    if (!soleil) return 0;
    const n = this.village.repere.n;
    const up = Vector3.TransformNormal(
      new Vector3(n.x, n.y, n.z),
      this.vue.racine.getWorldMatrix(),
    );
    up.normalize();
    const d = soleil.direction.normalizeToNew();
    const hauteur = -Vector3.Dot(d, up);
    return Math.min(1, Math.max(0, (0.08 - hauteur) / 0.2));
  }

  /** Draw calls du village affiché (hors ombres) : maillages actifs. */
  get maillagesActifs(): number {
    return (
      this.secteurs.reduce((n, s) => n + (s.actif >= 0 ? s.niveaux[s.actif]!.length : 0), 0) + 1
    );
  }

  dispose(): void {
    this.scene.onBeforeRenderObservable.remove(this.observateur);
    this.lanternes.dispose();
    this.faune.dispose();
    this.brises.dispose();
  }
}

/** Copie d'une géométrie extraite (tableaux typés : moins de déchets que des number[]). */
/** Couleurs de sommet RVBA linéaires → sRGB, sur place (l'alpha ne change pas). */
function versSrgb(c: { [i: number]: number; length: number } | null | undefined): void {
  if (!c) return;
  for (let i = 0; i < c.length; i++)
    if (i % 4 !== 3) {
      const v = c[i]!;
      c[i] = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    }
}

function copier(v: VertexData): VertexData {
  const o = new VertexData();
  const f = (a: ArrayLike<number> | null | undefined) => (a ? Float32Array.from(a) : null);
  o.positions = f(v.positions);
  o.normals = f(v.normals);
  o.uvs = f(v.uvs);
  o.colors = f(v.colors);
  o.tangents = f(v.tangents);
  o.indices = v.indices ? Uint32Array.from(v.indices) : null;
  return o;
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
