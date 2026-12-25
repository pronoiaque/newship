import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Material } from '@babylonjs/core/Materials/material';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import '@babylonjs/core/ShadersWGSL/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/ShadersWGSL/ShadersInclude/instancesVertex';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { OURLET, RAILS } from '../config/valeurs';
import type { Maillage } from '../monde/forme/maillage';
import { attributSol } from '../monde/forme/tuileAtelier';
import { AnneauOurlet } from '../monde/mondes/anneauOurlet';
import type { Segment } from '../monde/mondes/structures';
import type { OuvragesOurlet, PuitsOurlet } from '../monde/mondes/ouvragesOurlet';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../physics/vec3';
import { versMesh } from './maillageBabylon';
import { tubes } from './structures';
import { textureTrame, traduire } from './materiaux/ourlet';

/**
 * Ourlet (EVO-11) : l'anneau suspendu, ses douze pans de toile, ses lests et le câble de Ganse. Un pan
 * est un maillage unique, dessiné en instances. Sa toile a sa propre lumière : le soleil d'un côté, son
 * jour filtré de l'autre, et l'ombre de la planète.
 */
const A = OURLET.anneau;
const DEG = Math.PI / 180;
const BANDES = 7;
/** Jour entre deux bandes (m). */
const FENTE = 2.4;
const ORIGINE: Vec3 = { x: 0, y: 0, z: 0 };
const trait = (a: Vec3, b: Vec3, r: number): Segment => ({ a, b, ra: r, rb: r, matiere: 'fil' });
const v3b = (p: Vec3): Vector3 => new Vector3(p.x, p.y, p.z);

const TOILE = `
  LET V3 nO = normalize(IN.vNormaleO);
  LET V3 pO = IN.vMondeO - U.centre.xyz;
  LET V3 sO = U.soleil.xyz;
  LET F longO = dot(pO, sO);
  LET F ecartO = length(pO - sO * longO);
  LET F jourO = 1.0;
  if (longO < 0.0) { jourO = smoothstep(U.centre.w * 0.97, U.centre.w * 1.05, ecartO); }
  LET F rasO = dot(nO, sO);
  LET F coteO = (rasO + 0.8 * dot(U.plan.xyz, sO)) * dot(nO, U.oeil.xyz - IN.vMondeO);
  LET V4 finO = LIRE(IN.vUvO / 9.0);
  LET V4 grosO = LIRE(IN.vUvO / 74.0);
  LET F tissuO = (0.72 + 0.34 * finO.b) * (0.74 + 0.34 * grosO.b) * (0.9 + 0.2 * grosO.a);
  LET V3 toileO = V3(0.86, 0.76, 0.60) * tissuO;
  LET F bordO = min(IN.vBordO, 1.0 - IN.vBordO);
  toileO = mix(V3(0.80, 0.50, 0.15), toileO, smoothstep(0.028, 0.040, bordO));
  LET F dessusO = smoothstep(-6.0, 6.0, coteO);
  LET V3 eclaireO = toileO * (0.10 + 1.05 * sqrt(abs(rasO)));
  LET V3 filtreO = toileO * V3(1.0, 0.76, 0.50) * (0.10 + 0.26 * finO.b);
  LET V3 finalO = mix(filtreO, eclaireO, dessusO) * U.teinte.xyz * jourO + toileO * V3(0.045, 0.043, 0.050);`;

