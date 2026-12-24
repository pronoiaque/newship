import type { Scene } from '@babylonjs/core/scene';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { SOL } from '../../config/valeurs';

/**
 * Sol triplanaire (EVO-06 S1) : la couleur reste celle du monde (couleurs de sommets issues de la
 * forme), la texture de détail `sol/sol_details.ktx2` y ajoute le grain de quatre matières rangées
 * dans ses canaux (R herbe, G argile, B roche, A mousse). Le mélange dépend de la pente, de
 * l'altitude et d'un bruit lent ; deux échelles pour casser la répétition ; fondu avec la distance.
 * Coordonnées dans le **repère du corps** (pas de glissement quand la caméra bouge), fournies par
 * l'attribut de sommet `solLocal` (xyz : position dans le corps, w : altitude), écrit par
 * `attributSol` (src/monde/forme/tuileAtelier.ts). Aucun uniforme par maillage : en WebGPU, ils n'atteignent pas ce shader partagé.
 */

let detailsPartages: { scene: Scene; tex: Texture } | null = null;

function texturesSol(scene: Scene): { tex: Texture } {
  if (detailsPartages?.scene === scene) return detailsPartages;
  const tex = new Texture(`${import.meta.env.BASE_URL}assets/sol/sol_details.ktx2`, scene, {
    noMipmap: false,
    samplingMode: Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
  });
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 4;
  detailsPartages = { scene, tex };
  return detailsPartages;
}

/**
 * Babylon ne transmet l'alpha des couleurs de sommet qu'aux maillages transparents. Ici c'est le
 * jour des grottes : on le transmet nous-mêmes, sans rendre le sol transparent.
 */
export const jourVersPixels = (wgsl: boolean): string =>
  wgsl
    ? `
#ifdef VERTEXCOLOR
vertexOutputs.vColor = vec4f(vertexOutputs.vColor.rgb, vertexInputs.color.a);
#endif`
    : `
#ifdef VERTEXCOLOR
vColor.a = color.a;
#endif`;

const GLSL_VERTEX_DEF = `attribute vec4 solLocal;
varying vec4 vSolLocal;
varying vec3 vSolNormale;`;
const GLSL_VERTEX_FIN = `vSolLocal = solLocal;
vSolNormale = normal;`;

const GLSL_FRAGMENT_DEF = `const vec4 solParams = vec4(0.0, ${SOL.echelle_m.toFixed(3)}, ${SOL.distanceFondu_m.toFixed(1)}, ${SOL.intensite.toFixed(3)});
uniform sampler2D solDetails;
varying vec4 vSolLocal;
varying vec3 vSolNormale;
vec4 solTriplanaire(vec3 p, vec3 w, float echelle) {
  return texture2D(solDetails, p.zy / echelle) * w.x + texture2D(solDetails, p.xz / echelle) * w.y
    + texture2D(solDetails, p.xy / echelle) * w.z;
}`;
const GLSL_FRAGMENT_DIFFUSE = `{
  vec3 nS = normalize(vSolNormale);
  vec3 upS = normalize(vSolLocal.xyz);
  vec3 wS = pow(abs(nS), vec3(4.0));
  wS /= (wS.x + wS.y + wS.z);
  float distS = length(vPositionW - vEyePosition.xyz);
  vec4 procheS = solTriplanaire(vSolLocal.xyz, wS, solParams.y);
  vec4 loinS = solTriplanaire(vSolLocal.xyz, wS, solParams.y * 7.3);
  vec4 bruitS = solTriplanaire(vSolLocal.xyz, wS, solParams.y * 41.0);
  vec4 detS = mix(procheS, loinS, smoothstep(6.0, 40.0, distS) * 0.6);
  float penteS = dot(nS, upS);
  float altS = vSolLocal.w;
  float roche = max(smoothstep(0.86, 0.68, penteS), 1.0 - smoothstep(0.2, 0.8, vColor.a));
  float argile = (1.0 - roche) * smoothstep(0.55, 0.75, bruitS.g) * smoothstep(6.0, -4.0, altS) ;
  float mousse = (1.0 - roche) * smoothstep(0.52, 0.7, bruitS.a) * (1.0 - argile);
  float herbe = max(0.0, 1.0 - roche - argile - mousse);
  float dS = detS.r * herbe + detS.g * argile + detS.b * roche + detS.a * mousse;
  float fondu = 1.0 - smoothstep(solParams.z * 0.6, solParams.z, distS);
  float lumS = dot(baseColor.rgb, vec3(0.299, 0.587, 0.114));
  vec3 teinte = mix(baseColor.rgb, vec3(lumS) * vec3(0.95, 0.93, 0.9), roche * 0.55);
  teinte = mix(teinte, teinte * vec3(1.12, 0.92, 0.72), argile * 0.6);
  teinte = mix(teinte, teinte * vec3(0.82, 1.05, 0.78), mousse * 0.5);
#ifdef SOL_MINERAL
  teinte = baseColor.rgb;
  dS = detS.b;
#endif
  baseColor.rgb = teinte * mix(1.0, 2.0 * dS, fondu * solParams.w);
}`;

