import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { OURLET } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { AnneauOurlet, PLACES } from '../../src/monde/mondes/anneauOurlet';
import { eclairement } from '../../src/monde/ombres';
import { Rails } from '../../src/monde/rails';
import {
  type Vec3,
  add,
  distance,
  dot,
  length,
  normalize,
  scale,
  sub,
} from '../../src/physics/vec3';
import { buildBodyDefs } from '../../src/world/systemDef';

const u = universe as unknown as Universe;
const rails = new Rails(buildBodyDefs(u.corps), u.boucle.duree_s);
const R = 400;
const a = new AnneauOurlet(rails, R);
const vers = (id: string, t: number): Vec3 =>
  sub(rails.position(id, t), rails.position('ourlet', t));
const lieu = (id: string): Vec3 => {
  const p = u.lieux.find((l) => l.id === id)!.position!;
  return dirLatLon(p.lat, p.lon);
};

describe('Anneau d’Ourlet : le plan, Ganse et les places (A-26)', () => {
  it('les places des puits sont celles d’universe.json', () => {
    for (const [id, p] of Object.entries(PLACES))
      expect(distance(lieu(id), dirLatLon(p.lat, p.lon))).toBeLessThan(1e-9);
  });

  it('Ganse reste dans le plan de l’anneau et l’entraîne', () => {
    for (let t = 0; t < 1320; t += 41)
      expect(distance(normalize(vers('ganse', t)), a.dir(a.phase(t)))).toBeLessThan(1e-6);
  });

  it('le câble de Ganse ne touche jamais Maille', () => {
    const coque = rails.def('maille').rayon;
    for (let t = 0; t < 1320; t += 0.5) {
      const [g, m] = [a.dir(a.phase(t)), vers('maille', t)];
      const s = Math.max(OURLET.anneau.dehors_m, dot(m, g));
      expect(length(sub(m, scale(g, s)))).toBeGreaterThan(coque + 30);
    }
  });
});

describe('Anneau d’Ourlet : la chute des lests (A-29)', () => {
  it('un lest lâché 15 s avant l’heure, à la vitesse de l’anneau, tombe à moins de 5 m de son puits', () => {
    expect(a.lachers.map((l) => l.tImpact)).toEqual([390, 720, 1050]);
    for (const l of a.lachers) {
      expect(l.tImpact - l.tLacher).toBeCloseTo(15, 1);
      expect(distance(a.lest(l, l.tImpact - 0.001, R, R - 60), scale(l.dir, R))).toBeLessThan(5);
      // Accroché au milieu de son pan, ou presque.
      const x = (l.psi - AnneauOurlet.milieu(l.pan)) / (2 * Math.PI);
      expect(Math.abs(x - Math.round(x)) * 360).toBeLessThan(10);
    }
    expect(new Set(a.lachers.map((l) => l.pan)).size).toBe(3);
    expect(a.chute(OURLET.anneau.lest_m).impact).toBeCloseTo(76.5, 0);
  });

  it('du câble rompu au fond du puits, le lest ne saute jamais d’une image à l’autre', () => {
    for (const l of a.lachers) {
      let avant = a.lest(l, l.tLacher - 2, R, R - 60);
      for (let t = l.tLacher - 2; t < l.tImpact + 4; t += 1 / 60) {
        const p = a.lest(l, t, R, R - 60);
        expect(distance(p, avant)).toBeLessThan(3);
        avant = p;
      }
    }
  });
});

describe('Anneau d’Ourlet : l’ombre (A-28)', () => {
  it('le calcul rapide du shader suit l’ombre exacte', () => {
    let [g, somme, n, pire] = [5, 0, 0, 0];
    const r = (): number => (g = (g * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2500; i++) {
      const t = r() * 1320;
      const p = scale(normalize({ x: r() - 0.5, y: r() - 0.5, z: r() - 0.5 }), R);
      if (dot(p, a.etat(t).soleil) < 0.05 * R) continue;
      const c = rails.position('ourlet', t);
      const vrai = eclairement(add(c, p), rails.position('veilleuse', t), rails.rayon('veilleuse', t), [a.occulteur(c, t)]); // prettier-ignore
      const e = Math.abs(1 - a.ombre(p, t) - vrai);
      somme += e;
      pire = Math.max(pire, e);
      n++;
    }
    expect(n).toBeGreaterThan(800);
    expect(somme / n).toBeLessThan(0.02);
    expect(pire).toBeLessThan(0.3);
  });

  it('ou1, ou9 et ou12 restent à l’ombre, sauf pendant les taches de lumière', () => {
    for (const id of ['ou1', 'ou9', 'ou12']) {
      const p = scale(lieu(id), R);
      const taches: [number, number][] = [];
      // Après 21:00, l'étoile gonflée déborde de l'anneau de tous les côtés.
      for (let t = 0; t < 1260; t++) {
        if (a.ombre(p, t) > 0.5) continue;
        const d = taches.at(-1);
        if (d && d[1] === t - 1) d[1] = t;
        else taches.push([t, t]);
      }
      expect(taches.length, id).toBe(4);
      for (const [de, fin] of taches) {
        expect(de).toBeGreaterThan(375);
        expect(fin - de).toBeGreaterThan(24);
        expect(fin - de).toBeLessThan(40);
      }
    }
  });
});