/** Toile éclairée des deux côtés ; les pans de l'anneau sont des instances, les rubans non. */
const SOURCES = {
  glsl: {
    vertexSource: `precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec3 uvO;
#include<instancesDeclaration>
uniform mat4 viewProjection;
varying vec3 vMondeO;
varying vec3 vNormaleO;
varying vec2 vUvO;
varying float vBordO;
void main(void) {
#include<instancesVertex>
  vec4 m = finalWorld * vec4(position, 1.0);
  vMondeO = m.xyz;
  vNormaleO = mat3(finalWorld) * normal;
  vUvO = uvO.xy;
  vBordO = uvO.z;
  gl_Position = viewProjection * m;
}`,
    fragmentSource: `precision highp float;
varying vec3 vMondeO;
varying vec3 vNormaleO;
varying vec2 vUvO;
varying float vBordO;
uniform vec4 centre;
uniform vec4 soleil;
uniform vec4 teinte;
uniform vec4 oeil;
uniform vec4 plan;
uniform sampler2D trameO;
void main(void) {${traduire(TOILE, false)}
  gl_FragColor = vec4(finalO, 1.0);
}`,
  },
  wgsl: {
    vertexSource: `attribute position: vec3f;
attribute normal: vec3f;
attribute uvO: vec3f;
#include<instancesDeclaration>
uniform viewProjection: mat4x4f;
varying vMondeO: vec3f;
varying vNormaleO: vec3f;
varying vUvO: vec2f;
varying vBordO: f32;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
#include<instancesVertex>
  let m = finalWorld * vec4f(vertexInputs.position, 1.0);
  vertexOutputs.vMondeO = m.xyz;
  vertexOutputs.vNormaleO = (finalWorld * vec4f(vertexInputs.normal, 0.0)).xyz;
  vertexOutputs.vUvO = vertexInputs.uvO.xy;
  vertexOutputs.vBordO = vertexInputs.uvO.z;
  vertexOutputs.position = uniforms.viewProjection * m;
}`,
    fragmentSource: `varying vMondeO: vec3f;
varying vNormaleO: vec3f;
varying vUvO: vec2f;
varying vBordO: f32;
uniform centre: vec4f;
uniform soleil: vec4f;
uniform teinte: vec4f;
uniform oeil: vec4f;
uniform plan: vec4f;
var trameOSampler: sampler;
var trameO: texture_2d<f32>;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {${traduire(TOILE, true)}
  fragmentOutputs.color = vec4f(finalO, 1.0);
}`,
  },
};

/** Un pan, milieu sur l'axe x : sept bandes de toile qui pendent un peu entre leurs câbles. */
export function pan(): VertexData & { uvO: number[] } {
  const [LONG, LARGE] = [16, 4];
  const [positions, normals, uvO, indices]: [number[], number[], number[], number[]] = [[], [], [], []]; // prettier-ignore
  const pas = (A.dehors_m - A.dedans_m) / BANDES;
  const demi = (A.pan_deg / 2) * DEG - 0.0016;
  const poser = (r: number, a: number): Vec3 => {
    const w = (r - A.dedans_m) / pas;
    const [creux, feston] = [Math.sin(Math.PI * (w - Math.floor(w))), Math.cos((a / demi) * 4 * Math.PI)]; // prettier-ignore
    return { x: r * Math.cos(a), y: -2.6 * creux + 0.6 * feston * creux, z: r * Math.sin(a) };
  };
  for (let b = 0; b < BANDES; b++) {
    const [r0, r1] = [A.dedans_m + b * pas + FENTE / 2, A.dedans_m + (b + 1) * pas - FENTE / 2];
    const base = positions.length / 3;
    for (let i = 0; i <= LONG; i++)
      for (let j = 0; j <= LARGE; j++) {
        const [a, r] = [demi * ((2 * i) / LONG - 1), r0 + ((r1 - r0) * j) / LARGE];
        const p = poser(r, a);
        const e = 0.4;
        const [dr, da] = [poser(r + (j < LARGE ? e : -e), a), poser(r, a + e / r)];
        const s = j < LARGE ? e : -e;
        positions.push(p.x, p.y, p.z);
        // Pentes le long du rayon et de l'arc : la normale s'en écarte d'autant.
        const [gr, ga] = [(dr.y - p.y) / s, (da.y - p.y) / e];
        const n = [-gr * Math.cos(a) + ga * Math.sin(a), 1, -gr * Math.sin(a) - ga * Math.cos(a)];
        const l = Math.hypot(...n);
        normals.push(n[0]! / l, n[1]! / l, n[2]! / l);
        uvO.push(r, a * 886, j / LARGE);
        if (i < LONG && j < LARGE) {
          const k = base + i * (LARGE + 1) + j;
          indices.push(k, k + 1, k + LARGE + 1, k + 1, k + LARGE + 2, k + LARGE + 1);
        }
      }
  }
  const vd = new VertexData() as VertexData & { uvO: number[] };
  Object.assign(vd, { positions, normals, indices, uvO });
  return vd;
}

