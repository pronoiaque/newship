import type { Scene } from '@babylonjs/core/scene';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import '@babylonjs/core/ShadersWGSL/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/ShadersWGSL/ShadersInclude/instancesVertex';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { OURLET, RAILS } from '../config/valeurs';
import { AnneauOurlet } from '../monde/mondes/anneauOurlet';
import type { Segment } from '../monde/mondes/structures';
import type { OuvragesOurlet } from '../monde/mondes/ouvragesOurlet';
import { type Vec3, scale } from '../physics/vec3';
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
  LET V3 finalO = mix(filtreO, eclaireO, dessusO) * U.teinte.xyz * jourO + toileO * V3(0.012, 0.014, 0.022);`;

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

export class VueOurlet {
  private readonly toile: ShaderMaterial;
  private readonly pans: Mesh;
  /** Ce qui tourne avec l'anneau sans jamais tomber : câbles de rive, câble de Ganse. */
  private readonly rives: Mesh;
  private readonly lests: Mesh;
  private tombes = -1;

  constructor(
    private readonly scene: Scene,
    private readonly o: OuvragesOurlet,
    private readonly parent: TransformNode,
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
    this.lests.material = plomb;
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

  /** `centre` : la planète, dans le repère du rendu. */
  mettreAJour(t: number): void {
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
