import { describe, expect, it } from 'vitest';
import { type PisteClip, memes, posesTenues } from '../../src/rendu/pistes';

const p = (noeud: string, ...cles: number[][]): PisteClip => ({
  noeud,
  propriete: 'position',
  cles,
});

describe('pistes utiles des clips', () => {
  it('une articulation immobile dans tous les clips est tenue', () => {
    const poses = posesTenues([[p('main', [1, 2], [1, 2])], [p('main', [1, 2.00001])]]);
    expect(poses.get('main|position')).toEqual([1, 2]);
  });

  it('elle est gardée si un seul clip la bouge, quel que soit l’ordre', () => {
    const fixe = [p('bras', [0], [0])];
    const bouge = [p('bras', [0], [1])];
    for (const clips of [
      [fixe, bouge, fixe],
      [bouge, fixe],
    ])
      expect(posesTenues(clips).size).toBe(0);
  });

  it('elle est gardée si deux clips la tiennent autrement', () => {
    expect(posesTenues([[p('tête', [0])], [p('tête', [0.5])], [p('tête', [0])]]).size).toBe(0);
  });

  it('deux poses de tailles différentes ne sont pas les mêmes', () => {
    expect(memes([1, 2], [1, 2, 3])).toBe(false);
  });
});
