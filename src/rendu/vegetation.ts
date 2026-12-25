/**
 * Végétation instanciée du corps proche (EVO-06 S1) : herbe, roseaux, fougères en thin instances
 * (un dessin par espèce), géométrie procédurale, vent au sommet et fondu tramé au loin (GLSL et
 * WGSL). Le placement vient de src/monde/vegetation.ts ; il est mis en cache par cellule et
 * rempli sous budget de temps, quelques cellules par image.
 */
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VEGETATION } from '../config/valeurs';
import type { PreReglages } from '../config/preReglages';
import {
  type CleCellule,
  type Plante,
  TYPES_PLANTES,
  celluleDe,
  cellulesAutour,
  hacher,
  plantesCellule,
} from '../monde/vegetation';
import { type Vec3, cross, dot, normalize, sub } from '../physics/vec3';
import type { VueCorps } from './vueCorps';

// ---------------------------------------------------------------- géométrie procédurale

interface Tampon {
  positions: number[];
  normales: number[];
  couleurs: number[];
  indices: number[];
}

/** Un brin (ou une fronde) : bande effilée qui se courbe vers `dir` en montant. */
function brin(
  b: Tampon,
  x: number,
  z: number,
  angle: number,
  hauteur: number,
  largeur: number,
  courbure: number,
  segments: number,
  profil: (t: number) => number,
): void {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  // Perpendiculaire horizontale à la direction de courbure.
  const px = -dz;
  const pz = dx;
  const base = b.positions.length / 3;
  for (let s = 0; s <= segments; s++) {
    const t = s / segments;
    const y = hauteur * (t - courbure * 0.35 * t * t);
    const d = courbure * hauteur * t * t;
    const w = (largeur * profil(t)) / 2;
    const cx = x + dx * d;
    const cz = z + dz * d;
    b.positions.push(cx - px * w, y, cz - pz * w, cx + px * w, y, cz + pz * w);
    // Normales tirées vers le haut : éclairage doux, sans face sombre (deux faces).
    const nx = dx * 0.35;
    const nz = dz * 0.35;
    b.normales.push(nx, 1, nz, nx, 1, nz);
    const c = 0.45 + 0.65 * t;
    b.couleurs.push(c, c, c, 1, c, c, c, 1);
    if (s > 0) {
      const i = base + (s - 1) * 2;
      b.indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
  }
}

function geometrie(type: number): VertexData {
  const b: Tampon = { positions: [], normales: [], couleurs: [], indices: [] };
  const h = (k: number, n: number) => hacher(type, k, n);
  const effile = (t: number) => Math.pow(1 - t, 0.8);
  if (type === 0) {
    // Touffe d'herbe.
    for (let k = 0; k < 16; k++) {
      const r = 0.28 * Math.sqrt(h(k, 1));
      const a = h(k, 2) * Math.PI * 2;
      brin(
        b,
        r * Math.cos(a),
        r * Math.sin(a),
        h(k, 3) * Math.PI * 2,
        0.25 + 0.3 * h(k, 4),
        0.04,
        0.25 + 0.3 * h(k, 5),
        3,
        effile,
      );
    }
  } else if (type === 1) {
    // Roseaux : tiges droites et quelques feuilles arquées.
    for (let k = 0; k < 5; k++) {
      const r = 0.12 * h(k, 1);
      const a = h(k, 2) * Math.PI * 2;
      brin(
        b,
        r * Math.cos(a),
        r * Math.sin(a),
        h(k, 3) * Math.PI * 2,
        1.2 + 0.7 * h(k, 4),
        0.03,
        0.06,
        4,
        (t) => 1 - 0.6 * t,
      );
    }
    for (let k = 5; k < 9; k++) {
      brin(b, 0, 0, h(k, 3) * Math.PI * 2, 0.7 + 0.3 * h(k, 4), 0.05, 0.6, 4, effile);
    }
  } else {
    // Fougère : frondes en éventail, larges au milieu.
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.4 * h(k, 1);
      brin(
        b,
        0,
        0,
        a,
        0.55 + 0.25 * h(k, 2),
        0.2,
        0.9,
        5,
        (t) => Math.sin(Math.PI * (0.12 + 0.88 * t)) * (1 - 0.3 * t),
      );
    }
  }
  const vd = new VertexData();
  vd.positions = b.positions;
  vd.normals = b.normales;
  vd.colors = b.couleurs;
  vd.indices = b.indices;
  return vd;
}

// ---------------------------------------------------------------- vent et fondu