const WGSL_VERTEX_DEF = `attribute solLocal: vec4f;
varying vSolLocal: vec4f;
varying vSolNormale: vec3f;`;
const WGSL_VERTEX_FIN = `vertexOutputs.vSolLocal = vertexInputs.solLocal;
vertexOutputs.vSolNormale = vertexInputs.normal;`;

const WGSL_FRAGMENT_DEF = `const solParams = vec4f(0.0, ${SOL.echelle_m.toFixed(3)}, ${SOL.distanceFondu_m.toFixed(1)}, ${SOL.intensite.toFixed(3)});
var solDetailsSampler: sampler;
var solDetails: texture_2d<f32>;
varying vSolLocal: vec4f;
varying vSolNormale: vec3f;
fn solTriplanaire(p: vec3f, w: vec3f, echelle: f32) -> vec4f {
  return textureSample(solDetails, solDetailsSampler, p.zy / echelle) * w.x
    + textureSample(solDetails, solDetailsSampler, p.xz / echelle) * w.y
    + textureSample(solDetails, solDetailsSampler, p.xy / echelle) * w.z;
}`;
const WGSL_FRAGMENT_DIFFUSE = `{
  let nS = normalize(fragmentInputs.vSolNormale);
  let upS = normalize(fragmentInputs.vSolLocal.xyz);
  var wS = pow(abs(nS), vec3f(4.0));
  wS = wS / (wS.x + wS.y + wS.z);
  let distS = length(fragmentInputs.vPositionW - scene.vEyePosition.xyz);
  let procheS = solTriplanaire(fragmentInputs.vSolLocal.xyz, wS, solParams.y);
  let loinS = solTriplanaire(fragmentInputs.vSolLocal.xyz, wS, solParams.y * 7.3);
  let bruitS = solTriplanaire(fragmentInputs.vSolLocal.xyz, wS, solParams.y * 41.0);
  let detS = mix(procheS, loinS, smoothstep(6.0, 40.0, distS) * 0.6);
  let penteS = dot(nS, upS);
  let altS = fragmentInputs.vSolLocal.w;
  let roche = max(smoothstep(0.86, 0.68, penteS), 1.0 - smoothstep(0.2, 0.8, fragmentInputs.vColor.a));
  let argile = (1.0 - roche) * smoothstep(0.55, 0.75, bruitS.g) * smoothstep(6.0, -4.0, altS);
  let mousse = (1.0 - roche) * smoothstep(0.52, 0.7, bruitS.a) * (1.0 - argile);
  let herbe = max(0.0, 1.0 - roche - argile - mousse);
  var dS = detS.r * herbe + detS.g * argile + detS.b * roche + detS.a * mousse;
  let fondu = 1.0 - smoothstep(solParams.z * 0.6, solParams.z, distS);
  let lumS = dot(baseColor.rgb, vec3f(0.299, 0.587, 0.114));
  var teinte = mix(baseColor.rgb, vec3f(lumS) * vec3f(0.95, 0.93, 0.9), roche * 0.55);
  teinte = mix(teinte, teinte * vec3f(1.12, 0.92, 0.72), argile * 0.6);
  teinte = mix(teinte, teinte * vec3f(0.82, 1.05, 0.78), mousse * 0.5);
#ifdef SOL_MINERAL
  teinte = baseColor.rgb;
  dS = detS.b;
#endif
  baseColor = vec4f(teinte * mix(1.0, 2.0 * dS, fondu * solParams.w), baseColor.a);
}`;

