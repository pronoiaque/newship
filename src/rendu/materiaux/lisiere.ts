import type { Scene } from '@babylonjs/core/scene';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { LISIERE } from '../../config/valeurs';
import type { Ciel } from '../../monde/mondes/lisiere';
import { codeJour, jourVersPixels } from './sol';

/**
 * Sol de Lisière (EVO-07) : givre en plumes la nuit, argile rose à l'aube, verre noir le jour,
 * braise après le coucher. Le manteau monte et descend dans le shader de sommets, avec la formule de
 * `SolLisiere.moment` (src/monde/mondes/lisiere.ts) : toute retouche se fait aux deux endroits.
 */

const N = 256;

/** Détail dessiné par code, répétable : R craquelures, G plumes de givre, B grain. */
export function dessinerDetail(): Uint8Array {
  const out = new Uint8Array(N * N * 4);
  const h = (x: number, y: number, k: number): number => {
    const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const mod = (a: number, n: number): number => ((a % n) + n) % n;
  /** Bruit de valeur répétable, `n` cellules par côté. */
  const bruit = (u: number, v: number, n: number, k: number): number => {
    const [x, y] = [u * n, v * n];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const f = (a: number): number => a * a * (3 - 2 * a);
    const [fx, fy] = [f(x - i), f(y - j)];
    const c = (a: number, b: number): number => h(mod(i + a, n), mod(j + b, n), k);
    return (
      (c(0, 0) * (1 - fx) + c(1, 0) * fx) * (1 - fy) + (c(0, 1) * (1 - fx) + c(1, 1) * fx) * fy
    );
  };
  const C = 7;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const [u, v] = [x / N, y / N];
      const [cx, cy] = [Math.floor(u * C), Math.floor(v * C)];
      let d1 = 9;
      let d2 = 9;
      let id = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const [i, j] = [mod(cx + a, C), mod(cy + b, C)];
          const d = Math.hypot(cx + a + h(i, j, 1) - u * C, cy + b + h(i, j, 2) - v * C);
          if (d < d1) {
            d2 = d1;
            d1 = d;
            id = h(i, j, 3);
          } else if (d < d2) d2 = d;
        }
      const fente = 1 - Math.min(1, (d2 - d1) / 0.09);
      const plis = bruit(u, v, 4, 5) * 2;
      const plume = Math.abs(Math.sin((u * 18 + plis) * Math.PI + bruit(u, v, 32, 6) * 3));
      const grain = bruit(u, v, 16, 7) * 0.5 + bruit(u, v, 64, 8) * 0.5;
      const o = (y * N + x) * 4;
      out[o] = 255 * Math.max(fente, 0.12 * id);
      out[o + 1] = 255 * (0.35 * plume + 0.65 * bruit(u, v, 48, 9));
      out[o + 2] = 255 * grain;
      out[o + 3] = 255;
    }
  return out;
}

const f = (x: number): string => x.toFixed(4);

/** Le même texte pour les deux langages : seules les déclarations diffèrent. */
function momentShader(wgsl: boolean): string {
  const [v, v2, v3] = wgsl ? ['var ', 'vec2f', 'vec3f'] : ['float ', 'vec2', 'vec3'];
  const tete = wgsl
    ? `fn momentLisiere(p: vec3f, ciel: vec4f) -> vec3f { let d = normalize(p);`
    : `vec3 momentLisiere(vec3 p, vec4 ciel) { vec3 d = normalize(p);`;
  const corps = `
  ${v}c = max(length(${v2}(d.x, d.z)), 0.0001);
  ${v}h = ${wgsl ? 'atan2' : 'atan'}(d.z, d.x) - ciel.x;
  h = h - 6.2831853 * floor((h + 3.14159265) / 6.2831853);
  ${v}ha = acos(clamp(-ciel.y / c, -1.0, 1.0));
  if (abs(h) <= ha) {
    ${v}s = (h + ha) / ciel.z;
    return ${v3}(1.0 - smoothstep(0.0, ${f(LISIERE.fonte_s)}, s), s, c * cos(h));
  }
  ${v}n = (h - ha) / ciel.z;
  if (h < 0.0) { n = (h + 6.2831853 - ha) / ciel.z; }
  return ${v3}(smoothstep(0.0, ${f(LISIERE.gel_s)}, n), -1.0 - n, c * cos(h));
}`;
  return tete + corps;
}

