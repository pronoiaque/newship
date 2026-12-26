import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « transmettre » — B10 : La Graine : Transmettre', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('transmettre', 10);
    expect(ctx.visitesBoucle).toEqual(['gr1', 'gr2', 'gr4']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
    expect(ctx.savoir.fins()).toContain('transmettre');
  }, 85_000);
});