const GLSL_VERTEX = `#if defined(INSTANCES)
float hV = max(position.y, 0.0);
float phV = dot(world3.xyz, vec3(0.37, 0.29, 0.41));
float oV = sin(vegVent.x * 1.7 + phV) * 0.6 + sin(vegVent.x * 3.3 + phV * 1.9) * 0.25 + 0.35;
worldPos.xyz += vegVent.yzw * (hV * hV * oV);
#endif`;
const WGSL_VERTEX = `#if defined(INSTANCES)
let hV = max(vertexInputs.position.y, 0.0);
let phV = dot(vertexInputs.world3.xyz, vec3f(0.37, 0.29, 0.41));
let oV = sin(uniforms.vegVent.x * 1.7 + phV) * 0.6 + sin(uniforms.vegVent.x * 3.3 + phV * 1.9) * 0.25 + 0.35;
worldPos = vec4f(worldPos.xyz + uniforms.vegVent.yzw * (hV * hV * oV), worldPos.w);
#endif`;
const GLSL_FRAGMENT = `float dV = length(vPositionW - vEyePosition.xyz);
float fV = clamp((dV - vegParams.x * 0.7) / (vegParams.x * 0.3), 0.0, 1.0);
if (fV > fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453)) discard;`;
const WGSL_FRAGMENT = `let dV = length(fragmentInputs.vPositionW - scene.vEyePosition.xyz);
let fV = clamp((dV - uniforms.vegParams.x * 0.7) / (uniforms.vegParams.x * 0.3), 0.0, 1.0);
if (fV > fract(sin(dot(fragmentInputs.position.xy, vec2f(12.9898, 78.233))) * 43758.5453)) { discard; }`;

export class PluginVent extends MaterialPluginBase {
  /** x : temps (s) ; yzw : vent (m) dans le repère monde. */
  readonly vent = [0, 0, 0, 0];
  rayonVue: number = VEGETATION.rayonVue_m;

  constructor(materiau: StandardMaterial) {
    super(materiau, 'VegetationVent', 210, {}, true, true);
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getClassName(): string {
    return 'PluginVent';
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[] } {
    return {
      ubo: [
        { name: 'vegVent', size: 4, type: 'vec4' },
        { name: 'vegParams', size: 4, type: 'vec4' },
      ],
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const v = this.vent;
    ubo.updateFloat4('vegVent', v[0]!, v[1]!, v[2]!, v[3]!);
    ubo.updateFloat4('vegParams', this.rayonVue, 0, 0, 0);
  }

  override getCustomCode(type: string, langage?: ShaderLanguage): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'vertex')
      return { CUSTOM_VERTEX_UPDATE_WORLDPOS: wgsl ? WGSL_VERTEX : GLSL_VERTEX };
    if (type === 'fragment')
      return { CUSTOM_FRAGMENT_MAIN_BEGIN: wgsl ? WGSL_FRAGMENT : GLSL_FRAGMENT };
    return null;
  }
}

// ---------------------------------------------------------------- gestion

const cleC = (c: CleCellule) => `${c.face}/${c.i}/${c.j}`;
const MAX_CACHE = 2000;

export class VegetationProche {
  private readonly meshes: Mesh[];
  private readonly plugins: PluginVent[] = [];
  private vue: VueCorps | null = null;
  private readonly cache = new Map<string, Plante[]>();
  private voulues: CleCellule[] = [];
  private celluleJoueur = '';
  private densite = 0;
  private aJour = true;
  private readonly m = new Matrix();

  constructor(
    scene: Scene,
    private readonly preReglages: PreReglages,
  ) {
    this.meshes = TYPES_PLANTES.map((nom, type) => {
      const mesh = new Mesh(`veg-${nom}`, scene);
      geometrie(type).applyToMesh(mesh);
      const mat = new StandardMaterial(`veg-${nom}`, scene);
      mat.backFaceCulling = false;
      mat.specularColor = Color3.Black();
      mat.diffuseColor = Color3.White();
      this.plugins.push(new PluginVent(mat));
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      // Sinon Babylon reprend les boîtes de milliers de brins à chaque image (origine flottante).
      mesh.doNotSyncBoundingInfo = true;
      mesh.setEnabled(false);
      return mesh;
    });
    preReglages.surChangement(() => {
      this.celluleJoueur = '';
    });
  }

