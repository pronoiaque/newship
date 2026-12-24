import type { Scene } from '@babylonjs/core/scene';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { SOUFFLET } from '../config/valeurs';
import { LAME, type OuvragesSoufflet, type Valve } from '../monde/mondes/ouvragesSoufflet';
import type { Marees } from '../monde/respiration';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../physics/vec3';
import { tubes } from './structures';

/**
 * Soufflet (EVO-09) : la nappe de brume, l'iris de la Valve et les lueurs des quatre temps. Le
 * shader de la nappe reçoit les quatre nombres de `Respiration.marees()`, ceux que lit le jeu.
 */

/** Épaisseur (m) au-delà de laquelle la nappe cache tout à fait le sol. */
const OPAQUE_M = 14;
const JOUR = new Color3(0.62, 0.6, 0.42);
const NUIT = new Color3(0.035, 0.05, 0.055);

/** Écrit une fois, traduit deux fois : `V2`… et `U` changent d'une langue à l'autre. */
const COMMUN = `
FN hasard(p: V3) -> F { return fract(sin(dot(p, V3(12.9898, 78.233, 37.719))) * 43758.5453); }
FN bruit(p: V3) -> F {
  LET V3 i = floor(p);
  LET V3 q = fract(p);
  LET V3 f = q * q * (3.0 - 2.0 * q);
  LET F a = mix(hasard(i), hasard(i + V3(1.0, 0.0, 0.0)), f.x);
  LET F b = mix(hasard(i + V3(0.0, 1.0, 0.0)), hasard(i + V3(1.0, 1.0, 0.0)), f.x);
  LET F c = mix(hasard(i + V3(0.0, 0.0, 1.0)), hasard(i + V3(1.0, 0.0, 1.0)), f.x);
  LET F d = mix(hasard(i + V3(0.0, 1.0, 1.0)), hasard(i + V3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}`;
const CORPS = `
  LET V3 versOeil = U.oeil - IN.vMonde;
  LET F loin = length(versOeil);
  LET F rase = max(abs(dot(versOeil / loin, normalize(IN.vHaut))), 0.18);
  LET V3 derive = V3(U.temps * 0.11, U.temps * 0.05, -U.temps * 0.08);
  LET F n = 0.65 * bruit(IN.vCorps * 0.045 + derive) + 0.35 * bruit(IN.vCorps * 0.17 - derive * 1.7);
  LET F epais = max(IN.vEpais, 0.0) / rase;
  LET F clarte = smoothstep(-0.25, 0.45, IN.vMu);
  LET V3 lit = mix(U.nuit, U.jour * U.soleilC, clarte) * (0.62 + 0.62 * n);
  LET F d = loin * U.air.x;
  LET F net = mix(exp(-d * d), 1.0, smoothstep(0.7 * U.air.y, U.air.y, loin));
  LET V3 gamma = V3(1.0 / 2.2);
  LET V3 voile = pow(mix(U.brume, pow(max(lit, V3(0.0)), gamma), net), V3(2.2));
  LET F opaque = 1.0 - exp(-epais * (0.16 + 0.34 * n));
  LET V3 dessous = pow(U.brume, V3(2.2)) * (1.0 + 0.5 * n * exp(-loin * 0.1));
  LET F cache = 1.0 - 0.45 * exp(-loin * 0.16);`;

