import { describe, expect, it } from 'vitest';
import { AdaptiveScaling, scalingConfigPour } from '../../src/engine/adaptiveScaling';
import { FloatingOrigin } from '../../src/engine/floatingOrigin';

const frames = (s: AdaptiveScaling, ms: number, secondes: number): number => {
  let n = 0;
  for (let t = 0; t < secondes * 1000; t += ms) {
    s.update(ms);
    n++;
  }
  return n;
};

describe('scaling adaptatif (§4.1)', () => {
  it('niveau de départ selon le préréglage : 1 (Haut), 1,5 (Moyen), 2 (Bas)', () => {
    expect(new AdaptiveScaling(scalingConfigPour('moyen')).level).toBe(1.5);
    expect(new AdaptiveScaling(scalingConfigPour('bas')).level).toBe(2);
    expect(new AdaptiveScaling(scalingConfigPour('haut')).level).toBe(1);
  });

  it('reste à 1,5 quand on tient 60 i/s', () => {
    const s = new AdaptiveScaling(scalingConfigPour('moyen'));
    frames(s, 16, 20);
    expect(s.level).toBe(1.5);
  });

  it('descend à 2 après ~3 s au-dessus du budget, pas avant', () => {
    const s = new AdaptiveScaling(scalingConfigPour('moyen'));
    frames(s, 25, 2);
    expect(s.level).toBe(1.5);
    frames(s, 25, 2);
    expect(s.level).toBe(2);
  });

  it('remonte prudemment, par pas de 0,25 toutes les 10 s', () => {
    const s = new AdaptiveScaling(scalingConfigPour('moyen'));
    frames(s, 25, 5);
    expect(s.level).toBe(2);
    frames(s, 8, 9);
    expect(s.level).toBe(2);
    frames(s, 8, 2);
    expect(s.level).toBe(1.75);
    frames(s, 8, 11);
    expect(s.level).toBe(1.5);
    frames(s, 8, 30);
    expect(s.level).toBe(1.5);
  });

  it('ignore les frames aberrantes (onglet en arrière-plan)', () => {
    const s = new AdaptiveScaling(scalingConfigPour('moyen'));
    for (let i = 0; i < 20; i++) s.update(1000);
    expect(s.level).toBe(1.5);
  });
});

describe('origine flottante', () => {
  it('ne bouge pas sous le seuil, se recentre au-delà', () => {
    const o = new FloatingOrigin(1000);
    expect(o.update({ x: 900, y: 0, z: 0 })).toBe(false);
    expect(o.update({ x: 40000, y: 10, z: -5 })).toBe(true);
    expect(o.origin).toEqual({ x: 40000, y: 10, z: -5 });
    expect(o.recentrages).toBe(1);
  });

  it('les coordonnées de rendu restent petites loin du centre (pas de gigue float32)', () => {
    const o = new FloatingOrigin(1000);
    const loin = { x: 45000.123456, y: -2000.5, z: 31000.987654 };
    o.update(loin);
    const proche = { x: loin.x + 1.25, y: loin.y, z: loin.z - 0.5 };
    const r = o.toRender(proche);
    expect(Math.fround(r.x)).toBeCloseTo(1.25, 5);
    expect(Math.fround(r.z)).toBeCloseTo(-0.5, 5);
  });
});
