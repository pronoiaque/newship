import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { buildBodyDefs } from '../../src/world/systemDef';
import { verifierUnivers } from '../../tools/lib/universeCheck';

const brut = structuredClone(universe) as unknown as Universe;

describe('universe.json (M0 validé)', () => {
  it('passe le validateur : 30 corps, 262 lieux, 301 connaissances, 43 critiques, 3 fins', () => {
    const r = verifierUnivers(brut);
    expect(r.erreurs).toEqual([]);
    expect([r.corps, r.lieux, r.connaissances]).toEqual([30, 262, 301]);
    expect(r.critique).toHaveLength(43);
    expect(r.finsAtteignables).toEqual(['semer', 'denouer', 'transmettre']);
  });

  it('détecte un lieu rendu inatteignable', () => {
    const casse = structuredClone(brut);
    casse.lieux[0]!.requis = ['V-CHOIX'];
    const r = verifierUnivers(casse);
    expect(r.erreurs.some((e) => e.startsWith('lieu inatteignable'))).toBe(true);
  });

  it('détecte une connaissance inconnue', () => {
    const casse = structuredClone(brut);
    casse.lieux[1]!.requis = ['F-INEXISTANTE'];
    expect(verifierUnivers(casse).erreurs).toContain('lieu os2 : connaissance inconnue F-INEXISTANTE');
  });
});

describe('définitions physiques des corps', () => {
  const defs = buildBodyDefs(brut.corps);

  it('chacun des 30 corps a une disposition dans VALEURS', () => {
    expect(defs).toHaveLength(30);
    for (const d of defs) expect(d.orbite !== null || d.type === 'etoile', d.id).toBe(true);
  });

  it('les corps gravitants ont un mu positif, les autres aucun', () => {
    for (const d of defs) {
      if (d.loi === 'aucune') expect(d.mu, d.id).toBe(0);
      else expect(d.mu, d.id).toBeGreaterThan(0);
    }
  });

  it('les orbites képlériennes autour d’un corps en 1/r sont circulaires', () => {
    const parId = new Map(defs.map((d) => [d.id, d]));
    for (const d of defs) {
      const o = d.orbite;
      if (o?.type !== 'kepler') continue;
      const parent = parId.get(d.parents[0]!)!;
      if (parent.loi === '1/r') expect(o.e ?? 0, d.id).toBe(0);
    }
  });
});
