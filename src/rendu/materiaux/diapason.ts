import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { DIAPASON } from '../../config/valeurs';
import { AXES, type EtatChant } from '../../monde/chant';
import type { Vec3 } from '../../physics/vec3';
import { creerDetail } from './lisiere';
import { codeJour, jourVersPixels } from './sol';

/**
 * Cristal de Diapason (EVO-08) : faces nettes, reflets irisés, et la poussière qui dessine la figure
 * du Chant à venir. Les ventres nus sont les portes. Même formule que `src/monde/chant.ts` : toute
 * retouche se fait aux deux endroits. `interne` : la face vue de la cavité, éclairée par le Cœur.
 */
const f = (x: number): string => x.toFixed(5);

function figure(wgsl: boolean): string {
  const v3 = wgsl ? 'vec3f' : 'vec3';
  const somme = AXES.map((a) => `cos(k * dot(d, ${v3}(${f(a.x)}, ${f(a.y)}, ${f(a.z)})))`).join(
    ' + ',
  );
  return wgsl
    ? `fn figureD(d: vec3f, k: f32) -> f32 { return (${somme}) / 6.0; }`
    : `float figureD(vec3 d, float k) { return (${somme}) / 6.0; }`;
}

function sommets(wgsl: boolean): Record<string, string> {
  const u = wgsl ? 'uniforms.' : '';
  const a = wgsl ? 'vertexInputs.' : '';
  const v = wgsl ? 'let ' : 'float ';
  const v3 = wgsl ? 'let ' : 'vec3 ';
  return {
    CUSTOM_VERTEX_DEFINITIONS: `${
      wgsl
        ? 'attribute solLocal: vec4f;\nvarying vSolLocal: vec4f;'
        : 'attribute vec4 solLocal;\nvarying vec4 vSolLocal;'
    }\n${figure(wgsl)}`,
    // Pendant le Chant, les ventres se soulèvent et retombent.
    CUSTOM_VERTEX_UPDATE_POSITION: `${v3}dirD = normalize(${a}solLocal.xyz);
${v}ondeD = figureD(dirD, ${u}figuresD.x) / ${u}figuresD.y;
positionUpdated = positionUpdated + dirD * ${f(DIAPASON.souleve_m)} * ${u}chantD.y * ondeD * smoothstep(0.9, 1.3, abs(ondeD)) * sin(${u}chantD.w * 9.0);`,
    CUSTOM_VERTEX_MAIN_END: `${wgsl ? 'vertexOutputs.vSolLocal = vertexInputs.solLocal;' : 'vSolLocal = solLocal;'}${jourVersPixels(wgsl)}`,
  };
}

