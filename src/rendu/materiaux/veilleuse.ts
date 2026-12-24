/**
 * Matériau solaire procédural de la Veilleuse (N-9) en double langage GLSL (WebGL2) et WGSL
 * (WebGPU, convention Babylon 9 sans convertisseur). Granulation convective animée, taches
 * sombres bordées de facules, assombrissement centre-bord et arches/couronne qui s'agitent à
 * mesure que l'étoile gonfle et rougit au fil de la boucle.
 */
import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { ETOILE } from '../../config/valeurs';
import type { Vec3 } from '../../physics/vec3';

export interface EtatVeilleuse {
  avancement: number;
  temps_s: number;
  agitation: number;
  couleurCoeur: [number, number, number];
  couleurBord: [number, number, number];
  intensite: number;
}

export const VEILLEUSE_UNIFORMES = [
  'world',
  'viewProjection',
  'temps',
  'agitation',
  'couleurCoeur',
  'couleurBord',
  'intensite',
  'cameraPos',
] as const;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const lisse = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const lerpRgb = (
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  k: number,
): [number, number, number] => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

/**
 * Paramètres optiques de la Veilleuse (fonction pure sans Babylon) :
 * rougissement progressif, agitation croissante aux paliers 17:00 et 20:00, intensité HDR.
 */
export function parametresVeilleuse(t: number, duree = 1320): EtatVeilleuse {
  const safeDuree = Math.max(1, duree);
  const avancement = clamp01(t / safeDuree);
  const p17 = lisse((t - ETOILE.t17h * 0.8) / (ETOILE.t17h * 0.4));
  const p20 = lisse((t - ETOILE.t20h) / Math.max(1, safeDuree - ETOILE.t20h));
  const agitation = clamp01(0.15 + 0.3 * avancement + 0.25 * p17 + 0.3 * p20);
  const rougissement = avancement * avancement;

  const couleurCoeur = lerpRgb([1.0, 0.8, 0.42], [1.0, 0.5, 0.2], rougissement);
  const couleurBord = lerpRgb([1.0, 0.36, 0.07], [0.8, 0.1, 0.03], rougissement);
  // Au-delà de 1, l'étalonnage et le halo brûlent la surface : ses grains disparaissent.
  const intensite = 1.05 + 0.2 * rougissement + 0.2 * p20;

  return {
    avancement,
    temps_s: t,
    agitation,
    couleurCoeur,
    couleurBord,
    intensite,
  };
}

export const VEILLEUSE_GLSL_VERTEX = `precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vLocal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main(void) {
  vec4 wp = world * vec4(position, 1.0);
  vLocal = normalize(position);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(world) * normal);
  gl_Position = viewProjection * wp;
}`;

export const VEILLEUSE_GLSL_FRAGMENT = `precision highp float;
varying vec3 vLocal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
uniform float temps;
uniform float agitation;
uniform vec3 couleurCoeur;
uniform vec3 couleurBord;
uniform float intensite;
uniform vec3 cameraPos;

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

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * bruit3(p);
    p = p * 2.13 + vec3(7.1, 3.7, 5.3);
    a *= 0.5;
  }
  return s;
}

void main(void) {
  vec3 dir = normalize(vLocal);
  float vitesse = 0.03 + 0.08 * agitation;
  vec3 flux = vec3(temps * vitesse, -temps * vitesse * 0.6, temps * vitesse * 0.4);
  float gran = fbm3(dir * 17.0 + flux);
  float fin = bruit3(dir * 52.0 - flux * 1.6);
  float grains = mix(gran, fin, 0.35);

  // Taches sombres et facules brillantes qui s'élargissent en vieillissant.
  float tacheChamp = fbm3(dir * 3.8 + vec3(temps * 0.008, 0.0, -temps * 0.006));
  float seuilTache = 0.27 + 0.08 * agitation;
  float tache = 1.0 - smoothstep(seuilTache - 0.06, seuilTache + 0.02, tacheChamp);
  float facule = smoothstep(seuilTache + 0.02, seuilTache + 0.11, tacheChamp)
    * (1.0 - smoothstep(seuilTache + 0.11, seuilTache + 0.22, tacheChamp));

  // Assombrissement centre-bord et arches/couronne sur le limbe.
  vec3 vue = normalize(cameraPos - vWorldPos);
  float mu = clamp(dot(normalize(vWorldNormal), vue), 0.0, 1.0);
  float limbe = 1.0 - mu;
  float assombri = pow(max(mu, 0.0), 0.45);
  float arches = pow(max(limbe, 0.0), 3.0) * smoothstep(0.45, 0.88, fbm3(dir * 6.0 + flux * 2.0));

  // La matière qui monte est claire, celle qui redescend rougeoie : jamais de gris.
  float chaleur = smoothstep(0.24, 0.66, grains) * (0.35 + 0.65 * assombri);
  vec3 surface = mix(couleurBord * 0.62, couleurCoeur * 1.12, chaleur);
  surface = mix(surface, couleurBord * 0.28, tache * 0.8);
  surface += couleurCoeur * (facule * 0.35 + arches * (0.4 + 0.9 * agitation));
  gl_FragColor = vec4(surface * intensite, 1.0);
}`;

