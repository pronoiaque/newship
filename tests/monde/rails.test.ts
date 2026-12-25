import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { NAVETTE } from '../../src/config/valeurs';
import { qRot } from '../../src/physics/quat';
import { add, distance, length, normalize, sub } from '../../src/physics/vec3';

/**
 * Tests « lore » (EVO-04 §5) : les rails tiennent les rendez-vous de universe.json à ±2 s,
 * et la boucle est identique d'un tour à l'autre (rails analytiques).
 */
const u = universe as unknown as Universe;
const monde = new Monde(u);
const { rails, ev } = monde;
const D = u.boucle.duree_s;

/** Instant (pas de 0,5 s) qui minimise f sur [a, b]. */
function argmin(f: (t: number) => number, a: number, b: number, pas = 0.5): number {
  let best = a;
  let v = Infinity;
  for (let t = a; t <= b; t += pas) {
    const x = f(t);
    if (x < v) {
      v = x;
      best = t;
    }
  }
  return best;
}

/** Intervalles où le prédicat est vrai, au pas de 0,5 s. */
function fenetres(p: (t: number) => boolean, a = 0, b = D): [number, number][] {
  const out: [number, number][] = [];
  let debut: number | null = null;
  for (let t = a; t <= b; t += 0.5) {
    if (p(t) && debut === null) debut = t;
    if (!p(t) && debut !== null) {
      out.push([debut, t]);
      debut = null;
    }
  }
  if (debut !== null) out.push([debut, b]);
  return out;
}