function pixels(wgsl: boolean, interne: boolean): Record<string, string> {
  const V3 = wgsl ? 'vec3f' : 'vec3';
  const f1 = wgsl ? 'var ' : 'float ';
  const f3 = wgsl ? 'var ' : 'vec3 ';
  const e = wgsl ? 'fragmentInputs.' : '';
  const u = wgsl ? 'uniforms.' : '';
  const oeil = wgsl ? 'scene.vEyePosition' : 'vEyePosition';
  const [dx, dy] = wgsl ? ['dpdx', 'dpdy'] : ['dFdx', 'dFdy'];
  const lire = (uv: string): string =>
    wgsl
      ? `textureSample(detailCristal, detailCristalSampler, ${uv}).rgb`
      : `texture2D(detailCristal, ${uv}).rgb`;
  const signature = wgsl
    ? 'fn detailD(p: vec3f, w: vec3f, k: f32) -> vec3f'
    : 'vec3 detailD(vec3 p, vec3 w, float k)';
  return {
    CUSTOM_FRAGMENT_DEFINITIONS: `${
      wgsl
        ? `var detailCristalSampler: sampler;
var detailCristal: texture_2d<f32>;
varying vSolLocal: vec4f;`
        : `uniform sampler2D detailCristal;
varying vec4 vSolLocal;`
    }
${figure(wgsl)}
${signature} {
  return ${lire('p.zy / k')} * w.x + ${lire('p.xz / k')} * w.y + ${lire('p.xy / k')} * w.z;
}`,
    CUSTOM_FRAGMENT_MAIN_BEGIN: `${f3}lueurD = ${V3}(0.0, 0.0, 0.0);`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{
  ${f3}pD = ${e}vSolLocal.xyz;
  ${f3}dD = normalize(pD);
  // Faces nettes : la normale est celle du triangle, pas une moyenne.
  ${f3}nL = normalize(cross(${dx}(pD), ${dy}(pD)));
  if (dot(nL, dD) * ${interne ? '-1.0' : '1.0'} < 0.0) { nL = -nL; }
  ${f3}nW = normalize(cross(${dx}(${e}vPositionW), ${dy}(${e}vPositionW)));
  if (dot(nW, normalW) < 0.0) { nW = -nW; }
  ${f1}distD = length(${e}vPositionW - ${oeil}.xyz);
  normalW = nW;
  ${f3}versD = normalize(${oeil}.xyz - ${e}vPositionW);
  ${f1}rasD = 1.0 - clamp(dot(nW, versD), 0.0, 1.0);
  ${f1}finD = 1.0 - smoothstep(60.0, 260.0, distD);
  ${f3}wD = pow(abs(nL), ${V3}(4.0, 4.0, 4.0));
  wD = wD / (wD.x + wD.y + wD.z);
  ${f3}pres = detailD(pD, wD, 6.0);
  ${f3}large = detailD(pD, wD, 47.0);
  // Deux mètres sous la surface : les fêlures glissent quand on bouge, le cristal a du fond.
  ${f3}fond = detailD(pD + nL * 1.3 - ${V3}(2.1, 1.7, 1.9) * rasD, wD, 11.0);
  ${f1}teinteD = fract(sin(dot(floor(nL * 5.0 + 0.37), ${V3}(12.9, 78.2, 37.7))) * 4375.85);
  ${f3}cristal = mix(${interne ? `${V3}(0.40, 0.50, 0.66), ${V3}(0.58, 0.46, 0.74)` : `${V3}(0.42, 0.60, 0.68), ${V3}(0.60, 0.52, 0.78)`}, teinteD);
  cristal = cristal * (0.72 + 0.4 * large.b) + ${V3}(0.20, 0.26, 0.30) * fond.r * finD;
  // Reflets irisés : la couleur tourne avec l'angle de vue, surtout au ras des faces.
  ${f3}iris = 0.5 + 0.5 * cos(6.2832 * (rasD * 1.6 + teinteD + ${V3}(0.0, 0.33, 0.67)));
  cristal = mix(cristal, 0.42 + 0.5 * iris, 0.12 + 0.30 * rasD * rasD);
  // La figure : 1 au bord d'un ventre. La poussière fuit ce qui va bouger.
  ${f1}r0 = abs(figureD(dD, ${u}figuresD.x)) / ${u}figuresD.y;
  ${f1}r1 = abs(figureD(dD, ${u}figuresD.z)) / ${u}figuresD.w;
  ${f1}rD = mix(r0, r1, ${u}chantD.x);
  ${f1}grain = mix(0.5, pres.b, finD);
  ${f1}tremble = ${u}chantD.z * 0.05 * sin(${u}chantD.w * 47.0 + pres.g * 40.0 * finD);
  ${f1}bordD = rD + (grain - 0.5) * 0.05 + (large.g - 0.5) * 0.04 + tremble;
  ${f1}poussiere = (1.0 - smoothstep(0.93, 1.0, bordD)) * (0.30 + 0.62 * (1.0 - smoothstep(0.0, 0.62, rD)));
  poussiere = max(poussiere, 0.85 * (1.0 - smoothstep(0.0, 0.05, abs(bordD - 0.94))));
  ${f3}suie = ${V3}(0.075, 0.07, 0.10) * (0.7 + 0.7 * grain);
  ${f3}solD = mix(cristal, suie, clamp(poussiere * ${interne ? '0.75' : '1.0'}, 0.0, 0.95));
  // Le ventre poli brille d'un rien : la porte se reconnaît de loin.
  ${f1}nu = smoothstep(1.0, 1.12, bordD);
  lueurD = cristal * nu * (${interne ? '0.02' : '0.05'} + 0.10 * ${u}chantD.z);
  if (${u}chantD.y > 0.0 && r0 > 1.0) {
    // Fluide : il ne reste du cristal qu'une résille de rides et de fêlures qui dérivent.
    ${f1}clair = ${u}chantD.y * smoothstep(1.0, 1.06, r0);
    ${f1}ride = abs(sin(r0 * 16.0 - ${u}chantD.w * 2.4 + large.b * 5.0));
    ${f1}filet = max(smoothstep(0.90, 1.0, ride), smoothstep(0.30, 0.62, mix(large.r, pres.r, finD * 0.6)));
    if (filet < 0.35 * clair${interne ? ' && distD < 70.0' : ''}) { discard; }
    solD = mix(solD, ${V3}(0.20, 0.45, 0.55), clair * 0.7);
    lueurD = lueurD + ${V3}(${interne ? '0.05, 0.14, 0.19' : '0.10, 0.27, 0.36'}) * clair * (0.35 + 0.65 * filet);
  }
  lueurD = lueurD + ${V3}(0.28, 0.62, 0.75) * ${u}chantD.y * (1.0 - smoothstep(0.0, 0.05, abs(r0 - 1.0)));
  ${
    interne
      ? `// Le Cœur, soleil de quartz au centre de la cavité.
  ${f1}jourD = clamp(-dot(nL, dD), 0.0, 1.0);
  lueurD = lueurD + solD * ${V3}(0.96, 0.94, 0.98) * (0.26 + 1.45 * jourD * jourD * jourD) * (0.85 + 0.5 * ${u}chantD.y);
`
      : `// Le cristal laisse passer la lumière : une face à l'ombre garde de l'éclat tant qu'il fait jour.
  ${f1}jourD = smoothstep(-0.22, 0.25, dot(normalize(${e}vPositionW - ${u}centreD.xyz), ${u}soleilD.xyz));
  ${f1}traverse = 0.5 + 0.5 * dot(nW, ${u}soleilD.xyz);
  lueurD = lueurD + solD * (${V3}(0.10, 0.12, 0.17) + ${V3}(0.62, 0.60, 0.58) * jourD * (0.35 + 0.65 * traverse));
  ${f1}eclat = pow(clamp(dot(reflect(-versD, nW), ${u}soleilD.xyz), 0.0, 1.0), 60.0);
  lueurD = lueurD + ${V3}(1.0, 0.92, 0.80) * eclat * jourD * 0.9 * (1.0 - 0.9 * poussiere);
`
  }
  baseColor = ${wgsl ? 'vec4f' : 'vec4'}(solD, baseColor.a);
}`,
    CUSTOM_FRAGMENT_BEFORE_FOG: wgsl
      ? 'color = vec4f(color.rgb + lueurD, color.a);'
      : 'color.rgb += lueurD;',
  };
}

export class PluginDiapason extends MaterialPluginBase {
  private readonly tex: RawTexture;
  private etat: [number, number, number, number, number, number, number, number] = [
    12, 0.3, 14, 0.24, 0, 0, 0, 0,
  ];

  constructor(materiau: StandardMaterial, nom = 'Diapason') {
    super(materiau, nom, 200, {}, true, true, true);
    this.tex = creerDetail(materiau.getScene());
  }

  /** Direction de l'étoile et centre du corps, dans le repère du rendu. */
  soleil: Vec3 = { x: 0, y: 1, z: 0 };
  centre: Vec3 = { x: 0, y: 0, z: 0 };

  chanter(e: EtatChant, t: number): void {
    // Le voile s'ouvre en même temps que le cristal s'assouplit, et se referme avec lui.
    const ouvre = e.actif ? Math.min(1, Math.max(0, e.depuis / DIAPASON.assouplit_s)) : 0;
    this.etat = [
      e.figure.k,
      e.figure.seuil,
      e.suivante.k,
      e.suivante.seuil,
      e.glisse,
      ouvre,
      e.frisson,
      t % 1000,
    ];
  }

  override getClassName(): string {
    return 'PluginDiapason';
  }

  protected get interne(): boolean {
    return false;
  }

  override isCompatible(langage: ShaderLanguage): boolean {
    return langage === ShaderLanguage.GLSL || langage === ShaderLanguage.WGSL;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('detailCristal');
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('solLocal');
  }

  override getUniforms(): ReturnType<MaterialPluginBase['getUniforms']> {
    return {
      ubo: [
        { name: 'figuresD', size: 4, type: 'vec4' },
        { name: 'chantD', size: 4, type: 'vec4' },
        { name: 'soleilD', size: 4, type: 'vec4' },
        { name: 'centreD', size: 4, type: 'vec4' },
      ],
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const [a, b, c, d, g, h, i, j] = this.etat;
    ubo.updateFloat4('figuresD', a, b, c, d);
    ubo.updateFloat4('chantD', g, h, i, j);
    const { soleil, centre } = this;
    ubo.updateFloat4('soleilD', soleil.x, soleil.y, soleil.z, 0);
    ubo.updateFloat4('centreD', centre.x, centre.y, centre.z, 0);
    ubo.setTexture('detailCristal', this.tex);
  }

  override getCustomCode(
    type: string,
    langage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> | null {
    const wgsl = langage === ShaderLanguage.WGSL;
    if (type === 'vertex') return sommets(wgsl);
    if (type === 'fragment') return { ...pixels(wgsl, this.interne), ...codeJour(wgsl) };
    return null;
  }
}

/**
 * Face interne : une classe à part, car Babylon partage les shaders des plugins de même nom, et
 * demande ce nom avant la fin du constructeur.
 */
export class PluginCavite extends PluginDiapason {
  constructor(materiau: StandardMaterial) {
    super(materiau, 'Cavite');
  }

  override getClassName(): string {
    return 'PluginCavite';
  }

  protected override get interne(): boolean {
    return true;
  }
}
