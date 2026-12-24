import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { CIEL } from '../config/valeurs';
import { type Vec3, dot, length, normalize, scale, sub } from '../physics/vec3';

/**
 * Ciel vu de l'intérieur d'une atmosphère (EVO-06 S1) : dôme centré sur la caméra, diffusion de
 * Rayleigh (couleur propre à chaque monde) et de Mie (halo autour de la Veilleuse) approchées
 * analytiquement, rougissement de la lumière au ras de l'horizon, disque de l'étoile en HDR
 * (il nourrit le bloom). La nuit, le dôme devient transparent : étoiles et planètes réapparaissent.
 * Shader écrit en GLSL (WebGL2) et en WGSL (WebGPU, sans convertisseur à télécharger).
 */

const GLSL_VERTEX = `precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vDir;
void main(void) {
  vDir = position;
  gl_Position = viewProjection * world * vec4(position, 1.0);
}`;

const GLSL_FRAGMENT = `precision highp float;
varying vec3 vDir;
uniform vec3 haut;
uniform vec3 soleil;
uniform vec3 couleurAtm;
uniform vec3 couleurSoleil;
uniform float densite;
uniform float cosDisque;
uniform float intensite;
// Rayleigh relatif (≈ λ⁻⁴ pour 680, 550 et 440 nm, normalisé au bleu).
const vec3 BETA_R = vec3(0.18, 0.42, 1.0);
void main(void) {
  vec3 v = normalize(vDir);
  float h = dot(v, haut);
  float hs = dot(soleil, haut);
  float mu = dot(v, soleil);
  float jour = smoothstep(-0.28, 0.12, hs);
  float od = 1.0 / (max(h, 0.0) * 4.0 + 0.35);
  float odS = 1.0 / (max(hs, 0.0) * 4.0 + 0.35);
  vec3 trans = exp(-BETA_R * odS * 0.55);
  vec3 ray = couleurAtm * 0.75 * (1.0 + mu * mu) * trans * (0.55 + 0.22 * od);
  float g = 0.76;
  float k = 1.0 + g * g - 2.0 * g * mu;
  float phaseM = (1.0 - g * g) / (12.566 * pow(k, 1.5));
  vec3 mie = couleurSoleil * trans * phaseM * 0.35 * od;
  vec3 ciel = (ray + mie) * jour * intensite;
  float crep = clamp(1.0 - abs(hs) * 4.0, 0.0, 1.0) * pow(max(mu * 0.5 + 0.5, 0.0), 3.0)
    * pow(1.0 - max(h, 0.0), 6.0);
  ciel += couleurSoleil * vec3(1.0, 0.45, 0.2) * crep * 0.9;
  float visible = step(-0.02, h);
  float disque = smoothstep(cosDisque - 0.0008, cosDisque, mu) * visible;
  vec3 c = ciel + couleurSoleil * disque * 12.0;
  float a = clamp(max(jour * 0.97, crep * 0.8), 0.0, 1.0) * densite;
  gl_FragColor = vec4(c, max(a, disque));
}`;

const WGSL_VERTEX = `attribute position: vec3f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
varying vDir: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.vDir = vertexInputs.position;
  vertexOutputs.position = uniforms.viewProjection * uniforms.world * vec4f(vertexInputs.position, 1.0);
}`;

