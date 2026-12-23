import { describe, expect, it } from 'vitest';
import { APPARENCES, NB_VILLAGEOIS_TYPES, apparenceVillageois } from '../../src/modeles/apparences';
import { type MaillagePerso, OS, sculpter } from '../../src/modeles/personnage';
import { cross, dot, sub, v3 } from '../../src/physics/vec3';

/** Part des triangles dont le sens (glTF, antihoraire) s'accorde avec la normale des sommets. */
function bienOrientes(m: MaillagePerso): number {
  const P = (a: Float32Array, i: number) => v3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
  let ok = 0;
  let n = 0;
  for (let i = 0; i < m.indices.length; i += 3) {
    const [a, b, c] = [m.indices[i]!, m.indices[i + 1]!, m.indices[i + 2]!];
    const g = cross(
      sub(P(m.positions, b), P(m.positions, a)),
      sub(P(m.positions, c), P(m.positions, a)),
    );
    const l = Math.sqrt(dot(g, g));
    if (l < 1e-8) continue;
    n++;
    if (dot(g, P(m.normales, a)) > 0) ok++;
  }
  return ok / n;
}

describe('personnages modelés par le code', () => {
  const liste = [
    ...Object.entries(APPARENCES),
    ...Array.from(
      { length: NB_VILLAGEOIS_TYPES },
      (_, i) => [`v${i}`, apparenceVillageois(i)] as const,
    ),
  ];

  it.each(liste)('%s : faces vers l’extérieur, poids normés, taille attendue', (_, a) => {
    const m = sculpter(a, 0.03);
    expect(bienOrientes(m)).toBeGreaterThan(0.97);
    let bas = 9;
    let haut = -9;
    for (let i = 0; i < m.positions.length; i += 3) {
      expect(Number.isFinite(m.positions[i]! + m.normales[i]!)).toBe(true);
      bas = Math.min(bas, m.positions[i + 1]!);
      haut = Math.max(haut, m.positions[i + 1]!);
    }
    expect(bas).toBeGreaterThan(-0.03);
    expect(haut).toBeGreaterThan(1.1);
    expect(haut).toBeLessThan(1.5);
    for (let i = 0; i < m.poids.length; i += 4) {
      expect(m.poids[i]! + m.poids[i + 1]! + m.poids[i + 2]! + m.poids[i + 3]!).toBeCloseTo(1, 3);
      expect(m.os[i]!).toBeLessThan(OS.length);
    }
  });

  it('les apparences sont toutes différentes', () => {
    expect(new Set(liste.map(([, a]) => JSON.stringify(a))).size).toBe(liste.length);
  });
});
