/**
 * Nuages procéduraux d'Osier et leur ombre portée sur les collines (N-7).
 * Une seule formule de bruit 3D dérive autour de +Y : partagée entre le calcul CPU
 * (`densiteNuage`, `ombreNuageAuSol`) et les shaders GLSL (WebGL2) et WGSL (WebGPU).
 */
import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { NiveauPreReglage } from '../config/valeurs';
import { type Vec3, dot, normalize } from '../physics/vec3';

export const NUAGES_OSIER = {
  rayonOsier_m: 400,
  /** Juste au-dessus du plus haut sommet (77 m) : plus haut, la couche a l'air d'une bulle de verre. */
  altitude_m: 88,
  vitesseDerive_rads: 0.0045,
  couvertureDefaut: 0.48,
  ombreMax: 0.35,
} as const;

export const NUAGES_UNIFORMES = [
  'world',
  'viewProjection',
  'soleil',
  'couleurSoleil',
  'temps',
  'vitesseDerive',
  'couverture',
  'densiteAir',
  'oeil',
] as const;

export interface EtatNuages {
  /** Place de l'œil dans le repère d'Osier, en rayons de la couche. */
  oeil: Vec3;
  soleil: Vec3;
  couleurSoleil: Color3;
  temps_s: number;
  couverture?: number;
  densiteAir: number;
  niveau: NiveauPreReglage;
}

const fract = (x: number): number => x - Math.floor(x);
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smoothstep = (e0: number, e1: number, x: number): number => {
  const c = clamp01((x - e0) / Math.max(1e-6, e1 - e0));
  return c * c * (3 - 2 * c);
};

function h3Cpu(x: number, y: number, z: number): number {
  const px = fract(x * 0.3183099 + 0.1) * 17;
  const py = fract(y * 0.3183099 + 0.2) * 17;
  const pz = fract(z * 0.3183099 + 0.3) * 17;
  return fract(px * py * pz * (px + py + pz));
}

function bruit3Cpu(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let fx = x - ix;
  let fy = y - iy;
  let fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
  const n000 = h3Cpu(ix, iy, iz);
  const n100 = h3Cpu(ix + 1, iy, iz);
  const n010 = h3Cpu(ix, iy + 1, iz);
  const n110 = h3Cpu(ix + 1, iy + 1, iz);
  const n001 = h3Cpu(ix, iy, iz + 1);
  const n101 = h3Cpu(ix + 1, iy, iz + 1);
  const n011 = h3Cpu(ix, iy + 1, iz + 1);
  const n111 = h3Cpu(ix + 1, iy + 1, iz + 1);
  const nx00 = mix(n000, n100, fx);
  const nx10 = mix(n010, n110, fx);
  const nx01 = mix(n001, n101, fx);
  const nx11 = mix(n011, n111, fx);
  return mix(mix(nx00, nx10, fy), mix(nx01, nx11, fy), fz);
}

function fbmNuageCpu(x: number, y: number, z: number): number {
  let s = 0;
  let a = 0.5;
  let px = x;
  let py = y;
  let pz = z;
  for (let i = 0; i < 3; i++) {
    s += a * bruit3Cpu(px, py, pz);
    px = px * 2.07 + 3.1;
    py = py * 2.07 + 5.7;
    pz = pz * 2.07 + 1.9;
    a *= 0.5;
  }
  return s;
}

/** Les nuages sont coupés en préréglage `bas` pour préserver le budget mobile/ancien GPU. */
export function nuagesActifs(niveau: NiveauPreReglage): boolean {
  return niveau !== 'bas';
}

/** Densité nuageuse ∈ [0, 1] dans la direction unitaire `dir` à l'instant `t`. */
export function densiteNuage(
  dir: Vec3,
  t: number,
  couverture: number = NUAGES_OSIER.couvertureDefaut,
): number {
  const d = normalize(dir);
  const angle = NUAGES_OSIER.vitesseDerive_rads * t;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const rx = d.x * c + d.z * s;
  const rz = -d.x * s + d.z * c;
  const n = fbmNuageCpu(rx * 5.6, d.y * 4.2, rz * 5.6);
  const seuil = 1 - clamp01(couverture);
  return smoothstep(seuil - 0.14, seuil + 0.18, n);
}

/**
 * Atténuation d'ombre ∈ [0, NUAGES_OSIER.ombreMax] projetée sur un point du sol (`dirSol`) par
 * la couche nuageuse d'Osier lorsque le soleil est dans la direction `dirSoleil`.
 */
