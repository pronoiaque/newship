import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { FRIMAS } from '../../config/valeurs';
import { type Aurores, PASSAGE_S } from '../../monde/mondes/aurores';
import type { Banquise } from '../../monde/mondes/frimas';
import type { Vec3 } from '../../physics/vec3';
import { creerDetail } from './lisiere';
import { codeJour, jourVersPixels } from './sol';

/**
 * Sol de Frimas (EVO-16) : glace noire à bulles, neige soufflée, failles bleues, et le givre des murs
 * que le shader de sommets dresse sous les aurores. `poulsShader` est la formule de `Aurores.pouls` :
 * un test évalue ce texte et le compare au contact.
 */
const F = FRIMAS;
const f = (x: number): string => {
  const s = x.toFixed(7);
  return x < 0 ? `(${s})` : s;
};

/** Temps écoulé depuis que le givre a commencé à monter en `p`, et part dressée du mur. */
export function poulsShader(wgsl: boolean, a: Aurores): string {
  const vec = (p: Vec3): string => `${wgsl ? 'vec3f' : 'vec3'}(${f(p.x)}, ${f(p.y)}, ${f(p.z)})`;
  const [entree, type, v, atan] = wgsl
    ? ['p: vec3f, t: f32', ['fn ', ' -> vec2f'], 'var ', 'atan2']
    : ['vec3 p, float t', ['vec2 ', ''], 'float ', 'atan'];
  return `${type[0]}poulsFrimas(${entree})${type[1]} {
  ${v}lon = ${atan}(dot(p, ${vec(a.v)}), dot(p, ${vec(a.u)}));
  ${v}s = t - lon * ${f(F.tour_s / (2 * Math.PI))};
  s = s - ${f(PASSAGE_S)} * floor(s / ${f(PASSAGE_S)});
  return ${wgsl ? 'vec2f' : 'vec2'}(s, smoothstep(0.0, ${f(F.monte_s)}, s) * (1.0 - smoothstep(${f(F.monte_s + F.tient_s)}, ${f(F.monte_s + F.tient_s + F.baisse_s)}, s)));
}`;
}

/** Ce que l'attribut `manteau.w` devient à l'instant : mur dressé (> 0) ou fente ouverte (< 0). */
function sommets(wgsl: boolean, a: Aurores): Record<string, string> {
  const e = wgsl ? 'vertexInputs.' : '';
  const u = wgsl ? 'uniforms.' : '';
  const [f1, f3] = wgsl ? ['var ', 'var '] : ['float ', 'vec3 '];
  const sortie = wgsl ? 'vertexOutputs.' : '';
  const v4 = wgsl ? 'vec4f' : 'vec4';
  const choix = wgsl
    ? `select(${u}tempsFrimas.y, poulsFrimas(${e}solLocal.xyz, ${u}tempsFrimas.x).y, ${e}manteau.w > 0.0)`
    : `(manteau.w > 0.0 ? poulsFrimas(solLocal.xyz, tempsFrimas.x).y : tempsFrimas.y)`;
  return {
    CUSTOM_VERTEX_DEFINITIONS: `${
      wgsl
        ? `attribute solLocal: vec4f;
attribute manteau: vec4f;
varying vSolLocal: vec4f;
varying vSolNormale: vec4f;`
        : `attribute vec4 solLocal;
attribute vec4 manteau;
varying vec4 vSolLocal;
varying vec4 vSolNormale;`
    }
${poulsShader(wgsl, a)}`,
    CUSTOM_VERTEX_UPDATE_POSITION: `${f1}leveF = ${choix};
positionUpdated = positionUpdated + normalize(${e}solLocal.xyz) * ${e}manteau.w * leveF;`,
    CUSTOM_VERTEX_UPDATE_NORMAL: `${f3}normaleF = normalize(mix(normalUpdated, ${e}manteau.xyz, leveF));
normalUpdated = normaleF;`,
    CUSTOM_VERTEX_MAIN_END: `${sortie}vSolLocal = ${e}solLocal;
${sortie}vSolNormale = ${v4}(normalize(mix(${e}normal, ${e}manteau.xyz, leveF)), ${e}manteau.w * leveF);${jourVersPixels(wgsl)}`,
  };
}

