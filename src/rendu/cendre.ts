import type { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { CENDRE } from '../config/valeurs';
import { type Maillage, surfaceNets } from '../monde/forme/maillage';
import type { SolCendre } from '../monde/mondes/cendre';
import type { OuvragesCendre, Sculpture } from '../monde/mondes/cendreOuvrages';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../physics/vec3';
import type { AtelierTuiles } from './atelierTuiles';
import { versMesh } from './maillageBabylon';

const v = (p: Vec3): Vector3 => new Vector3(p.x, p.y, p.z);

/**
 * Ce qui vit sur Cendre (EVO-15) : la Mésange et la stèle, le pilier de feu du Puits, la braise qui monte
 * dans le Thermomètre, et les écailles que l'aube emporte. Fabriqué à la première approche.
 */
export class VueCendre {
  private readonly fixes: Mesh[] = [];
  private readonly pilier: Mesh[] = [];
  private readonly feu: StandardMaterial;
  private readonly pierre: StandardMaterial;
  private readonly braise: Mesh;
  private readonly murFeu: Mesh;
  private readonly matMur: ShaderMaterial;
  private readonly emetteur: Mesh;
  private readonly ecailles: ParticleSystem;
  private vole = false;

  constructor(
    scene: Scene,
    private readonly sol: SolCendre,
    ouvrages: OuvragesCendre,
    racine: TransformNode,
    grottes: number,
    atelier: AtelierTuiles | null,
  ) {
    const pierre = new StandardMaterial('mat-cendre-pierre', scene);
    this.pierre = pierre;
    pierre.specularColor = Color3.Black();
    pierre.backFaceCulling = false;
    // Plusieurs secondes de maillage : à l'atelier, numérotés après les grottes.
    ouvrages.sculptures.forEach((s, i) => {
      if (!atelier) this.dresser(s, surfaceNets(s, s.cellules, 0), scene, racine);
      else
        void atelier.demanderCavite('cendre', grottes + i, 0).then((m) => {
          if (m && !racine.isDisposed()) this.dresser(s, m, scene, racine);
        });
    });

    const lueur = (nom: string, couleur: string, alpha: number): StandardMaterial => {
      const m = new StandardMaterial(nom, scene);
      m.disableLighting = true;
      m.emissiveColor = Color3.FromHexString(couleur);
      m.alpha = alpha;
      m.backFaceCulling = false;
      m.disableDepthWrite = alpha < 1;
      return m;
    };
    this.feu = lueur('mat-pilier', '#ffd9a0', 0.4);
    const q = sol.puits!;
    const droit = Quaternion.FromUnitVectorsToRef(Vector3.Up(), v(q.axe), new Quaternion());
    const poser = (m: Mesh, p: Vec3): Mesh => {
      m.position.copyFrom(v(p));
      m.rotationQuaternion = droit.clone();
      m.parent = racine;
      m.isPickable = false;
      return m;
    };
    // Coupé au ras des lèvres : dehors, rien n'accroche la lumière.
    const bord = q.haut - 1.3;
    const H = bord - q.bas;
    for (const k of [0.62, 0.97]) {
      const c = CreateCylinder('jet-pilier', { height: H, diameter: 2 * q.rayon * k, tessellation: 24, cap: 0 }, scene); // prettier-ignore
      c.material = this.feu;
      this.pilier.push(poser(c, scale(q.axe, (bord + q.bas) / 2)));
    }
    const tache = CreateDisc('jet-pilier-sol', { radius: q.rayon * 0.97, tessellation: 28 }, scene);
    tache.bakeTransformIntoVertices(Matrix.RotationX(Math.PI / 2));
    tache.material = this.feu;
    this.pilier.push(poser(tache, scale(q.axe, q.bas + 0.12)));

    // Le Thermomètre : sa braise monte avec l'heure, déjà loin au-dessus de la marque.
    const { pied, haut } = ouvrages.colonne;
    const tube = CreateCylinder('balises-braise', { height: 1, diameter: 0.7, tessellation: 12 }, scene); // prettier-ignore
    tube.bakeTransformIntoVertices(Matrix.Translation(0, 0.5, 0));
    tube.material = lueur('mat-braise', '#ff6a24', 1);
    this.braise = poser(tube, add(pied, scale(haut, 0.2)));

    // Mur de feu (A-22) : rideau de granulation et fondu devant la face du jour de 10:00 à 15:00.
    this.matMur = creerMatMurFeu(scene);
    this.murFeu = CreatePlane('balises-cendre-mur-feu', { size: sol.rayon * 4.2 }, scene);
    this.murFeu.material = this.matMur;
    this.murFeu.parent = racine;
    this.murFeu.rotationQuaternion = new Quaternion();
    this.murFeu.isPickable = false;
    this.murFeu.alwaysSelectAsActiveMesh = true;
    this.murFeu.setEnabled(false);

    this.emetteur = new Mesh('jet-ecailles', scene);
    this.emetteur.parent = racine;
    this.emetteur.isVisible = false;
    this.emetteur.rotationQuaternion = new Quaternion();
    this.ecailles = this.averse(scene);
  }

  /** Pose un ouvrage : son maillage est dans le repère (droite, haut, devant) de la sculpture. */
  private dresser(s: Sculpture, maillage: Maillage, scene: Scene, racine: TransformNode): void {
    const m = versMesh(`ouvrage-${s.id}`, maillage, scene);
    const base = Matrix.FromValues(
      s.ex.x, s.ex.y, s.ex.z, 0,
      s.ey.x, s.ey.y, s.ey.z, 0,
      s.ez.x, s.ez.y, s.ez.z, 0,
      0, 0, 0, 1,
    ); // prettier-ignore
    m.rotationQuaternion = Quaternion.FromRotationMatrix(base);
    m.position.copyFrom(v(s.centre));
    m.material = this.pierre;
    m.parent = racine;
    this.fixes.push(m);
  }

  /** Écailles d'ardoise : elles montent et fuient devant l'aube. */
  private averse(scene: Scene): ParticleSystem {
    const tex = new DynamicTexture('ecaille', 32, scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 32, 32);
    ctx.beginPath();
    for (const [i, [x, y]] of (
      [
        [3, 14],
        [12, 5],
        [27, 9],
        [29, 19],
        [17, 27],
        [6, 23],
      ] as const
    ).entries())
      // prettier-ignore
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    tex.update();
    tex.hasAlpha = true;
    const s = new ParticleSystem('ecailles', 420, scene);
    s.particleTexture = tex;
    s.emitter = this.emetteur;
    s.isLocal = true;
    // Repère de l'émetteur : x vers l'est, y en haut, z vers le nord ; un ruban le long de l'aube.
    s.minEmitBox = new Vector3(-9, 0, -34);
    s.maxEmitBox = new Vector3(4, 0.6, 34);
    s.direction1 = new Vector3(1, 1.2, -0.8);
    s.direction2 = new Vector3(4, 4.2, 0.8);
    s.minEmitPower = 0.8;
    s.maxEmitPower = 1.7;
    s.gravity = new Vector3(0.6, 0.35, 0);
    s.minLifeTime = 1.8;
    s.maxLifeTime = 4.2;
    s.emitRate = 120;
    s.minSize = 0.1;
    s.maxSize = 0.42;
    s.minAngularSpeed = -5;
    s.maxAngularSpeed = 5;
    s.color1 = new Color4(1, 0.5, 0.16, 1);
    s.color2 = new Color4(0.2, 0.17, 0.16, 1);
    s.colorDead = new Color4(0.12, 0.1, 0.1, 0);
    s.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    return s;
  }

  mettreAJour(cam: Vec3, t: number, pres: boolean): void {
    for (const m of this.fixes) m.setEnabled(pres);
    // Le disque est si large qu'il éclaire de partout ; la nuit, un reste de ciel suffit à lire.
    const { theta, sinus } = this.sol.ciel(t);
    const c = normalize(cam);
    const vu = (c.x * Math.cos(theta) + c.z * Math.sin(theta) + sinus) / (2 * sinus);
    const j = Math.sqrt(Math.min(1, Math.max(0, vu)));
    this.pierre.emissiveColor.set(0.8 + 0.6 * j, 0.7 + 0.25 * j, 0.68 - 0.02 * j);
    const loin = length(sub(cam, scale(this.sol.puits!.axe, this.sol.rayon)));
    const k = pres && loin < 260 ? this.sol.pilier(t) : 0;
    this.feu.alpha = 0.42 * k * (0.93 + 0.07 * Math.sin(t * 17));
    for (const m of this.pilier) m.setEnabled(k > 0.02);
    this.braise.setEnabled(pres && loin < 120);
    // De 11 à 19 m : au bout, l'étoile n'a plus rien à donner.
    this.braise.scaling.set(1, 11 + 8 * Math.min(1, t / 900), 1);
    // Mur de feu : apparaît dès 10:00, touche la face du jour à 12:20-12:21, engloutit à 15:00.
    const fin = this.sol.etatFin(t);
    const forceMur = pres && fin.phase !== 'engloutie' ? Math.min(1, Math.max(0, (t - 580) / 140)) : 0;
    this.murFeu.setEnabled(forceMur > 0.01);
    if (forceMur > 0.01) {
      const axe = { x: Math.cos(theta), y: 0, z: Math.sin(theta) };
      const distMur = Math.max(-this.sol.rayon * 0.9, fin.distEtoile - fin.rEtoile);
      this.murFeu.position.set(axe.x * distMur, 0, axe.z * distMur);
      Quaternion.FromUnitVectorsToRef(Vector3.Backward(), v(axe), this.murFeu.rotationQuaternion!);
      this.matMur.setFloat('temps', t);
      this.matMur.setFloat('force', forceMur * (0.45 + 0.55 * fin.fraction));
    }
    this.semer(cam, t, pres);
  }

  /** L'émetteur suit, sur le méridien de l'aube, le point le plus proche de la caméra. */
  private semer(cam: Vec3, t: number, pres: boolean): void {
    const d = normalize(cam);
    const c = Math.hypot(d.x, d.z);
    const { theta, sinus } = this.sol.ciel(t);
    // À mi-effritement : là où la couche se défait.
    const lon = theta + this.sol.demiJour(c, sinus) - (CENDRE.chute_deg * 0.35 * Math.PI) / 180;
    const p = { x: c * Math.cos(lon), y: d.y, z: c * Math.sin(lon) };
    const arc = Math.acos(Math.min(1, Math.max(-1, dot(d, p)))) * this.sol.rayon;
    const voler = pres && c > 0.55 && sinus < c && arc < 130;
    if (voler) {
      const h = normalize(p);
      const est = { x: -Math.sin(lon), y: 0, z: Math.cos(lon) };
      const nord = {
        x: est.y * h.z - est.z * h.y,
        y: est.z * h.x - est.x * h.z,
        z: est.x * h.y - est.y * h.x,
      };
      const m = Matrix.FromValues(est.x, est.y, est.z, 0, h.x, h.y, h.z, 0, nord.x, nord.y, nord.z, 0, 0, 0, 0, 1); // prettier-ignore
      Quaternion.FromRotationMatrixToRef(m, this.emetteur.rotationQuaternion!);
      this.emetteur.position.copyFrom(v(scale(h, this.sol.rayon + 1)));
    }
    if (voler === this.vole) return;
    this.vole = voler;
    if (voler) this.ecailles.start();
    else this.ecailles.stop();
  }
}

/** Rideau de granulation solaire (GLSL + WGSL) : adoucit la rencontre de la Veilleuse et de Cendre. */
function creerMatMurFeu(scene: Scene): ShaderMaterial {
  const wgsl = scene.getEngine().isWebGPU;
  const src = wgsl
    ? {
        vertexSource: `attribute position: vec3f;
attribute uv: vec2f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
varying vUv: vec2f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.vUv = vertexInputs.uv;
  vertexOutputs.position = uniforms.viewProjection * (uniforms.world * vec4f(vertexInputs.position, 1.0));
}`,
        fragmentSource: `varying vUv: vec2f;
uniform temps: f32;
uniform force: f32;
fn h2(p: vec2f) -> f32 {
  return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453);
}
fn br(p: vec2f) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2f(1.0, 0.0)), f.x), mix(h2(i + vec2f(0.0, 1.0)), h2(i + vec2f(1.0, 1.0)), f.x), f.y);
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let d = length(input.vUv - vec2f(0.5, 0.5)) * 2.0;
  let bord = 1.0 - smoothstep(0.45, 1.0, d);
  let p = input.vUv * 12.0 + vec2f(uniforms.temps * 0.28, -uniforms.temps * 0.19);
  let g = 0.6 * br(p) + 0.4 * br(p * 2.4 - vec2f(uniforms.temps * 0.4, 0.0));
  let col = mix(vec3f(1.0, 0.28, 0.04), vec3f(1.0, 0.92, 0.65), smoothstep(0.25, 0.82, g));
  let a = bord * uniforms.force * (0.35 + 0.65 * g);
  fragmentOutputs.color = vec4f(col * (1.2 + 0.8 * g), a);
}`,
      }
    : {
        vertexSource: `precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUv;
void main(void) {
  vUv = uv;
  gl_Position = viewProjection * (world * vec4(position, 1.0));
}`,
        fragmentSource: `precision highp float;
varying vec2 vUv;
uniform float temps;
uniform float force;
float h2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float br(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(void) {
  float d = length(vUv - vec2(0.5)) * 2.0;
  float bord = 1.0 - smoothstep(0.45, 1.0, d);
  vec2 p = vUv * 12.0 + vec2(temps * 0.28, -temps * 0.19);
  float g = 0.6 * br(p) + 0.4 * br(p * 2.4 - vec2(temps * 0.4, 0.0));
  vec3 col = mix(vec3(1.0, 0.28, 0.04), vec3(1.0, 0.92, 0.65), smoothstep(0.25, 0.82, g));
  float a = bord * force * (0.35 + 0.65 * g);
  gl_FragColor = vec4(col * (1.2 + 0.8 * g), a);
}`,
      };
  const mat = new ShaderMaterial('mat-cendre-mur-feu', scene, src, {
    attributes: ['position', 'uv'],
    uniforms: ['world', 'viewProjection', 'temps', 'force'],
    needAlphaBlending: true,
    shaderLanguage: wgsl ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
  });
  mat.backFaceCulling = false;
  mat.disableDepthWrite = true;
  mat.setFloat('temps', 0);
  mat.setFloat('force', 0);
  return mat;
}
