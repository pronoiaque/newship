import { describe, expect, it } from 'vitest';
import { Etabli } from '../../src/modeles/objets/kit';
import { Modele, type Maillage } from '../../src/modeles/maillage';
import { v3 } from '../../src/physics/vec3';

/** Part des sommets dont la normale sort, et des faces dont l'enroulement suit la normale. */
function sens(d: Maillage): { normales: number; faces: number } {
  const n = d.positions.length / 3;
  let ok = 0;
  for (let i = 0; i < n; i++) {
    const s = [0, 1, 2].reduce((x, k) => x + d.positions[i * 3 + k]! * d.normales[i * 3 + k]!, 0);
    if (s > 0) ok++;
  }
  let bon = 0;
  let total = 0;
  for (let i = 0; i < d.indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => {
      const j = d.indices[i + k]! * 3;
      return d.positions.slice(j, j + 3);
    }) as [number[], number[], number[]];
    const u = b.map((x, k) => x - a[k]!) as [number, number, number];
    const w = c.map((x, k) => x - a[k]!) as [number, number, number];
    const g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(...g) < 1e-9) continue;
    total++;
    // Main gauche : face avant quand le produit vectoriel s'oppose à la direction sortante.
    if (g.reduce((x, y, k) => x + y * (a[k]! + b[k]! + c[k]!), 0) < 0) bon++;
  }
  return { normales: ok / n, faces: bon / total };
}

describe('Modeleur : les pièces fermées sont tournées vers l’extérieur', () => {
  const formes: Record<string, (e: Etabli) => void> = {
    boule: (e) => e.boule('pierre', [0, 0, 0], 0.5),
    boite: (e) => e.boite('pierre', [0, 0, 0], [1, 1, 1], { lacet: 0.4, roulis: 0.3 }),
    bloc: (e) => e.m.bloc('pierre', v3(), v3(0.5, 0.4, 0.3)),
    tour: (e) => e.tour('pierre', [0, 0, 0], [[0.3, -0.4], [0.5, 0], [0.3, 0.4]]), // prettier-ignore
    tige: (e) => e.tige('pierre', [[0, -0.5, 0], [0, 0.5, 0]], 0.2), // prettier-ignore
  };
  for (const [nom, faire] of Object.entries(formes))
    it(nom, () => {
      const e = new Etabli(1);
      faire(e);
      const s = sens(e.m.parts.get('pierre')!);
      expect(s.faces).toBe(1);
      // Seul le pôle bas des nappes (normale dégénérée) peut faire exception.
      expect(s.normales).toBeGreaterThan(0.85);
    });
  it('le modèle vide n’a pas de partie', () => expect(new Modele().parts.size).toBe(0));
});
