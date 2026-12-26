import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { OMBRELLE } from '../config/valeurs';
import { type Ombrelle, zVoile } from '../monde/mondes/ombrelle';
import type { Segment } from '../monde/mondes/structures';
import { type Vec3, add, normalize, scale, sub, v3 } from '../physics/vec3';
import { LAMPES_MAX } from './materiaux/lampes';
import { textureTrame, traduire } from './materiaux/ourlet';
import { tubes } from './structures';

const O = OMBRELLE;
const TAU = 2 * Math.PI;
const ORIGINE = v3(0, 0, 0);
const FORCE_LAMPE = 1.35;

/** Shader autonome de la voile : pétale noir côté ombre, liseré blanc incandescent sur le bord et la déchirure. */
const CORPS_VOILE = `
  LET V3 p = IN.vLocalV;
  LET F r = length(p.xy);
  LET F bord = smoothstep(${(O.voileRayon_m - 6).toFixed(1)}, ${O.voileRayon_m.toFixed(1)}, r);
  LET F dTrou = length(p.xy - V2(0.0, ${O.dechirureDist_m.toFixed(1)}));
  LET F liseretTrou = 1.0 - smoothstep(${O.dechirureRayon_m.toFixed(1)}, ${(O.dechirureRayon_m + 3.2).toFixed(1)}, dTrou);
  LET V4 fin = LIRE(p.xy / 3.8);
  LET V4 gros = LIRE(p.xy / 28.0);
  LET F weave = (0.72 + 0.35 * fin.b) * (0.82 + 0.25 * gros.b);
  // Face étoile (−Z) : blanche incandescente ; face station (+Z) : pétale noir tissé, bordé d'un liseré blanc.
  LET F vueEtoile = smoothstep(4.0, -4.0, U.soleil.z);
  LET V3 noire = V3(0.006, 0.005, 0.009) * weave;
  LET V3 filtre = V3(0.95, 0.56, 0.28) * (0.008 + 0.045 * fin.b) * smoothstep(78.0, ${O.voileRayon_m.toFixed(1)}, r);
  LET V3 rim = V3(1.0, 0.96, 0.88) * (bord * bord * 2.2 + liseretTrou * 2.4);
  LET V3 faceJour = V3(1.0, 0.88, 0.72) * (0.95 + 0.35 * weave);
  LET V3 col = mix(noire + filtre + rim, faceJour, vueEtoile * 0.85);`;

const SHADER_VOILE = {
  glsl: {
    vertexSource: `precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vLocalV;
varying vec3 vNormV;
void main(void) {
  vLocalV = position;
  vNormV = normal;
  gl_Position = viewProjection * (world * vec4(position, 1.0));
}`,
    fragmentSource: `precision highp float;
varying vec3 vLocalV;
varying vec3 vNormV;
uniform vec4 soleil;
uniform sampler2D trameO;
void main(void) {${traduire(CORPS_VOILE, false)}
  gl_FragColor = vec4(col, 1.0);
}`,
  },
  wgsl: {
    vertexSource: `attribute position: vec3f;
attribute normal: vec3f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
varying vLocalV: vec3f;
varying vNormV: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.vLocalV = vertexInputs.position;
  vertexOutputs.vNormV = vertexInputs.normal;
  vertexOutputs.position = uniforms.viewProjection * (uniforms.world * vec4f(vertexInputs.position, 1.0));
}`,
    fragmentSource: `varying vLocalV: vec3f;
varying vNormV: vec3f;
uniform soleil: vec4f;
var trameOSampler: sampler;
var trameO: texture_2d<f32>;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {${traduire(CORPS_VOILE, true)}
  fragmentOutputs.color = vec4f(col, 1.0);
}`,
  },
};

/** Maillage paramétrique de la voile (exactement `zVoile(r)`), percé par la déchirure de 9 m (`om9`). */
function maillerVoile(): VertexData {
  const NA = 64;
  const NR = 24;
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NR; i++) {
    const r = (O.voileRayon_m * i) / NR;
    const z = zVoile(r);
    const pente = (2 * O.voileFleche_m * r) / (O.voileRayon_m * O.voileRayon_m);
    for (let j = 0; j < NA; j++) {
      const a = (TAU * j) / NA;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pos.push(r * c, r * s, z);
      const nl = Math.hypot(-pente * c, -pente * s, 1);
      nor.push((-pente * c) / nl, (-pente * s) / nl, 1 / nl);
    }
  }
  const dedans = (k: number): boolean => {
    const x = pos[k * 3]!;
    const y = pos[k * 3 + 1]!;
    return Math.hypot(x, y - O.dechirureDist_m) < O.dechirureRayon_m;
  };
  for (let i = 0; i < NR; i++)
    for (let j = 0; j < NA; j++) {
      const a = i * NA + j;
      const b = i * NA + ((j + 1) % NA);
      const c = a + NA;
      const d = b + NA;
      if (!(dedans(a) && dedans(b) && dedans(c))) idx.push(a, b, c);
      if (!(dedans(b) && dedans(d) && dedans(c))) idx.push(b, d, c);
    }
  const vd = new VertexData();
  Object.assign(vd, { positions: pos, normals: nor, indices: idx });
  return vd;
}

