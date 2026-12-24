import { describe, expect, it } from 'vitest';
import {
  NUAGES_GLSL_FRAGMENT,
  NUAGES_GLSL_VERTEX,
  NUAGES_OSIER,
  NUAGES_UNIFORMES,
  NUAGES_WGSL_FRAGMENT,
  NUAGES_WGSL_VERTEX,
  densiteNuage,
  nuagesActifs,
  ombreNuageAuSol,
} from '../../src/rendu/nuages';
import { v3 } from '../../src/physics/vec3';

describe('nuages d’Osier et ombre au sol (N-7)', () => {
  it('coupe les nuages uniquement en préréglage bas', () => {
    expect(nuagesActifs('bas')).toBe(false);
    expect(nuagesActifs('moyen')).toBe(true);
    expect(nuagesActifs('haut')).toBe(true);
    expect(nuagesActifs('ultra')).toBe(true);
  });

  it('densiteNuage est bornée [0, 1], varie sur la sphère, dérive avec t et croît avec la couverture', () => {
    const valeurs = new Set<number>();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const d = densiteNuage(v3(Math.cos(a), 0.25 * Math.sin(a * 2), Math.sin(a)), 0);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(1);
      valeurs.add(Math.round(d * 100));
    }
    expect(valeurs.size).toBeGreaterThan(5);

    // Dérive dans le temps : sur l'ensemble du ciel, un point seul peut rester dégagé.
    const p = v3(0.8, 0.3, 0.5);
    let ecart = 0;
    for (let i = 0; i < 60; i++) {
      const d = v3(Math.cos(i), Math.sin(i * 0.7), Math.sin(i));
      ecart += Math.abs(densiteNuage(d, 0) - densiteNuage(d, 300)) / 60;
    }
    expect(ecart).toBeGreaterThan(0.1);

    // Monotonie en couverture
    expect(densiteNuage(p, 0, 0.1)).toBeLessThanOrEqual(densiteNuage(p, 0, 0.5));
    expect(densiteNuage(p, 0, 0.5)).toBeLessThanOrEqual(densiteNuage(p, 0, 0.9));
  });

  it('ombreNuageAuSol est nulle de nuit, bornée et glisse dans le temps', () => {
    const dirSol = v3(0, 1, 0);
    expect(ombreNuageAuSol(dirSol, v3(0, -1, 0), 0)).toBe(0);
    expect(ombreNuageAuSol(dirSol, v3(1, 0, 0), 0)).toBe(0);

    const valeurs = new Set<number>();
    for (let t = 0; t <= 600; t += 30) {
      const o = ombreNuageAuSol(dirSol, v3(0.3, 0.9, 0.2), t, 0.65);
      expect(o).toBeGreaterThanOrEqual(0);
      expect(o).toBeLessThanOrEqual(NUAGES_OSIER.ombreMax);
      valeurs.add(Math.round(o * 1000));
    }
    expect(valeurs.size).toBeGreaterThan(3);
  });

  it('maintient la parité GLSL / WGSL sur tous les uniformes et sorties', () => {
    const glsl = `${NUAGES_GLSL_VERTEX}\n${NUAGES_GLSL_FRAGMENT}`;
    const wgsl = `${NUAGES_WGSL_VERTEX}\n${NUAGES_WGSL_FRAGMENT}`;
    for (const u of NUAGES_UNIFORMES) {
      expect(glsl, `GLSL manque ${u}`).toContain(u);
      expect(wgsl, `WGSL manque ${u}`).toContain(u);
    }
    expect(NUAGES_GLSL_FRAGMENT).toContain('gl_FragColor');
    expect(NUAGES_WGSL_VERTEX).toContain('@vertex');
    expect(NUAGES_WGSL_FRAGMENT).toContain('@fragment');
    expect(NUAGES_WGSL_FRAGMENT).toContain('fragmentOutputs.color');
  });
});