/** Un ruban tombé : du bord du puits à cent mètres, large de neuf. */
const RUBAN = { long: 40, large: 2, pres_m: 27, etendue_m: 92, largeur_m: 9 };

/** Où se couche chaque sommet des rubans : direction et altitude, onde à part. */
export function coucher(p: PuitsOurlet, sol: (d: Vec3) => number): { d: Vec3; h: number }[] {
  const out: { d: Vec3; h: number }[] = [];
  for (let b = 0; b < BANDES; b++) {
    // En étoile, sauf devant la rampe.
    const cap = p.depart + (52 + b * 43) * DEG;
    for (let k = 0; k <= RUBAN.long; k++) {
      const u = k / RUBAN.long;
      const x = RUBAN.pres_m + RUBAN.etendue_m * u;
      for (let c = 0; c <= RUBAN.large; c++) {
        const y = (c / RUBAN.large - 0.5) * RUBAN.largeur_m + 5 * Math.sin(u * 7 + b * 2);
        const d = normalize(p.point(cap + y / x, x, p.bouche));
        // Des plis serrés, posés sur le sol.
        out.push({ d, h: sol(d) + 0.35 + 0.3 * Math.abs(Math.sin(u * 47 + b)) });
      }
    }
  }
  return out;
}

/**
 * Les sept bandes d'un pan qui se décroche : chacune part de sa place dans l'anneau, tombe avec le lest
 * et se couche en étoile autour du puits. Fonction pure de l'heure.
 */
export function rubans(
  o: OuvragesOurlet,
  p: PuitsOurlet,
  t: number,
  lit: ReturnType<typeof coucher>,
  out: Float32Array,
): void {
  const { sol } = o;
  const { anneau } = sol;
  const l = p.lacher;
  const s = Math.max(0, t - l.tLacher);
  const depart = AnneauOurlet.milieu(l.pan) + anneau.phase(Math.min(t, l.tLacher));
  const pas = (A.dehors_m - A.dedans_m) / BANDES;
  const demi = (A.pan_deg / 2) * DEG;
  const houle = sol.front(t) !== null;
  let i = 0;
  for (let b = 0; b < BANDES; b++)
    for (let k = 0; k <= RUBAN.long; k++) {
      const u = k / RUBAN.long;
      const arrivee = l.tImpact - l.tLacher + 1.5 + (OURLET.rubans_s - 1.5) * u;
      const q = Math.min(1, s / arrivee);
      const w = q * q * (3 - 2 * q);
      const a = depart + demi * (2 * u - 1);
      const flotte = Math.sin(t * 2.3 + u * 11 + b) * 26 * w * (1 - w);
      for (let c = 0; c <= RUBAN.large; c++, i++) {
        const v = c / RUBAN.large;
        const { d: df, h } = lit[i]!;
        let g = sol.rayon + h;
        let d = df;
        if (q < 1) {
          const r0 = A.dedans_m + (b + 0.5) * pas + (v - 0.5) * (pas - FENTE);
          const f = anneau.enChute(r0, q * anneau.chute(r0).duree);
          const da = anneau.dir(a + f.angle);
          d = normalize(add(add(scale(da, 1 - w), scale(df, w)), scale(anneau.normale, flotte / sol.rayon))); // prettier-ignore
          g = f.r + h * w;
        }
        if (houle && q > 0.8) g += sol.onde(d, t);
        out[3 * i] = d.x * g;
        out[3 * i + 1] = d.y * g;
        out[3 * i + 2] = d.z * g;
      }
    }
}