/** 16 nervures, 3 cercles de cordage et 16 haubans vers le collier du mât. */
function maillerArmature(): VertexData {
  const seg: Segment[] = [];
  const trait = (a: Vec3, b: Vec3, r: number, matiere: Segment['matiere']): Segment => ({
    a,
    b,
    ra: r,
    rb: r,
    matiere,
  });
  for (let i = 0; i < O.nervures; i++) {
    const a = (TAU * (i + 0.5)) / O.nervures;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let k = 0; k < 8; k++) {
      const r0 = (O.voileRayon_m * k) / 8;
      const r1 = (O.voileRayon_m * (k + 1)) / 8;
      seg.push(trait(v3(r0 * c, r0 * s, zVoile(r0) + 0.65), v3(r1 * c, r1 * s, zVoile(r1) + 0.65), 0.72, 'mat')); // prettier-ignore
    }
    // Hauban jusqu'au collier du mât (z = 96), loin du Quai d'ombre.
    seg.push(trait(v3(O.voileRayon_m * 0.99 * c, O.voileRayon_m * 0.99 * s, 0.5), v3(3.6 * c, 3.6 * s, 96), 0.34, 'fil')); // prettier-ignore
  }
  for (const r of [40, 80, O.voileRayon_m]) {
    const z = zVoile(r) + (r < O.voileRayon_m ? 0.55 : 0);
    for (let i = 0; i < 48; i++) {
      const a0 = (TAU * i) / 48;
      const a1 = (TAU * (i + 1)) / 48;
      seg.push(trait(v3(r * Math.cos(a0), r * Math.sin(a0), z), v3(r * Math.cos(a1), r * Math.sin(a1), z), r === O.voileRayon_m ? 0.9 : 0.45, 'fil')); // prettier-ignore
    }
  }
  // Fils effilochés autour de la déchirure (om9).
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10;
    const x = O.dechirureRayon_m * Math.cos(a);
    const y = O.dechirureDist_m + O.dechirureRayon_m * Math.sin(a);
    const z = zVoile(Math.hypot(x, y));
    seg.push(trait(v3(x, y, z), v3(x * 1.15, y + 1.2 * Math.sin(a), z + 5.5), 0.14, 'fil'));
  }
  const vd = tubes(seg, ORIGINE);
  vd.colors = null;
  return vd;
}

/** Courbe du Canal de matière (om5) : un filament rouge massif qui sort du bord de l'étoile. */
function maillerCanal(dE: number): VertexData {
  const seg: Segment[] = [];
  const N = 28;
  const pt = (u: number): Vec3 => {
    const x = -220 - 1550 * u - 350 * Math.sin(u * Math.PI);
    const y = -1950 - 1600 * u;
    const z = -dE + (dE + 900) * u * (0.45 + 0.55 * u);
    return v3(x, y, z);
  };
  for (let i = 0; i < N; i++) {
    const u0 = i / N;
    const u1 = (i + 1) / N;
    seg.push({ a: pt(u0), b: pt(u1), ra: 42 * (1 - 0.58 * u0), rb: 42 * (1 - 0.58 * u1), matiere: 'lueur' }); // prettier-ignore
  }
  const vd = tubes(seg, ORIGINE);
  vd.colors = null;
  return vd;
}