const enGlsl = (s: string): string =>
  s
    .replace(/FN (\w+)\(p: V3\) -> F/g, 'float $1(vec3 p)')
    .replace(/LET F/g, 'float')
    .replace(/LET V3/g, 'vec3')
    .replace(/V3\(/g, 'vec3(')
    .replace(/\bU\./g, '')
    .replace(/\bIN\./g, '');
const enWgsl = (s: string): string =>
  s
    .replace(/FN /g, 'fn ')
    .replace(/LET (F|V3)/g, 'let')
    .replace(/V3\b/g, 'vec3f')
    .replace(/-> F\b/g, '-> f32')
    .replace(/\bU\./g, 'uniforms.')
    .replace(/\bIN\./g, 'input.');

/** Mêmes calculs que `Respiration.nappe`. */
export const GLSL = {
  vertexSource: `precision highp float;
attribute vec3 position;
attribute vec4 solLocal;
uniform mat4 world;
uniform mat4 viewProjection;
uniform vec4 maree;
uniform vec3 soleil;
varying vec3 vMonde;
varying vec3 vHaut;
varying vec3 vCorps;
varying float vEpais;
varying float vMu;
void main(void) {
  vec3 d = normalize(solLocal.xyz);
  float mu = dot(d, soleil);
  float n = maree.x + (maree.y + maree.z * mu) * mu;
  vec4 m = world * vec4(position + d * (n - solLocal.w), 1.0);
  vMonde = m.xyz;
  vHaut = mat3(world) * d;
  vCorps = d * maree.w;
  vEpais = n - solLocal.w;
  vMu = mu;
  gl_Position = viewProjection * m;
}`,
  fragmentSource: `precision highp float;
varying vec3 vMonde;
varying vec3 vHaut;
varying vec3 vCorps;
varying float vEpais;
varying float vMu;
uniform vec3 oeil;
uniform vec3 jour;
uniform vec3 nuit;
uniform vec3 soleilC;
uniform vec3 brume;
uniform vec2 air;
uniform float temps;
uniform float noye;
${enGlsl(COMMUN)}
void main(void) {${enGlsl(CORPS)}
  if (vEpais <= 0.0) discard;
  gl_FragColor = noye > 0.5 ? vec4(dessous, cache) : vec4(voile, opaque);
}`,
};
export const WGSL = {
  vertexSource: `attribute position: vec3f;
attribute solLocal: vec4f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
uniform maree: vec4f;
uniform soleil: vec3f;
varying vMonde: vec3f;
varying vHaut: vec3f;
varying vCorps: vec3f;
varying vEpais: f32;
varying vMu: f32;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let d = normalize(vertexInputs.solLocal.xyz);
  let mu = dot(d, uniforms.soleil);
  let n = uniforms.maree.x + (uniforms.maree.y + uniforms.maree.z * mu) * mu;
  let m = uniforms.world * vec4f(vertexInputs.position + d * (n - vertexInputs.solLocal.w), 1.0);
  vertexOutputs.vMonde = m.xyz;
  vertexOutputs.vHaut = (uniforms.world * vec4f(d, 0.0)).xyz;
  vertexOutputs.vCorps = d * uniforms.maree.w;
  vertexOutputs.vEpais = n - vertexInputs.solLocal.w;
  vertexOutputs.vMu = mu;
  vertexOutputs.position = uniforms.viewProjection * m;
}`,
  fragmentSource: `varying vMonde: vec3f;
varying vHaut: vec3f;
varying vCorps: vec3f;
varying vEpais: f32;
varying vMu: f32;
uniform oeil: vec3f;
uniform jour: vec3f;
uniform nuit: vec3f;
uniform soleilC: vec3f;
uniform brume: vec3f;
uniform air: vec2f;
uniform temps: f32;
uniform noye: f32;
${enWgsl(COMMUN)}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {${enWgsl(CORPS)}
  if (input.vEpais <= 0.0) { discard; }
  fragmentOutputs.color = select(vec4f(voile, opaque), vec4f(dessous, cache), uniforms.noye > 0.5);
}`,
};

const v3b = (v: Vec3): Vector3 => new Vector3(v.x, v.y, v.z);

/** Une tuile de sol et le morceau de nappe qui la couvre, tant que le sol est dessous. */
interface Pan {
  mesh: Mesh;
  tuile: Mesh;
  centre: Vec3;
  dir: Vec3;
  rayon: number;
  bas: number;
  haut: number;
  altitude: number;
}

/** Expiration, poumon vide, inspiration, plein : le vert d'eau est l'heure de descendre. */
const TEINTES = ['#ffd27a', '#7fffd4', '#ff8a4c', '#9a86e8'].map((h) => Color3.FromHexString(h));

export class VueSoufflet {
  private readonly nappe: ShaderMaterial;
  private readonly pans = new Set<Pan>();
  private iris: {
    lames: Mesh[];
    perle: Mesh;
    lueurs: { mesh: Mesh; mat: StandardMaterial }[];
  } | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly o: OuvragesSoufflet,
    private readonly parent: TransformNode,
  ) {
    const wgsl = scene.getEngine().isWebGPU;
    this.nappe = new ShaderMaterial('mat-nappe', scene, wgsl ? WGSL : GLSL, {
      attributes: ['position', 'solLocal'],
      uniforms: ['world', 'viewProjection', 'maree', 'soleil', 'oeil', 'jour', 'nuit', 'soleilC', 'brume', 'air', 'temps', 'noye'], // prettier-ignore
      needAlphaBlending: true,
      shaderLanguage: wgsl ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
    });
    this.nappe.backFaceCulling = false;
    this.nappe.disableDepthWrite = true;
    this.nappe.setColor3('jour', JOUR);
    this.nappe.setColor3('nuit', NUIT);
  }

  /** Couvre une tuile neuve : même géométrie, levée par le shader à l'altitude de la nappe. */
  napper(tuile: Mesh, sol: Float32Array): void {
    // « balises- » : ne porte pas d'ombre (lumiere.ts).
    const mesh = new Mesh(`balises-nappe-${tuile.name}`, this.scene, tuile);
    tuile.geometry!.applyToMesh(mesh);
    mesh.material = this.nappe;
    mesh.isPickable = false;
    let [bas, haut] = [Infinity, -Infinity];
    let s: Vec3 = { x: 0, y: 0, z: 0 };
    const dirs: Vec3[] = [];
    for (let i = 0; i < sol.length; i += 4) {
      bas = Math.min(bas, sol[i + 3]!);
      haut = Math.max(haut, sol[i + 3]!);
      const d = normalize({ x: sol[i]!, y: sol[i + 1]!, z: sol[i + 2]! });
      dirs.push(d);
      s = add(s, d);
    }
    const dir = normalize(s);
    const R = this.o.respiration.rayon + 45;
    const rayon = R * Math.max(...dirs.map((d) => length(sub(d, dir)))) * 1.05 + 2;
    const pan: Pan = {
      mesh,
      tuile,
      centre: tuile.position,
      dir,
      rayon,
      bas,
      haut,
      altitude: Infinity,
    };
    mesh.onDisposeObservable.add(() => this.pans.delete(pan));
    this.pans.add(pan);
  }

  mettreAJour(t: number, cam: Vec3, pres: boolean): void {
    const { respiration } = this.o;
    const m = respiration.marees(t);
    this.regler(m, t, cam);
    const dessus = respiration.profondeur(cam, t) < 0;
    for (const p of this.pans) {
      if (!p.tuile.isEnabled()) continue;
      const n = respiration.nappe(p.dir, t);
      p.mesh.setEnabled(n + 0.05 * p.rayon > p.bas);
      // Vu d'en haut, un sol sous tant de brume ne se voit plus : on ne le dessine pas.
      p.tuile.isVisible = !(dessus && p.haut < n - OPAQUE_M);
      if (Math.abs(n - p.altitude) < 1) continue;
      // Boîte englobante là où le shader met la nappe, pas là où est le sol.
      p.altitude = n;
      const c = v3b(sub(scale(p.dir, respiration.rayon + n), p.centre));
      const r = new Vector3(p.rayon, p.rayon, p.rayon);
      p.mesh.setBoundingInfo(new BoundingInfo(c.subtract(r), c.add(r)));
    }
    if (pres) this.iris ??= this.batir();
    if (this.iris) this.animer(this.iris, t, pres);
  }

  private regler(m: Marees, t: number, cam: Vec3): void {
    const { nappe, scene } = this;
    const R = this.o.respiration.rayon;
    nappe.setVector4('maree', new Vector4(m.base, m.a, m.b, R));
    nappe.setVector3('soleil', v3b(m.soleil));
    nappe.setVector3('oeil', scene.activeCamera?.globalPosition ?? Vector3.Zero());
    const etoile = scene.getLightByName('veilleuse-lumiere');
    nappe.setColor3('soleilC', etoile?.diffuse ?? Color3.White());
    nappe.setColor3('brume', scene.fogColor);
    nappe.setVector2('air', { x: scene.fogDensity, y: scene.fogEnd });
    nappe.setFloat('temps', t % 3600);
    nappe.setFloat('noye', this.o.respiration.profondeur(cam, t) > 0 ? 1 : 0);
  }

  private batir(): NonNullable<VueSoufflet['iris']> {
    const { scene, parent, o } = this;
    const metal = new StandardMaterial('mat-iris', scene);
    metal.diffuseColor = Color3.FromHexString('#8c6f55');
    metal.specularColor = new Color3(0.25, 0.22, 0.18);
    metal.emissiveColor = new Color3(0.02, 0.02, 0.025);
    metal.backFaceCulling = false;
    const lames = Array.from({ length: SOUFFLET.valve.lames }, (_, i) => {
      const lame = new Mesh(`iris-lame-${i}`, scene, parent);
      prisme().applyToMesh(lame);
      lame.material = metal;
      lame.isPickable = false;
      lame.rotationQuaternion = Quaternion.Identity();
      return lame;
    });
    const lueurs = o.lueurs.map((l) => {
      const c = l.segments[0]!.a;
      const mesh = new Mesh(`balises-temps-${l.rang}`, scene, parent);
      const vd = tubes(l.segments, c);
      vd.colors = null;
      vd.applyToMesh(mesh);
      mesh.position.set(c.x, c.y, c.z);
      mesh.isPickable = false;
      const mat = new StandardMaterial(`mat-temps-${l.rang}`, scene);
      mat.disableLighting = true;
      mesh.material = mat;
      return { mesh, mat };
    });
    const perle = CreateSphere('balises-perle-souffle', { diameter: 1.3, segments: 10 }, scene);
    const blanc = new StandardMaterial('mat-perle-souffle', scene);
    blanc.disableLighting = true;
    blanc.emissiveColor = new Color3(1.6, 1.6, 1.5);
    perle.material = blanc;
    perle.parent = parent;
    perle.isPickable = false;
    return { lames, perle, lueurs };
  }

  private animer(iris: NonNullable<VueSoufflet['iris']>, t: number, pres: boolean): void {
    const { valve, respiration } = this.o;
    const temps = respiration.temps(t);
    iris.lames.forEach((lame, i) => {
      lame.setEnabled(pres);
      // Elles portent ombre sans en recevoir : rasantes, elles se couvriraient de dents de scie.
      lame.receiveShadows = false;
      if (pres) poserLame(lame, valve, i, t);
    });
    iris.lueurs.forEach(({ mesh, mat }, rang) => {
      mesh.setEnabled(pres);
      TEINTES[rang]!.scaleToRef(rang === temps.rang ? 1 : 0.1, mat.emissiveColor);
    });
    iris.perle.setEnabled(pres);
    const p = this.o.perle(temps.cycle);
    iris.perle.position.set(p.x, p.y, p.z);
  }
}