function pixels(wgsl: boolean, b: Banquise): Record<string, string> {
  const V3 = wgsl ? 'vec3f' : 'vec3';
  const f1 = wgsl ? 'var ' : 'float ';
  const f3 = wgsl ? 'var ' : 'vec3 ';
  const e = wgsl ? 'fragmentInputs.' : '';
  const temps = wgsl ? 'uniforms.tempsFrimas' : 'tempsFrimas';
  const oeil = wgsl ? 'scene.vEyePosition' : 'vEyePosition';
  const lire = (uv: string): string =>
    wgsl
      ? `textureSample(detailFrimas, detailFrimasSampler, ${uv}).rgb`
      : `texture2D(detailFrimas, ${uv}).rgb`;
  const signature = wgsl
    ? 'fn detailF(p: vec3f, w: vec3f, k: f32) -> vec3f'
    : 'vec3 detailF(vec3 p, vec3 w, float k)';
  const ile = b.ouvrages.axeIle;
  const cos = Math.cos((F.ile.rayon_m + F.ile.jeu_m) / b.R);
  return {
    CUSTOM_FRAGMENT_DEFINITIONS: `${
      wgsl
        ? `var detailFrimasSampler: sampler;
var detailFrimas: texture_2d<f32>;
varying vSolLocal: vec4f;
varying vSolNormale: vec4f;`
        : `uniform sampler2D detailFrimas;
varying vec4 vSolLocal;
varying vec4 vSolNormale;`
    }
${poulsShader(wgsl, b.aurores)}
${signature} {
  return ${lire('p.zy / k')} * w.x + ${lire('p.xz / k')} * w.y + ${lire('p.xy / k')} * w.z;
}`,
    CUSTOM_FRAGMENT_MAIN_BEGIN: `${f3}lueurF = ${V3}(0.0, 0.0, 0.0);`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{
  ${f3}pF = ${e}vSolLocal.xyz;
  ${f3}hautF = normalize(pF);
  // Le puits de l'Ile de cristal : le sol y est perce, le bloc le bouche.
  if (dot(hautF, ${V3}(${f(ile.x)}, ${f(ile.y)}, ${f(ile.z)})) > ${cos.toFixed(7)}) { discard; }
  ${f3}nF = normalize(${e}vSolNormale.xyz);
  ${f3}wF = pow(abs(nF), ${V3}(4.0, 4.0, 4.0));
  wF = wF / (wF.x + wF.y + wF.z);
  ${f1}distF = length(${e}vPositionW - ${oeil}.xyz);
  ${f1}finF = 1.0 - smoothstep(60.0, 200.0, distF);
  ${f3}presF = detailF(pF, wF, 3.7);
  ${f3}largeF = detailF(pF, wF, 31.0);
  ${f3}vasteF = detailF(pF, wF, 210.0);
  ${f1}penteF = 1.0 - clamp(dot(nF, hautF), 0.0, 1.0);
  // Distances (m) au bord de la faille et de la fente de 18:00 ; place du mur (m).
  ${f1}failleF = ${e}vColor.r * 16.0 - 4.0;
  ${f1}fenteF = ${e}vColor.g * 16.0 - 4.0;
  ${f1}murF = ${e}vColor.b * ${f(F.murMax_m)};
  ${f3}pasF = ${V3}(poulsFrimas(pF, ${temps}.x), 0.0);
  // La glace : bleu nuit, profonde, veinee, avec des grappes de bulles blanches.
  ${f1}veineF = max(largeF.r, presF.r * 0.7 * finF);
  ${f1}bulleF = smoothstep(0.62, 0.78, presF.b) * smoothstep(0.45, 0.6, largeF.b) * finF;
  ${f3}solF = ${V3}(0.045, 0.085, 0.165) * (0.7 + 0.8 * vasteF.b) + ${V3}(0.10, 0.17, 0.24) * veineF * 0.6;
  solF = solF + ${V3}(0.25, 0.33, 0.40) * bulleF * 0.5;
  // La neige soufflee : en plaques etirees, sur le plat ; de loin, seuls les murs restent blancs.
  ${f1}bandeF = detailF(pF * ${V3}(1.0, 1.8, 1.0), wF, 620.0).b;
  ${f1}neigeF = smoothstep(0.52, 0.66, bandeF * 0.85 + 0.12 * largeF.g + 0.06 * presF.g) * (1.0 - smoothstep(0.1, 0.4, penteF)) * 0.7;
  neigeF = neigeF * (1.0 - 0.85 * smoothstep(120.0, 600.0, distF));
  // Les cretes et les murs : du givre en ecailles.
  ${f1}ecailleF = mix(0.6, presF.g, 0.7 * finF);
  ${f1}givreF = smoothstep(0.8, 5.0, murF + 2.0 * (largeF.b - 0.5));
  givreF = max(givreF, smoothstep(0.05, 0.16, penteF) * 0.8 * step(0.0, failleF));
  ${f3}blancF = mix(${V3}(0.50, 0.63, 0.80), ${V3}(0.93, 0.97, 1.0), ecailleF * 0.7 + 0.3 * largeF.g);
  solF = mix(solF, ${V3}(0.72, 0.80, 0.90) * (0.8 + 0.3 * presF.b), neigeF);
  solF = mix(solF, blancF, givreF);
  // Les failles : levre blanche, puis un bleu qui s'enfonce.
  ${f1}ouverteF = min(failleF, mix(9.0, fenteF, ${temps}.y));
  ${f1}bleuF = 1.0 - smoothstep(-0.25, 0.1, ouverteF);
  ${f1}levreF = smoothstep(-0.1, 0.2, ouverteF) * (1.0 - smoothstep(0.3, 1.1, ouverteF));
  solF = mix(solF, blancF, levreF * 0.7);
  ${f1}fondF = smoothstep(0.2, -2.0, ouverteF);
  solF = mix(solF, mix(${V3}(0.10, 0.42, 0.78), ${V3}(0.01, 0.05, 0.16), fondF), bleuF);
  baseColor = ${wgsl ? 'vec4f' : 'vec4'}(solF, baseColor.a);
  // Le ciel etoile suffit a lire le sol ; les failles gardent leur propre lueur.
  lueurF = solF * ${V3}(0.26, 0.32, 0.44) + ${V3}(0.02, 0.13, 0.30) * bleuF * (1.0 - fondF);
  // L'aurore : verte sous le rideau, elle s'attarde dans le givre frais.
  ${f1}ecartF = pasF.x - ${f(F.monte_s)};
  ${f1}sousF = exp(-ecartF * ecartF / 90.0);
  ${f1}fraisF = pasF.y * step(0.3, ${e}vSolNormale.w);
  lueurF = lueurF + (solF * 0.7 + ${V3}(0.02, 0.02, 0.02)) * ${V3}(0.25, 0.95, 0.55) * (0.75 * sousF + 0.28 * fraisF);
}`,
    CUSTOM_FRAGMENT_BEFORE_FOG: wgsl
      ? 'color = vec4f(color.rgb + lueurF, color.a);'
      : 'color.rgb += lueurF;',
  };
}

export class PluginFrimas extends MaterialPluginBase {
  private readonly tex: RawTexture;
  /** Heure de la boucle (s). */
  t = 0;

  constructor(
    materiau: StandardMaterial,
    private readonly banquise: Banquise,
  ) {
    super(materiau, 'Frimas', 200, {}, false, false, true);
    this.tex = creerDetail(materiau.getScene());
    // Babylon lit le code du shader dès l'ajout : la banquise doit déjà être connue.
    this._pluginManager._addPlugin(this);
    this._enable(true);
  }

  override getClassName(): string {
    return 'PluginFrimas';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('detailFrimas');
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('solLocal', 'manteau');
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    return { ubo: [{ name: 'tempsFrimas', size: 4, type: 'vec4' }] };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4('tempsFrimas', this.t, this.banquise.aurores.fente(this.t), 0, 0);
    ubo.setTexture('detailFrimas', this.tex);
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'vertex') return sommets(wgsl, this.banquise.aurores);
    if (type === 'fragment') return { ...pixels(wgsl, this.banquise), ...codeJour(wgsl) };
    return null;
  }
}
