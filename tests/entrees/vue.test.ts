import { describe, expect, it } from 'vitest';
import { LIAISONS_DEFAUT, fusionnerReglages } from '../../src/entrees/entrees';

describe('touche C : vue de poursuite', () => {
  it('C ne sert qu’à la vue', () => {
    const qui = Object.entries(LIAISONS_DEFAUT).filter(([, c]) => c.includes('KeyC'));
    expect(qui.map(([a]) => a)).toEqual(['vue']);
  });

  it('des réglages sauvegardés avant elle reçoivent la touche et la libèrent ailleurs', () => {
    const { vue, ...anciennes } = structuredClone(LIAISONS_DEFAUT);
    anciennes.descendre = ['ControlLeft', 'KeyC'];
    anciennes.carte = ['KeyN'];
    const r = fusionnerReglages({ liaisons: anciennes as typeof LIAISONS_DEFAUT });
    expect(r.liaisons.vue).toEqual(vue);
    expect(r.liaisons.descendre).toEqual(['ControlLeft']);
    expect(r.liaisons.carte).toEqual(['KeyN']);
    expect(r.sensibilite).toBe(1);
  });
});
