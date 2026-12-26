import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « semer » — B5 : Le Rebours et l’Archive', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('semer', 5);
    expect(ctx.visitesBoucle).toEqual(['re1', 're4', 're6', 're2', 're3']);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
