import { describe, expect, it } from 'vitest';
import { centralAccel, circularSpeed, fieldAt } from '../../src/physics/gravity';
import { etatDepuisElements, periode } from '../../src/physics/orbits';
import { FixedStepper, verletStep } from '../../src/physics/verlet';
import { length } from '../../src/physics/vec3';

describe('gravité mixte', () => {
  it('1/r² : |a| = mu / r²', () => {
    const a = centralAccel({ x: 100, y: 0, z: 0 }, 1e6, '1/r2');
    expect(a.x).toBeCloseTo(-100, 9);
  });

  it('1/r : |a| = mu / r, et la vitesse circulaire ne dépend pas du rayon', () => {
    expect(centralAccel({ x: 0, y: 0, z: 200 }, 1000, '1/r').z).toBeCloseTo(-5, 9);
    expect(circularSpeed(1000, '1/r', 10)).toBe(circularSpeed(1000, '1/r', 5000));
  });

  it('aucune : pas de force', () => {
    expect(length(centralAccel({ x: 1, y: 2, z: 3 }, 1e9, 'aucune'))).toBe(0);
  });

  it('le champ du vaisseau est la somme de toutes les sources', () => {
    const f = fieldAt({ x: 0, y: 0, z: 0 }, [
      { position: { x: 10, y: 0, z: 0 }, mu: 100, loi: '1/r' },
      { position: { x: -10, y: 0, z: 0 }, mu: 100, loi: '1/r' },
    ]);
    expect(length(f)).toBeCloseTo(0, 12);
  });

  it('pas de singularité au centre', () => {
    const a = centralAccel({ x: 0, y: 0, z: 0 }, 1e6, '1/r2');
    expect([a.x, a.y, a.z].every(Number.isFinite)).toBe(true);
  });
});

describe('éléments orbitaux', () => {
  it('ellipse 1/r² : distance au périastre a(1−e) et vis-viva', () => {
    const mu = 2e7;
    const { pos, vel } = etatDepuisElements(mu, '1/r2', 10000, 0.5, 0);
    expect(length(pos)).toBeCloseTo(5000, 6);
    expect(length(vel)).toBeCloseTo(Math.sqrt(mu * (2 / 5000 - 1 / 10000)), 6);
  });

  it('Verlet referme une orbite circulaire après une période (écart < 0,01 %)', () => {
    const mu = 2e7;
    const a = 8000;
    const s = { ...etatDepuisElements(mu, '1/r2', a, 0, 0), acc: { x: 0, y: 0, z: 0 } };
    s.acc = centralAccel(s.pos, mu, '1/r2');
    const T = periode(mu, '1/r2', a);
    const h = 1 / 60;
    for (let t = 0; t < T - h / 2; t += h) verletStep(s, h, (p) => centralAccel(p, mu, '1/r2'));
    expect(Math.hypot(s.pos.x - a, s.pos.z) / a).toBeLessThan(1e-3);
    expect(Math.abs(length(s.pos) - a) / a).toBeLessThan(1e-4);
  });
});

describe('pas fixe découplé du rendu', () => {
  it('accumule le temps × GAME_SPEED et rend la fraction restante', () => {
    const p = new FixedStepper(1 / 60, 12);
    expect(p.advance(1 / 60, 0.5).steps).toBe(0);
    const r = p.advance(1 / 60, 0.5);
    expect(r.steps).toBe(1);
    expect(r.alpha).toBeCloseTo(0, 9);
    expect(p.advance(1 / 60, 2).steps).toBe(2);
  });

  it('plafonne les pas après une longue pause (pas de spirale de la mort)', () => {
    const p = new FixedStepper(1 / 60, 12);
    const r = p.advance(5, 1);
    expect(r.steps).toBe(12);
    expect(p.advance(0, 1).steps).toBe(0);
  });
});
