import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { DIAPASON } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { profondeurVentre } from '../../src/monde/chant';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('diapason')!;
const o = f.chantants!;
const g = f.gouffre!;
const croute = f.croute!;
const DT = 1 / 60;
const dirs = Array.from({ length: 30 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 30;
  const r = Math.sqrt(1 - y * y);
  return { x: r * Math.cos(i * 2.399963), y, z: r * Math.sin(i * 2.399963) };
});
const sur = (x: number, z = 0, h = 0.6): Vec3 => scale(g.dir(x, z), 400 + g.h0 + h);
const abscisse = (p: Vec3): number => {
  const [a, b] = [g.dir(0, 0), g.dir(1, 0)];
  return (dot(p, normalize(sub(b, a))) * 400) / dot(p, a);
};

/** Court vers l'autre rive à partir de `depart_s`. */
function courir(depart_s: number, fin_s: number, x0 = -27): Joueur {
  const j = new Joueur(monde, 'diapason', sur(x0));
  for (let t = depart_s - 2; t < fin_s && !j.mort; t += DT) {
    const c = commandesJoueurNeutres();
    if (t >= depart_s && abscisse(j.etat.p) < 30) {
      const v = sub(sur(34), j.etat.p);
      const plat = sub(v, scale(j.haut, dot(v, j.haut)));
      if (length(plat) > 0.1) j.cap = normalize(plat);
      c.deplacement = { x: 0, y: 1 };
      c.courir = true;
    }
    j.pas(DT, t, c);
  }
  return j;
}

describe('Diapason : Orgues et fourches', () => {
  it('soixante tubes et douze fourches, posés sur le sol', () => {
    const [orgues, salle] = o.fixes.ouvrages;
    expect(orgues!.segments).toHaveLength(60);
    const pieds = salle!.segments.filter((s) => s.ra === 1.15);
    expect(pieds).toHaveLength(12);
    for (const s of [...orgues!.segments, ...pieds]) {
      const h = length(s.a) - 400 - f.hauteur!(normalize(s.a), 0);
      expect(h).toBeLessThan(-1);
      expect(h).toBeGreaterThan(-3);
    }
  });

  it('chaque figure a ses fourches', () => {
    for (let k = 0; k < DIAPASON.figures.length; k++)
      expect(o.lueurs.some((l) => l.figure === k && l.segments.length >= 4)).toBe(true);
  });

  it('la place reste libre au milieu', () => {
    for (const id of ['di1', 'di7']) {
      const q = monde.univers.lieux.find((l) => l.id === id)!.position!;
      const d = dirLatLon(q.lat, q.lon);
      expect(o.fixes.sdf(scale(d, 400 + f.hauteur!(d, 0) + 1))).toBeGreaterThan(5);
    }
  });
});

describe('Diapason : le Pont de prismes', () => {
  it('le gouffre est profond et la croûte n’y est jamais percée', () => {
    expect(f.hauteur!(g.dir(0, 0), 0)).toBeLessThan(g.h0 - 25);
    for (let x = -100; x <= 100; x += 2)
      for (let z = -100; z <= 100; z += 4) {
        const q = croute.faces(g.dir(x, z));
        expect(q.dehors - q.dedans).toBeGreaterThan(5);
      }
  });

  it('le champ ne ment pas près des parois : jamais de matière plus près qu’annoncé', () => {
    let faux = 0;
    for (let x = -36; x <= 36; x += 3)
      for (const z of [-80, -40, 0, 30, 70])
        for (let h = -34; h <= 6; h += 4) {
          const p = scale(g.dir(x, z), 400 + g.h0 + h);
          const s = f.sdf(p, 20);
          // Au ras du sol, le champ suit la pente locale : approché au pied des arêtes.
          if (s < 0.5) continue;
          for (const d of dirs) if (f.sdf(add(p, scale(d, s * 0.9)), 20) < -0.05) faux++;
        }
    expect(faux).toBe(0);
  });

  it('il ne porte que pendant le Chant de sa figure', () => {
    for (const [t, oui] of [
      [5, false],
      [50, false],
      [95, true],
      [101.9, true],
      [102.1, false],
      [185, false],
      [365, true],
    ] as const) {
      expect(o.porte(t)).toBe(oui);
      expect(f.sdf(sur(0), t) < 0.5).toBe(oui);
    }
  });

  it('les quais dépassent le ventre qui s’ouvre sous le gouffre', () => {
    const fig = DIAPASON.figures[1];
    expect(profondeurVentre(g.dir(0, 0), fig, 400)).toBeGreaterThan(0);
    for (const s of [-1, 1])
      expect(profondeurVentre(g.dir(s * (g.rive + 3), 0), fig, 400)).toBeLessThan(0);
    const j = new Joueur(monde, 'diapason', sur(-27));
    for (let t = 88; t < 104; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.mort).toBeNull();
    expect(length(j.etat.p) - 400 - g.h0).toBeGreaterThan(-0.4);
  });

  it('en courant dès le début du Chant, on arrive sur l’autre rive', () => {
    const j = courir(90.2, 102.5);
    expect(j.mort).toBeNull();
    expect(abscisse(j.etat.p)).toBeGreaterThan(24);
    expect(length(j.etat.p) - 400 - g.h0).toBeGreaterThan(-0.4);
  });

  it('on monte sur le quai depuis la rive, sans sauter', () => {
    const d = g.dir(-g.rive - 12, 0);
    const j = new Joueur(monde, 'diapason', scale(d, 400.05 + f.hauteur!(d, 0)));
    for (let t = 20; t < 30 && abscisse(j.etat.p) < -30; t += DT) {
      const v = sub(sur(0), j.etat.p);
      j.cap = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
      j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
    }
    expect(abscisse(j.etat.p)).toBeGreaterThan(-31);
    expect(length(j.etat.p) - 400 - g.h0).toBeGreaterThan(0.3);
  });

  it('hors du Chant, on tombe', () => {
    const j = courir(20, 30);
    expect(length(j.etat.p) - 400 - g.h0).toBeLessThan(-10);
  });
});