describe('rails analytiques', () => {
  it('les 30 corps ont une position finie sur toute la boucle', () => {
    for (const id of rails.ids)
      for (let t = 0; t < D; t += 37) {
        const p = rails.position(id, t);
        expect(Number.isFinite(p.x + p.y + p.z), `${id} à ${t}`).toBe(true);
      }
  });

  it('déterminisme : la même position à chaque boucle', () => {
    const a = rails.position('osier', 777);
    const b = new Monde(u).rails.position('osier', 777);
    expect(distance(a, b)).toBe(0);
  });

  it('Errante au périhélie à 600 s, 1 km au-dessus de l’étoile', () => {
    const t = argmin((x) => length(rails.position('errante', x)), 400, 800);
    expect(Math.abs(t - 600)).toBeLessThanOrEqual(2);
    const alt = length(rails.position('errante', 600)) - rails.rayon('veilleuse', 600);
    expect(alt).toBeGreaterThan(700);
    expect(alt).toBeLessThan(1300);
  });

  it('Navette au plus près de Diapason à 300 s et de Soufflet à 960 s', () => {
    const tD = argmin(
      (x) => distance(rails.position('navette', x), rails.position('diapason', x)),
      100,
      600,
    );
    const tS = argmin(
      (x) => distance(rails.position('navette', x), rails.position('soufflet', x)),
      700,
      1200,
    );
    expect(Math.abs(tD - 300)).toBeLessThanOrEqual(2);
    expect(Math.abs(tS - 960)).toBeLessThanOrEqual(2);
  });

  it('la Navette accoste sans jamais entamer le sol de Diapason ni de Soufflet', () => {
    for (const corps of ['diapason', 'soufflet']) {
      const f = monde.formes.get(corps)!;
      let garde = Infinity;
      for (let t = 0; t < D; t += 1) {
        const [c, p, q] = [rails.position(corps, t), rails.position('navette', t), rails.rotation('navette', t)]; // prettier-ignore
        if (distance(c, p) > f.rayon + 250) continue;
        for (let z = -105; z <= 105; z += 15) {
          const ventre = -NAVETTE.coque.y * Math.sqrt(1 - (z / NAVETTE.coque.z) ** 2);
          const w = sub(add(p, qRot(q, { x: 0, y: ventre, z })), c);
          garde = Math.min(garde, length(w) - f.rayon - f.hauteur!(normalize(w), t));
        }
      }
      expect(garde, corps).toBeGreaterThan(1);
      expect(garde, corps).toBeLessThan(30);
    }
  });

  it('sa route est douce : ni saut, ni à-coup', () => {
    const v = (t: number, c: string): number => distance(sub(rails.position('navette', t + 0.5), rails.position(c, t + 0.5)), sub(rails.position('navette', t - 0.5), rails.position(c, t - 0.5))); // prettier-ignore
    for (const [c, a, b] of [
      ['diapason', 185, 475],
      ['soufflet', 812, 1258],
    ] as const)
      // prettier-ignore
      for (let t = a; t < b; t += 1) expect(v(t, c), `${c} à ${t}`).toBeLessThan(110);
  });

  it('Maille : une éclipse toutes les 300 s, d’environ 40 s', () => {
    const f = fenetres((t) => ev.mailleEclipsee(t));
    expect(f.length).toBeGreaterThanOrEqual(4);
    for (const [a, b] of f.filter(([a, b]) => a > 0 && b < D))
      expect(Math.abs(b - a - 40)).toBeLessThanOrEqual(4);
    const centres = f.filter(([a, b]) => a > 0 && b < D).map(([a, b]) => (a + b) / 2);
    for (let i = 1; i < centres.length; i++)
      expect(Math.abs(centres[i]! - centres[i - 1]! - 300)).toBeLessThanOrEqual(2);
  });

  it('Grésil n’est éclairée qu’entre 600 et 720 s', () => {
    const f = fenetres((t) => ev.gresilEclaire(t));
    expect(f.length).toBe(1);
    expect(Math.abs(f[0]![0] - 600)).toBeLessThanOrEqual(2);
    expect(Math.abs(f[0]![1] - 720)).toBeLessThanOrEqual(2);
  });

  it('Cendre est avalée à 900 s (sous la surface de l’étoile)', () => {
    const r899 = length(rails.position('cendre', 880)) - rails.rayon('veilleuse', 880);
    expect(r899).toBeGreaterThan(0);
    expect(rails.visible('cendre', 899)).toBe(true);
    expect(rails.visible('cendre', 901)).toBe(false);
    const r = length(rails.position('cendre', 899.5));
    expect(r).toBeLessThan(rails.rayon('veilleuse', 899.5) + 200);
  });

  it('la Veilleuse gonfle : +8 % à 1020 s, +40 % à 1200 s', () => {
    const R0 = rails.rayon('veilleuse', 0);
    expect(rails.rayon('veilleuse', 1020) / R0).toBeCloseTo(1.08, 3);
    expect(rails.rayon('veilleuse', 1200) / R0).toBeCloseTo(1.4, 3);
  });

  it('aucun corps ne plonge dans l’étoile (hors Cendre et Errante)', () => {
    for (const id of rails.ids) {
      if (['veilleuse', 'cendre', 'errante'].includes(id)) continue;
      for (let t = 0; t < D; t += 5) {
        const r = length(rails.position(id, t));
        expect(r, `${id} à ${t}`).toBeGreaterThan(rails.rayon('veilleuse', t) + 300);
      }
    }
  });

  it('Graine au périastre à 1215 s, au milieu du cocon ouvert', () => {
    const t = argmin((x) => length(rails.position('graine', x)), 1000, 1319);
    expect(Math.abs(t - 1215)).toBeLessThanOrEqual(2);
    expect(ev.coconOuvert(1215)).toBe(true);
    expect(ev.coconOuvert(1100)).toBe(false);
  });

  it('Balise alignée sur la Graine à 1230 s', () => {
    const g = rails.position('graine', 1230);
    const b = rails.position('balise', 1230);
    const c = (g.x * b.x + g.y * b.y + g.z * b.z) / (length(g) * length(b));
    const ang = Math.acos(Math.min(1, c));
    expect(ang).toBeLessThan(0.01);
  });

  it('Dévidoir et Rouet restent co-orbitaux à 1500 m', () => {
    for (const t of [0, 400, 840, 1300]) {
      const d = distance(rails.position('devidoir', t), rails.position('rouet', t));
      expect(Math.abs(d - 1500)).toBeLessThan(60);
    }
    expect(ev.filDevidoir(840)).toBe(1);
    expect(ev.filDevidoir(420)).toBeCloseTo(0.5, 5);
  });

  it('les lunes orbitent en 4 à 7 minutes', () => {
    for (const d of monde.defs) {
      if (d.rail.type !== 'lune') continue;
      const T = rails.periodeCercle(d.parents[0]!, d.rail.aR * rails.def(d.parents[0]!).rayon);
      expect(T, d.id).toBeGreaterThanOrEqual(180);
      expect(T, d.id).toBeLessThanOrEqual(450);
    }
  });

  it('la Bulle reste dans l’atmosphère de Soufflet', () => {
    const R = rails.def('soufflet').rayon;
    for (let t = 0; t < D; t += 7) {
      const h = distance(rails.position('bulle', t), rails.position('soufflet', t));
      expect(h).toBeGreaterThan(R * 1.15);
      expect(h).toBeLessThan(R * 1.6);
    }
  });

  it('les rendez-vous sont triés et dans la boucle', () => {
    const rv = ev.rendezVous();
    expect(rv.length).toBeGreaterThan(15);
    for (let i = 1; i < rv.length; i++) expect(rv[i]!.t).toBeGreaterThanOrEqual(rv[i - 1]!.t);
    expect(rv.at(-1)!.t).toBe(D);
  });

  it('le Chant dure 12 s toutes les 90 s et double la gravité d’Harmonique', () => {
    expect(ev.chant(5)).toBe(true);
    expect(ev.chant(13)).toBe(false);
    expect(ev.chant(95)).toBe(true);
    expect(ev.facteurHarmonique(5)).toBe(2);
    expect(ev.facteurHarmonique(50)).toBe(0.5);
  });

  it('vitesse du repère cohérente avec la dérivée des positions', () => {
    const v = rails.vitesse('osier', 100);
    const d = sub(rails.position('osier', 101), rails.position('osier', 99));
    expect(distance(v, { x: d.x / 2, y: d.y / 2, z: d.z / 2 })).toBeLessThan(0.05);
  });
});
