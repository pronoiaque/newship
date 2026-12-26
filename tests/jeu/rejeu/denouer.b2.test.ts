import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « denouer » — B2 : Le Chant de Diapason', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('denouer', 2);
    expect(ctx.visitesBoucle).toEqual(['di1', 'di6', 'di7', 'di2', 'di3']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
