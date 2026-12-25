import type { Scene } from '@babylonjs/core/scene';
import { Constants } from '@babylonjs/core/Engines/constants';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { OURLET } from '../../config/valeurs';
import type { SolOurlet } from '../../monde/mondes/ourlet';
import type { Vec3 } from '../../physics/vec3';
import { jourVersPixels } from './sol';

/**
 * Étoffe d'Ourlet (EVO-11) : une trame dessinée par code, lue à trois tailles selon la distance ; du
 * feutre au creux des plis, un fil d'or aux coutures. Le shader de sommets lève l'onde des chutes avec la
 * formule de `SolOurlet.onde` ; celui des pixels pose l'ombre de l'anneau avec celle de
 * `AnneauOurlet.ombre`. Toute retouche se fait aux deux endroits.
 */
const f = (x: number): string => x.toFixed(6);
const A = OURLET.anneau;
const O = OURLET.onde;
const N = 256;

/** Huit fils de chaîne, huit de trame : normale (R, G), hauteur (B), teinte du fil (A). */
export function dessinerTrame(): Uint8Array {
  const F = 8;
  const pas = N / F;
  const hasard = (i: number, k: number): number => {
    const v = Math.sin((((i % F) + F) % F) * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  /** Hauteur et teinte au pixel (x, y). */
  const lire = (x: number, y: number): { h: number; teinte: number } => {
    const [u, v] = [x / pas, y / pas];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [a, b] = [u - i - 0.5, v - j - 0.5];
    const dessus = (((i + j) % 2) + 2) % 2 ? 1 : -1;
    const rond = (w: number, k: number): number =>
      Math.sqrt(Math.max(0, 1 - (w / (0.43 + 0.05 * k)) ** 2));
    const [ki, kj] = [hasard(i, 1), hasard(j, 2)];
    const chaine = rond(a, ki) * 0.6 + 0.34 * dessus * Math.cos(Math.PI * b) - (rond(a, ki) ? 0 : 1); // prettier-ignore
    const trame = rond(b, kj) * 0.6 - 0.34 * dessus * Math.cos(Math.PI * a) - (rond(b, kj) ? 0 : 1);
    // Torsion du fil : de fines stries en biais.
    const strie = (w: number, l: number): number => 0.05 * Math.sin((l * 5 + w * 7) * 2 * Math.PI);
    return chaine > trame
      ? { h: chaine + strie(a, v), teinte: ki }
      : { h: trame + strie(b, u), teinte: kj };
  };
  const out = new Uint8Array(N * N * 4);
  const oct = (x: number): number => Math.max(0, Math.min(255, Math.round(255 * x)));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const { h, teinte } = lire(x, y);
      const [gx, gy] = [lire(x + 1, y).h - lire(x - 1, y).h, lire(x, y + 1).h - lire(x, y - 1).h];
      out.set([oct(0.5 - gx * 1.6), oct(0.5 - gy * 1.6), oct(0.15 + 0.85 * Math.max(0, h)), oct(teinte)], (y * N + x) * 4); // prettier-ignore
    }
  return out;
}

let trame: { scene: Scene; tex: RawTexture } | null = null;
/** La trame, partagée par le sol et par l'anneau. */
export function textureTrame(scene: Scene): RawTexture {
  if (trame?.scene === scene) return trame.tex;
  const tex = RawTexture.CreateRGBATexture(dessinerTrame(), N, N, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); // prettier-ignore
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  trame = { scene, tex };
  return tex;
}

/** Un seul texte pour les deux langages : `F`, `V3`… sont traduits, `U.` désigne un uniforme. */
export function traduire(texte: string, wgsl: boolean): string {
  const mots: [RegExp, string][] = wgsl
    ? [
        [/LET (F|V2|V3|V4) /g, 'var '],
        [/\bF\(/g, 'f32('],
        [/\bV([234])\(/g, 'vec$1f('],
        [/\bU\./g, 'uniforms.'],
        [/\bIN\./g, 'fragmentInputs.'],
        [/\bOEIL\b/g, 'scene.vEyePosition.xyz'],
        [/\bLIRE\(([^;]*)\);/g, 'textureSample(trameO, trameOSampler, $1);'],
      ]
    : [
        [/LET F /g, 'float '],
        [/LET V([234]) /g, 'vec$1 '],
        [/\bF\(/g, 'float('],
        [/\bV([234])\(/g, 'vec$1('],
        [/\bU\./g, ''],
        [/\bIN\./g, ''],
        [/\bOEIL\b/g, 'vEyePosition.xyz'],
        [/\bLIRE\(([^;]*)\);/g, 'texture2D(trameO, $1);'],
      ];
  return mots.reduce((s, [a, b]) => s.replace(a, b), texte);
}

const V = (v: Vec3): string => `V3(${f(v.x)}, ${f(v.y)}, ${f(v.z)})`;

/** Ombre de l'anneau au point `pO` (repère d'Ourlet) : écrit `ombreO`, de 0 à 1. */
function ombre(sol: SolOurlet): string {
  const { normale, e1, e2 } = sol.anneau;
  return `
  LET F ombreO = 0.0;
  LET F denO = dot(U.soleilO.xyz, ${V(normale)});
  LET F sO = -dot(pO, ${V(normale)}) / denO;
  if (sO > 0.0) {
    LET V3 qO = pO + U.soleilO.xyz * sO;
    LET F rhoO = max(length(qO), 1.0);
    LET F flouO = U.soleilO.w * sO;
    LET V3 biaisO = (U.soleilO.xyz - ${V(normale)} * denO) / sqrt(1.0 - denO * denO);
    LET F raseO = 1.0 / (denO * denO) - 1.0;
    LET F longO = dot(biaisO, qO) / rhoO;
    LET F largeO = 1.8 * flouO * sqrt(1.0 + raseO * longO * longO);
    LET F traversO = 1.8 * flouO * sqrt(1.0 + raseO * (1.0 - longO * longO));
    ombreO = smoothstep(0.0, 1.0, 0.5 + (rhoO - ${f(A.dedans_m)}) / largeO) * smoothstep(0.0, 1.0, 0.5 + (${f(A.dehors_m)} - rhoO) / largeO);
    LET F psiO = ATAN(dot(qO, ${V(e2)}), dot(qO, ${V(e1)}));
    LET V3 ecartO = V3(psiO, psiO, psiO) - U.trousO.xyz;
    ecartO = abs(ecartO - 6.2831853 * floor(ecartO / 6.2831853 + V3(0.5, 0.5, 0.5)));
    LET V3 jourO = smoothstep(V3(0.0, 0.0, 0.0), V3(1.0, 1.0, 1.0), V3(0.5, 0.5, 0.5) + (U.demisO.xyz - ecartO) * rhoO / traversO) * step(V3(0.0001, 0.0001, 0.0001), U.demisO.xyz);
    ombreO = ombreO * (1.0 - jourO.x) * (1.0 - jourO.y) * (1.0 - jourO.z);
  }`;
}

function sommets(R: number, wgsl: boolean): Record<string, string> {
  const def = wgsl
    ? 'attribute solLocal: vec4f;\nvarying vSolLocal: vec4f;\nvarying vSolNormale: vec3f;'
    : 'attribute vec4 solLocal;\nvarying vec4 vSolLocal;\nvarying vec3 vSolNormale;';
  const at = (s: string): string =>
    s
      .replace(/ATT\.(\w+)/g, wgsl ? 'vertexInputs.$1' : '$1')
      .replace(/SORT\.(\w+)/g, wgsl ? 'vertexOutputs.$1' : '$1');
  return {
    CUSTOM_VERTEX_DEFINITIONS: def,
    CUSTOM_VERTEX_UPDATE_POSITION: at(
      traduire(
        `LET V3 dirO = normalize(ATT.solLocal.xyz);
LET F cosO = clamp(dot(dirO, U.ondeO.xyz), -1.0, 1.0);
LET F arcO = acos(cosO) * ${f(R)};
LET F xO = (arcO - U.ondeO.w) / ${f(O.large_m)};
LET F leveO = U.formeO.x * exp(-xO * xO) * smoothstep(${f(O.depart_m)}, ${f(O.depart_m + 40)}, arcO) * ATT.color.r;
positionUpdated = positionUpdated + dirO * leveO;`,
        wgsl,
      ),
    ),
    CUSTOM_VERTEX_UPDATE_NORMAL: at(
      traduire(
        `LET V3 fuiteO = (dirO * cosO - U.ondeO.xyz) / max(sqrt(1.0 - cosO * cosO), 0.001);
LET V3 penteO = fuiteO * (leveO * 2.0 * xO / ${f(O.large_m)});
normalUpdated = normalize(normalUpdated + penteO);`,
        wgsl,
      ),
    ),
    CUSTOM_VERTEX_MAIN_END: `${at('SORT.vSolLocal = ATT.solLocal;\nSORT.vSolNormale = normalize(ATT.normal + penteO);')}${jourVersPixels(wgsl)}`,
  };
}

function pixels(sol: SolOurlet, wgsl: boolean): Record<string, string> {
  const definitions = wgsl
    ? `var trameOSampler: sampler;
var trameO: texture_2d<f32>;
varying vSolLocal: vec4f;
varying vSolNormale: vec3f;
fn lireO(p: vec3f, w: vec3f, k: f32) -> vec4f {
  let a = textureSample(trameO, trameOSampler, p.zy / k);
  let b = textureSample(trameO, trameOSampler, p.xz / k);
  let c = textureSample(trameO, trameOSampler, p.xy / k);
  return vec4f(a.ba * w.x + b.ba * w.y + c.ba * w.z, 0.0, 0.0);
}
fn bosseO(p: vec3f, w: vec3f, k: f32) -> vec3f {
  let a = textureSample(trameO, trameOSampler, p.zy / k).rg - 0.5;
  let b = textureSample(trameO, trameOSampler, p.xz / k).rg - 0.5;
  let c = textureSample(trameO, trameOSampler, p.xy / k).rg - 0.5;
  return vec3f(0.0, a.y, a.x) * w.x + vec3f(b.x, 0.0, b.y) * w.y + vec3f(c.x, c.y, 0.0) * w.z;
}`
    : `uniform sampler2D trameO;
varying vec4 vSolLocal;
varying vec3 vSolNormale;
vec4 lireO(vec3 p, vec3 w, float k) {
  vec4 a = texture2D(trameO, p.zy / k);
  vec4 b = texture2D(trameO, p.xz / k);
  vec4 c = texture2D(trameO, p.xy / k);
  return vec4(a.ba * w.x + b.ba * w.y + c.ba * w.z, 0.0, 0.0);
}
vec3 bosseO(vec3 p, vec3 w, float k) {
  vec2 a = texture2D(trameO, p.zy / k).rg - 0.5;
  vec2 b = texture2D(trameO, p.xz / k).rg - 0.5;
  vec2 c = texture2D(trameO, p.xy / k).rg - 0.5;
  return vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z;
}`;
  const puits = sol.bouches
    .map(
      (b, k) =>
        `LET F puits${k} = (1.0 - smoothstep(0.93, 1.0, acos(clamp(dot(hautO, ${V(b.lacher.dir)}), -1.0, 1.0)) * ${f(sol.rayon / OURLET.puits.rayon_m)})) * U.formeO.${'yzw'[k]};`,
    )
    .join('\n  ');
  const corps = `{
  LET V3 pO = IN.vSolLocal.xyz;
  LET V3 nO = normalize(IN.vSolNormale);
  LET V3 hautO = normalize(pO);
  LET V3 wO = pow(abs(nO), V3(6.0, 6.0, 6.0));
  wO = wO / (wO.x + wO.y + wO.z);
  LET F distO = length(IN.vPositionW - OEIL);
  LET F presO = 1.0 - smoothstep(9.0, 34.0, distO);
  LET F moyenO = smoothstep(3.0, 14.0, distO) * (1.0 - smoothstep(110.0, 330.0, distO));
  LET F loinO = smoothstep(50.0, 200.0, distO) * (1.0 - smoothstep(900.0, 2600.0, distO));
  LET V4 finO = lireO(pO, wO, 0.62);
  LET V4 grosO = lireO(pO, wO, 5.3);
  LET V4 vasteO = lireO(pO, wO, 47.0);
  LET F creteO = IN.vColor.g;
  LET F sousO = IN.vColor.b;
  // Du feutre au creux, de la toile sur la crête.
  LET F feutreO = (1.0 - smoothstep(0.04, 0.3, creteO + 0.12 * (vasteO.y - 0.5))) * (1.0 - sousO);
  LET F trameK = 1.0 - 0.75 * feutreO;
  bosseW = (bosseO(pO, wO, 0.62) * presO * 1.5 + bosseO(pO, wO, 5.3) * moyenO * 0.9 + bosseO(pO, wO, 47.0) * loinO * 0.45) * trameK;
  LET F creuxO = mix(1.0, 0.45 + 0.75 * finO.x, presO * trameK) * mix(1.0, 0.6 + 0.6 * grosO.x, moyenO * trameK) * mix(1.0, 0.78 + 0.34 * vasteO.x, loinO * trameK);
  LET F filO = 1.0 + 0.30 * (finO.y - 0.5) * presO + 0.22 * (grosO.y - 0.5) + 0.16 * (vasteO.y - 0.5);
  LET V3 toileO = mix(V3(0.60, 0.43, 0.255), V3(0.88, 0.80, 0.665), smoothstep(0.12, 0.85, creteO));
  toileO = mix(toileO, V3(0.40, 0.29, 0.205), feutreO * 0.85);
  // Sous le sol : la tranche de l'étoffe, couche sur couche.
  LET F litO = IN.vSolLocal.w * 0.9 + 1.4 * vasteO.y + 0.4 * grosO.y;
  LET F rangO = fract(sin(floor(litO) * 12.9898) * 43758.5453);
  LET F bordO = smoothstep(0.0, 0.16, fract(litO)) * (1.0 - 0.35 * smoothstep(0.8, 1.0, fract(litO)));
  LET V3 lameO = mix(V3(0.46, 0.31, 0.19), V3(0.80, 0.70, 0.55), rangO);
  lameO = mix(lameO, V3(0.29, 0.24, 0.27), step(0.86, rangO) * 0.7);
  LET F penteO = 1.0 - abs(dot(nO, hautO));
  lameO = mix(V3(0.52, 0.38, 0.25), lameO * (0.45 + 0.55 * bordO), smoothstep(0.15, 0.5, penteO));
  toileO = mix(toileO, lameO, sousO);
  toileO = toileO * creuxO * filO;
  // Coutures : de longs points de fil d'or, d'un bord à l'autre de l'astre.
  LET V4 coutO = V4(dot(pO, V3(0.31, 0.87, 0.383)) - 74.0, dot(pO, V3(0.8, -0.27, 0.536)) + 121.0, dot(pO, V3(-0.47, 0.36, 0.806)) - 205.0, dot(pO, V3(0.66, 0.55, -0.512)) - 158.0);
  LET F fineO = max(0.17, distO * 0.0011);
  coutO = abs(coutO + V4(1.0, 1.0, 1.0, 1.0) * 3.0 * (vasteO.y - 0.5));
  LET F couO = min(min(coutO.x, coutO.y), min(coutO.z, coutO.w));
  LET F pointO = mix(step(0.32, fract((pO.x + pO.y * 1.3 + pO.z * 0.8) * 0.55)), 0.68, smoothstep(30.0, 90.0, distO));
  LET F orO = (1.0 - smoothstep(fineO, fineO * 1.8, couO)) * pointO * (1.0 - sousO);
  toileO = mix(toileO, V3(0.95, 0.62, 0.17), orO * 0.9);
  bosseW = bosseW * (1.0 - orO);
  ${puits}
  // De très loin, la tuile n'est pas découpée : le puits ouvert reste une bouche noire.
  LET F troueO = max(puits0, max(puits1, puits2)) * smoothstep(300.0, 700.0, distO);
  toileO = toileO * (1.0 - 0.93 * troueO);
  // Sous terre, le fil d'or rend un peu de la lumière des lanternes : le sol se devine.
  lueurO = toileO * V3(1.0, 0.70, 0.40) * 0.075 * sousO * (1.0 - IN.vColor.a);
  baseColor = V4(toileO, baseColor.a);${ombre(sol)}
  soleilK = (1.0 - ${f(1 - A.filtre)} * ombreO) / U.demisO.w;
}`;
  const corriger = 'diffuseBase = precS + (diffuseBase - precS) * facteurS;';
  const code: Record<string, string> = {
    CUSTOM_FRAGMENT_DEFINITIONS: definitions,
    CUSTOM_FRAGMENT_MAIN_BEGIN: traduire('LET F soleilK = 1.0; LET V3 bosseW = V3(0.0, 0.0, 0.0); LET V3 lueurO = V3(0.0, 0.0, 0.0);', wgsl), // prettier-ignore
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: traduire(corps, wgsl).replace(/\bATAN\(/g, wgsl ? 'atan2(' : 'atan('), // prettier-ignore
    CUSTOM_FRAGMENT_BEFORE_LIGHTS: traduire(
      `normalW = normalize(normalW + bosseW);
LET F jourS = pow(IN.vColor.a, 0.6); LET V3 precS = V3(0.0, 0.0, 0.0); LET F facteurS = 1.0;`,
      wgsl,
    ),
    CUSTOM_FRAGMENT_BEFORE_FOG: wgsl
      ? 'color = vec4f(color.rgb + lueurO, color.a);'
      : 'color.rgb += lueurO;',
    '!aggShadow\\s*=\\s*aggShadow\\s*\\/\\s*numLights;': `${corriger}\naggShadow=aggShadow/numLights;`,
  };
  // Le jour des puits éteint tout sauf les lampes ; l'ombre de l'anneau n'éteint que la Veilleuse.
  for (let i = 0; i < 8; i++)
    code[`CUSTOM_LIGHT${i}_COLOR`] = `${corriger}
precS = diffuseBase;
facteurS = jourS;
#ifdef SPOTLIGHT${i}
facteurS = 1.0;
#endif
#ifdef DIRLIGHT${i}
facteurS = jourS * soleilK;
#endif
#ifdef POINTLIGHT${i}
facteurS = jourS * soleilK;
#endif
`;
  return code;
}

export class PluginOurlet extends MaterialPluginBase {
  private readonly tex: RawTexture;
  t = 0;

  constructor(
    materiau: StandardMaterial,
    private readonly etoffe: SolOurlet,
  ) {
    // Le code dépend de l'étoffe : on ne s'inscrit qu'une fois celle-ci en place.
    super(materiau, 'Ourlet', 200, {}, false, true, true);
    this.tex = textureTrame(materiau.getScene());
    this._pluginManager._addPlugin(this);
  }

  override getClassName(): string {
    return 'PluginOurlet';
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('trameO');
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('solLocal');
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    const noms = ['soleilO', 'trousO', 'demisO', 'ondeO', 'formeO'];
    return { ubo: noms.map((name) => ({ name, size: 4, type: 'vec4' })) };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const { etoffe: s, t } = this;
    const e = s.anneau.etat(t);
    const [a, b, c] = e.trous as [(typeof e.trous)[0], (typeof e.trous)[0], (typeof e.trous)[0]];
    ubo.updateFloat4('soleilO', e.soleil.x, e.soleil.y, e.soleil.z, e.sinus);
    const ph = e.phase % (2 * Math.PI);
    ubo.updateFloat4('trousO', a.milieu + ph, b.milieu + ph, c.milieu + ph, 0);
    ubo.updateFloat4('demisO', a.demi, b.demi, c.demi, s.clarteOeil);
    const o = s.front(t);
    ubo.updateFloat4('ondeO', o?.dir.x ?? 0, o?.dir.y ?? 1, o?.dir.z ?? 0, o?.front ?? -1e4);
    const [p, q, r] = s.bouches.map((x) => (t >= x.lacher.tImpact ? 1 : 0)) as [number, number, number]; // prettier-ignore
    ubo.updateFloat4('formeO', o?.hauteur ?? 0, p, q, r);
    ubo.setTexture('trameO', this.tex);
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'vertex') return sommets(this.etoffe.rayon, wgsl);
    if (type === 'fragment') return pixels(this.etoffe, wgsl);
    return null;
  }
}
