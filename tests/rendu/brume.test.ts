import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { describe, expect, it } from 'vitest';
import { ATMOSPHERES, BRUME } from '../../src/config/valeurs';
import { v3 } from '../../src/physics/vec3';
import { densiteBrume, limiterBrume } from '../../src/rendu/brume';
import { type EtatCiel, couleurHorizon } from '../../src/rendu/ciel';

const ciel = (hauteur: number): EtatCiel => ({
  haut: v3(0, 1, 0),
  soleil: v3(Math.cos(hauteur), Math.sin(hauteur), 0),
  demiAngle: 0.02,
  couleurAtm: '#9fc7e8',
  densite: 1,
  couleurSoleil: new Color3(1, 0.95, 0.85),
  grotte: 0,
});

describe('Brume de distance', () => {
  it('chaque atmosphère a son air ; sans atmosphère, aucun voile', () => {
    expect(Object.keys(BRUME.air).sort()).toEqual(Object.keys(ATMOSPHERES).sort());
    expect(densiteBrume('pelote', 100, 0, 1, 0)).toBe(0);
  });

  it('elle s’amincit en montant et la nuit, et s’arrête sous terre', () => {
    const d = densiteBrume('osier', 400, 1, 1, 0);
    expect(densiteBrume('osier', 400, 0.5, 1, 0)).toBeLessThan(d);
    expect(densiteBrume('osier', 400, 1, 0, 0)).toBeLessThan(d);
    expect(densiteBrume('osier', 400, 1, 1, 1)).toBe(0);
  });

  it('elle laisse net ce que l’on touche et voile l’horizon', () => {
    const reste = (m: number): number =>
      Math.exp(-((m * densiteBrume('osier', 400, 1, 1, 0)) ** 2));
    expect(reste(15)).toBeGreaterThan(0.98);
    expect(reste(200)).toBeLessThan(0.75);
  });

  it('elle a la couleur du ciel : bleue à midi, chaude au couchant, éteinte la nuit', () => {
    const midi = couleurHorizon(ciel(1.2), v3(0, 0, 1));
    expect(midi.b).toBeGreaterThan(midi.r);
    const soir = couleurHorizon(ciel(0.02), v3(1, 0, 0));
    expect(soir.r).toBeGreaterThan(soir.b);
    expect(couleurHorizon(ciel(-1), v3(0, 0, 1)).b).toBeLessThan(0.01);
  });

  it('le code de Babylon est bien corrigé, en GLSL et en WGSL, une seule fois', () => {
    limiterBrume();
    limiterBrume();
    for (const m of [ShaderStore.IncludesShadersStore, ShaderStore.IncludesShadersStoreWGSL]) {
      expect(m.fogFragmentDeclaration!.split('smoothstep').length).toBe(2);
      expect(m.fogFragment!.split('#ifdef PBR').length).toBe(2);
      expect(m.fogFragment).toContain('toGammaSpace');
    }
  });
});
