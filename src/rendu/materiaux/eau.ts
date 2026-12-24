import type { Scene } from '@babylonjs/core/scene';
import { Constants } from '@babylonjs/core/Engines/constants';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { VILLAGE } from '../../config/valeurs';

const N = 256;

/** Bruit répétable par code : R hauteur, G et B sa pente (0,5 = plat), A un second bruit. */
export function dessinerVagues(): Uint8Array {
  const h = (x: number, y: number, k: number): number => {
    const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const mod = (a: number, n: number): number => ((a % n) + n) % n;
  const f = (a: number): number => a * a * a * (a * (a * 6 - 15) + 10);
  const bruit = (u: number, v: number, n: number, k: number): number => {
    const [x, y] = [u * n, v * n];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [f(x - i), f(y - j)];
    const c = (a: number, b: number): number => h(mod(i + a, n), mod(j + b, n), k);
    return (
      (c(0, 0) * (1 - fx) + c(1, 0) * fx) * (1 - fy) + (c(0, 1) * (1 - fx) + c(1, 1) * fx) * fy
    );
  };
  const fbm = (u: number, v: number, n: number, k: number): number =>
    bruit(u, v, n, k) * 0.5 +
    bruit(u, v, n * 2, k + 1) * 0.27 +
    bruit(u, v, n * 4, k + 2) * 0.15 +
    bruit(u, v, n * 8, k + 3) * 0.08;
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = fbm(x / N, y / N, 6, 1);
  const out = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const lire = (a: number, b: number): number => H[mod(b, N) * N + mod(a, N)]!;
      const o = (y * N + x) * 4;
      out[o] = 255 * H[y * N + x]!;
      out[o + 1] = 255 * Math.min(1, Math.max(0, 0.5 + (lire(x + 1, y) - lire(x - 1, y)) * 4));
      out[o + 2] = 255 * Math.min(1, Math.max(0, 0.5 + (lire(x, y + 1) - lire(x, y - 1)) * 4));
      out[o + 3] = 255 * fbm(x / N, y / N, 10, 9);
    }
  return out;
}

/**
 * L'eau courante : deux couches de vagues qui glissent à des vitesses différentes, une écume
 * déchirée là où l'eau tombe ou touche la berge, et une transparence qui suit la vraie profondeur.
 */
