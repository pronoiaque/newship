import { describe, expect, it } from 'vitest';
import {
  VEILLEUSE_GLSL_FRAGMENT,
  VEILLEUSE_GLSL_VERTEX,
  VEILLEUSE_UNIFORMES,
  VEILLEUSE_WGSL_FRAGMENT,
  VEILLEUSE_WGSL_VERTEX,
  parametresVeilleuse,
} from '../../src/rendu/materiaux/veilleuse';

describe('matériau solaire procédural de la Veilleuse (N-9)', () => {
  it('fait rougir et s’agiter l’étoile de façon monotone sur toute la boucle', () => {
    const instants = [0, 600, 1020, 1200, 1320];
    const etats = instants.map((t) => parametresVeilleuse(t, 1320));
    for (let i = 0; i < etats.length; i++) {
      const e = etats[i]!;
      expect(Number.isFinite(e.agitation)).toBe(true);
      expect(Number.isFinite(e.intensite)).toBe(true);
      expect(e.agitation).toBeGreaterThanOrEqual(0);
      expect(e.agitation).toBeLessThanOrEqual(1);
      if (i > 0) {
        const prec = etats[i - 1]!;
        expect(e.agitation).toBeGreaterThanOrEqual(prec.agitation);
        expect(e.intensite).toBeGreaterThanOrEqual(prec.intensite);
        const rb = e.couleurCoeur[0] / e.couleurCoeur[2];
        const rbPrec = prec.couleurCoeur[0] / prec.couleurCoeur[2];
        expect(rb).toBeGreaterThan(rbPrec);
      }
    }
  });

  it('maintient la parité GLSL / WGSL sur tous les uniformes et sorties', () => {
    const glsl = `${VEILLEUSE_GLSL_VERTEX}\n${VEILLEUSE_GLSL_FRAGMENT}`;
    const wgsl = `${VEILLEUSE_WGSL_VERTEX}\n${VEILLEUSE_WGSL_FRAGMENT}`;
    for (const u of VEILLEUSE_UNIFORMES) {
      expect(glsl, `GLSL manque ${u}`).toContain(u);
      expect(wgsl, `WGSL manque ${u}`).toContain(u);
    }
    expect(VEILLEUSE_GLSL_FRAGMENT).toContain('gl_FragColor');
    expect(VEILLEUSE_WGSL_VERTEX).toContain('@vertex');
    expect(VEILLEUSE_WGSL_FRAGMENT).toContain('@fragment');
    expect(VEILLEUSE_WGSL_FRAGMENT).toContain('fragmentOutputs.color');
  });
});