/** Shader volumétrique doux du rai de feu (om9) : fond sur les bords et le long de sa course. */
function creerMatRai(scene: Scene): ShaderMaterial {
  const wgsl = scene.getEngine().isWebGPU;
  const src = wgsl
    ? {
        vertexSource: `attribute position: vec3f;
attribute normal: vec3f;
attribute uv: vec2f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
varying vUv: vec2f;
varying vNorm: vec3f;
varying vMonde: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let m = uniforms.world * vec4f(vertexInputs.position, 1.0);
  vertexOutputs.vUv = vertexInputs.uv;
  vertexOutputs.vNorm = normalize((uniforms.world * vec4f(vertexInputs.normal, 0.0)).xyz);
  vertexOutputs.vMonde = m.xyz;
  vertexOutputs.position = uniforms.viewProjection * m;
}`,
        fragmentSource: `varying vUv: vec2f;
varying vNorm: vec3f;
varying vMonde: vec3f;
uniform oeil: vec4f;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let vue = normalize(uniforms.oeil.xyz - input.vMonde);
  let bord = pow(abs(dot(normalize(input.vNorm), vue)), 1.6);
  let longF = pow(clamp(input.vUv.y, 0.0, 1.0), 1.45);
  let a = bord * longF * 0.42;
  fragmentOutputs.color = vec4f(vec3f(1.0, 0.86, 0.54) * (1.2 + 0.9 * bord), a);
}`,
      }
    : {
        vertexSource: `precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUv;
varying vec3 vNorm;
varying vec3 vMonde;
void main(void) {
  vec4 m = world * vec4(position, 1.0);
  vUv = uv;
  vNorm = normalize(mat3(world) * normal);
  vMonde = m.xyz;
  gl_Position = viewProjection * m;
}`,
        fragmentSource: `precision highp float;
varying vec2 vUv;
varying vec3 vNorm;
varying vec3 vMonde;
uniform vec4 oeil;
void main(void) {
  vec3 vue = normalize(oeil.xyz - vMonde);
  float bord = pow(abs(dot(normalize(vNorm), vue)), 1.6);
  float longF = pow(clamp(vUv.y, 0.0, 1.0), 1.45);
  float a = bord * longF * 0.42;
  gl_FragColor = vec4(vec3(1.0, 0.86, 0.54) * (1.2 + 0.9 * bord), a);
}`,
      };
  const mat = new ShaderMaterial('mat-ombrelle-rai', scene, src, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'oeil'],
    needAlphaBlending: true,
    shaderLanguage: wgsl ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
  });
  mat.backFaceCulling = false;
  mat.disableDepthWrite = true;
  mat.alphaMode = 1; // additif
  mat.setVector4('oeil', new Vector4(0, 0, 0, 0));
  return mat;
}

/**
 * Vue dédiée de l'Ombrelle (EVO-15) : la voile de 240 m, ses nervures et cordages, le rai de feu de
 * la déchirure (om9), le Canal de matière (om5), le pendule de om14 et les lanternes de la nacelle.
 */
export class VueOmbrelle {
  private readonly groupe: TransformNode;
  private readonly voileMat: ShaderMaterial;
  private readonly raiMat: ShaderMaterial;
  private readonly pendule: TransformNode;
  private readonly lampesMeshes: Mesh[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly om: Ombrelle,
    private readonly racine: TransformNode,
    private readonly lampes: Float32Array,
  ) {
    this.groupe = new TransformNode('ombrelle-ouvrages', scene);
    this.groupe.parent = racine;
    const wgsl = scene.getEngine().isWebGPU;
    this.voileMat = new ShaderMaterial(
      'mat-voile-ombrelle',
      scene,
      SHADER_VOILE[wgsl ? 'wgsl' : 'glsl'],
      {
        attributes: ['position', 'normal'],
        uniforms: ['world', 'viewProjection', 'soleil'],
        samplers: ['trameO'],
        shaderLanguage: wgsl ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
      },
    );
    this.voileMat.backFaceCulling = false;
    this.voileMat.setTexture('trameO', textureTrame(scene));
    this.voileMat.setVector4('soleil', new Vector4(0, 0, 100, 0));

    const voile = new Mesh('balises-ombrelle-voile', scene, this.groupe);
    maillerVoile().applyToMesh(voile);
    voile.material = this.voileMat;
    voile.isPickable = false;
    voile.alwaysSelectAsActiveMesh = true;

    const cordage = new StandardMaterial('mat-ombrelle-cordage', scene);
    cordage.diffuseColor = Color3.FromHexString('#594938');
    cordage.specularColor = Color3.Black();
    cordage.emissiveColor = new Color3(0.06, 0.05, 0.04);
    const armature = new Mesh('balises-ombrelle-armature', scene, this.groupe);
    maillerArmature().applyToMesh(armature);
    armature.material = cordage;
    armature.isPickable = false;

    // Rai de feu traversant la station depuis la déchirure de 9 m (om9), fondu en cône doux.
    const src = v3(0, O.dechirureDist_m, zVoile(O.dechirureDist_m));
    const dir = normalize(sub(src, v3(0, 0, -om.dE)));
    const raiLen = 190;
    const rai = CreateCylinder(
      'balises-ombrelle-rai',
      { height: raiLen, diameterTop: 9, diameterBottom: 26, tessellation: 24, cap: 0 },
      scene,
    );
    this.raiMat = creerMatRai(scene);
    rai.material = this.raiMat;
    rai.parent = this.groupe;
    const mid = add(src, scale(dir, raiLen / 2));
    rai.position.set(mid.x, mid.y, mid.z);
    rai.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
      Vector3.Down(),
      new Vector3(dir.x, dir.y, dir.z),
      new Quaternion(),
    );
    rai.isPickable = false;