/** Ce qui entoure un puits et change à son heure. */
interface Chute {
  puits: PuitsOurlet;
  bouchon: Mesh;
  /** Le puits lui-même, maillé par l'atelier des grottes. */
  paroi: AbstractMesh | null;
  lest: Mesh;
  cable: Mesh;
  rubans: Mesh;
  lit: ReturnType<typeof coucher>;
  poussiere: Mesh;
  /** Rubans déjà couchés : plus rien à recalculer. */
  couches: boolean;
}
const GRAINS = 34;
const POUSSIERE_S = 13;

export class VueOurlet {
  private readonly toile: ShaderMaterial;
  private readonly pans: Mesh;
  /** Ce qui tourne avec l'anneau sans jamais tomber : câbles de rive, câble de Ganse. */
  private readonly rives: Mesh;
  private readonly lests: Mesh;
  private tombes = -1;
  private chutes: Chute[] | null = null;
  private readonly plomb: StandardMaterial;

  constructor(
    private readonly scene: Scene,
    private readonly o: OuvragesOurlet,
    private readonly parent: TransformNode,
    /** Matériau du sol : les bouchons sont faits de la même étoffe. */
    private readonly etoffe: Material,
    /** Hauteur du sol, sans l'onde. */
    private readonly hauteur: (d: Vec3) => number,
  ) {
    const wgsl = scene.getEngine().isWebGPU;
    this.toile = new ShaderMaterial('mat-toile', scene, SOURCES[wgsl ? 'wgsl' : 'glsl'], {
      attributes: ['position', 'normal', 'uvO'],
      uniforms: ['world', 'viewProjection', 'centre', 'soleil', 'teinte', 'oeil', 'plan'],
      samplers: ['trameO'],
      shaderLanguage: wgsl ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
    });
    this.toile.backFaceCulling = false;
    this.toile.setTexture('trameO', textureTrame(scene));
    const vd = pan();
    this.pans = this.mesh('balises-anneau', vd);
    this.pans.setVerticesData('uvO', vd.uvO, false, 3);
    this.pans.material = this.toile;
    const corde = new StandardMaterial('mat-corde', scene);
    corde.diffuseColor = Color3.FromHexString('#8a6a3c');
    corde.specularColor = Color3.Black();
    corde.emissiveColor = new Color3(0.05, 0.04, 0.025);
    this.rives = this.mesh('balises-anneau-rives', this.cordes());
    this.rives.material = corde;
    const plomb = new StandardMaterial('mat-lest', scene);
    plomb.diffuseColor = Color3.FromHexString('#6d6f78');
    plomb.specularColor = new Color3(0.2, 0.2, 0.22);
    plomb.emissiveColor = new Color3(0.02, 0.02, 0.024);
    this.lests = this.mesh('balises-anneau-lests', lest(true));
    this.lests.material = this.plomb = plomb;
    // L'anneau déborde de tout : inutile de demander à chaque image s'il est visible.
    for (const m of [this.pans, this.lests, this.rives]) m.alwaysSelectAsActiveMesh = true;
  }

  private mesh(nom: string, vd: VertexData): Mesh {
    const m = new Mesh(nom, this.scene, this.parent);
    vd.applyToMesh(m, false);
    m.isPickable = false;
    m.rotationQuaternion = Quaternion.Identity();
    return m;
  }

