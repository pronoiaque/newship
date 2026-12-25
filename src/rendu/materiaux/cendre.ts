import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { CENDRE } from '../../config/valeurs';
import type { Ciel } from '../../monde/mondes/cendre';
import { PAS_COUCHE_M } from '../../monde/mondes/cendreManteau';
import { creerDetail } from './lisiere';
import { codeJour, jourVersPixels } from './sol';

/**
 * Sol de Cendre (EVO-15) : ardoise brûlée en feuillets, blanchie au soleil, braises dans les fentes
 * après le coucher, liseré ardent là où l'aube arrache une couche. Les couches s'en vont dans le shader
 * de sommets, avec la formule de `SolCendre` (src/monde/mondes/cendre.ts) : toute retouche se fait aux
 * deux endroits.
 */
const f = (x: number): string => x.toFixed(5);
const RAD = Math.PI / 180;

/** Le même texte pour les deux langages : seules les déclarations diffèrent. */
function heureShader(wgsl: boolean): string {
  const [v, v2, v4] = wgsl ? ['var ', 'vec2f', 'vec4f'] : ['float ', 'vec2', 'vec4'];
  const at = wgsl ? 'atan2' : 'atan';
  const [ch, cb] = [CENDRE.coutureHaut_deg * RAD, CENDRE.coutureBas_deg * RAD];
  const tete = wgsl
    ? `fn heureCendre(p: vec3f, ciel: vec4f) -> vec4f { let d = normalize(p);`
    : `vec4 heureCendre(vec3 p, vec4 ciel) { vec3 d = normalize(p);`;
  return `${tete}
  ${v}c = max(length(${v2}(d.x, d.z)), 0.0001);
  ${v}lon = ${at}(d.z, d.x);
  ${v}ha = acos(clamp(-ciel.y / c, -1.0, 1.0));
  ${v}aube = ciel.x + ha;
  ${v}lh = lon - (${f(ch)});
  lh = lh - 6.2831853 * floor(lh / 6.2831853);
  ${v}lb = lon - (${f(cb)});
  lb = lb - 6.2831853 * floor(lb / 6.2831853);
  ${v}fh = (aube - (${f(ch)}) - lh) / ${f(CENDRE.chute_deg * RAD)};
  ${v}fb = (aube - (${f(cb)}) - lb) / ${f(CENDRE.chute_deg * RAD)};
  ${v}h = lon - ciel.x;
  h = h - 6.2831853 * floor((h + 3.14159265) / 6.2831853);
  ${v}s = ha - h;
  if (h < -ha) { s = ha + h; }
  if (h > ha) { s = ha + h - 6.2831853; }
  return ${v4}(fh, fb, s, c * cos(h));
}`;
}

/** Rend (épaisseur restante, part de la normale entière). */
function mantelShader(wgsl: boolean): string {
  const v = wgsl ? 'var ' : 'float ';
  const tete = wgsl
    ? 'fn couchesCendre(w: f32, m: vec4f) -> vec2f {'
    : 'vec2 couchesCendre(float w, vec4 m) {';
  return `${tete}
  ${v}a = floor((w + 0.5) / 16384.0);
  ${v}r = w - a * 16384.0;
  ${v}b = floor((r + 0.5) / 64.0);
  ${v}k = clamp((r - b * 64.0) / 63.0, 0.0, 1.0);
  ${v}ga = 1.0 - smoothstep(0.0, 1.0, m.x);
  ${v}gb = 1.0 - smoothstep(0.0, 1.0, m.y);
  return ${wgsl ? 'vec2f' : 'vec2'}((a * ga + b * gb) * ${f(PAS_COUCHE_M)}, mix(ga, gb, k));
}`;
}

/**
 * WebGPU n'accepte que 16 entrées par pixel, et Babylon en prend déjà 13 ici : l'épaisseur du
 * manteau voyage donc avec la normale (`vSolNormale.w`). Une de plus, et l'image entière est noire.
 */
