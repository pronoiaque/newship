import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « transmettre » — B7 : L’Exode : Carène et Dérive', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('transmettre', 7);
    expect(ctx.visitesBoucle).toEqual(['ca1', 'ca14', 'de1', 'de2', 'de5', 'de7']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