  private cordes(): VertexData {
    const p = (r: number, a: number): Vec3 => ({ x: r * Math.cos(a), y: 0, z: r * Math.sin(a) });
    const seg = [A.dedans_m, A.dehors_m].flatMap((r) =>
      Array.from({ length: 72 }, (_, i) => trait(p(r, i * 5 * DEG), p(r, (i + 1) * 5 * DEG), 1.6)),
    );
    // Entre deux pans, un hauban ; vers Ganse, le câble qui tient tout.
    for (let k = 0; k < 12; k++) {
      const a = AnneauOurlet.milieu(k) + (A.pan_deg / 2) * DEG;
      seg.push(trait(p(A.dedans_m, a), p(A.dehors_m, a), 1.2));
    }
    const g = RAILS.ganse!;
    const loin = (g.type === 'lune' ? g.aR : 9) * this.o.sol.rayon - 118;
    for (const e of [-9, 0, 9]) seg.push(trait(p(A.dehors_m, e * DEG), p(1700, 0), 1.3));
    seg.push(trait(p(1700, 0), p(loin, 0), 2.4));
    const vd = tubes(seg, ORIGINE);
    vd.colors = null;
    return vd;
  }

  private batir(): Chute[] {
    const { scene, o } = this;
    const poudre = new StandardMaterial('mat-poussiere-ourlet', scene);
    poudre.disableLighting = true;
    poudre.diffuseColor = Color3.Black();
    poudre.specularColor = Color3.Black();
    poudre.opacityTexture = bouffee(scene);
    poudre.backFaceCulling = false;
    return o.puits.map((puits) => {
      const id = puits.lacher.id;
      const m = etoffeDuBouchon(o, puits);
      const bouchon = versMesh(`bouchon-${id}`, m, scene);
      bouchon.setVerticesData(
        'solLocal',
        attributSol(m.positions, m.centre, o.sol.rayon),
        false,
        4,
      );
      bouchon.parent = this.parent;
      bouchon.material = this.etoffe;
      bouchon.isPickable = false;
      const gros = this.mesh(`lest-${id}`, lest(false));
      gros.material = this.plomb;
      const cable = this.mesh(`balises-cable-${id}`, cableRompu());
      cable.material = this.rives.material;
      const vd = new VertexData() as VertexData & { uvO: number[] };
      const n = BANDES * (RUBAN.long + 1) * (RUBAN.large + 1);
      const positions = new Float32Array(3 * n);
      const [indices, uvO]: [number[], number[]] = [[], []];
      const L = RUBAN.large + 1;
      for (let b = 0, k = 0; b < BANDES; b++)
        for (let i = 0; i <= RUBAN.long; i++)
          for (let j = 0; j < L; j++, k++) {
            uvO.push(j * 40 + b * 90, i * 11.6, j / RUBAN.large);
            if (i < RUBAN.long && j + 1 < L) indices.push(k, k + 1, k + L, k + 1, k + L + 1, k + L);
          }
      Object.assign(vd, { positions, indices, normals: new Float32Array(3 * n).fill(0.577) });
      const bandes = new Mesh(`balises-rubans-${id}`, scene, this.parent);
      vd.applyToMesh(bandes, true);
      bandes.setVerticesData('uvO', uvO, false, 3);
      bandes.material = this.toile;
      bandes.isPickable = false;
      bandes.alwaysSelectAsActiveMesh = true;
      const poussiere = CreatePlane(`balises-poussiere-${id}`, { size: 2 }, scene);
      poussiere.parent = this.parent;
      poussiere.isPickable = false;
      poussiere.alwaysSelectAsActiveMesh = true;
      poussiere.material = poudre.clone(`mat-poussiere-${id}`);
      poussiere.thinInstanceSetBuffer('matrix', new Float32Array(16 * GRAINS), 16, false);
      // Compilés dès l'approche : sinon la première image de la chute les attendrait.
      for (const m of [gros, cable, bandes, poussiere])
        m.material?.forceCompilation(m, undefined, { useInstances: m.hasThinInstances });
      return {
        puits,
        bouchon,
        paroi: null,
        lest: gros,
        cable,
        rubans: bandes,
        lit: coucher(puits, this.hauteur),
        poussiere,
        couches: false,
      };
    });
  }