function sommets(wgsl: boolean): Record<string, string> {
  if (wgsl)
    return {
      CUSTOM_VERTEX_DEFINITIONS: `attribute solLocal: vec4f;
attribute manteau: vec4f;
varying vSolLocal: vec4f;
varying vSolNormale: vec3f;
varying vManteau: f32;
${momentShader(true)}`,
      CUSTOM_VERTEX_UPDATE_POSITION: `let momL = momentLisiere(vertexInputs.solLocal.xyz, uniforms.cielLisiere);
positionUpdated = positionUpdated + normalize(vertexInputs.solLocal.xyz) * vertexInputs.manteau.w * momL.x;`,
      CUSTOM_VERTEX_UPDATE_NORMAL: `normalUpdated = normalize(mix(normalUpdated, vertexInputs.manteau.xyz, momL.x));`,
      CUSTOM_VERTEX_MAIN_END: `vertexOutputs.vSolLocal = vertexInputs.solLocal;
vertexOutputs.vSolNormale = normalize(mix(vertexInputs.normal, vertexInputs.manteau.xyz, momL.x));
vertexOutputs.vManteau = vertexInputs.manteau.w * momL.x;${jourVersPixels(true)}`,
    };
  return {
    CUSTOM_VERTEX_DEFINITIONS: `attribute vec4 solLocal;
attribute vec4 manteau;
varying vec4 vSolLocal;
varying vec3 vSolNormale;
varying float vManteau;
${momentShader(false)}`,
    CUSTOM_VERTEX_UPDATE_POSITION: `vec3 momL = momentLisiere(solLocal.xyz, cielLisiere);
positionUpdated += normalize(solLocal.xyz) * manteau.w * momL.x;`,
    CUSTOM_VERTEX_UPDATE_NORMAL: `normalUpdated = normalize(mix(normalUpdated, manteau.xyz, momL.x));`,
    CUSTOM_VERTEX_MAIN_END: `vSolLocal = solLocal;
vSolNormale = normalize(mix(normal, manteau.xyz, momL.x));
vManteau = manteau.w * momL.x;${jourVersPixels(false)}`,
  };
}

