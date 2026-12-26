import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « denouer » — B5 : L’Exode : Carène et Dérive', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('denouer', 5);
    expect(ctx.visitesBoucle).toEqual(['ca1', 'ca14', 'de1', 'de2', 'de5', 'de7']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