export const VEILLEUSE_WGSL_VERTEX = `attribute position: vec3f;
attribute normal: vec3f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
varying vLocal: vec3f;
varying vWorldPos: vec3f;
varying vWorldNormal: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let wp = uniforms.world * vec4f(vertexInputs.position, 1.0);
  vertexOutputs.vLocal = normalize(vertexInputs.position);
  vertexOutputs.vWorldPos = wp.xyz;
  vertexOutputs.vWorldNormal = normalize((uniforms.world * vec4f(vertexInputs.normal, 0.0)).xyz);
  vertexOutputs.position = uniforms.viewProjection * wp;
}`;

export const VEILLEUSE_WGSL_FRAGMENT = `varying vLocal: vec3f;
varying vWorldPos: vec3f;
varying vWorldNormal: vec3f;
uniform temps: f32;
uniform agitation: f32;
uniform couleurCoeur: vec3f;
uniform couleurBord: vec3f;
uniform intensite: f32;
uniform cameraPos: vec3f;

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

fn fbm3(p0: vec3f) -> f32 {
  var p = p0;
  var s = 0.0;
  var a = 0.5;
  for (var i = 0; i < 3; i = i + 1) {
    s = s + a * bruit3(p);
    p = p * 2.13 + vec3f(7.1, 3.7, 5.3);
    a = a * 0.5;
  }
  return s;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let dir = normalize(input.vLocal);
  let vitesse = 0.03 + 0.08 * uniforms.agitation;
  let flux = vec3f(uniforms.temps * vitesse, -uniforms.temps * vitesse * 0.6, uniforms.temps * vitesse * 0.4);
  let gran = fbm3(dir * 17.0 + flux);
  let fin = bruit3(dir * 52.0 - flux * 1.6);
  let grains = mix(gran, fin, 0.35);

  let tacheChamp = fbm3(dir * 3.8 + vec3f(uniforms.temps * 0.008, 0.0, -uniforms.temps * 0.006));
  let seuilTache = 0.27 + 0.08 * uniforms.agitation;
  let tache = 1.0 - smoothstep(seuilTache - 0.06, seuilTache + 0.02, tacheChamp);
  let facule = smoothstep(seuilTache + 0.02, seuilTache + 0.11, tacheChamp)
    * (1.0 - smoothstep(seuilTache + 0.11, seuilTache + 0.22, tacheChamp));

  let vue = normalize(uniforms.cameraPos - input.vWorldPos);
  let mu = clamp(dot(normalize(input.vWorldNormal), vue), 0.0, 1.0);
  let limbe = 1.0 - mu;
  let assombri = pow(max(mu, 0.0), 0.45);
  let arches = pow(max(limbe, 0.0), 3.0) * smoothstep(0.45, 0.88, fbm3(dir * 6.0 + flux * 2.0));

  let chaleur = smoothstep(0.24, 0.66, grains) * (0.35 + 0.65 * assombri);
  var surface = mix(uniforms.couleurBord * 0.62, uniforms.couleurCoeur * 1.12, chaleur);
  surface = mix(surface, uniforms.couleurBord * 0.28, tache * 0.8);
  surface = surface + uniforms.couleurCoeur * (facule * 0.35 + arches * (0.4 + 0.9 * uniforms.agitation));
  fragmentOutputs.color = vec4f(surface * uniforms.intensite, 1.0);
}`;

/** Matériau Babylon.js autonome prêt à être affecté au maillage `veilleuse` de `scene.ts`. */
export class MateriauVeilleuse {
  readonly material: ShaderMaterial;

  constructor(scene: Scene, nom = 'mat-veilleuse-proc') {
    const wgsl = scene.getEngine().isWebGPU;
    this.material = new ShaderMaterial(
      nom,
      scene,
      wgsl
        ? { vertexSource: VEILLEUSE_WGSL_VERTEX, fragmentSource: VEILLEUSE_WGSL_FRAGMENT }
        : { vertexSource: VEILLEUSE_GLSL_VERTEX, fragmentSource: VEILLEUSE_GLSL_FRAGMENT },
      {
        attributes: ['position', 'normal'],
        uniforms: [...VEILLEUSE_UNIFORMES],
        needAlphaBlending: false,
        shaderLanguage: wgsl ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
      },
    );
    this.mettreAJour(0);
  }

  mettreAJour(t: number, duree = 1320, posCamera: Vec3 = { x: 0, y: 0, z: 0 }): EtatVeilleuse {
    const etat = parametresVeilleuse(t, duree);
    const m = this.material;
    m.setFloat('temps', etat.temps_s);
    m.setFloat('agitation', etat.agitation);
    m.setColor3('couleurCoeur', new Color3(...etat.couleurCoeur));
    m.setColor3('couleurBord', new Color3(...etat.couleurBord));
    m.setFloat('intensite', etat.intensite);
    m.setVector3('cameraPos', new Vector3(posCamera.x, posCamera.y, posCamera.z));
    return etat;
  }

  dispose(): void {
    this.material.dispose();
  }
}