export function ombreNuageAuSol(
  dirSol: Vec3,
  dirSoleil: Vec3,
  t: number,
  couverture: number = NUAGES_OSIER.couvertureDefaut,
): number {
  const u = normalize(dirSol);
  const sDir = normalize(dirSoleil);
  const cosSol = dot(u, sDir);
  if (cosSol <= 0) return 0;

  const R = NUAGES_OSIER.rayonOsier_m;
  const Rn = R + NUAGES_OSIER.altitude_m;
  // Intersection du rayon (u*R) + s * sDir avec la sphère de rayon Rn.
  const b = R * cosSol;
  const disc = b * b + (Rn * Rn - R * R);
  if (disc <= 0) return 0;
  const s = -b + Math.sqrt(disc);
  if (s <= 0) return 0;

  const impact: Vec3 = {
    x: u.x * R + sDir.x * s,
    y: u.y * R + sDir.y * s,
    z: u.z * R + sDir.z * s,
  };
  const fonduHorizon = smoothstep(0, 0.2, cosSol);
  return densiteNuage(impact, t, couverture) * NUAGES_OSIER.ombreMax * fonduHorizon;
}

export const NUAGES_GLSL_VERTEX = `precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vDir;
void main(void) {
  vDir = normalize(position);
  gl_Position = viewProjection * world * vec4(position, 1.0);
}`;

export const NUAGES_GLSL_FRAGMENT = `precision highp float;
varying vec3 vDir;
uniform vec3 soleil;
uniform vec3 couleurSoleil;
uniform float temps;
uniform float vitesseDerive;
uniform float couverture;
uniform float densiteAir;
uniform vec3 oeil;

float h3(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float bruit3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = h3(i + vec3(0.0, 0.0, 0.0));
  float n100 = h3(i + vec3(1.0, 0.0, 0.0));
  float n010 = h3(i + vec3(0.0, 1.0, 0.0));
  float n110 = h3(i + vec3(1.0, 1.0, 0.0));
  float n001 = h3(i + vec3(0.0, 0.0, 1.0));
  float n101 = h3(i + vec3(1.0, 0.0, 1.0));
  float n011 = h3(i + vec3(0.0, 1.0, 1.0));
  float n111 = h3(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}

float fbmNuage(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * bruit3(p);
    p = p * 2.07 + vec3(3.1, 5.7, 1.9);
    a *= 0.5;
  }
  return s;
}

void main(void) {
  vec3 d = normalize(vDir);
  float angle = vitesseDerive * temps;
  float c = cos(angle);
  float s = sin(angle);
  vec3 r = vec3(d.x * c + d.z * s, d.y, -d.x * s + d.z * c);
  float n = fbmNuage(vec3(r.x * 5.6, r.y * 4.2, r.z * 5.6));
  float seuil = 1.0 - clamp(couverture, 0.0, 1.0);
  float densite = smoothstep(seuil - 0.14, seuil + 0.18, n);
  float hs = dot(d, normalize(soleil));
  float jour = smoothstep(-0.22, 0.18, hs);
  float crep = clamp(1.0 - abs(hs) * 4.0, 0.0, 1.0);
  vec3 ombre = vec3(0.28, 0.34, 0.46);
  vec3 eclaire = mix(vec3(0.95, 0.93, 0.88), couleurSoleil * vec3(1.1, 0.65, 0.45), crep * 0.65);
  vec3 col = mix(ombre, eclaire, smoothstep(0.0, 0.7, hs + 0.15) * (0.45 + 0.55 * n));
  // Vue par la tranche, la couche s'efface : pas de cerne autour du monde.
  float bord = smoothstep(0.05, 0.5, abs(dot(d, normalize(oeil - d))));
  float alpha = densite * jour * densiteAir * bord * 0.85;
  gl_FragColor = vec4(col, alpha);
}`;

export const NUAGES_WGSL_VERTEX = `attribute position: vec3f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
varying vDir: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.vDir = normalize(vertexInputs.position);
  vertexOutputs.position = uniforms.viewProjection * uniforms.world * vec4f(vertexInputs.position, 1.0);
}`;

