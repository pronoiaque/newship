import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { dirLatLon } from '../../src/monde/forme/formes';
import {
  celluleDe,
  cellulesAutour,
  centreCellule,
  plantesCellule,
} from '../../src/monde/vegetation';
import { dot, length, normalize } from '../../src/physics/vec3';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const osier = monde.formes.get('osier')!;
const os12 = u.lieux.find((l) => l.id === 'os12')!;
const dir = dirLatLon(os12.position!.lat, os12.position!.lon);

describe('végétation (EVO-06 S1)', () => {
  it('celluleDe retrouve la cellule dont on donne le centre', () => {
    for (let f = 0; f < 6; f++) {
      for (const [i, j] of [
        [0, 0],
        [3, 17],
        [20, 40],
      ] as const) {
        const c = { face: f, i, j };
        expect(celluleDe(centreCellule(c, osier.rayon), osier.rayon)).toEqual(c);
      }
    }
  });

  it('les cellules autour couvrent la position du joueur, sans doublon', () => {
    const cs = cellulesAutour(dir, osier.rayon, 70);
    const ici = celluleDe(dir, osier.rayon);
    expect(cs.some((c) => c.face === ici.face && c.i === ici.i && c.j === ici.j)).toBe(true);
    expect(new Set(cs.map((c) => `${c.face}/${c.i}/${c.j}`)).size).toBe(cs.length);
    // Disque de 70 m : de l'ordre de π·78² / 8² ≈ 300 cellules.
    expect(cs.length).toBeGreaterThan(150);
    expect(cs.length).toBeLessThan(600);
  });

  it('un coin du cube est couvert par trois faces', () => {
    const coin = normalize({ x: 1, y: 1, z: 1 });
    const faces = new Set(cellulesAutour(coin, osier.rayon, 30).map((c) => c.face));
    expect(faces.size).toBe(3);
  });

  it('le placement est déterministe et posé sur le sol', () => {
    const c = celluleDe(dir, osier.rayon);
    const a = plantesCellule(osier, c, 1, 0);
    const b = plantesCellule(osier, c, 1, 0);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
    for (const p of a.slice(0, 20)) {
      const d = normalize(p.p);
      const sol = osier.rayon + osier.hauteur!(d, 0);
      expect(Math.abs(length(p.p) - sol)).toBeLessThan(1e-6);
      expect(dot(p.n, d)).toBeGreaterThan(0.8);
    }
  });

  it('la densité réduit le nombre de plantes ; zéro les supprime', () => {
    const c = celluleDe(dir, osier.rayon);
    const plein = plantesCellule(osier, c, 1, 0).length;
    const quart = plantesCellule(osier, c, 0.25, 0).length;
    expect(quart).toBeLessThan(plein);
    expect(plantesCellule(osier, c, 0, 0)).toEqual([]);
  });

  it('les zones exclues restent nues', () => {
    const c = celluleDe(dir, osier.rayon);
    expect(plantesCellule(osier, c, 1, 0, () => true)).toEqual([]);
  });
});
