import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « denouer » — B4 : Maille puis Ourlet', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('denouer', 4);
    expect(ctx.visitesBoucle).toEqual(['ma2', 'ma1', 'ou1', 'ou2', 'ou3']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