    // Canal de matière (om5) : filament rouge éruptif visible par le hublot de la nacelle.
    const matCanal = new StandardMaterial('mat-ombrelle-canal', scene);
    matCanal.disableLighting = true;
    matCanal.emissiveColor = new Color3(0.95, 0.22, 0.08);
    matCanal.alpha = 0.72;
    matCanal.backFaceCulling = false;
    matCanal.disableDepthWrite = true;
    const canal = new Mesh('balises-ombrelle-canal', scene, this.groupe);
    maillerCanal(om.dE).applyToMesh(canal);
    canal.material = matCanal;
    canal.isPickable = false;
    canal.alwaysSelectAsActiveMesh = true;

    // Pendule de la Mesure finale (om14), suspendu au plafond z = 149,5.
    this.pendule = new TransformNode('ombrelle-pendule', scene);
    this.pendule.parent = this.groupe;
    this.pendule.position.set(0, 0, 149.6);
    this.pendule.rotationQuaternion = Quaternion.Identity();
    const matPendule = new StandardMaterial('mat-ombrelle-pendule', scene);
    matPendule.disableLighting = true;
    matPendule.emissiveColor = new Color3(0.95, 0.72, 0.36);
    const filP = CreateCylinder('balises-pendule-fil', { height: 4.0, diameter: 0.08, tessellation: 8 }, scene); // prettier-ignore
    filP.rotation.x = Math.PI / 2;
    filP.position.z = 2.0;
    filP.material = matPendule;
    filP.parent = this.pendule;
    filP.isPickable = false;
    const poids = CreateSphere('balises-pendule-poids', { diameter: 0.65, segments: 12 }, scene);
    poids.position.z = 4.0;
    poids.material = matPendule;
    poids.parent = this.pendule;
    poids.isPickable = false;

    // Petites lanternes chaudes aux emplacements de `PluginLampes`.
    const matLampe = new StandardMaterial('mat-ombrelle-lampe', scene);
    matLampe.disableLighting = true;
    matLampe.emissiveColor = new Color3(1.0, 0.78, 0.44);
    for (const [i, p] of om.lampes.entries()) {
      const m = CreateSphere(`balises-ombrelle-lampe-${i}`, { diameter: 0.55, segments: 8 }, scene);
      m.position.set(p.x, p.y, p.z);
      m.material = matLampe;
      m.parent = this.groupe;
      m.isPickable = false;
      this.lampesMeshes.push(m);
    }
  }

  mettreAJour(t: number, camLocal: Vec3, visible: boolean): void {
    this.groupe.setEnabled(visible);
    if (!visible) return;
    this.voileMat.setVector4('soleil', new Vector4(camLocal.x, camLocal.y, camLocal.z, t));
    const o = this.scene.activeCamera?.globalPosition ?? Vector3.Zero();
    this.raiMat.setVector4('oeil', new Vector4(o.x, o.y, o.z, 1));
    // Oscillation calme du pendule dans om14 (période 6 s).
    Quaternion.RotationAxisToRef(
      Vector3.RightReadOnly,
      0.22 * Math.sin((TAU * t) / 6),
      this.pendule.rotationQuaternion!,
    );
    // Transfert des 16 lanternes en repère scène pour `PluginLampes`.
    const w = this.racine.getWorldMatrix().m;
    this.lampes.fill(0);
    const n = Math.min(LAMPES_MAX, this.om.lampes.length);
    for (let i = 0; i < n; i++) {
      const p = this.om.lampes[i]!;
      for (let k = 0; k < 3; k++)
        this.lampes[i * 4 + k] = p.x * w[k]! + p.y * w[4 + k]! + p.z * w[8 + k]! + w[12 + k]!;
      this.lampes[i * 4 + 3] = FORCE_LAMPE;
    }
  }
}