function pixels(wgsl: boolean): Record<string, string> {
  const [f1, f2, f3, f4] = wgsl ? ['var ', 'var ', 'var ', 'var '] : ['float ', 'vec2 ', 'vec3 ', 'vec4 ']; // prettier-ignore
  const [V2, V3, V4] = wgsl ? ['vec2f', 'vec3f', 'vec4f'] : ['vec2', 'vec3', 'vec4'];
  const e = wgsl ? 'fragmentInputs.' : '';
  const t = wgsl ? 'uniforms.tempsEau' : 'tempsEau';
  const ciel = wgsl ? 'uniforms.cielEau' : 'cielEau';
  const lire = (uv: string): string =>
    wgsl ? `textureSample(vagues, vaguesSampler, ${uv})` : `texture2D(vagues, ${uv})`;
  const v = VILLAGE.eauVitesse_ms.toFixed(3);
  return {
    CUSTOM_FRAGMENT_DEFINITIONS: wgsl
      ? 'var vaguesSampler: sampler;\nvar vagues: texture_2d<f32>;\nvarying vEau: vec4f;\nvarying vCourant: vec3f;\n'
      : 'uniform sampler2D vagues;\nvarying vec4 vEau;\nvarying vec3 vCourant;\n',
    CUSTOM_FRAGMENT_MAIN_BEGIN: `${f3}refletE = ${V3}(0.0, 0.0, 0.0);`,
    CUSTOM_FRAGMENT_BEFORE_LIGHTS: `{
  ${f2}pE = ${e}vEau.xy;
  ${f1}chute = ${e}vEau.z;
  ${f1}fond = ${e}vEau.w;
  ${f1}court = ${t}.x * ${v};
  ${f4}a1 = ${lire(`${V2}((pE.x - court * 1.25) / 3.7, pE.y / 2.9)`)};
  ${f4}a2 = ${lire(`${V2}(pE.y / 7.3 + 0.37, (pE.x - court * 0.7) / 8.9)`)};
  ${f4}a3 = ${lire(`${V2}((pE.x - court * 4.0) / 11.0, pE.y / 1.7)`)};
  // Vagues : la pente du bruit, le long et en travers du courant.
  ${f2}pente = (a1.gb - 0.5) * (0.55 + chute) + (a2.bg - 0.5) * 0.7;
  ${f3}tE = normalize(${e}vCourant);
  ${f3}bE = normalize(cross(normalW, tE));
  normalW = normalize(normalW - tE * pente.x - bE * pente.y);
  ${f1}f0 = 1.0 - clamp(dot(normalW, viewDirectionW), 0.0, 1.0);
  ${f1}rasant = 0.04 + 0.7 * f0 * f0 * f0 * f0;
  // La couleur vient de la profondeur : fond visible au bord, sarcelle au milieu.
  ${f1}epais = smoothstep(0.0, 1.5, fond);
  ${f3}cE = mix(${V3}(0.20, 0.33, 0.24), ${V3}(0.035, 0.17, 0.19), epais);
  // Miroir du ciel : sa vraie couleur, donc sombre la nuit et rouge au soir.
  cE = cE * (1.0 - rasant);
  refletE = ${ciel}.rgb * rasant * (0.8 + 0.4 * a2.r);
  ${f1}aE = mix(0.16, 0.86, epais) + rasant * 0.5;
  // Écume : le bruit doit dépasser un seuil, d'autant plus bas que l'eau tombe ou s'amincit.
  ${f1}bord = (1.0 - smoothstep(0.03, 0.26, fond)) * 0.62;
  ${f1}mousse = a1.a * 0.45 + a2.a * 0.3 + a3.a * 0.25;
  ${f1}envie = max(bord, chute * 0.85);
  ${f1}ecume = smoothstep(0.72 - 0.25 * envie, 0.84 - 0.25 * envie, mousse) * smoothstep(0.02, 0.3, envie);
  cE = mix(cE, ${V3}(0.80, 0.87, 0.88), ecume * 0.85);
  refletE = refletE * (1.0 - ecume);
  aE = max(aE, ecume * 0.9);
  // La nappe s'éteint sur la berge au lieu de finir sur une ligne.
  aE = clamp(aE, 0.0, 0.96) * smoothstep(-0.01, 0.07, fond + (a1.r - 0.5) * 0.05);
  baseColor = ${V4}(cE, baseColor.a);
  alpha = aE;
}`,
    CUSTOM_FRAGMENT_BEFORE_FOG: wgsl
      ? 'color = vec4f(color.rgb + refletE, color.a);'
      : 'color.rgb += refletE;',
  };
}

export class PluginEau extends MaterialPluginBase {
  private readonly tex: RawTexture;
  /** Secondes écoulées : le courant avance avec elles. */
  temps = 0;

  constructor(materiau: StandardMaterial) {
    super(materiau, 'EauCourante', 200, {}, true, true, true);
    this.tex = creerVagues(materiau.getScene());
  }

  override getClassName(): string {
    return 'PluginEau';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('vagues');
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('eau', 'courant');
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    return {
      ubo: [
        { name: 'tempsEau', size: 4, type: 'vec4' },
        { name: 'cielEau', size: 4, type: 'vec4' },
      ],
    };
  }

  override bindForSubMesh(ubo: UniformBuffer, scene: Scene): void {
    // La brume porte la couleur de l'horizon (src/rendu/brume.ts).
    const c = scene.fogColor;
    ubo.updateFloat4('cielEau', c.r, c.g, c.b, 0);
    ubo.updateFloat4('tempsEau', this.temps, 0, 0, 0);
    ubo.setTexture('vagues', this.tex);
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
          CUSTOM_VERTEX_DEFINITIONS:
            'attribute eau: vec4f;\nattribute courant: vec3f;\nvarying vEau: vec4f;\nvarying vCourant: vec3f;\n',
          CUSTOM_VERTEX_MAIN_END:
            'vertexOutputs.vEau = vertexInputs.eau;\nvertexOutputs.vCourant = mat3x3f(finalWorld[0].xyz, finalWorld[1].xyz, finalWorld[2].xyz) * vertexInputs.courant;',
        }
      : {
          CUSTOM_VERTEX_DEFINITIONS:
            'attribute vec4 eau;\nattribute vec3 courant;\nvarying vec4 vEau;\nvarying vec3 vCourant;\n',
          CUSTOM_VERTEX_MAIN_END: 'vEau = eau;\nvCourant = mat3(finalWorld) * courant;',
        };
  }
}

function creerVagues(scene: Scene): RawTexture {
  const t = RawTexture.CreateRGBATexture(
    dessinerVagues(),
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