const WGSL_FRAGMENT = `varying vDir: vec3f;
uniform haut: vec3f;
uniform soleil: vec3f;
uniform couleurAtm: vec3f;
uniform couleurSoleil: vec3f;
uniform densite: f32;
uniform cosDisque: f32;
uniform intensite: f32;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let BETA_R = vec3f(0.18, 0.42, 1.0);
  let v = normalize(input.vDir);
  let h = dot(v, uniforms.haut);
  let hs = dot(uniforms.soleil, uniforms.haut);
  let mu = dot(v, uniforms.soleil);
  let jour = smoothstep(-0.28, 0.12, hs);
  let od = 1.0 / (max(h, 0.0) * 4.0 + 0.35);
  let odS = 1.0 / (max(hs, 0.0) * 4.0 + 0.35);
  let trans = exp(-BETA_R * odS * 0.55);
  let ray = uniforms.couleurAtm * 0.75 * (1.0 + mu * mu) * trans * (0.55 + 0.22 * od);
  let g = 0.76;
  let k = 1.0 + g * g - 2.0 * g * mu;
  let phaseM = (1.0 - g * g) / (12.566 * pow(k, 1.5));
  let mie = uniforms.couleurSoleil * trans * phaseM * 0.35 * od;
  var ciel = (ray + mie) * jour * uniforms.intensite;
  let crep = clamp(1.0 - abs(hs) * 4.0, 0.0, 1.0) * pow(max(mu * 0.5 + 0.5, 0.0), 3.0)
    * pow(1.0 - max(h, 0.0), 6.0);
  ciel = ciel + uniforms.couleurSoleil * vec3f(1.0, 0.45, 0.2) * crep * 0.9;
  let visible = step(-0.02, h);
  let disque = smoothstep(uniforms.cosDisque - 0.0008, uniforms.cosDisque, mu) * visible;
  let c = ciel + uniforms.couleurSoleil * disque * 12.0;
  let a = clamp(max(jour * 0.97, crep * 0.8), 0.0, 1.0) * uniforms.densite;
  fragmentOutputs.color = vec4f(c, max(a, disque));
}`;

export interface EtatCiel {
  /** Verticale locale (repère de rendu). */
  haut: Vec3;
  /** Direction caméra → Veilleuse. */
  soleil: Vec3;
  /** Demi-angle apparent de la Veilleuse (rad). */
  demiAngle: number;
  /** Couleur de l'atmosphère du monde (hex), ou null hors atmosphère. */
  couleurAtm: string | null;
  /** 1 au sol, 0 au sommet de l'atmosphère. */
  densite: number;
  /** Couleur de la Veilleuse (linéaire). */
  couleurSoleil: Color3;
  /** 1 au cœur d'une grotte, 0 dehors. */
  grotte: number;
}

/** Lumière renvoyée par le sol : dehors, et sous terre où les parois la renvoient partout. */
const SOL_DEHORS = new Color3(0.2, 0.17, 0.22);
const SOL_GROTTE = new Color3(0.75, 0.6, 0.48);

/** Couleur de la Veilleuse selon l'avancement de la boucle (0 → 1) : elle rougit en enflant. */
export function couleurVeilleuse(avancement: number): Color3 {
  const u = Math.min(1, Math.max(0, avancement)) ** 2;
  return Color3.Lerp(
    Color3.FromHexString(CIEL.veilleuseDebut),
    Color3.FromHexString(CIEL.veilleuseFin),
    u,
  );
}

/** Facteur « jour » (0 nuit, 1 plein jour) selon la hauteur du soleil, comme le shader. */
export function facteurJour(hauteurSoleil: number): number {
  const x = Math.min(1, Math.max(0, (hauteurSoleil + 0.28) / 0.4));
  return x * x * (3 - 2 * x);
}

/**
 * Couleur du dôme au ras de l'horizon, vers `regard` (linéaire, voile de nuit compris) : même calcul
 * que le shader, sans le disque. La brume la prend pour que le relief lointain se fonde dans le ciel.
 */
export function couleurHorizon(e: EtatCiel, regard: Vec3): Color3 {
  if (!e.couleurAtm) return Color3.Black();
  const hs = dot(e.haut, e.soleil);
  const plat = sub(regard, scale(e.haut, dot(regard, e.haut)));
  const mu = length(plat) > 1e-3 ? dot(normalize(plat), e.soleil) : 0;
  const jour = facteurJour(hs);
  const od = 1 / 0.35;
  const odS = 1 / (Math.max(hs, 0) * 4 + 0.35);
  const g = 0.76;
  const mie = ((1 - g * g) / (12.566 * (1 + g * g - 2 * g * mu) ** 1.5)) * 0.35 * od;
  const crep = Math.max(0, Math.min(1, 1 - Math.abs(hs) * 4)) * Math.max(mu * 0.5 + 0.5, 0) ** 3;
  const alpha = Math.min(1, Math.max(jour * 0.97, crep * 0.8));
  const atm = Color3.FromHexString(e.couleurAtm).toLinearSpace();
  const canal = (a: number, s: number, beta: number, chaud: number): number => {
    const trans = Math.exp(-beta * odS * 0.55);
    const ray = a * 0.75 * (1 + mu * mu) * trans * (0.55 + 0.22 * od);
    return ((ray + s * trans * mie) * jour * CIEL.intensite + s * chaud * crep * 0.9) * alpha;
  };
  const s = e.couleurSoleil;
  return new Color3(
    canal(atm.r, s.r, 0.18, 1),
    canal(atm.g, s.g, 0.42, 0.45),
    canal(atm.b, s.b, 1, 0.2),
  );
}

