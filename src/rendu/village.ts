import type { Scene } from '@babylonjs/core/scene';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Node } from '@babylonjs/core/node';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Material } from '@babylonjs/core/Materials/material';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { VILLAGE } from '../config/valeurs';
import type { Village, PosePrefab } from '../monde/village/village';
import type { PrefabDef } from '../monde/village/prefabs';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../physics/vec3';
import { chargerAsset } from './assets/chargeur';
import type { VueCorps } from './vueCorps';
import { SurfaceEau } from '../monde/village/surfaceEau';
import { VueAnneauxEau } from './anneauxEau';
import { Eau } from './eau';
import { type LitRiviere, dessinerLit } from './litRiviere';
import { emprise } from '../monde/village/disposition';
import { Lanternes } from './lanternes';
import { Faune } from './faune';
import { Brises } from './particules';
import { Ambiances, type SourceAmbiance } from '../audio/ambiances';
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { PreReglages } from '../config/preReglages';

/** Ce que le jeu prête au village (S3) : préréglages (lanternes) et audio (ambiances). */
export interface OptionsVillage {
  preReglages?: PreReglages;
  audio?: { graphe: { ctx: AudioContext; maitre: GainNode } | null };
}

/**
 * Rendu du village de Claie (EVO-06 S2). Le village est statique : il est découpé en secteurs
 * (le fond, puis 8 secteurs angulaires sur deux anneaux) et, au chargement, chaque secteur fusionne
 * ses prefabs en **un maillage par matériau et par niveau de détail**. À l'affichage, chaque
 * secteur montre un seul niveau selon sa distance à la caméra (LOD0, LOD1, LOD2 ; les saules
 * s'arrêtent au LOD1). Seuls les secteurs en LOD0 portent des ombres. Le nombre de draw calls ne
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
  /** Racines instanciées, à libérer après la fusion. */
  racines: Node[];
}

interface Secteur {
  centre: Vec3;
  rayon: number;
  /** Maillages fusionnés par niveau (0, 1, 2) ; au-delà du dernier seuil, rien. */
  niveaux: Mesh[][];
  actif: number;
  /** Distances de bascule LOD0 → 1 → 2 → rien. */
  seuils: [number, number, number];
}

const DEMI_TOUR = Matrix.RotationY(Math.PI);

export class VueVillage {
  private readonly secteurs: Secteur[] = [];
  private readonly observateur: Observer<Scene>;
  private images = 0;
  readonly eau: Eau;
  private readonly lit: LitRiviere;
  private readonly anneaux: VueAnneauxEau | null;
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
    const niveau = options.preReglages?.niveau ?? 'haut';
    const sol = (d: Vec3): number => vue.forme.hauteur!(d, 0);
    const surface = new SurfaceEau(village, sol);
    this.eau = new Eau(scene, vue.racine, village, surface, sol);
    const an = vue.forme.anneauxEau;
    this.anneaux = an ? new VueAnneauxEau(scene, vue.racine, village, an, this.eau) : null;
    this.lit = dessinerLit(scene, vue.racine, village, surface, sol, VILLAGE.galets.nombre[niveau]);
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
          sources.set(id, { def, ...(await this.lods(def)) });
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
    // Géométrie extraite une fois par maillage source (et sous-maillage), copiée à chaque pose.
    const extraits = new Map<string, VertexData>();
    let t0 = performance.now();
    for (const [k, poses] of parSecteur) {
      const niveaux: Mesh[][] = [[], [], []];
      for (let niv = 0; niv < 3; niv++) {
        // Par matériau : liste des (géométrie, matrice).
        const lots = new Map<string, { mat: Material | null; vd: VertexData[] }>();
        for (const p of poses) {
          const src = sources.get(p.def.id);
          if (!src) continue;
          // D'une traite, la fusion figeait le jeu plus d'une seconde.
          if (performance.now() - t0 > VILLAGE.fusion_ms) {
            await new Promise<void>((r) => this.scene.onBeforeRenderObservable.addOnce(() => r()));
            if (this.vue.racine.isDisposed()) return;
            t0 = performance.now();
          }
          // Les petits props disparaissent au-delà du LOD1 (invisibles à 100 m).
          if (niv >= 2 && p.type === 'prop' && emprise(p.def) < VILLAGE.propPetit_m) continue;
          const P = Matrix.Compose(
            new Vector3(p.echelle, p.echelle, p.echelle),
            new Quaternion(p.q.x, p.q.y, p.q.z, p.q.w),
            new Vector3(p.origine.x, p.origine.y, p.origine.z),
          );
          // Les saules gardent le même feuillage de près et de loin : plus clairsemé, ou réduit à
          // deux images croisées, l'arbre changeait de forme et de couleur sous les yeux.
          const finesse = p.def.imposteur ? Math.min(niv, 1) : niv;
          for (const { mesh, local } of src.lods[finesse]!) {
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
              if (/feuillage/.test(cle)) {
                dresserFeuillage(vd, p);
                (mat as PBRMaterial).twoSidedLighting = false;
              }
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
          : [VILLAGE.lod1_m, VILLAGE.lod2_m, Infinity];
      this.secteurs.push({ centre, rayon, niveaux, actif: -1, seuils });
    }
    // Les sources ne servent plus : on libère leurs maillages, et les racines qui les portaient (vides,
    // la scène les parcourait encore à chaque image).
    for (const s of sources.values()) for (const r of s.racines) r.dispose(false, false);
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
  private async lods(def: PrefabDef): Promise<Omit<Source, 'def'>> {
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
    return { lods, racines: inst.rootNodes };
  }

  private mettreAJour(): void {
    const cam = this.vue.camLocal;
    const loin =
      length(cam) - this.village.rayon > VILLAGE.visibleJusqua_m || !this.vue.racine.isEnabled();
    if (!this.eau.mesh.isDisposed()) this.eau.mesh.setEnabled(!loin);
    for (const m of this.lit.maillages) m.setEnabled(!loin);
    if (!loin) this.lit.suivre(cam);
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
    this.anneaux?.mettreAJour(dt, !loin);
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

/**
 * Un rameau pend à la verticale : éclairé comme un mur, il est noir dès que le soleil est haut. On
 * éclaire le feuillage comme une boule, par le dessus et vers le dehors.
 */
function dresserFeuillage(vd: VertexData, p: PosePrefab): void {
  const pos = vd.positions!;
  const n = new Float32Array(pos.length);
  const haut = normalize(p.origine);
  for (let i = 0; i < pos.length; i += 3) {
    const d = sub({ x: pos[i]!, y: pos[i + 1]!, z: pos[i + 2]! }, p.origine);
    const cote = sub(d, scale(haut, dot(d, haut)));
    const l = length(cote);
    const u = normalize(add(haut, scale(cote, l > 0.1 ? 0.8 / l : 0)));
    n.set([u.x, u.y, u.z], i);
  }
  vd.normals = n;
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
