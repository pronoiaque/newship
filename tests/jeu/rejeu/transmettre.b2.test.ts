import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « transmettre » — B2 : L’Anneau et le Sas à l’ombre', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('transmettre', 2);
    expect(ctx.visitesBoucle).toEqual(['ou1', 'ou2', 'ou3', 'ma2', 'ma1']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
