import { Engine } from '@babylonjs/core/Engines/engine';
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';

export type Rendu = 'WebGPU' | 'WebGL2';

export interface MoteurCree {
  engine: AbstractEngine;
  rendu: Rendu;
}

/**
 * Crée le moteur : WebGPU si disponible, **repli automatique sur WebGL2**.
 * `?rendu=webgl2` force le repli (tests, comparaison).
 * `adaptToDeviceRatio: false` plafonne le devicePixelRatio à 1 : la résolution est
 * ensuite pilotée par setHardwareScalingLevel (1,5 à 2, §4.1).
 */
export async function createEngine(canvas: HTMLCanvasElement, forcer?: Rendu): Promise<MoteurCree> {
  const options = { antialias: true, adaptToDeviceRatio: false, stencil: false };
  if (forcer !== 'WebGL2' && (await WebGPUEngine.IsSupportedAsync)) {
    try {
      const engine = new WebGPUEngine(canvas, { ...options, powerPreference: 'high-performance' });
      await engine.initAsync();
      engine.useReverseDepthBuffer = true;
      return { engine, rendu: 'WebGPU' };
    } catch (err) {
      console.warn('[moteur] WebGPU indisponible, repli WebGL2 :', err);
    }
  }
  const engine = new Engine(canvas, options.antialias, {
    adaptToDeviceRatio: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  engine.useReverseDepthBuffer = true;
  return { engine, rendu: 'WebGL2' };
}
