import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { PluginLampes } from './lampes';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';

/**
 * Cordes de Bobine (EVO-12) : du cuivre poli là où le soleil donne ; dans l'ombre, il se couvre d'un
 * feutre mat. La lumière reçue décide seule : ni varying, ni uniforme.
 */
class PluginFeutre extends MaterialPluginBase {
  constructor(m: StandardMaterial) {
    super(m, 'Feutre', 205, {}, true, true, true);
  }

  override getClassName(): string {
    return 'PluginFeutre';
  }

  override isCompatible(l: ShaderLanguage): boolean {
    return l === ShaderLanguage.GLSL || l === ShaderLanguage.WGSL;
  }

  override getCustomCode(
    type: string,
    l: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    if (type !== 'fragment') return null;
    const w = l === ShaderLanguage.WGSL;
    const [f1, f3, V3] = w ? ['let ', 'let ', 'vec3f'] : ['float ', 'vec3 ', 'vec3'];
    return {
      CUSTOM_FRAGMENT_BEFORE_FOG: `{
  ${f1}jourF = smoothstep(0.03, 0.3, max(diffuseBase.r, max(diffuseBase.g, diffuseBase.b)));
  ${f1}brinF = dot(baseColor.rgb, ${V3}(0.33));
  ${f3}feutreF = ${V3}(0.2, 0.18, 0.225) * (0.35 + 0.9 * brinF);
  color = ${w ? 'vec4f' : 'vec4'}(mix(feutreF, color.rgb, jourF), color.a);
}`,
    };
  }
}

/** Brins torsadés, en travers de la corde ; se répète dans les deux sens. */
function torsade(scene: Scene): RawTexture {
  const N = 64;
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = (((x + y) / N) * 2) % 1;
      const creux = Math.sin(Math.PI * k) ** 0.6;
      // Quelques fils plus clairs dans chaque brin.
      const fil = 0.9 + 0.1 * Math.cos(k * 6 * Math.PI);
      px.set([1, 1, 1].map((c) => Math.round(255 * c * (0.32 + 0.68 * creux) * fil)), (y * N + x) * 4); // prettier-ignore
      px[(y * N + x) * 4 + 3] = 255;
    }
  const t = RawTexture.CreateRGBATexture(px, N, N, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); // prettier-ignore
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 8;
  return t;
}

export function matieresCorde(
  scene: Scene,
  lampes: Float32Array,
): { cuivre: StandardMaterial; ancien: StandardMaterial } {
  const tex = torsade(scene);
  const faire = (nom: string, couleur: string, eclat: Color3, dur: number): StandardMaterial => {
    const m = new StandardMaterial(nom, scene);
    m.diffuseTexture = tex;
    m.diffuseColor = Color3.FromHexString(couleur);
    m.specularColor = eclat;
    m.specularPower = dur;
    new PluginFeutre(m);
    new PluginLampes(m, lampes);
    return m;
  };
  return {
    cuivre: faire('mat-cuivre', '#d9814a', new Color3(0.9, 0.6, 0.4), 40),
    ancien: faire('mat-cuivre-ancien', '#8f9a86', new Color3(0.08, 0.08, 0.07), 12),
  };
}