function pixels(wgsl: boolean): Record<string, string> {
  const V3 = wgsl ? 'vec3f' : 'vec3';
  const f1 = wgsl ? 'var ' : 'float ';
  const f3 = wgsl ? 'var ' : 'vec3 ';
  const e = wgsl ? 'fragmentInputs.' : '';
  const ciel = wgsl ? 'uniforms.cielLisiere' : 'cielLisiere';
  const oeil = wgsl ? 'scene.vEyePosition' : 'vEyePosition';
  const lire = (uv: string): string =>
    wgsl
      ? `textureSample(detailLisiere, detailLisiereSampler, ${uv}).rgb`
      : `texture2D(detailLisiere, ${uv}).rgb`;
  const signature = wgsl
    ? 'fn detailL(p: vec3f, w: vec3f, k: f32) -> vec3f'
    : 'vec3 detailL(vec3 p, vec3 w, float k)';
  const fonctions = `${momentShader(wgsl)}
${signature} {
  return ${lire('p.zy / k')} * w.x + ${lire('p.xz / k')} * w.y + ${lire('p.xy / k')} * w.z;
}`;
  return {
    CUSTOM_FRAGMENT_DEFINITIONS:
      (wgsl
        ? `var detailLisiereSampler: sampler;
var detailLisiere: texture_2d<f32>;
varying vSolLocal: vec4f;
varying vSolNormale: vec3f;
varying vManteau: f32;
`
        : `uniform sampler2D detailLisiere;
varying vec4 vSolLocal;
varying vec3 vSolNormale;
varying float vManteau;
`) + fonctions,
    CUSTOM_FRAGMENT_MAIN_BEGIN: `${f3}braiseL = ${V3}(0.0, 0.0, 0.0);`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{
  ${f3}pL = ${e}vSolLocal.xyz;
  ${f3}nL = normalize(${e}vSolNormale);
  ${f3}wL = pow(abs(nL), ${V3}(4.0, 4.0, 4.0));
  wL = wL / (wL.x + wL.y + wL.z);
  ${f1}distL = length(${e}vPositionW - ${oeil}.xyz);
  ${f1}finL = 1.0 - smoothstep(70.0, 220.0, distL);
  ${f3}pres = detailL(pL, wL, 5.0);
  ${f3}large = detailL(pL, wL, 34.0);
  ${f3}vaste = detailL(pL, wL, 190.0);
  ${f3}mL = momentLisiere(pL, ${ciel});
  ${f1}pente = 1.0 - clamp(dot(nL, normalize(pL)), 0.0, 1.0);
  // Le verre : presque noir, plaques inégales, fentes claires.
  ${f1}fente = max(pres.r * finL, large.r * 0.8);
  ${f3}verre = ${V3}(0.062, 0.054, 0.072) * (0.7 + 0.9 * vaste.b) + ${V3}(0.20, 0.15, 0.17) * fente;
  // L'argile mouillée, rose, en strates selon l'altitude.
  ${f1}strate = 0.5 + 0.5 * sin(${e}vSolLocal.w * 2.4 + vaste.b * 9.0);
  ${f3}argile = mix(${V3}(0.45, 0.31, 0.32), ${V3}(0.78, 0.61, 0.61), strate * 0.55 + large.b * 0.45);
  argile = argile * (0.75 + 0.5 * mix(0.5, pres.b, finL)) * (1.0 - 0.35 * pente);
  // Vitrification : de l'argile au verre dans les minutes qui suivent l'aube, par plaques.
  ${f1}cuite = smoothstep(260.0, 520.0, mL.y + 160.0 * (vaste.b - 0.5) + 60.0 * (large.b - 0.5));
  // La nuit, le gel blanchit peu à peu ce que le manteau laisse à nu.
  if (mL.y < 0.0) { cuite = 1.0 - mL.x; }
  ${f3}solL = mix(argile, verre, cuite);
  if (mL.y < 0.0) { solL = mix(solL, ${V3}(0.46, 0.44, 0.52) * (0.7 + 0.5 * large.b), mL.x * 0.75); }
  // Le givre : blanc bleuté, en plumes ; il subsiste en plaques quand il s'amincit.
  ${f1}plume = mix(0.6, pres.g, finL * 0.75);
  ${f3}givreL = mix(${V3}(0.62, 0.74, 0.88), ${V3}(0.97, 0.99, 1.0), plume * 0.7 + 0.3 * large.g);
  ${f1}reste = smoothstep(0.05, 0.5, ${e}vManteau + 0.25 * (large.b - 0.5));
  // Rigoles : l'eau de fonte noircit les creux pendant que le manteau s'en va.
  ${f1}eau = (1.0 - mL.x) * mL.x * 4.0 * smoothstep(0.52, 0.62, large.b);
  solL = solL * (1.0 - 0.6 * eau);
  solL = mix(solL, givreL, reste);
  // Sous terre : de la roche rose, tiède, aux fentes rouges ; ni givre ni verre.
  ${f1}fondL = 1.0 - smoothstep(0.2, 0.8, ${wgsl ? 'fragmentInputs.' : ''}vColor.a);
  solL = mix(solL, argile * ${V3}(0.62, 0.52, 0.52), fondL);
  reste = reste * (1.0 - fondL);
  baseColor = ${wgsl ? 'vec4f' : 'vec4'}(solL, baseColor.a);
  // Le disque, large de 33° et plus, éclaire de biais tant qu'il en reste un bout à l'horizon.
  ${f1}vuL = clamp((mL.z + ${ciel}.y) / (2.0 * ${ciel}.y), 0.0, 1.0);
  ${f1}biais = 0.5 + 0.5 * dot(nL, ${V3}(cos(${ciel}.x), 0.0, sin(${ciel}.x)));
  braiseL = solL * ${V3}(1.0, 0.70, 0.52) * biais * biais * sqrt(vuL) * (1.0 - smoothstep(0.3, 0.7, mL.z)) * 0.9;
  // La nuit, le givre renvoie la lumière des étoiles.
  braiseL = braiseL + givreL * ${V3}(0.42, 0.50, 0.64) * reste * (1.0 - vuL) * (0.42 + 0.45 * plume);
  braiseL = braiseL + solL * ${V3}(0.42, 0.50, 0.64) * (1.0 - reste) * (1.0 - vuL) * 0.5;
  // La braise : le verre garde la chaleur du jour, surtout au fond des fentes.
  if (mL.y < 0.0) {
    ${f1}chaud = 1.0 - smoothstep(0.0, ${f(LISIERE.braise_s)}, -1.0 - mL.y);
    braiseL = braiseL + ${V3}(1.0, 0.26, 0.06) * chaud * (1.0 - reste) * (0.10 + 0.9 * fente);
  }
  braiseL = mix(braiseL, ${V3}(1.0, 0.30, 0.08) * (0.55 * max(pres.r * pres.r * finL, large.r * large.r * 0.6)) + argile * ${V3}(0.05, 0.022, 0.016), fondL);
}`,
    CUSTOM_FRAGMENT_BEFORE_FOG: wgsl
      ? 'color = vec4f(color.rgb + braiseL, color.a);'
      : 'color.rgb += braiseL;',
  };
}

export class PluginLisiere extends MaterialPluginBase {
  private readonly tex: RawTexture;
  ciel: Ciel = { lon: 0, sinus: 0.3, omega: 0.002 };

  constructor(materiau: StandardMaterial) {
    super(materiau, 'Lisiere', 200, {}, true, true, true);
    this.tex = creerDetail(materiau.getScene());
  }

  override getClassName(): string {
    return 'PluginLisiere';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('detailLisiere');
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('solLocal', 'manteau');
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    return { ubo: [{ name: 'cielLisiere', size: 4, type: 'vec4' }] };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4('cielLisiere', this.ciel.lon, this.ciel.sinus, this.ciel.omega, 0);
    ubo.setTexture('detailLisiere', this.tex);
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'vertex') return sommets(wgsl);
    if (type === 'fragment') return { ...pixels(wgsl), ...codeJour(wgsl) };
    return null;
  }
}

export function creerDetail(scene: Scene): RawTexture {
  const t = RawTexture.CreateRGBATexture(
    dessinerDetail(),
    N,
    N,
    scene,
    true,
    false,
    Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
  );
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 4;
  return t;
}
