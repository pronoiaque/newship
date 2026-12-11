import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import '@babylonjs/core/Rendering/geometryBufferRendererSceneComponent';
import '@babylonjs/core/Rendering/prePassRendererSceneComponent';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import { ETALONNAGE, RENDU } from '../config/valeurs';
import type { PreReglages } from '../config/preReglages';

/**
 * Post-traitement (EVO-06 S1) : HDR, tonemapping neutre (Khronos PBR Neutral), bloom léger,
 * FXAA, étalonnage par monde ; SSAO à demi-résolution en Ultra. Tout est natif Babylon, donc
 * disponible en WGSL : aucun convertisseur de shaders à télécharger (jeu hors ligne).
 */
export class PostTraitement {
  private pipeline: DefaultRenderingPipeline;
  private ssao: SSAO2RenderingPipeline | null = null;
  private monde = '';

  constructor(
    private readonly scene: Scene,
    private readonly camera: Camera,
    private readonly preReglages: PreReglages,
  ) {
    this.pipeline = this.creer();
    this.appliquer();
    preReglages.surChangement(() => this.appliquer());
  }

  private creer(): DefaultRenderingPipeline {
    const p = new DefaultRenderingPipeline('post', true, this.scene, [this.camera]);
    p.imageProcessingEnabled = true;
    const ip = p.imageProcessing;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;
    ip.exposure = RENDU.exposition;
    ip.contrast = RENDU.contraste;
    ip.colorCurvesEnabled = true;
    ip.colorCurves = new ColorCurves();
    ip.vignetteEnabled = true;
    ip.vignetteWeight = RENDU.vignette;
    p.bloomThreshold = RENDU.bloomSeuil;
    p.bloomWeight = RENDU.bloomPoids;
    p.bloomKernel = 48;
    p.bloomScale = 0.5;
    return p;
  }

  private appliquer(): void {
    const v = this.preReglages.valeurs;
    const ultra = this.preReglages.niveau === 'ultra';
    this.pipeline.bloomEnabled = v.bloom > 0;
    this.pipeline.fxaaEnabled = !ultra;
    // Ultra : MSAA 4× à la place du FXAA (plus net, plus coûteux).
    this.pipeline.samples = ultra ? 4 : 1;
    if (v.ssao > 0 && !this.ssao) {
      const s = new SSAO2RenderingPipeline('ssao', this.scene, { ssaoRatio: 0.5, blurRatio: 0.5 }, [
        this.camera,
      ]);
      s.radius = 1.2;
      s.totalStrength = 1.1;
      s.maxZ = RENDU.ssaoDistance;
      s.samples = 16;
      s.expensiveBlur = false;
      this.ssao = s;
    } else if (v.ssao <= 0 && this.ssao) {
      this.ssao.dispose();
      this.ssao = null;
    }
  }

  /** Étalonnage du monde où l'on se trouve (saturation, teinte, exposition). */
  etalonner(corps: string | null): void {
    const id = corps ?? 'espace';
    if (id === this.monde) return;
    this.monde = id;
    const e = ETALONNAGE[id] ?? ETALONNAGE.espace!;
    const c = this.pipeline.imageProcessing.colorCurves!;
    c.globalSaturation = e.saturation;
    c.globalHue = e.teinte;
    c.globalDensity = e.densite;
    this.pipeline.imageProcessing.exposure = RENDU.exposition * e.exposition;
  }

  dispose(): void {
    this.ssao?.dispose();
    this.pipeline.dispose();
  }
}