  private animer(c: Chute, t: number, oeil: Vec3): void {
    const { puits: p } = c;
    const l = p.lacher;
    const tombe = t > l.tLacher;
    // Tant que la paroi n'est pas maillée, l'étoffe la cache : jamais de trou sur le ciel.
    c.paroi ??= this.scene.getMeshByName(`grotte-${p.nom}`);
    c.bouchon.setEnabled(t < l.tImpact || !c.paroi);
    c.lest.setEnabled(tombe);
    c.cable.setEnabled(tombe && t < l.tImpact);
    if (tombe) {
      const q = this.o.lest(p, t);
      c.lest.position.set(q.x, q.y, q.z);
      c.cable.position.copyFrom(c.lest.position);
      const m = Matrix.Identity();
      const n = normalize(q);
      const u = normalize(cross(n, this.o.sol.anneau.normale));
      Matrix.FromXYZAxesToRef(v3b(n), v3b(cross(u, n)), v3b(u), m);
      Quaternion.FromRotationMatrixToRef(m, c.cable.rotationQuaternion!);
    }
    c.rubans.setEnabled(tombe);
    const fin = t > l.tImpact + OURLET.rubans_s && !this.o.sol.front(t);
    if (tombe && !(fin && c.couches)) {
      const pos = c.rubans.getVerticesData('position') as Float32Array;
      rubans(this.o, p, t, c.lit, pos);
      const nor = c.rubans.getVerticesData('normal') as Float32Array;
      VertexData.ComputeNormals(pos, c.rubans.getIndices(), nor);
      c.rubans.updateVerticesData('position', pos);
      c.rubans.updateVerticesData('normal', nor);
      c.couches = fin;
    }
    if (!tombe) c.couches = false;
    this.poudrer(c, t - l.tImpact, t, oeil);
  }

  /** Bouffées qui roulent autour de la bouche, montent un peu et se défont. */
  private poudrer(c: Chute, s: number, t: number, oeil: Vec3): void {
    const vif = s > 0 && s < POUSSIERE_S;
    c.poussiere.setEnabled(vif);
    if (!vif) return;
    const b = new Float32Array(16 * GRAINS);
    const k = 1 - Math.exp(-s / 2.6);
    for (let i = 0; i < GRAINS; i++) {
      const h = (n: number): number => {
        const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
        return v - Math.floor(v);
      };
      const rho = 8 + (20 + 44 * h(1)) * k;
      const p = c.puits.point(i * 2.4, rho, c.puits.bouche + 3 + (3 + 26 * h(2) ** 2) * k);
      const g = 6 + (12 + 14 * h(3)) * k;
      // Chaque bouffée fait face à l'œil.
      const z = normalize(sub(p, oeil));
      const x = normalize(cross(p, z));
      const y = cross(z, x);
      const [m, tour] = [
        Matrix.Identity(),
        Matrix.RotationZ(6.28 * h(4) + s * 0.05 * (h(5) - 0.5)),
      ];
      Matrix.FromXYZAxesToRef(v3b(scale(x, g)), v3b(scale(y, g * 0.85)), v3b(z), m);
      tour
        .multiply(m)
        .multiply(Matrix.Translation(p.x, p.y, p.z))
        .copyToArray(b, 16 * i);
    }
    c.poussiere.thinInstanceSetBuffer('matrix', b, 16, false);
    const m = c.poussiere.material as StandardMaterial;
    m.alpha = 0.55 * (1 - s / POUSSIERE_S) ** 1.3 * Math.min(1, s * 3);
    const lum = this.scene.getLightByName('veilleuse-lumiere')?.diffuse ?? Color3.White();
    const jour = 0.45 + 0.3 * Math.min(1, Math.max(0, 0.2 + 2 * dot(c.puits.lacher.dir, this.o.sol.anneau.etat(t).soleil))); // prettier-ignore
    m.emissiveColor.set(0.8 * jour * lum.r, 0.64 * jour * lum.g, 0.44 * jour * lum.b);
  }

