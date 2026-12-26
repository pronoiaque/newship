import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « denouer » — B3 : Escarbille puis Lisière', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('denouer', 3);
    expect(ctx.visitesBoucle).toEqual(['es1', 'es2', 'li1', 'li2', 'li3']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
