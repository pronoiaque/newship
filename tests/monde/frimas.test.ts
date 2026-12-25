import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { FRIMAS } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { construireTuile } from '../../src/monde/forme/maillage';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('frimas')!;
const b = f.banquise!;
const R = f.rayon;
const DT = 1 / 60;
const dirs = Array.from({ length: 6000 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 6000;
  const r = Math.sqrt(1 - y * y);
  return { x: r * Math.cos(i * 2.399963), y, z: r * Math.sin(i * 2.399963) };
});
const poser = (d: Vec3, t: number): Joueur => {
  const j = new Joueur(monde, 'frimas', scale(d, R + b.hauteur(d, t) + 0.02));
  j.auSol = true;
  return j;
};

describe('Frimas : la banquise', () => {
  it('plus d’océan : la glace est partout, et porte partout un scaphandre', () => {
    for (const d of dirs) {
      const h = b.hauteur(d, 0);
      expect(h).toBeGreaterThan(-FRIMAS.houle_m - 25);
      expect(h).toBeLessThan(FRIMAS.houle_m + FRIMAS.murMax_m + FRIMAS.crete_m);
    }
    for (let i = 0; i < 12; i++) {
      const d = dirs[i * 487 + 60]!;
      const l = b.lit(d);
      if (l.bord < 4 || l.mur > 0 || b.occupe(scale(d, R))) continue;
      const j = poser(d, 0);
      for (let t = DT; t < 3; t += DT) j.pas(DT, t, commandesJoueurNeutres());
      expect(j.mort).toBeNull();
      expect(j.auSol).toBe(true);
    }
  });

  it('des failles et des crêtes, mais surtout des plaques où marcher', () => {
    const lits = dirs.map((d) => b.lit(d));
    const part = (g: (l: (typeof lits)[0]) => boolean): number => lits.filter(g).length / 6000;
    expect(part((l) => l.bord < l.faille)).toBeGreaterThan(0.01);
    expect(part((l) => l.bord < l.faille)).toBeLessThan(0.06);
    expect(part((l) => l.mur > 2)).toBeGreaterThan(0.12);
    expect(part((l) => l.mur > 2)).toBeLessThan(0.35);
  });

  it('le champ ne surestime jamais la distance', () => {
    let pire = 0;
    for (let i = 0; i < 1500; i++) {
      const d = dirs[i * 4]!;
      const t = [0, 600, 1090, 1200][i % 4]!;
      const p = scale(d, R + b.hauteur(d, t) + 0.3 + (i % 17));
      const s = f.sdf(p, t);
      if (s <= 0.05) continue;
      for (let k = 0; k < 6; k++) {
        const u = dirs[(i * 7 + k * 997) % 6000]!;
        const vers = dot(u, d) > 0 ? scale(u, -1) : u;
        pire = Math.max(pire, -f.sdf(add(p, scale(vers, s * 0.999)), t) / s);
      }
    }
    expect(pire).toBeLessThan(0.12);
  });

  it('le sol dessiné ne dépasse pas le vrai de plus d’une semelle', () => {
    for (let q = 0; q < 6; q++) {
      const cle = { face: q, niveau: 5, ix: 7 + 3 * q, iy: 20 - 2 * q };
      const m = construireTuile(f, cle, 24, 0);
      for (let i = 0; i < m.positions.length; i += 3 * 7) {
        const p = add({ x: m.positions[i]!, y: m.positions[i + 1]!, z: m.positions[i + 2]! }, m.centre); // prettier-ignore
        expect(length(p) - R - b.sol(normalize(p), null)).toBeLessThan(0.3);
      }
    }
  });

  it('une faille se franchit d’un bond, et y tomber tue par le froid', () => {
    const d = dirs.find((q) => {
      const l = b.lit(q);
      return l.faille > 1.8 && l.bord < 0.15 && l.mur === 0;
    })!;
    expect(b.froid(scale(d, R + b.sol(d, 0) + 1), 0).part).toBe(1);
    const j = new Joueur(monde, 'frimas', scale(d, R + b.lit(d).h - 8));
    let t = 0;
    while (!j.mort && t < 40) j.pas(DT, (t += DT), commandesJoueurNeutres());
    expect(j.mort).not.toBeNull();
    expect(2 * FRIMAS.failleDemi_m).toBeLessThanOrEqual(4);
  });
});
