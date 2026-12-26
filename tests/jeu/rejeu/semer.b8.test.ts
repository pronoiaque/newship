import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « semer » — B8 : La Graine : Semer', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('semer', 8);
    expect(ctx.visitesBoucle).toEqual(['gr1', 'gr2']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
    expect(ctx.savoir.fins()).toContain('semer');
  }, 85_000);
});
