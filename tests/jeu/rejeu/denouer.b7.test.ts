import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « denouer » — B7 : La Graine : Dénouer', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('denouer', 7);
    expect(ctx.visitesBoucle).toEqual(['gr1', 'gr2']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
    expect(ctx.savoir.fins()).toContain('denouer');
  }, 85_000);
});