/** Place une lame exactement là où `Valve.sdf` la teste. */
function poserLame(lame: Mesh, v: Valve, i: number, t: number): void {
  const l = v.lame(i, t);
  lame.position.set(l.pivot.x, l.pivot.y, l.pivot.z);
  const m = Matrix.Identity();
  Matrix.FromXYZAxesToRef(v3b(l.long), v3b(l.travers), v3b(v.avant), m);
  Quaternion.FromRotationMatrixToRef(m, lame.rotationQuaternion!);
}

/** Une lame, pivot à l'origine : x le long, y en travers, z l'épaisseur. */
function prisme(): VertexData {
  const { de, a, large, pointe, epais: e } = LAME;
  const plan = [[de, -large], [a, -pointe], [a, pointe], [de, large]] as const; // prettier-ignore
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const face = (q: Vec3[], dehors: Vec3): void => {
    const b = pos.length / 3;
    const n = normalize(cross(sub(q[1]!, q[0]!), sub(q[2]!, q[0]!)));
    const s = dot(n, dehors) > 0 ? 1 : -1;
    for (const p of q) {
      pos.push(p.x, p.y, p.z);
      nor.push(n.x * s, n.y * s, n.z * s);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const z of [-e, e]) face(plan.map(([x, y]) => ({ x, y, z })), { x: 0, y: 0, z }); // prettier-ignore
  plan.forEach(([x, y], k) => {
    const [x2, y2] = plan[(k + 1) % 4]!;
    const q = [{ x, y, z: -e }, { x: x2, y: y2, z: -e }, { x: x2, y: y2, z: e }, { x, y, z: e }]; // prettier-ignore
    face(q, { x: (x + x2) / 2 - (de + a) / 2, y: (y + y2) / 2, z: 0 });
  });
  const vd = new VertexData();
  vd.positions = pos;
  vd.normals = nor;
  vd.indices = idx;
  return vd;
}

/**
 * Sous la nappe, on ne voit plus qu'à quinze mètres, dans une clarté gris-vert qui baisse avec la
 * profondeur. À appeler après `Brume.mettreAJour`.
 */
export function noyer(scene: Scene, profondeur: number, jour: number): void {
  const k = Math.min(1, Math.max(0, profondeur + 0.5));
  if (k <= 0) return;
  // Brouillard en exp(-(d·ρ)²) : 5 % de contraste à `vue_m`.
  const dense = Math.sqrt(3) / SOUFFLET.vue_m;
  scene.fogDensity += (dense - scene.fogDensity) * k * k;
  const clair = (0.16 + 0.84 * jour) * (0.3 + 0.7 * Math.exp(-Math.max(0, profondeur) / 30));
  const fond = new Color3(0.5 * clair, 0.55 * clair, 0.42 * clair);
  Color3.LerpToRef(scene.fogColor, fond, k, scene.fogColor);
}