/**
 * Jour des grottes (EVO-06 S5) : le canal alpha des couleurs de sommet (1 à l'air libre) éteint la
 * Veilleuse, le ciel et les lanternes, mais pas les projecteurs : au fond, seule la lampe éclaire.
 * Les lumières sont additionnées l'une après l'autre ; au début de chacune, on corrige la part de la
 * précédente.
 */
const LUMIERES_MAX = 8;
export function codeJour(wgsl: boolean): Record<string, string> {
  const corriger = 'if (!spotS) { diffuseBase = precS + (diffuseBase - precS) * jourS; }';
  const code: Record<string, string> = {
    CUSTOM_FRAGMENT_BEFORE_LIGHTS: wgsl
      ? 'let jourS = fragmentInputs.vColor.a; var precS = vec3f(0.0); var spotS = true;'
      : 'float jourS = vColor.a; vec3 precS = vec3(0.0); bool spotS = true;',
    '!aggShadow\\s*=\\s*aggShadow\\s*\\/\\s*numLights;': `${corriger}\naggShadow=aggShadow/numLights;`,
  };
  for (let i = 0; i < LUMIERES_MAX; i++)
    code[`CUSTOM_LIGHT${i}_COLOR`] = `${corriger}
precS = diffuseBase;
spotS = false;
#ifdef SPOTLIGHT${i}
spotS = true;
#endif
`;
  return code;
}

export class PluginSol extends MaterialPluginBase {
  private readonly textures: { tex: Texture };

  /** `mineral` : monde sans herbe ni mousse, il garde sa couleur et ne prend que le grain. */
  constructor(
    materiau: StandardMaterial,
    private readonly mineral: boolean,
  ) {
    super(materiau, 'Sol', 200, { SOL_MINERAL: false }, true, false, true);
    this.textures = texturesSol(materiau.getScene());
    this._enable(true);
  }

  override getClassName(): string {
    return 'PluginSol';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    (defines as unknown as Record<string, boolean>).SOL_MINERAL = this.mineral;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('solDetails');
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('solLocal');
  }

  // Le sol n'est dessiné qu'une fois la texture chargée (locale, quelques centaines de ms au
  // démarrage) : en WebGPU, la texture est figée dans le contexte de chaque maillage à sa liaison.
  override isReadyForSubMesh(): boolean {
    return this.textures.tex.isReady();
  }

  // Les textures passent par le tampon d'uniformes (obligatoire en WebGPU).
  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.setTexture('solDetails', this.textures.tex);
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'vertex') {
      return {
        CUSTOM_VERTEX_DEFINITIONS: wgsl ? WGSL_VERTEX_DEF : GLSL_VERTEX_DEF,
        CUSTOM_VERTEX_MAIN_END: (wgsl ? WGSL_VERTEX_FIN : GLSL_VERTEX_FIN) + jourVersPixels(wgsl),
      };
    }
    if (type === 'fragment') {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: wgsl ? WGSL_FRAGMENT_DEF : GLSL_FRAGMENT_DEF,
        CUSTOM_FRAGMENT_UPDATE_DIFFUSE: wgsl ? WGSL_FRAGMENT_DIFFUSE : GLSL_FRAGMENT_DIFFUSE,
        ...codeJour(wgsl),
      };
    }
    return null;
  }
}
