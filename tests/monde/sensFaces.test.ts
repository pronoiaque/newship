import { describe, expect, it } from 'vitest';
import type { Forme } from '../../src/monde/forme/formes';
import { type Maillage, construireTuile, surfaceNets } from '../../src/monde/forme/maillage';
import { cross, dot, length, sub, v3 } from '../../src/physics/vec3';

/** Part des triangles d'une boule qui tournent vers le dehors (règle de la main droite). */
function versDehors(m: Maillage): number {
  const s = (i: number) => {
    const k = m.indices[i]! * 3;
    return v3(
      m.positions[k]! + m.centre.x,
      m.positions[k + 1]! + m.centre.y,
      m.positions[k + 2]! + m.centre.z,
    );
  };
  let n = 0;
  for (let i = 0; i < m.indices.length; i += 3) {
    const [a, b, c] = [s(i), s(i + 1), s(i + 2)];
    if (dot(cross(sub(b, a), sub(c, a)), a) > 0) n++;
  }
  return n / (m.indices.length / 3);
}

describe('sens des faces', () => {
  const boule = {
    rayon: 10,
    rayonEnglobant: 12,
    sdf: (p) => length(p) - 10,
    hauteur: () => 0,
    couleur: () => [1, 1, 1],
  } as Partial<Forme> as Forme;

  it('un volume et une tuile de sol montrent la même face', () => {
    const tuile = construireTuile(boule, { face: 0, niveau: 0, ix: 0, iy: 0 }, 8, 0);
    // Le reste, ce sont les jupes de la tuile, tournées sur le côté.
    expect(versDehors(tuile)).toBeLessThan(0.2);
    expect(versDehors(surfaceNets(boule, 24, 0))).toBe(0);
  });
});