  /** Appelé à chaque image : `vue` = corps proche (écorce) ou null ; `temps` en secondes. */
  mettreAJour(vue: VueCorps | null, t: number, temps: number): void {
    const densite = this.preReglages.valeurs.vegetation;
    const ok =
      vue !== null &&
      vue.forme.type === 'ecorce' &&
      !!vue.forme.hauteur &&
      densite > 0 &&
      VEGETATION.corps.includes(vue.forme.id);
    if (!ok) {
      if (this.vue) for (const m of this.meshes) m.setEnabled(false);
      this.vue = null;
      return;
    }
    if (vue !== this.vue) {
      this.cache.clear();
      this.vue = vue;
      this.celluleJoueur = '';
      for (const m of this.meshes) m.parent = vue.racine;
    }
    const f = vue.forme;
    const rayonVue = VEGETATION.rayonVue_m * Math.sqrt(densite);
    const dir = normalize(vue.camLocal);
    const ici = celluleDe(dir, f.rayon);
    const cle = `${cleC(ici)}@${densite}`;
    if (cle !== this.celluleJoueur || densite !== this.densite) {
      if (densite !== this.densite) this.cache.clear();
      this.celluleJoueur = cle;
      this.densite = densite;
      this.voulues = cellulesAutour(dir, f.rayon, rayonVue);
      this.aJour = false;
      for (const p of this.plugins) p.rayonVue = rayonVue;
    }
    // Remplissage sous budget, du plus proche au plus loin.
    if (!this.aJour) {
      const t0 = performance.now();
      let manque = 0;
      for (const c of this.voulues) {
        const k = cleC(c);
        if (this.cache.has(k)) continue;
        if (performance.now() - t0 > VEGETATION.budgetMs) {
          manque++;
          continue;
        }
        this.cache.set(k, plantesCellule(f, c, densite, t, f.exclureVegetation));
      }
      if (manque === 0) {
        this.reconstruire(dir, f.rayon);
        this.aJour = true;
        if (this.cache.size > MAX_CACHE) {
          const gardees = new Set(this.voulues.map(cleC));
          for (const k of this.cache.keys()) if (!gardees.has(k)) this.cache.delete(k);
        }
      }
    }
    // Vent : tangent au sol sous le joueur, exprimé dans le repère monde.
    const nord = Math.abs(dir.y) < 0.95 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    const tangente = normalize(cross(dir, nord));
    const tourne = 0.6 * Math.sin(temps * 0.05);
    const local = normalize({
      x: tangente.x + Math.sin(tourne) * dir.x,
      y: tangente.y + Math.sin(tourne) * dir.y,
      z: tangente.z + Math.sin(tourne) * dir.z,
    });
    const monde = Vector3.TransformNormal(
      new Vector3(local.x, local.y, local.z),
      vue.racine.getWorldMatrix(),
    ).normalize();
    const force = VEGETATION.vent * (0.7 + 0.3 * Math.sin(temps * 0.23));
    for (const p of this.plugins) {
      p.vent[0] = temps % 1000;
      p.vent[1] = monde.x * force;
      p.vent[2] = monde.y * force;
      p.vent[3] = monde.z * force;
    }
  }

  /** Rassemble les plantes des cellules voulues dans les tampons d'instances. */
  private reconstruire(dir: Vec3, rayon: number): void {
    // Origine locale près du joueur : coordonnées d'instance petites (précision f32).
    const origine = { x: dir.x * rayon, y: dir.y * rayon, z: dir.z * rayon };
    const parType: Plante[][] = [[], [], []];
    for (const c of this.voulues)
      for (const p of this.cache.get(cleC(c)) ?? []) parType[p.type]!.push(p);
    parType.forEach((liste, type) => {
      const mesh = this.meshes[type]!;
      mesh.position.set(origine.x, origine.y, origine.z);
      if (liste.length === 0) {
        mesh.setEnabled(false);
        return;
      }
      const mats = new Float32Array(liste.length * 16);
      const couleurs = new Float32Array(liste.length * 4);
      liste.forEach((p, i) => {
        this.matrice(p, sub(p.p, origine)).copyToArray(mats, i * 16);
        couleurs.set([p.teinte[0], p.teinte[1], p.teinte[2], 1], i * 4);
      });
      mesh.thinInstanceSetBuffer('matrix', mats, 16, true);
      mesh.thinInstanceSetBuffer('color', couleurs, 4, true);
      mesh.setEnabled(true);
    });
  }

  private matrice(p: Plante, pos: Vec3): Matrix {
    const y = p.n;
    const ref = Math.abs(y.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    const x0 = normalize(cross(ref, y));
    const z0 = cross(x0, y);
    const c = Math.cos(p.angle);
    const s = Math.sin(p.angle);
    const x = { x: x0.x * c + z0.x * s, y: x0.y * c + z0.y * s, z: x0.z * c + z0.z * s };
    const z = cross(x, y);
    const e = p.echelle;
    // Repère main gauche de Babylon : x × y doit donner z.
    const sens = dot(cross(x, y), z) >= 0 ? 1 : -1;
    Matrix.FromValuesToRef(
      x.x * e,
      x.y * e,
      x.z * e,
      0,
      y.x * e,
      y.y * e,
      y.z * e,
      0,
      z.x * e * sens,
      z.y * e * sens,
      z.z * e * sens,
      0,
      pos.x,
      pos.y,
      pos.z,
      1,
      this.m,
    );
    return this.m;
  }

  /** Nombre d'instances affichées (débogage). */
  get instances(): number {
    return this.meshes.reduce((n, m) => n + (m.isEnabled() ? m.thinInstanceCount : 0), 0);
  }
}
