import { describe, expect, it } from 'vitest';
import { executerBoucle } from './executerBoucle';

describe('Rejeu « transmettre » — B6 : La Bourre et le Voyage par fil', () => {
  it('atteint tous les lieux dans les horaires de la boucle', () => {
    const ctx = executerBoucle('transmettre', 6);
    expect(ctx.visitesBoucle).toEqual([
      'fu1',
      'fu4',
      'fu5',
      'dv1',
      'dv2',
      'dv4',
      'ro1',
      'ro2',
      'ro3',
    ]);
    expect(ctx.t).toBeLessThanOrEqual(1320);
    expect(ctx.joueur.mort).toBeNull();
  }, 85_000);
});
