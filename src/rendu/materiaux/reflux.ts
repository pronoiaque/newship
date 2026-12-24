import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { REFLUX } from '../../config/valeurs';
import type { Vec3 } from '../../physics/vec3';

/**
 * Le sol de Reflux se souvient de la supernova (EVO-10) : après 20:00 il rougeoie, sans que rien
 * l'éclaire. Même front que `OuvragesReflux.chaleur` (src/monde/mondes/ouvragesReflux.ts) ; les creux
 * s'allument d'abord. S'ajoute au sol triplanaire (`sol.ts`), dont il lit la position locale.
 */
const R = REFLUX.rougeoiement;
const n = (x: number): string => x.toFixed(4);

function pixels(wgsl: boolean): Record<string, string> {
  const f1 = wgsl ? 'let ' : 'float ';
  const f3 = wgsl ? 'let ' : 'vec3 ';
  const V3 = wgsl ? 'vec3f' : 'vec3';
  const p = wgsl ? 'fragmentInputs.vSolLocal' : 'vSolLocal';
  const s = wgsl ? 'uniforms.souvenirReflux' : 'souvenirReflux';
  const jour = wgsl ? 'fragmentInputs.vColor.a' : 'vColor.a';
  const ajouter = wgsl ? 'color = vec4f(color.rgb + braiseR, color.a);' : 'color.rgb += braiseR;';
  return {
    CUSTOM_FRAGMENT_BEFORE_FOG: `{
  ${f3}pR = ${p}.xyz;
  ${f1}loinR = acos(clamp(dot(normalize(pR), ${s}.xyz), -1.0, 1.0)) / 3.14159265;
  // Les bas-fonds et les veines ont un peu d'avance.
  ${f1}veineR = abs(solLent(pR * 0.35) - 0.5) + 0.6 * abs(solLent(pR * 1.3 + 7.0) - 0.5);
  ${f1}creuxR = 1.0 - smoothstep(0.02, 0.22, veineR);
  ${f1}basR = 1.0 - smoothstep(-14.0, 6.0, ${p}.w);
  ${f1}ageR = ${s}.w - ${n(R.debut_s)} - loinR * ${n(R.front_s)};
  ${f1}kR = clamp((ageR + 9.0 * creuxR + 6.0 * basR) / ${n(R.montee_s)}, 0.0, 1.0) * step(0.0, ageR + 9.0);
  ${f3}teinteR = mix(${V3}(0.16, 0.05, 0.02), ${V3}(1.0, 0.36, 0.08), kR);
  ${f3}braiseR = teinteR * kR * (0.22 + 0.78 * creuxR) * (0.35 + 0.65 * ${jour});
  ${ajouter}
}`,
  };
}

export class PluginReflux extends MaterialPluginBase {
  /** Heure de la boucle (s). */
  t = 0;

  constructor(
    materiau: StandardMaterial,
    /** Direction de l'étoile quand elle explose, dans le repère du corps. */
    private readonly soleil: Vec3,
  ) {
    super(materiau, 'Reflux', 210, {}, true, true, true);
  }

  override getClassName(): string {
    return 'PluginReflux';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    return { ubo: [{ name: 'souvenirReflux', size: 4, type: 'vec4' }] };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4('souvenirReflux', this.soleil.x, this.soleil.y, this.soleil.z, this.t);
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    return type === 'fragment' ? pixels(langage === ShaderLanguage.WGSL) : null;
  }
}
