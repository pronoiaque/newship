import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Shaders/ShadersInclude/fogFragmentDeclaration';
import '@babylonjs/core/ShadersWGSL/ShadersInclude/fogFragmentDeclaration';
import type { Scene } from '@babylonjs/core/scene';
import { BRUME } from '../config/valeurs';
import type { Vec3 } from '../physics/vec3';
import { type EtatCiel, couleurHorizon } from './ciel';

import '@babylonjs/core/Shaders/ShadersInclude/fogFragment';
import '@babylonjs/core/ShadersWGSL/ShadersInclude/fogFragment';
const NOM = 'fogFragmentDeclaration';
const FIN = 'return clamp(fogCoeff,0.0,1.0);';
/** `fogEnd` ne sert pas en mode exponentiel : il porte ici la limite de l'air. */
const LIMITE = 'return mix(clamp(fogCoeff,0.0,1.0),1.0,smoothstep(0.7*fogEnd,fogEnd,fogDistance));';

/**
 * Les matières PBR (arbres, maisons) mélangent la brume en linéaire, les autres (sol, objets) non :
 * à distance égale, l'arbre serait bien plus voilé que la colline. Même mélange pour tous.
 */
const PBR = /#ifdef PBR[\s\S]*?#endif\s*/;
const mele = (finPbr: string, finStd: string): string =>
  `#ifdef PBR\n${finPbr}\n#else\n${finStd}\n#endif\n`;
const MELANGE = {
  glsl: {
    de: 'color.rgb=mix(vFogColor,color.rgb,fog);',
    vers: 'color.rgb=toLinearSpace(mix(toGammaSpace(vFogColor),toGammaSpace(max(color.rgb,vec3(0.))),fog));',
  },
  wgsl: {
    de: 'color= vec4f(mix(uniforms.vFogColor,color.rgb,fog),color.a);',
    vers: 'color=vec4f(toLinearSpaceVec3(mix(toGammaSpaceVec3(uniforms.vFogColor),toGammaSpaceVec3(max(color.rgb,vec3f(0.))),fog)),color.a);',
  },
};

/**
 * Le brouillard de Babylon voile tout ce qui est loin, y compris la lune dans le ciel. On l'arrête
 * à la limite de l'air du monde. À appeler avant de compiler le premier matériau.
 */
export function limiterBrume(): void {
  for (const [magasin, m] of [
    [ShaderStore.IncludesShadersStore, MELANGE.glsl],
    [ShaderStore.IncludesShadersStoreWGSL, MELANGE.wgsl],
  ] as const) {
    const code = magasin[NOM]!;
    if (code.includes(LIMITE)) continue;
    if (!code.includes(FIN)) throw new Error('Brume : le brouillard de Babylon a changé de forme');
    const melange = magasin.fogFragment!;
    if (!PBR.test(melange) || !melange.includes(m.de))
      throw new Error('Brume : le mélange de Babylon a changé de forme');
    magasin[NOM] = code.replace(FIN, LIMITE);
    magasin.fogFragment = melange.replace(PBR, '').replace(m.de, mele(m.vers, m.de));
  }
}

/** Densité (1/m) : `air` 1 au sol et 0 au sommet, `jour` 0 la nuit. */
export function densiteBrume(
  corps: string,
  rayon: number,
  air: number,
  jour: number,
  grotte: number,
): number {
  // prettier-ignore
  const epais = BRUME.air[corps] ?? 0;
  const lumiere = BRUME.nuit + (1 - BRUME.nuit) * jour;
  return (epais * air * lumiere * (1 - grotte)) / (BRUME.portee_R * rayon);
}

/** L'air entre l'œil et le relief : plus c'est loin, plus on voit la couleur du ciel. */
export class Brume {
  constructor(private readonly scene: Scene) {
    limiterBrume();
    // Toujours en marche, densité nulle dans le vide : aucun matériau n'est recompilé en route.
    scene.fogMode = 2;
    scene.fogDensity = 0;
    scene.fogEnd = 1;
  }

  mettreAJour(corps: string, rayon: number, ciel: EtatCiel, regard: Vec3, jour: number): void {
    const { scene } = this;
    scene.fogDensity = densiteBrume(corps, rayon, ciel.densite, jour, ciel.grotte);
    scene.fogEnd = BRUME.fin_R * rayon;
    if (scene.fogDensity <= 0) return;
    const c = couleurHorizon(ciel, regard);
    // Les matériaux mélangent la brume avant de passer en linéaire.
    c.toGammaSpaceToRef(scene.fogColor);
  }
}
