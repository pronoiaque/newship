import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { BOURRE } from '../../config/valeurs';
import { BANDE_M } from '../../monde/mondes/bourre/quenouille';

/**
 * Manteau de Quenouille (EVO-12) : les fibres se balancent, et le front du feu les couche. La même
 * formule que `Feu.brule` (src/monde/mondes/bourre/quenouille.ts) : toute retouche se fait aux deux
 * endroits. `fibreLocal` : racine sur le bois (xyz), place le long du brin (w, 0 à la racine).
 */
const f = (x: number): string => x.toFixed(4);

function sommets(wgsl: boolean): Record<string, string> {
  const a = wgsl ? 'vertexInputs.' : '';
  const u = wgsl ? 'uniforms.' : '';
  const f1 = wgsl ? 'let ' : 'float ';
  const f3 = wgsl ? 'let ' : 'vec3 ';
  const V3 = wgsl ? 'vec3f' : 'vec3';
  return {
    CUSTOM_VERTEX_DEFINITIONS: wgsl
      ? 'attribute fibreLocal: vec4f;\nvarying vFibre: vec4f;'
      : 'attribute vec4 fibreLocal;\nvarying vec4 vFibre;',
    CUSTOM_VERTEX_UPDATE_POSITION: `${f3}racF = ${a}fibreLocal.xyz;
${f1}boutF = ${a}fibreLocal.w;
${f3}dirF = normalize(racF);
${f1}avanceF = ${u}feuF.w - acos(clamp(dot(dirF, ${u}feuF.xyz), -1.0, 1.0)) * ${f(BOURRE.quenouille.arc_m)};
${f1}xF = clamp(avanceF / ${f(BANDE_M)}, 0.0, 1.0);
${f1}brF = xF * xF * (3.0 - 2.0 * xF);
${f1}tF = ${u}heureF.x;
${f1}phF = dot(racF, ${V3}(0.21, 0.13, 0.17));
${f3}ventF = ${V3}(sin(tF * 0.7 + phF * 3.0), 0.6 * sin(tF * 0.9 + phF * 5.0), cos(tF * 0.8 + phF * 4.0)) * 0.09 * boutF * boutF;
// Au front, les brins se dressent en flammes avant de tomber en cendre.
${f1}flamF = smoothstep(-1.2, 0.4, avanceF) * (1.0 - smoothstep(1.2, 3.4, avanceF)) * boutF;
${f3}danseF = dirF * flamF * (0.7 + 0.5 * sin(tF * 9.0 + phF * 40.0));
positionUpdated = mix(positionUpdated + ventF + danseF, racF - dirF * 0.25, brF);`,
    CUSTOM_VERTEX_MAIN_END: wgsl
      ? 'vertexOutputs.vFibre = vec4f(racF, avanceF);'
      : 'vFibre = vec4(racF, avanceF);',
  };
}

function pixels(wgsl: boolean): Record<string, string> {
  const e = wgsl ? 'fragmentInputs.' : '';
  const u = wgsl ? 'uniforms.' : '';
  const f1 = wgsl ? 'let ' : 'float ';
  const f3 = wgsl ? 'let ' : 'vec3 ';
  const V3 = wgsl ? 'vec3f' : 'vec3';
  return {
    CUSTOM_FRAGMENT_DEFINITIONS: wgsl ? 'varying vFibre: vec4f;' : 'varying vec4 vFibre;',
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{
  ${f1}noirF = smoothstep(-0.8, 1.6, ${e}vFibre.w);
  ${f1}onF = ${e}vFibre.x * 21.0 + ${e}vFibre.z * 17.0 + ${e}vFibre.y * 3.0;
  // Le trait s'efface avant d'être plus fin qu'un pixel : sinon, des moires.
  ${f1}brinF = 0.86 + 0.14 * sin(onF) * clamp(1.0 - (abs(${wgsl ? 'dpdx' : 'dFdx'}(onF)) + abs(${wgsl ? 'dpdy' : 'dFdy'}(onF))) * 0.7, 0.0, 1.0);
  baseColor = ${wgsl ? 'vec4f' : 'vec4'}(baseColor.rgb * mix(brinF, 0.07, noirF), baseColor.a);
}`,
    CUSTOM_FRAGMENT_BEFORE_FOG: `{
  ${f1}sF = ${e}vFibre.w;
  ${f1}ardF = smoothstep(-1.6, 0.3, sF) * (1.0 - smoothstep(0.8, 5.0, sF));
  ${f1}vifF = 0.65 + 0.35 * sin(${u}heureF.x * 11.0 + dot(${e}vFibre.xyz, ${V3}(2.3, 3.1, 1.7)));
  ${f3}lueurF = mix(${V3}(0.9, 0.16, 0.02), ${V3}(1.0, 0.62, 0.2), ardF * ardF) * ardF * vifF * 1.7;
  ${wgsl ? 'color = vec4f(color.rgb + lueurF, color.a);' : 'color.rgb += lueurF;'}
}`,
  };
}

export class PluginFibres extends MaterialPluginBase {
  /** Direction du départ, et chemin du front (m). */
  feu: readonly [number, number, number, number] = [0, 1, 0, -1e4];
  heure = 0;

  constructor(materiau: StandardMaterial) {
    super(materiau, 'Fibres', 210, {}, true, true, true);
  }

  override getClassName(): string {
    return 'PluginFibres';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('fibreLocal');
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    return {
      ubo: [
        { name: 'feuF', size: 4, type: 'vec4' },
        { name: 'heureF', size: 4, type: 'vec4' },
      ],
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4('feuF', ...this.feu);
    ubo.updateFloat4('heureF', this.heure, 0, 0, 0);
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'vertex') return sommets(wgsl);
    return type === 'fragment' ? pixels(wgsl) : null;
  }
}