function sommets(wgsl: boolean): Record<string, string> {
  if (wgsl)
    return {
      CUSTOM_VERTEX_DEFINITIONS: `attribute solLocal: vec4f;
attribute manteau: vec4f;
varying vSolLocal: vec4f;
varying vSolNormale: vec4f;
${heureShader(true)}
${mantelShader(true)}`,
      CUSTOM_VERTEX_UPDATE_POSITION: `let momC = couchesCendre(vertexInputs.manteau.w, heureCendre(vertexInputs.solLocal.xyz, uniforms.cielCendre));
positionUpdated = positionUpdated + normalize(vertexInputs.solLocal.xyz) * momC.x;`,
      CUSTOM_VERTEX_UPDATE_NORMAL: `normalUpdated = normalize(mix(normalUpdated, vertexInputs.manteau.xyz, momC.y));`,
      CUSTOM_VERTEX_MAIN_END: `vertexOutputs.vSolLocal = vertexInputs.solLocal;
vertexOutputs.vSolNormale = vec4f(normalize(mix(vertexInputs.normal, vertexInputs.manteau.xyz, momC.y)), momC.x);${jourVersPixels(true)}`,
    };
  return {
    CUSTOM_VERTEX_DEFINITIONS: `attribute vec4 solLocal;
attribute vec4 manteau;
varying vec4 vSolLocal;
varying vec4 vSolNormale;
${heureShader(false)}
${mantelShader(false)}`,
    CUSTOM_VERTEX_UPDATE_POSITION: `vec2 momC = couchesCendre(manteau.w, heureCendre(solLocal.xyz, cielCendre));
positionUpdated += normalize(solLocal.xyz) * momC.x;`,
    CUSTOM_VERTEX_UPDATE_NORMAL: `normalUpdated = normalize(mix(normalUpdated, manteau.xyz, momC.y));`,
    CUSTOM_VERTEX_MAIN_END: `vSolLocal = solLocal;
vSolNormale = vec4(normalize(mix(normal, manteau.xyz, momC.y)), momC.x);${jourVersPixels(false)}`,
  };
}

