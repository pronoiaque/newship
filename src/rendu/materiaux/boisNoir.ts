import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { codeJour, jourVersPixels } from './sol';

/**
 * Bois noir de la Carène (EVO-13) : planches et veines tracées dans le repère de la coque, sans texture.
 * Les planches courent le long de la coque ; sur une cloison, elles sont debout. L'alpha des sommets est
 * le jour qui entre (`codeJour`) : dans les salles, l'étoile ne passe pas au travers des parois.
 * `vSolLocal.w` porte la lueur propre des boîtes (outres, voyants).
 */
function pixels(wgsl: boolean): Record<string, string> {
  const [f1, f3] = wgsl ? ['let ', 'let '] : ['float ', 'vec3 '];
  const V2 = wgsl ? 'vec2f' : 'vec2';
  const p = wgsl ? 'fragmentInputs.vSolLocal' : 'vSolLocal';
  const [dx, dy] = wgsl ? ['dpdx', 'dpdy'] : ['dFdx', 'dFdy'];
  const v1 = wgsl ? 'var ' : 'float ';
  const v2 = wgsl ? 'var ' : 'vec2 ';
  const sinon = (a: string, b: string, c: string): string =>
    wgsl ? `select(${b}, ${a}, ${c})` : `(${c}) ? ${a} : ${b}`;
  const def = wgsl
    ? `varying vSolLocal: vec4f;
fn boisHasard(c: vec2f) -> f32 {
  var q = fract(vec3f(c.xyx) * 0.1031);
  q = q + dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
fn boisLent(p: vec2f) -> f32 {
  let c = floor(p);
  var f = p - c;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(boisHasard(c), boisHasard(c + vec2f(1.0, 0.0)), f.x),
    mix(boisHasard(c + vec2f(0.0, 1.0)), boisHasard(c + vec2f(1.0, 1.0)), f.x), f.y);
}`
    : `varying vec4 vSolLocal;
float boisHasard(vec2 c) {
  vec3 q = fract(vec3(c.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float boisLent(vec2 p) {
  vec2 c = floor(p);
  vec2 f = p - c;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(boisHasard(c), boisHasard(c + vec2(1.0, 0.0)), f.x),
    mix(boisHasard(c + vec2(0.0, 1.0)), boisHasard(c + vec2(1.0, 1.0)), f.x), f.y);
}`;
  const couleur = `${wgsl ? 'baseColor = vec4f(baseColor.rgb * tonB, baseColor.a);' : 'baseColor.rgb *= tonB;'}`;
  return {
    CUSTOM_FRAGMENT_DEFINITIONS: def,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{
  ${f3}pB = ${p}.xyz;
  ${f3}dxB = ${dx}(pB);
  ${f3}dyB = ${dy}(pB);
  ${f3}nB = abs(cross(dxB, dyB));
  // Travers et long de la planche.
  ${v2}uB = ${sinon(`${V2}(pB.y, pB.z)`, `${V2}(pB.x, pB.z)`, 'nB.x > nB.y')};
  ${wgsl ? 'if (nB.z > max(nB.x, nB.y)) { uB = vec2f(pB.x, pB.y); }' : 'if (nB.z > max(nB.x, nB.y)) uB = vec2(pB.x, pB.y);'}
  ${f1}pixB = length(dxB) + length(dyB);
  ${f1}rangB = floor(uB.x / 0.6);
  ${f1}finB = 1.0 - smoothstep(0.12, 0.5, pixB);
  ${f1}lB = uB.y + 7.0 * boisHasard(${V2}(rangB, 3.0));
  ${f1}boutB = floor(lB / 4.2);
  ${f1}bordB = abs(fract(uB.x / 0.6) - 0.5) * 0.6;
  ${f1}joinB = min(0.3 - bordB, abs(fract(lB / 4.2 + 0.5) - 0.5) * 4.2);
  ${f1}fenteB = smoothstep(0.008 + 0.5 * pixB, 0.03 + pixB, joinB);
  ${f1}veineB = boisLent(${V2}(uB.x * 34.0 + 5.0 * boisLent(uB * 0.9), uB.y * 1.3)) * 0.6 + boisLent(uB * ${V2}(9.0, 0.45)) * 0.4;
  ${f1}usureB = boisLent(uB * 0.13);
  ${v1}tonB = (0.72 + 0.5 * boisHasard(${V2}(rangB, boutB))) * (0.75 + 0.5 * usureB);
  tonB *= mix(1.0, (0.55 + 0.9 * veineB) * (0.25 + 0.75 * fenteB), finB);
  ${couleur}
}`,
    CUSTOM_FRAGMENT_BEFORE_FOG: `
#ifdef BOIS_LUEURS
${
  wgsl
    ? 'color = vec4f(color.rgb + fragmentInputs.vColor.rgb * fragmentInputs.vSolLocal.w, color.a);'
    : 'color.rgb += vColor.rgb * vSolLocal.w;'
}
#endif
`,
    ...codeJour(wgsl),
  };
}

export class PluginBoisNoir extends MaterialPluginBase {
  /**
   * `lueurs` : `solLocal.w` est une lueur propre (boîtes), pas une altitude (blocs). Passe par un
   * `#define` : Babylon partage le shader de deux matériaux aux mêmes defines, même si leur code diffère.
   */
  constructor(
    materiau: StandardMaterial,
    private readonly lueurs: boolean,
  ) {
    super(materiau, 'BoisNoir', 200, { BOIS_LUEURS: false }, true, false, true);
    this._enable(true);
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines.BOIS_LUEURS = this.lueurs;
  }

  override getClassName(): string {
    return 'PluginBoisNoir';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('solLocal');
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'vertex')
      return {
        CUSTOM_VERTEX_DEFINITIONS: wgsl
          ? 'attribute solLocal: vec4f;\nvarying vSolLocal: vec4f;'
          : 'attribute vec4 solLocal;\nvarying vec4 vSolLocal;',
        CUSTOM_VERTEX_MAIN_END:
          (wgsl ? 'vertexOutputs.vSolLocal = vertexInputs.solLocal;' : 'vSolLocal = solLocal;') +
          jourVersPixels(wgsl),
      };
    return type === 'fragment' ? pixels(wgsl) : null;
  }
}