export const NUAGES_WGSL_FRAGMENT = `varying vDir: vec3f;
uniform soleil: vec3f;
uniform couleurSoleil: vec3f;
uniform temps: f32;
uniform vitesseDerive: f32;
uniform couverture: f32;
uniform densiteAir: f32;
uniform oeil: vec3f;

fn h3(p0: vec3f) -> f32 {
  var p = fract(p0 * 0.3183099 + vec3f(0.1, 0.2, 0.3));
  p = p * 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

fn bruit3(x: vec3f) -> f32 {
  let i = floor(x);
  var f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  let n000 = h3(i + vec3f(0.0, 0.0, 0.0));
  let n100 = h3(i + vec3f(1.0, 0.0, 0.0));
  let n010 = h3(i + vec3f(0.0, 1.0, 0.0));
  let n110 = h3(i + vec3f(1.0, 1.0, 0.0));
  let n001 = h3(i + vec3f(0.0, 0.0, 1.0));
  let n101 = h3(i + vec3f(1.0, 0.0, 1.0));
  let n011 = h3(i + vec3f(0.0, 1.0, 1.0));
  let n111 = h3(i + vec3f(1.0, 1.0, 1.0));
  let nx00 = mix(n000, n100, f.x);
  let nx10 = mix(n010, n110, f.x);
  let nx01 = mix(n001, n101, f.x);
  let nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}

fn fbmNuage(p0: vec3f) -> f32 {
  var p = p0;
  var s = 0.0;
  var a = 0.5;
  for (var i = 0; i < 3; i = i + 1) {
    s = s + a * bruit3(p);
    p = p * 2.07 + vec3f(3.1, 5.7, 1.9);
    a = a * 0.5;
  }
  return s;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let d = normalize(input.vDir);
  let angle = uniforms.vitesseDerive * uniforms.temps;
  let c = cos(angle);
  let s = sin(angle);
  let r = vec3f(d.x * c + d.z * s, d.y, -d.x * s + d.z * c);
  let n = fbmNuage(vec3f(r.x * 5.6, r.y * 4.2, r.z * 5.6));
  let seuil = 1.0 - clamp(uniforms.couverture, 0.0, 1.0);
  let densite = smoothstep(seuil - 0.14, seuil + 0.18, n);
  let hs = dot(d, normalize(uniforms.soleil));
  let jour = smoothstep(-0.22, 0.18, hs);
  let crep = clamp(1.0 - abs(hs) * 4.0, 0.0, 1.0);
  let ombre = vec3f(0.28, 0.34, 0.46);
  let eclaire = mix(vec3f(0.95, 0.93, 0.88), uniforms.couleurSoleil * vec3f(1.1, 0.65, 0.45), crep * 0.65);
  let col = mix(ombre, eclaire, smoothstep(0.0, 0.7, hs + 0.15) * (0.45 + 0.55 * n));
  let bord = smoothstep(0.05, 0.5, abs(dot(d, normalize(uniforms.oeil - d))));
  let alpha = densite * jour * uniforms.densiteAir * bord * 0.85;
  fragmentOutputs.color = vec4f(col, alpha);
}`;

/** Coque nuageuse d'Osier prête à être parentée au nœud racine d'Osier dans `scene.ts`. */
export class NuagesOsier {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;

  constructor(scene: Scene, nom = 'nuages-osier') {
    const wgsl = scene.getEngine().isWebGPU;
    const rayon = NUAGES_OSIER.rayonOsier_m + NUAGES_OSIER.altitude_m;
    this.mesh = CreateSphere(nom, { diameter: 2 * rayon, segments: 40 }, scene);
    this.material = new ShaderMaterial(
      `mat-${nom}`,
      scene,
      wgsl
        ? { vertexSource: NUAGES_WGSL_VERTEX, fragmentSource: NUAGES_WGSL_FRAGMENT }
        : { vertexSource: NUAGES_GLSL_VERTEX, fragmentSource: NUAGES_GLSL_FRAGMENT },
      {
        attributes: ['position'],
        uniforms: [...NUAGES_UNIFORMES],
        needAlphaBlending: true,
        shaderLanguage: wgsl ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
      },
    );
    this.material.backFaceCulling = false;
    this.material.disableDepthWrite = true;
    this.material.alphaMode = Constants.ALPHA_COMBINE;
    this.mesh.material = this.material;
    this.mesh.isPickable = false;
    this.mesh.receiveShadows = false;
    this.mesh.setEnabled(false);
  }

  mettreAJour(e: EtatNuages): void {
    const actif = nuagesActifs(e.niveau) && e.densiteAir > 0.01;
    this.mesh.setEnabled(actif);
    if (!actif) return;
    // Vus d'en haut, ils couvrent tout ce qui est transparent (feuillages lointains) ; d'en bas, ils
    // passent juste après le ciel. Le rang par défaut de Babylon est Number.MAX_VALUE.
    this.mesh.alphaIndex = Math.hypot(e.oeil.x, e.oeil.y, e.oeil.z) > 1 ? Infinity : 1;
    const m = this.material;
    m.setVector3('soleil', new Vector3(e.soleil.x, e.soleil.y, e.soleil.z));
    m.setVector3('oeil', new Vector3(e.oeil.x, e.oeil.y, e.oeil.z));
    m.setColor3('couleurSoleil', e.couleurSoleil);
    m.setFloat('temps', e.temps_s);
    m.setFloat('vitesseDerive', NUAGES_OSIER.vitesseDerive_rads);
    m.setFloat('couverture', e.couverture ?? NUAGES_OSIER.couvertureDefaut);
    m.setFloat('densiteAir', e.densiteAir);
  }

  dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
  }
}