function pixels(wgsl: boolean): Record<string, string> {
  const V3 = wgsl ? 'vec3f' : 'vec3';
  const f1 = wgsl ? 'var ' : 'float ';
  const f3 = wgsl ? 'var ' : 'vec3 ';
  const f4 = wgsl ? 'var ' : 'vec4 ';
  const e = wgsl ? 'fragmentInputs.' : '';
  const ciel = wgsl ? 'uniforms.cielCendre' : 'cielCendre';
  const oeil = wgsl ? 'scene.vEyePosition' : 'vEyePosition';
  const lire = (uv: string): string =>
    wgsl
      ? `textureSample(detailCendre, detailCendreSampler, ${uv}).rgb`
      : `texture2D(detailCendre, ${uv}).rgb`;
  const signature = wgsl
    ? 'fn detailC(p: vec3f, w: vec3f, k: f32) -> vec3f'
    : 'vec3 detailC(vec3 p, vec3 w, float k)';
  const fonctions = `${heureShader(wgsl)}
${signature} {
  return ${lire('p.zy / k')} * w.x + ${lire('p.xz / k')} * w.y + ${lire('p.xy / k')} * w.z;
}`;
  return {
    CUSTOM_FRAGMENT_DEFINITIONS:
      (wgsl
        ? `var detailCendreSampler: sampler;
var detailCendre: texture_2d<f32>;
varying vSolLocal: vec4f;
varying vSolNormale: vec4f;
`
        : `uniform sampler2D detailCendre;
varying vec4 vSolLocal;
varying vec4 vSolNormale;
`) + fonctions,
    CUSTOM_FRAGMENT_MAIN_BEGIN: `${f3}braiseC = ${V3}(0.0, 0.0, 0.0);`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{
  ${f3}pC = ${e}vSolLocal.xyz;
  ${f3}nC = normalize(${e}vSolNormale.xyz);
  ${f3}wC = pow(abs(nC), ${V3}(4.0, 4.0, 4.0));
  wC = wC / (wC.x + wC.y + wC.z);
  ${f1}distC = length(${e}vPositionW - ${oeil}.xyz);
  ${f1}finC = 1.0 - smoothstep(40.0, 160.0, distC);
  ${f3}pres = detailC(pC, wC, 4.0);
  ${f3}large = detailC(pC, wC, 23.0);
  ${f3}vaste = detailC(pC, wC, 120.0);
  ${f4}mC = heureCendre(pC, ${ciel});
  ${f1}pente = 1.0 - clamp(dot(nC, normalize(pC)), 0.0, 1.0);
  // Les fentes ne courent pas partout : des plages entières restent fermées.
  ${f1}ouvert = smoothstep(0.36, 0.62, 0.55 * large.b + 0.45 * vaste.b);
  ${f1}fente = max(pres.r * finC * (0.18 + 0.82 * ouvert), large.r * large.r * 0.6 * ouvert);
  // La tranche des feuillets : des lits fins, clairs et sombres, sur tout ce qui penche.
  ${f1}alt = ${e}vSolLocal.w + ${e}vSolNormale.w;
  // Un lit épais tous les 60 cm, des filets entre deux.
  ${f1}onde = alt * 10.5 + large.b * 3.0;
  ${f1}lit = smoothstep(-0.25, 0.35, sin(onde)) * 0.75 + 0.25 * (0.5 + 0.5 * sin(onde * 3.3 + 1.0));
  ${f1}tranche = smoothstep(0.05, 0.22, pente);
  // Dessus : une poussière grise, par plaques, sur l'ardoise noire.
  ${f1}poudre = smoothstep(0.35, 0.65, 0.6 * large.b + 0.4 * vaste.b);
  ${f3}solC = mix(${V3}(0.105, 0.095, 0.095), ${V3}(0.33, 0.30, 0.28), poudre * 0.8);
  solC = solC * (0.72 + 0.56 * mix(0.5, pres.b, finC));
  solC = mix(solC, mix(${V3}(0.075, 0.066, 0.066), ${V3}(0.27, 0.235, 0.215), lit), tranche * 0.85);
  solC = solC * (1.0 - 0.55 * fente);
  // Le soleil calcine : le gris vire au blanc en une vingtaine de degrés.
  ${f1}cuit = smoothstep(0.02, 0.5, mC.z);
  solC = mix(solC, ${V3}(0.80, 0.74, 0.67) * (0.62 + 0.38 * lit * tranche + 0.25 * pres.b) * (1.0 - 0.5 * fente), cuit * 0.72);
  // Sous terre : l'ardoise nue.
  ${f1}fondC = 1.0 - smoothstep(0.2, 0.8, ${e}vColor.a);
  ${f3}roche = mix(${V3}(0.10, 0.088, 0.086), ${V3}(0.27, 0.235, 0.22), lit * 0.6 + 0.4 * large.b);
  solC = mix(solC, roche, fondC);
  baseColor = ${wgsl ? 'vec4f' : 'vec4'}(solC, baseColor.a);
  ${f1}dehorsC = 1.0 - fondC;
  // Le disque couvre au moins 60° de ciel : il éclaire de biais tant qu'il en reste un bout.
  ${f1}vuC = clamp((mC.w + ${ciel}.y) / (2.0 * ${ciel}.y), 0.0, 1.0);
  ${f1}biais = 0.5 + 0.5 * dot(nC, ${V3}(cos(${ciel}.x), 0.0, sin(${ciel}.x)));
  braiseC = solC * ${V3}(1.0, 0.66, 0.42) * biais * biais * sqrt(vuC) * (1.0 - smoothstep(0.35, 0.85, mC.w)) * 3.4;
  braiseC = braiseC + solC * ${V3}(1.0, 0.82, 0.62) * smoothstep(0.0, 0.9, vuC) * 1.35;
  // La nuit, le mur de feu rougit encore l'horizon ; les étoiles font le reste.
  braiseC = braiseC + solC * ${V3}(0.46, 0.40, 0.44) * (1.0 - vuC) * 1.25;
  // Braises : le jour s'est couché, la chaleur ressort par les fentes et s'éteint au fil de la nuit.
  if (mC.z < 0.0) {
    ${f1}chaud = exp(mC.z * 1.25);
    braiseC = braiseC + ${V3}(1.0, 0.27, 0.05) * (fente * (0.10 + 1.7 * chaud) + 0.09 * chaud * (1.0 - tranche));
  }
  // L'aube arrache : un liseré ardent sur ce qui part.
  ${f1}part = ${e}vSolNormale.w * dehorsC;
  ${f1}ha = max(mC.x * (1.0 - mC.x), 0.0) + max(mC.y * (1.0 - mC.y), 0.0);
  braiseC = braiseC + ${V3}(1.0, 0.42, 0.10) * smoothstep(0.02, 0.25, ha) * smoothstep(0.02, 0.4, part) * (0.25 + 0.9 * large.r + 0.6 * pres.g * finC);
  // Fin de Cendre : fondu incandescent le long du mur de feu (cielCendre.z = fraction d'engloutissement).
  if (${ciel}.z > 0.001) {
    ${f1}seuilM = 1.0 - ${ciel}.z;
    ${f1}mordM = smoothstep(seuilM - 0.22, seuilM + 0.06, mC.w) * dehorsC;
    ${f1}grainM = 0.5 + 0.5 * sin(${ciel}.w * 2.5 + large.b * 12.0 + pres.r * 7.0);
    braiseC = braiseC + mix(${V3}(1.0, 0.36, 0.06), ${V3}(1.0, 0.95, 0.80), mordM * grainM) * mordM * 2.8;
  }
  braiseC = mix(braiseC, ${V3}(1.0, 0.28, 0.06) * (0.75 * ouvert * max(pres.r * pres.r * finC, large.r * large.r * 0.5)) + roche * ${V3}(0.95, 0.74, 0.66), fondC);
}`,
    CUSTOM_FRAGMENT_BEFORE_FOG: wgsl
      ? 'color = vec4f(color.rgb + braiseC, color.a);'
      : 'color.rgb += braiseC;',
  };
}

export class PluginCendre extends MaterialPluginBase {
  private readonly tex: RawTexture;
  ciel: Ciel = { theta: 0, sinus: 0.5 };
  contact = 0;
  temps = 0;

  constructor(materiau: StandardMaterial) {
    super(materiau, 'Cendre', 200, {}, true, true, true);
    this.tex = creerDetail(materiau.getScene());
  }

  override getClassName(): string {
    return 'PluginCendre';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('detailCendre');
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('solLocal', 'manteau');
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    return { ubo: [{ name: 'cielCendre', size: 4, type: 'vec4' }] };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4('cielCendre', this.ciel.theta, this.ciel.sinus, this.contact, this.temps);
    ubo.setTexture('detailCendre', this.tex);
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
