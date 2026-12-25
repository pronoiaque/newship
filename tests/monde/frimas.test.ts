import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { FRIMAS } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { construireTuile } from '../../src/monde/forme/maillage';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { Monde } from '../../src/monde/monde';
import { RepereCombe } from '../../src/monde/village/repere';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('frimas')!;
const b = f.banquise!;
const R = f.rayon;
const DT = 1 / 60;
const dir = (id: string): Vec3 => {
  const p = monde.univers.lieux.find((l) => l.id === id)!.position!;
  return dirLatLon(p.lat, p.lon);
};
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
/** Écart de côté (m) entre deux points, ramenés au sol. */
const ecart = (p: Vec3, d: Vec3): number => length(sub(normalize(p), d)) * R;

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

describe('Frimas : les murs d’aurore', () => {
  it('chaque point voit un rideau toutes les 240 s, et le mur est sous le rideau', () => {
    for (let i = 0; i < 40; i++) {
      const d = dirs[i * 149 + 11]!;
      const passages: number[] = [];
      let avant = 0;
      for (let t = 0; t <= 1320; t += 0.5) {
        // Écart (rad) au plus proche des trois rideaux.
        const e = ((b.aurores.longitude(d) - b.aurores.rideau(t)) * FRIMAS.rideaux) / (2 * Math.PI);
        const k = e - Math.floor(e);
        if (t > 0 && avant < 0.5 && k > 0.5 && k > 0.9) {
          passages.push(t);
          expect(b.aurores.pouls(d, t)).toBeGreaterThan(0.95);
        }
        avant = k;
      }
      expect(passages.length).toBeGreaterThanOrEqual(5);
      for (let q = 1; q < passages.length; q++)
        expect(passages[q]! - passages[q - 1]!).toBeCloseTo(240, 0);
    }
  });

  it('la pente d’un mur ne dépasse jamais 60°', () => {
    let pire = 0;
    for (const d of dirs) {
      if (b.lit(d).mur <= 0) continue;
      const u = normalize(cross(d, Math.abs(d.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })); // prettier-ignore
      const v = cross(d, u);
      const au = b.aurores.longitude(d) * (FRIMAS.tour_s / (2 * Math.PI)) + FRIMAS.tour_s;
      for (const s of [10, 50, 100]) {
        const h = (a: Vec3): number => {
          const q = normalize(add(d, scale(a, 0.5 / R)));
          const l = b.lit(q);
          return l.h + l.mur * b.aurores.pouls(q, au + s);
        };
        const h0 = h({ x: 0, y: 0, z: 0 });
        pire = Math.max(pire, Math.atan(Math.hypot(h(u) - h0, h(v) - h0) / 0.5));
      }
    }
    expect((pire * 180) / Math.PI).toBeLessThan(60);
  });

  it('un mur qui se dresse porte le scaphandre, puis le repose', () => {
    // Un sommet de mur presque plat, loin des lieux.
    const d = dirs.find((q) => {
      const l = b.lit(q);
      return l.mur > 20 && !b.ouvrages.occupe(scale(q, R));
    })!;
    // On rejoint la crête : de proche en proche vers le plus haut.
    let c = d;
    for (let i = 0; i < 400; i++) {
      const u = normalize(cross(c, { x: 0, y: 1, z: 0 }));
      const v = cross(c, u);
      const pas = [u, scale(u, -1), v, scale(v, -1)].map((a) => normalize(add(c, scale(a, 0.2 / R)))); // prettier-ignore
      const mieux = pas.reduce((x, y) => (b.lit(y).mur > b.lit(x).mur ? y : x), c);
      if (mieux === c) break;
      c = mieux;
    }
    const mur = b.lit(c).mur;
    const au = (b.aurores.longitude(c) * FRIMAS.tour_s) / (2 * Math.PI) + FRIMAS.tour_s;
    const j = poser(c, au - 1);
    const sol = length(j.etat.p);
    let t = au - 1;
    let haut = 0;
    for (; t < au + 125; t += DT) {
      j.pas(DT, t + DT, commandesJoueurNeutres());
      if (t < au + 60) haut = Math.max(haut, length(j.etat.p) - sol);
      expect(j.mort).toBeNull();
    }
    expect(haut).toBeGreaterThan(mur - 2);
    expect(Math.abs(length(j.etat.p) - R - b.hauteur(normalize(j.etat.p), t))).toBeLessThan(0.6);
    expect(ecart(j.etat.p, c)).toBeLessThan(3);
    expect(j.blessure).toBe(0);
  });

  it('un passage reste ouvert entre les Aurores-fils et le Cimetière, à toute heure', () => {
    const [a, z] = [dir('fr2'), dir('fr8')];
    const rep = new RepereCombe(normalize(add(a, z)), R);
    const N = 260;
    const m = 2;
    const pos = (i: number, j: number): Vec3 => rep.dir((i - N / 2) * m, (j - N / 2) * m);
    const ds = Array.from({ length: N * N }, (_, q) => pos(q % N, Math.floor(q / N)));
    const lits = ds.map((d) => b.lit(d));
    const de = (d: Vec3): number => {
      const l = rep.local(d);
      return Math.round(l.z / m + N / 2) * N + Math.round(l.x / m + N / 2);
    };
    const but = de(z);
    for (let k = 0; k < 20; k++) {
      const t = 30 + k * 66;
      const h = lits.map((l, q) => l.h + l.mur * b.aurores.pouls(ds[q]!, t));
      const barre = lits.map(
        (l) => (l.faille > 0 && l.bord < l.faille + 0.4) || (l.fente > 0 && l.bord < l.fente + 0.4),
      );
      const vus = new Uint8Array(N * N);
      const file = [de(a)];
      vus[file[0]!] = 1;
      while (file.length && !vus[but]) {
        const q = file.pop()!;
        const [i, j] = [q % N, Math.floor(q / N)];
        for (const [x, y] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          // prettier-ignore
          if (i + x < 0 || i + x >= N || j + y < 0 || j + y >= N) continue;
          const r = q + x + y * N;
          if (vus[r] || barre[r] || Math.abs(h[r]! - h[q]!) / m > Math.tan((33 * Math.PI) / 180)) continue; // prettier-ignore
          vus[r] = 1;
          file.push(r);
        }
      }
      expect(vus[but], `à ${t} s`).toBe(1);
    }
  });
});