export class Ciel {
  private readonly dome: Mesh;
  private readonly mat: ShaderMaterial;

  constructor(
    scene: Scene,
    private readonly ambiant: HemisphericLight,
  ) {
    const wgsl = scene.getEngine().isWebGPU;
    this.dome = CreateSphere('ciel', { diameter: 2 * CIEL.rayonDome, segments: 32 }, scene);
    this.mat = new ShaderMaterial(
      'mat-ciel',
      scene,
      wgsl
        ? { vertexSource: WGSL_VERTEX, fragmentSource: WGSL_FRAGMENT }
        : { vertexSource: GLSL_VERTEX, fragmentSource: GLSL_FRAGMENT },
      {
        attributes: ['position'],
        uniforms: [
          'world',
          'viewProjection',
          'haut',
          'soleil',
          'couleurAtm',
          'couleurSoleil',
          'densite',
          'cosDisque',
          'intensite',
        ],
        needAlphaBlending: true,
        shaderLanguage: wgsl ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
      },
    );
    this.mat.backFaceCulling = false;
    this.mat.disableDepthWrite = true;
    this.mat.alphaMode = Constants.ALPHA_COMBINE;
    this.dome.material = this.mat;
    this.dome.infiniteDistance = true;
    this.dome.isPickable = false;
    this.dome.alphaIndex = 0;
    this.dome.setEnabled(false);
  }

  /** Met à jour le dôme, la lumière ambiante ; renvoie le facteur jour × densité. */
  mettreAJour(e: EtatCiel): number {
    const hs = e.haut.x * e.soleil.x + e.haut.y * e.soleil.y + e.haut.z * e.soleil.z;
    const jour = facteurJour(hs) * e.densite;
    // Ambiante : ciel au-dessus, sol en dessous ; plus forte de jour.
    this.ambiant.direction.set(e.haut.x, e.haut.y, e.haut.z);
    const atm = e.couleurAtm ? Color3.FromHexString(e.couleurAtm) : new Color3(0.55, 0.6, 0.8);
    this.ambiant.diffuse = Color3.Lerp(new Color3(0.55, 0.6, 0.8), atm, e.couleurAtm ? 0.8 : 0);
    this.ambiant.intensity = CIEL.ambiantNuit + (CIEL.ambiantJour - CIEL.ambiantNuit) * jour;
    const sd = Math.sin(e.demiAngle);
    if (sd > CIEL.disqueLarge && e.densite > 0) {
      const vu = Math.min(1, Math.max(0, (hs + sd) / (2 * sd)));
      this.ambiant.intensity += CIEL.ambiantDisque * (sd - CIEL.disqueLarge) * Math.sqrt(vu);
    }
    // Les yeux s'habituent : la roche se devine sans lampe, plafond compris.
    Color3.LerpToRef(SOL_DEHORS, SOL_GROTTE, e.grotte, this.ambiant.groundColor);
    this.ambiant.intensity = Math.max(this.ambiant.intensity, CIEL.ambiantGrotte * e.grotte);
    if (!e.couleurAtm || e.densite <= 0) {
      this.dome.setEnabled(false);
      return 0;
    }
    this.dome.setEnabled(true);
    const m = this.mat;
    m.setVector3('haut', vec(e.haut));
    m.setVector3('soleil', vec(e.soleil));
    m.setColor3('couleurAtm', atm.toLinearSpace());
    m.setColor3('couleurSoleil', e.couleurSoleil);
    m.setFloat('densite', e.densite);
    m.setFloat('cosDisque', Math.cos(Math.max(e.demiAngle, CIEL.demiAngleMin)));
    m.setFloat('intensite', CIEL.intensite);
    return jour;
  }
}

function vec(v: Vec3): Vector3 {
  return new Vector3(v.x, v.y, v.z);
}