  mettreAJour(t: number, oeil: Vec3, pres: boolean): void {
    if (pres) this.chutes ??= this.batir();
    for (const c of this.chutes ?? []) {
      if (pres) this.animer(c, t, oeil);
      else for (const m of [c.bouchon, c.lest, c.cable, c.rubans, c.poussiere]) m.setEnabled(false);
    }
    const { anneau, rayon } = this.o.sol;
    const { scene, toile } = this;
    const e = anneau.etat(t);
    const c = this.parent.position;
    toile.setVector4('centre', new Vector4(c.x, c.y, c.z, rayon));
    toile.setVector4('soleil', new Vector4(e.soleil.x, e.soleil.y, e.soleil.z, 0));
    const lum = scene.getLightByName('veilleuse-lumiere')?.diffuse ?? Color3.White();
    toile.setVector4('teinte', new Vector4(lum.r, lum.g, lum.b, 1));
    const o = scene.activeCamera?.globalPosition ?? Vector3.Zero();
    toile.setVector4('oeil', new Vector4(o.x, o.y, o.z, 1));
    const n = anneau.normale;
    toile.setVector4('plan', new Vector4(n.x, n.y, n.z, 0));
    // L'anneau tourne avec Ganse, dans son plan penché.
    const m = Matrix.Identity();
    const [x, z] = [anneau.dir(e.phase), anneau.dir(e.phase + Math.PI / 2)];
    Matrix.FromXYZAxesToRef(v3b(x), v3b(anneau.normale), v3b(z), m);
    for (const q of [this.pans, this.rives, this.lests])
      Quaternion.FromRotationMatrixToRef(m, q.rotationQuaternion!);
    const tombes = anneau.lachers.filter((l) => t > l.tLacher).length;
    if (tombes !== this.tombes) this.instancier(tombes);
  }

  /** Les pans et les lests encore accrochés. */
  private instancier(tombes: number): void {
    this.tombes = tombes;
    const { lachers } = this.o.sol.anneau;
    const partis = new Set(lachers.slice(0, tombes).map((l) => l.pan));
    const [toiles, plombs]: [Matrix[], Matrix[]] = [[], []];
    for (let k = 0; k < 12; k++) {
      if (partis.has(k)) continue;
      const a = AnneauOurlet.milieu(k);
      toiles.push(Matrix.RotationY(-a));
      const psi = lachers.find((l) => l.pan === k)?.psi ?? a;
      const r = scale({ x: Math.cos(psi), y: 0, z: Math.sin(psi) }, A.lest_m);
      plombs.push(Matrix.RotationY(-psi).multiply(Matrix.Translation(r.x, r.y, r.z)));
    }
    for (const [m, l] of [
      [this.pans, toiles],
      [this.lests, plombs],
    ] as const) {
      // prettier-ignore
      const b = new Float32Array(16 * l.length);
      l.forEach((q, i) => q.copyToArray(b, 16 * i));
      m.thinInstanceSetBuffer('matrix', b, 16, true);
    }
  }
}

/** Bouffée de poussière : un rond qui s'effiloche, blanc, dont seule la transparence change. */
function bouffee(scene: Scene): RawTexture {
  const N = 64;
  const b = new Uint8Array(N * N * 4).fill(255);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const [u, v] = [(2 * (x + 0.5)) / N - 1, (2 * (y + 0.5)) / N - 1];
      const a = Math.atan2(v, u);
      const bord = 0.82 + 0.1 * Math.sin(3 * a + 1) + 0.06 * Math.sin(7 * a);
      const k = Math.max(0, 1 - Math.hypot(u, v) / bord);
      const grain = 0.8 + 0.2 * Math.sin(u * 9 + 2 * Math.sin(v * 7)) * Math.sin(v * 11);
      b[(y * N + x) * 4 + 3] = Math.round(255 * Math.min(1, k * k * (3 - 2 * k) * grain));
    }
  const t = RawTexture.CreateRGBATexture(b, N, N, scene);
  t.hasAlpha = true;
  return t;
}

