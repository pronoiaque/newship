import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';

/**
 * Grain des outils de la Bourre (EVO-12) : veines du bois, brins des cordes, patine du bronze. Tout
 * vient de la place du point dans sa pièce (`boisLocal.xyz`) et de sa nature (`w` : 0, 0,5 ou 1) ; les
 * traits s'effacent quand ils deviennent plus fins qu'un pixel. Une seule entrée de plus par pixel.
 */
function pixels(wgsl: boolean): Record<string, string> {
  const V3 = wgsl ? 'vec3f' : 'vec3';
  const f1 = wgsl ? 'let ' : 'float ';
  const v1 = wgsl ? 'var ' : 'float ';
  const f3 = wgsl ? 'let ' : 'vec3 ';
  const e = wgsl ? 'fragmentInputs.' : '';
  const [h, n] = wgsl
    ? ['fn hasardB(p: vec3f) -> f32', 'fn bruitB(p: vec3f) -> f32']
    : ['float hasardB(vec3 p)', 'float bruitB(vec3 p)'];
  const pas = wgsl ? 'dpdx' : 'dFdx';
  const pasY = wgsl ? 'dpdy' : 'dFdy';
  const at = wgsl ? 'atan2' : 'atan';
  const coin = (x: number, y: number, z: number): string =>
    `hasardB(i + ${V3}(${x}.0, ${y}.0, ${z}.0))`;
  const rang = (z: number): string =>
    `mix(mix(${coin(0, 0, z)}, ${coin(1, 0, z)}, u.x), mix(${coin(0, 1, z)}, ${coin(1, 1, z)}, u.x), u.y)`;
  return {
    CUSTOM_FRAGMENT_DEFINITIONS: `${wgsl ? 'varying vBoisLocal: vec4f;' : 'varying vec4 vBoisLocal;'}
${h} {
  ${f3}q = fract(p * ${V3}(0.1031, 0.1030, 0.0973));
  ${f1}s = dot(q, q.yzx + ${V3}(33.33, 33.33, 33.33));
  return fract((q.x + q.y + 2.0 * s) * (q.z + s));
}
${n} {
  ${f3}i = floor(p);
  ${f3}w = p - i;
  ${f3}u = w * w * (3.0 - 2.0 * w);
  return mix(${rang(0)}, ${rang(1)}, u.z);
}`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{
  ${f3}pB = ${e}vBoisLocal.xyz;
  ${f1}natB = ${e}vBoisLocal.w;
  ${f1}finB = length(abs(${pas}(pB)) + abs(${pasY}(pB)));
  ${f1}pres = clamp(1.4 - finB * 9.0, 0.0, 1.0);
  ${f1}moyen = clamp(1.4 - finB * 1.6, 0.0, 1.0);
  ${f1}rB = length(pB.xz);
  ${f1}aB = ${at}(pB.z, pB.x);
  // Normale dans la pièce : le bois montre ses cernes en bout, ses fibres sur le côté.
  ${f3}nB = cross(${pas}(pB), ${pasY}(pB));
  ${f1}boutB = smoothstep(0.55, 0.85, abs(nB.y) / max(length(nB), 0.0000001));
  ${f1}cerneB = bruitB(${V3}(rB * 5.5, aB * 2.0, pB.y * 0.3));
  // Veines couchées le long de l'axe, larges puis fines.
  ${f1}largeB = bruitB(${V3}(pB.x * 0.9, pB.y * 0.11, pB.z * 0.9));
  ${f1}veineB = mix(bruitB(${V3}(pB.x * 6.0, pB.y * 0.5, pB.z * 6.0) + ${V3}(largeB, largeB, largeB) * 1.6), cerneB, boutB);
  ${f1}filB = mix(bruitB(${V3}(pB.x * 23.0, pB.y * 1.7, pB.z * 23.0)), bruitB(${V3}(rB * 24.0, aB * 7.0, 0.5)), boutB);
  ${v1}tB = 0.86 + 0.34 * (largeB - 0.5) + moyen * 0.42 * (veineB - 0.5) + pres * 0.26 * (filB - 0.5);
  tB = tB - moyen * 0.3 * smoothstep(0.62, 0.8, veineB);
  if (natB > 0.25) {
    // Brins : ils courent le long du tour.
    ${f1}brinB = bruitB(${V3}(rB * 17.0 + aB * 9.0, pB.y * 17.0 - aB * 9.0, aB * 14.0));
    tB = 0.92 + 0.4 * (largeB - 0.5) + pres * 0.75 * (brinB - 0.5);
  }
  if (natB > 0.75) {
    // Le repère est penché : une trame alignée sur les faces ferait des carrés.
    ${f3}qB = ${V3}(pB.x * 1.7 + pB.y * 1.1, pB.y * 1.9 - pB.z * 1.3, pB.z * 1.5 + pB.x * 1.2);
    ${f1}usureB = 0.6 * bruitB(qB) + 0.4 * bruitB(qB * 2.7);
    tB = 0.8 + 0.5 * (largeB - 0.3) + moyen * 0.45 * (usureB - 0.5);
  }
  baseColor = ${wgsl ? 'vec4f' : 'vec4'}(baseColor.rgb * tB, baseColor.a);
}`,
  };
}

export class PluginBois extends MaterialPluginBase {
  constructor(materiau: StandardMaterial) {
    super(materiau, 'Bois', 210, {}, true, true, true);
  }

  override getClassName(): string {
    return 'PluginBois';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('boisLocal');
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'fragment') return pixels(wgsl);
    if (type !== 'vertex') return null;
    return wgsl
      ? {
          CUSTOM_VERTEX_DEFINITIONS: 'attribute boisLocal: vec4f;\nvarying vBoisLocal: vec4f;',
          CUSTOM_VERTEX_MAIN_END: 'vertexOutputs.vBoisLocal = vertexInputs.boisLocal;',
        }
      : {
          CUSTOM_VERTEX_DEFINITIONS: 'attribute vec4 boisLocal;\nvarying vec4 vBoisLocal;',
          CUSTOM_VERTEX_MAIN_END: 'vBoisLocal = boisLocal;',
        };
  }
}
