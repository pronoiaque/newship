import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « transmettre » — B9 : Les Confins : Grésil et la Balise', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('transmettre', 9);
    expect(ctx.visitesBoucle).toEqual(['gs3', 'gs4', 'gs5', 'ba1', 'ba2', 'ba3', 'ba4', 'ba5']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
