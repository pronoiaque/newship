import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';

/** Lampes au plus : toutes sont lues, aucune ne s'allume d'un coup à l'approche. */
export const LAMPES_MAX = 16;
/** Portée d'une lampe (m) et force à ses pieds. */
const PORTEE = 34;
const FORCE = 2;

function pixels(wgsl: boolean): Record<string, string> {
  const f1 = wgsl ? 'let ' : 'float ';
  const f3 = wgsl ? 'let ' : 'vec3 ';
  const V3 = wgsl ? 'vec3f' : 'vec3';
  const boucle = wgsl
    ? `for (var iL = 0; iL < ${LAMPES_MAX}; iL++)`
    : `for (int iL = 0; iL < ${LAMPES_MAX}; iL++)`;
  const l = wgsl ? 'uniforms.lampesMonde[iL]' : 'lampesMonde[iL]';
  const p = wgsl ? 'fragmentInputs.vPositionW' : 'vPositionW';
  return {
    CUSTOM_FRAGMENT_BEFORE_FOG: `{
  ${wgsl ? 'var lueurL = 0.0;' : 'float lueurL = 0.0;'}
  ${boucle} {
    ${f3}versL = ${l}.xyz - ${p};
    ${f1}dL = length(versL) + 0.001;
    ${f1}bordL = clamp(1.0 - dL / ${PORTEE.toFixed(1)}, 0.0, 1.0);
    ${f1}faceL = 0.12 + 0.88 * max(dot(normalW, versL / dL), 0.0);
    lueurL += ${l}.w * faceL * bordL * bordL / (1.0 + dL * dL / 70.0);
  }
  ${f3}eclatL = baseColor.rgb * ${V3}(1.0, 0.72, 0.42) * lueurL * ${FORCE.toFixed(2)};
  ${wgsl ? 'color = vec4f(color.rgb + eclatL, color.a);' : 'color.rgb += eclatL;'}
}`,
  };
}

/** Lueur de lampes fixes, sans lumière de scène : sol, pierres et ouvrages la partagent. */
export class PluginLampes extends MaterialPluginBase {
  /** x, y, z (repère de la scène) et force de chaque lampe ; partagé entre matériaux. */
  constructor(
    materiau: StandardMaterial,
    private readonly lampes: Float32Array,
  ) {
    super(materiau, 'Lampes', 220, {}, true, true, true);
  }

  override getClassName(): string {
    return 'PluginLampes';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    return { ubo: [{ name: 'lampesMonde', size: 4, type: 'vec4', arraySize: LAMPES_MAX }] };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloatArray('lampesMonde', this.lampes);
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    return type === 'fragment' ? pixels(langage === ShaderLanguage.WGSL) : null;
  }
}
