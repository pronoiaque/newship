import { describe, expect, it } from 'vitest';
import { EPINGLES_MAX, Epingles } from '../../src/jeu/epingles';
import type { Stockage } from '../../src/jeu/savoir';
import { v3 } from '../../src/physics/vec3';

function memoire(): Stockage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

describe('épingles du joueur', () => {
  it('se plantent, se reprennent du même geste et survivent à la partie', () => {
    const s = memoire();
    const e = new Epingles(s);
    expect(e.basculer('osier', v3(0, 400, 0)).geste).toBe('plantee');
    expect(e.basculer('osier', v3(30, 400, 0)).geste).toBe('plantee');
    expect(new Epingles(s).toutes()).toEqual(e.toutes());
    // Même endroit sur un autre corps : ce n'est pas la même épingle.
    expect(e.basculer('ourlet', v3(0, 400, 0)).geste).toBe('plantee');
    expect(e.basculer('osier', v3(1, 400, 0)).geste).toBe('reprise');
    expect(new Epingles(s).toutes()).toHaveLength(2);
    e.effacer();
    expect(new Epingles(s).toutes()).toHaveLength(0);
  });

  it('la plus ancienne cède la place au-delà du maximum', () => {
    const e = new Epingles(null);
    for (let i = 0; i <= EPINGLES_MAX; i++) e.planter('osier', v3(i * 10, 400, 0));
    expect(e.toutes()).toHaveLength(EPINGLES_MAX);
    expect(e.toutes()[0]!.id).toBe(2);
  });

  it('relèvement : distance, côté et hauteur', () => {
    const e = new Epingles(null);
    e.planter('osier', v3(10, 400, 0));
    e.planter('osier', v3(0, 405, 5));
    const j = { p: v3(0, 400, 0), haut: v3(0, 1, 0), cap: v3(0, 0, 1), droite: v3(1, 0, 0) };
    const [a, b] = e.relever('osier', j);
    expect(a!.angle).toBeCloseTo(0, 6);
    expect(a!.dessus).toBe(true);
    expect(b!.distance).toBeCloseTo(10, 6);
    expect(b!.angle).toBeCloseTo(Math.PI / 2, 6);
    expect(e.relever('ourlet', j)).toHaveLength(0);
  });

  it('ignore une sauvegarde abîmée', () => {
    const s = memoire();
    s.setItem('newship.epingles.v1', '[{"id":"x"}, 3]');
    expect(new Epingles(s).toutes()).toHaveLength(0);
    s.setItem('newship.epingles.v1', '{');
    expect(new Epingles(s).toutes()).toHaveLength(0);
  });
});
