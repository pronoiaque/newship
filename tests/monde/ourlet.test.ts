import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { OURLET } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { Monde } from '../../src/monde/monde';
import { plisOurlet } from '../../src/monde/mondes/ourlet';
import { type Vec3, add, cross, distance, normalize, scale } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('ourlet')!;
const R = f.rayon;

/** Tirage reproductible de directions. */
function* directions(n: number): Generator<Vec3> {
  let g = 7;
  const r = (): number => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const [z, a] = [2 * r() - 1, 2 * Math.PI * r()];
    yield { x: Math.sqrt(1 - z * z) * Math.cos(a), y: z, z: Math.sqrt(1 - z * z) * Math.sin(a) };
  }
}
const base = (d: Vec3): [Vec3, Vec3] => {
  const u = normalize(cross(d, Math.abs(d.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }));
  return [u, cross(d, u)];
};
const vers = (d: Vec3, a: Vec3, m: number): Vec3 => normalize(add(d, scale(a, m / R)));

describe('Ourlet : l’étoffe plissée (A-27)', () => {
  it('des plis de dix mètres, ronds en crête et pincés au creux', () => {
    let [bas, haut, creux, crete] = [9, -9, 0, 0];
    let [n, m] = [0, 0];
    for (const d of directions(6000)) {
      const p = plisOurlet(d, R);
      bas = Math.min(bas, p.h);
      haut = Math.max(haut, p.h);
      // Courbure : la somme des secondes différences, à deux mètres.
      const [u, w] = base(d);
      const c = [u, w].reduce((s, a) => s + plisOurlet(vers(d, a, 2), R).crete + plisOurlet(vers(d, a, -2), R).crete - 2 * p.crete, 0); // prettier-ignore
      if (p.crete < 0.05) [creux, n] = [creux + c, n + 1];
      if (p.crete > 0.95) [crete, m] = [crete + c, m + 1];
    }
    expect(haut - bas).toBeGreaterThan(12);
    expect(haut - bas).toBeLessThan(20);
    expect(crete / m).toBeLessThan(0);
    // Le creux est quatre fois plus serré que la crête.
    expect(creux / n).toBeGreaterThan(4 * -(crete / m));
  });

  it('on y marche presque partout', () => {
    let [raides, falaises, n] = [0, 0, 0];
    for (const d of directions(4000)) {
      const [u, w] = base(d);
      const g = [u, w].map((a) => (f.hauteur!(vers(d, a, 0.3), 0) - f.hauteur!(vers(d, a, -0.3), 0)) / 0.6); // prettier-ignore
      const pente = Math.hypot(...g);
      n++;
      if (pente > Math.tan((35 * Math.PI) / 180)) raides++;
      if (pente > Math.tan((50 * Math.PI) / 180)) falaises++;
    }
    expect(raides / n).toBeLessThan(0.05);
    expect(falaises / n).toBeLessThan(0.002);
  });

  it('le champ ne promet jamais plus de vide qu’il n’y en a', () => {
    let pire = 0;
    for (const d of directions(250)) {
      const [u, w] = base(d);
      for (const alt of [0.5, 3, 12]) {
        const p = scale(d, R + f.hauteur!(d, 0) + alt);
        const s = f.sdf(p, 0);
        let vrai = Infinity;
        for (let i = -10; i <= 10; i++)
          for (let j = -10; j <= 10; j++) {
            const q = normalize(add(d, add(scale(u, (i * alt) / 10 / R), scale(w, (j * alt) / 10 / R)))); // prettier-ignore
            vrai = Math.min(vrai, distance(p, scale(q, R + f.hauteur!(q, 0))));
          }
        pire = Math.max(pire, s / vrai);
      }
    }
    expect(pire).toBeLessThan(1.06);
  });

  it('un marcheur traverse six plis sans rester coincé', () => {
    const d = dirLatLon(-30, 150);
    const j = new Joueur(monde, 'ourlet', scale(d, R + f.hauteur!(d, 100) + 0.3));
    const cap = normalize(cross({ x: 0.52, y: 0.78, z: -0.35 }, cross(d, { x: 0.52, y: 0.78, z: -0.35 }))); // prettier-ignore
    let parcouru = 0;
    for (let t = 100; t < 160; t += 1 / 60) {
      const avant = j.etat.p;
      const c = commandesJoueurNeutres();
      j.cap = t === 100 ? cap : j.cap;
      c.deplacement = { x: 0, y: 1 };
      j.pas(1 / 60, t, c);
      parcouru += distance(avant, j.etat.p);
      expect(f.sdf(j.etat.p, t)).toBeGreaterThan(-0.4);
    }
    expect(j.mort).toBeNull();
    expect(parcouru).toBeGreaterThan(200);
    expect(distance(j.etat.p, scale(d, R))).toBeGreaterThan(120);
  });

  it('OURLET : un pan sur douze, un filtre qui laisse deviner les plis', () => {
    expect(360 / OURLET.anneau.pan_deg).toBe(12);
    expect(f.etoffe!.clarte(scale(dirLatLon(29.1, 166.1), R), 300)).toBeCloseTo(OURLET.anneau.filtre, 1); // prettier-ignore
  });
});
