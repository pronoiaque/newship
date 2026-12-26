import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { OMBRELLE } from '../../config/valeurs';
import type { Ombrelle } from '../../monde/mondes/ombrelle';
import { traduire } from './ourlet';

/**
 * Ombre du pétale sur les planchers, bras et ateliers de l'Ombrelle (EVO-15).
 * Reprend **exactement** la formule analytique de `eclairementOmbrelle` (`src/monde/mondes/ombrelle.ts`) :
 * une seule entrée `vSolLocal` (13 + 1 = 14 <= 16 entrées pixel en WebGPU).
 */
const O = OMBRELLE;
const f = (x: number): string => x.toFixed(5);

function fnOmbre(wgsl: boolean): string {
  const sigAire = wgsl
    ? 'fn aireCerclesO(r1: f32, r2: f32, d: f32) -> f32'
    : 'float aireCerclesO(float r1, float r2, float d)';
  const sigEcl = wgsl
    ? 'fn eclOmbrelle(p: vec3f, prm: vec4f, trou: vec4f) -> f32'
    : 'float eclOmbrelle(vec3 p, vec4 prm, vec4 trou)';
  const letV = wgsl ? 'let ' : 'float ';
  return `${sigAire} {
  if (r1 <= 0.0 || r2 <= 0.0) { return 0.0; }
  ${letV}dist = max(0.0, d);
  if (dist >= r1 + r2) { return 0.0; }
  if (dist <= abs(r1 - r2)) { ${letV}rm = min(r1, r2); return 3.14159265 * rm * rm; }
  ${letV}c1 = clamp((dist * dist + r1 * r1 - r2 * r2) / (2.0 * dist * r1), -1.0, 1.0);
  ${letV}c2 = clamp((dist * dist + r2 * r2 - r1 * r1) / (2.0 * dist * r2), -1.0, 1.0);
  ${letV}terme = max(0.0, (-dist + r1 + r2) * (dist + r1 - r2) * (dist - r1 + r2) * (dist + r1 + r2));
  return r1 * r1 * acos(c1) + r2 * r2 * acos(c2) - 0.5 * sqrt(terme);
}
${sigEcl} {
  ${letV}rE = prm.x;
  ${letV}dE = prm.y;
  ${letV}rV = prm.z;
  ${letV}rhoP = length(p.xy);
  ${letV}k = min(1.0, rhoP / rV);
  if (p.z <= -${f(O.voileFleche_m)} * (1.0 - k * k)) { return 1.0; }
  ${letV}pz = max(0.05, p.z);
  ${letV}den = pz + dE;
  ${letV}rho = rhoP * (dE / den);
  ${letV}rS = rE * (pz / den);
  if (rS <= 0.0001) { return 0.0; }
  ${letV}aireS = 3.14159265 * rS * rS;
  ${letV}occ = aireCerclesO(rS, rV, rho) / aireS;
  ${letV}dT = length(p.xy * (dE / den) - trou.xy);
  ${letV}dec = aireCerclesO(rS, trou.z, dT) / aireS;
  return clamp(1.0 - occ + dec, 0.0, 1.0);
}`;
}

function sommets(wgsl: boolean): Record<string, string> {
  if (wgsl)
    return {
      CUSTOM_VERTEX_DEFINITIONS: `attribute solLocal: vec4f;
varying vSolLocal: vec4f;`,
      CUSTOM_VERTEX_MAIN_END: `vertexOutputs.vSolLocal = vertexInputs.solLocal;`,
    };
  return {
    CUSTOM_VERTEX_DEFINITIONS: `attribute vec4 solLocal;
varying vec4 vSolLocal;`,
    CUSTOM_VERTEX_MAIN_END: `vSolLocal = solLocal;`,
  };
}

function pixels(wgsl: boolean): Record<string, string> {
  const corps = `{
  LET V3 pOm = IN.vSolLocal.xyz;
  LET F eOm = eclOmbrelle(pOm, U.ombreParams, U.ombreTrou);
  // Ligne de feu nette au bord de l'ombre, aveuglante au-delà ; calme ardoise à l'intérieur.
  LET F liseret = smoothstep(0.0001, 0.0025, eOm) * (1.0 - smoothstep(0.015, 0.06, eOm));
  LET F plein = sqrt(clamp(eOm * 6.0, 0.0, 1.0));
  LET F trame = 0.88 + 0.12 * sin(pOm.x * 1.9 + sin(pOm.y * 1.4)) * sin(pOm.y * 1.9);
  LET V3 solOm = baseColor.rgb * trame;
  baseColor = V4(solOm * mix(0.65, 1.15, plein), baseColor.a);
  feuOm = V3(1.0, 0.70, 0.30) * liseret * 1.6 + V3(1.0, 0.88, 0.68) * plein * 1.35 + solOm * V3(0.18, 0.20, 0.28) * (1.0 - plein);
}`;
  return {
    CUSTOM_FRAGMENT_DEFINITIONS:
      (wgsl ? 'varying vSolLocal: vec4f;\n' : 'varying vec4 vSolLocal;\n') + fnOmbre(wgsl),
    CUSTOM_FRAGMENT_MAIN_BEGIN: traduire('LET V3 feuOm = V3(0.0, 0.0, 0.0);', wgsl),
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: traduire(corps, wgsl),
    CUSTOM_FRAGMENT_BEFORE_FOG: wgsl
      ? 'color = vec4f(color.rgb + feuOm, color.a);'
      : 'color.rgb += feuOm;',
  };
}

export class PluginOmbrelle extends MaterialPluginBase {
  t = 0;

  constructor(
    materiau: StandardMaterial,
    private readonly ombrelle: Ombrelle,
  ) {
    super(materiau, 'Ombrelle', 200, {}, false, true, true);
    this._pluginManager._addPlugin(this);
  }

  override getClassName(): string {
    return 'PluginOmbrelle';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('solLocal');
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    return {
      ubo: [
        { name: 'ombreParams', size: 4, type: 'vec4' },
        { name: 'ombreTrou', size: 4, type: 'vec4' },
      ],
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const om = this.ombrelle;
    ubo.updateFloat4('ombreParams', om.rayonEtoile(this.t), om.dE, O.voileRayon_m, this.t);
    ubo.updateFloat4('ombreTrou', 0, O.dechirureDist_m, O.dechirureRayon_m, 0);
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'vertex') return sommets(wgsl);
    if (type === 'fragment') return pixels(wgsl);
    return null;
  }
}