/** Disque de sol au-dessus d'un puits, même étoffe et mêmes canaux que les tuiles. */
function etoffeDuBouchon(o: OuvragesOurlet, p: PuitsOurlet): Maillage {
  const { sol } = o;
  const centre = scale(p.lacher.dir, sol.rayon + p.bouche);
  const [N, M] = [12, 60];
  const [pos, nor, col, idx]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (let i = 0; i <= N; i++)
    for (let j = 0; j < M; j++) {
      const q = p.point((j / M) * 2 * Math.PI, (OURLET.puits.bouchon_m * i) / N, p.bouche + 0.015);
      const [d, c] = [sub(q, centre), sol.couleur(q)];
      const n = normalize(q);
      pos.push(d.x, d.y, d.z);
      nor.push(n.x, n.y, n.z);
      col.push(c[0], c[1], c[2], 1);
      if (i < N) {
        const [a, b] = [i * M + j, i * M + ((j + 1) % M)];
        idx.push(a, a + M, b, b, a + M, b + M);
      }
    }
  // Face avant vers le ciel, dans le sens des tuiles.
  const [a, b, c] = [0, 1, 2].map((k) => idx[6 * M * 3 + k]! * 3) as [number, number, number];
  const e = (k: number, l: number): Vec3 => ({ x: pos[k]! - pos[l]!, y: pos[k + 1]! - pos[l + 1]!, z: pos[k + 2]! - pos[l + 2]! }); // prettier-ignore
  if (dot(cross(e(b, a), e(c, a)), p.lacher.dir) > 0)
    for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2]!, idx[k + 1]!];
  return {
    positions: new Float32Array(pos),
    normales: new Float32Array(nor),
    couleurs: new Float32Array(col),
    indices: new Uint32Array(idx),
    centre,
  };
}

/** Le câble rompu, qui fouette au-dessus du lest pendant sa chute. */
function cableRompu(): VertexData {
  const p = (k: number): Vec3 => ({ x: 18 + k * 6, y: 0.05 * k * k * Math.sin(k * 0.8), z: 0.04 * k * k * Math.cos(k * 0.6) }); // prettier-ignore
  const vd = tubes(
    Array.from({ length: 16 }, (_, k) => trait(p(k), p(k + 1), 0.9)),
    ORIGINE,
  );
  vd.colors = null;
  return vd;
}

/** Le lest : un plomb de couturière, rond ; son anneau et, là-haut, ses quatre haubans. */
export function lest(haubans: boolean): VertexData {
  const R = OURLET.lest.rayon_m;
  const [positions, normals, indices]: [number[], number[], number[]] = [[], [], []];
  const [M, N] = [24, 36];
  for (let i = 0; i <= M; i++)
    for (let j = 0; j <= N; j++) {
      const [a, b] = [(Math.PI * i) / M, (2 * Math.PI * j) / N];
      const n = [Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)];
      positions.push(...n.map((x) => x * R));
      normals.push(...n);
      if (i < M && j < N) {
        const k = i * (N + 1) + j;
        indices.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
      }
    }
  const vd = new VertexData();
  Object.assign(vd, { positions, normals, indices });
  if (haubans) {
    const seg = [[60, 34], [60, -34], [-60, 34], [-60, -34]].map(([x, z]) => trait(ORIGINE, { x: x!, y: 0, z: z! }, 0.9)); // prettier-ignore
    const c = tubes(seg, ORIGINE);
    c.colors = null;
    vd.merge(c);
  }
  return vd;
}
