import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « transmettre » — B0 : L’Envol et l’Aiguille', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('transmettre', 0);
    expect(ctx.visitesBoucle).toEqual(['os1', 'os2', 'es1', 'es2']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
