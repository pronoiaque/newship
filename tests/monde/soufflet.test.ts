import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { SOUFFLET } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import { Monde } from '../../src/monde/monde';
import { souffle, tempsDuSouffle } from '../../src/monde/respiration';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('soufflet')!;
const o = f.respirant!;
const { respiration } = o;
const R = f.rayon;
const lieu = new Map(poserLieux(monde.univers, monde).map((l) => [l.id, l.p]));
const [so1, so3, so5, so6] = ['so1', 'so3', 'so5', 'so6'].map((id) => lieu.get(id)!) as [Vec3, Vec3, Vec3, Vec3]; // prettier-ignore
const DT = 1 / 60;
const alt = (p: Vec3): number => length(p) - R;
/** Voie du Canyon des souffles, du haut vers le bas. */
const voie = f
  .creusements!.tranchees.filter((t) => t.nom === 'souffles-voie')
  .flatMap((t) => t.def.axe.map(([x, y, z]) => scale(t.repere.dir(x, z), R + y)))
  .reverse();
/** On y entre par le côté de la colline, à huit mètres de son bord. */
const entree = ((): Vec3 => {
  const p = voie[2]!;
  const lateral = normalize(cross(normalize(p), sub(p, voie[3]!)));
  const [a, b] = [8, -8].map((e) => add(p, scale(lateral, e))) as [Vec3, Vec3];
  return f.hauteur!(normalize(a), 0) > f.hauteur!(normalize(b), 0) ? a : b;
})();
const descente = [entree, ...voie.slice(2), so3];
const montee = [...voie.slice(2).reverse(), entree, so1];

/** Suit des points l'un après l'autre à partir de `t0` ; rend l'heure d'arrivée. */
function suivre(
  j: Joueur,
  points: readonly Vec3[],
  t0: number,
  courir = true,
  max = 100,
  pres = 1,
): number {
  let t = t0;
  for (const but of points)
    for (;;) {
      const v = sub(but, j.etat.p);
      const plat = sub(v, scale(j.haut, dot(v, j.haut)));
      if (length(plat) < pres) break;
      if (j.mort || t > t0 + max) return t;
      const c = commandesJoueurNeutres();
      j.cap = normalize(plat);
      c.deplacement = { x: 0, y: 1 };
      c.courir = courir;
      j.pas(DT, t, c);
      t += DT;
    }
  return t;
}
const attendre = (j: Joueur, t: number, fin: number): number => {
  for (; t < fin && !j.mort; t += DT) j.pas(DT, t, commandesJoueurNeutres());
  return t;
};

describe('Soufflet : la respiration', () => {
  it('quatre temps, deux longs, deux brefs ; continue, et sa pente aussi', () => {
    expect(SOUFFLET.temps_s.reduce((a, b) => a + b, 0)).toBe(240);
    expect([0, 85, 100, 120, 205, 239.9, 240].map((t) => +souffle(t).toFixed(4))).toEqual([0, 1, 1, 1, 0, 0, 0]); // prettier-ignore
    expect([10, 90, 130, 220].map((t) => tempsDuSouffle(t).rang)).toEqual([0, 1, 2, 3]);
    const h = 0.01;
    const pente = (t: number): number => (souffle(t + h) - souffle(t - h)) / (2 * h);
    for (let t = 0; t < 480; t += 0.05) {
      expect(Math.abs(souffle(t + 0.05) - souffle(t))).toBeLessThan(0.001);
      expect(Math.abs(pente(t + 0.05) - pente(t))).toBeLessThan(0.0001);
    }
  });

  it('une seule courbe : les événements, la nappe et le shader lisent la même', () => {
    for (let t = 0; t < 1320; t += 7) {
      expect(monde.ev.souffle(t)).toBe(souffle(t));
      const m = respiration.marees(t);
      expect(m.base).toBeCloseTo(22 - 130 * souffle(t), 9);
      const mu = dot(normalize(so3), m.soleil);
      expect(respiration.nappe(normalize(so3), t)).toBeCloseTo(m.base + m.a * mu + m.b * mu * mu);
    }
  });

  it.each([
    [0, 22, 183],
    [-40, 41, 164],
    [-60, 50, 155],
    [-80, 60, 145],
    [-105, 77, 128],
  ])('à %i m, à découvert de %i s à %i s (terminateur)', (y, debut, fin) => {
    let [a, b] = [Infinity, 0];
    for (let t = 0; t < 240; t += 0.1)
      if (respiration.marees(t).base < y) [a, b] = [Math.min(a, t), Math.max(b, t)];
    expect(Math.abs(a - debut)).toBeLessThan(2);
    expect(Math.abs(b - fin)).toBeLessThan(2);
  });

  it('bourrelet du côté du jour, creux du côté de la nuit, plus forts quand l’étoile a gonflé', () => {
    const ecart = (t: number, s: number): number =>
      respiration.nappe(scale(respiration.marees(t).soleil, s), t) - respiration.marees(t).base;
    expect(ecart(0, 1)).toBeCloseTo(8, 6);
    expect(ecart(0, -1)).toBeCloseTo(-6, 6);
    expect(ecart(1200, 1)).toBeCloseTo(20, 0);
    expect(ecart(1200, -1)).toBeCloseTo(-8, 0);
  });
});

describe('Soufflet : relief et lieux', () => {
  it('la nappe ne recouvre jamais so1, so5, so6 ni les refuges', () => {
    const refuges = o.fixes.ouvrages.filter((x) => x.nom.startsWith('refuge')).map((x) => x.centre);
    expect(refuges).toHaveLength(2);
    for (const p of [so1, so5, so6, ...refuges])
      for (let t = 0; t < 1320; t += 3)
        expect(respiration.nappe(normalize(p), t)).toBeLessThan(f.hauteur!(normalize(p), 0) - 5);
  });

  it('so3 se découvre pendant toute la boucle ; le fond de la Fosse écrasée, au dernier souffle', () => {
    const vide = (id: string, k: number): number =>
      respiration.profondeur(lieu.get(id)!, 240 * k + 102);
    for (let k = 0; k < 5; k++) expect(vide('so3', k)).toBeLessThan(-20);
    expect(vide('so12', 0)).toBeGreaterThan(0);
    expect(vide('so12', 5)).toBeLessThan(0);
  });

  it('trois gorges de 115 m, un palier tous les vingt mètres', () => {
    expect(f.creusements!.tranchees.filter((t) => t.nom.endsWith('-voie'))).toHaveLength(3);
    expect(alt(so3)).toBeCloseTo(-80, 0);
    expect(alt(lieu.get('so12')!)).toBeCloseTo(-108, 0);
    expect(alt(so1) - -108).toBeGreaterThan(115);
  });

  it('le champ ne surestime jamais la distance dans les gorges', () => {
    let g = 7;
    const r = (): number => (g = (g * 16807) % 2147483647) / 2147483647;
    let pire = 0;
    for (const p of voie.filter((_, i) => i % 6 === 0))
      for (let i = 0; i < 12; i++) {
        const q = add(p, { x: (r() - 0.5) * 60, y: (r() - 0.5) * 60, z: (r() - 0.5) * 60 });
        const d = f.sdf(q, 0);
        if (d < 0.05) continue;
        for (let k = 0; k < 8; k++) {
          const v = normalize({ x: r() - 0.5, y: r() - 0.5, z: r() - 0.5 });
          pire = Math.max(pire, -f.sdf(add(q, scale(v, d * 0.98)), 0));
        }
      }
    expect(pire).toBeLessThan(0.5);
  });

  it('sept abris qui tournent le dos à la Valve du nord', () => {
    const abris = o.fixes.ouvrages.find((x) => x.nom === 'abris-de-pierre')!;
    const n = normalize(so5);
    const v = sub(so6, scale(n, dot(so6, n)));
    const vent = normalize(v);
    const cote = cross(n, vent);
    let ouverts = 0;
    for (let i = 0; i < 7; i++) {
      const a = ((i + 0.5) / 7) * 2 * Math.PI;
      const c = add(so5, add(scale(vent, 13 * Math.cos(a)), scale(cote, 13 * Math.sin(a))));
      const mur = (s: number): number =>
        Math.min(...abris.segments.map((g) => length(sub(g.a, add(c, scale(vent, 2.6 * s))))));
      if (mur(1) < 1.1 && mur(-1) > 1.2) ouverts++;
    }
    expect(ouverts).toBe(7);
  });
});

describe('Soufflet : la pression', () => {
  const fond = scale(normalize(lieu.get('so12')!), R - 107.8);

  it('dix secondes sous la nappe sont mortelles', () => {
    const j = new Joueur(monde, 'soufflet', fond);
    const t = attendre(j, 210, 240);
    expect(j.mort).toBe('pression');
    expect(t - 210).toBeCloseTo(10, 1);
  });

  it('neuf secondes, puis l’air libre : la combinaison se desserre', () => {
    const j = new Joueur(monde, 'soufflet', fond);
    attendre(j, 210, 219);
    expect(j.mort).toBeNull();
    expect(j.pression).toBeCloseTo(0.9, 1);
    j.poserSur('soufflet', so1);
    attendre(j, 90, 105);
    expect(j.pression).toBe(0);
  });

  it('dans la Nasse, rien', () => {
    const j = new Joueur(monde, 'soufflet', fond);
    j.abri = true;
    attendre(j, 210, 235);
    expect([j.mort, j.pression]).toEqual([null, 0]);
  });
});

describe('Soufflet : descendre derrière la brume', () => {
  /** De so1 à la porte à −80 m et retour, départ à `t0` ; rend les heures et le joueur. */
  const allerRetour = (t0: number, courir = true) => {
    const j = new Joueur(monde, 'soufflet', add(so1, scale(normalize(so1), 0.2)));
    attendre(j, t0 - 1, t0);
    const bas = suivre(j, descente, t0, courir);
    const aLaPorte = length(sub(j.etat.p, so3)) < 2;
    const profond = alt(j.etat.p);
    const haut = suivre(j, montee, bas, courir);
    return { j, bas, haut, aLaPorte, profond, rentre: length(sub(j.etat.p, so1)) < 2 };
  };

  it.each([
    [276, true],
    [820, true],
    [1230, true],
    [500, false],
  ])('un cycle suffit (départ à %i s, course : %s)', (t0, courir) => {
    const r = allerRetour(t0, courir);
    expect(r.j.mort).toBeNull();
    expect(r.aLaPorte).toBe(true);
    expect(r.profond).toBeCloseTo(-80, 0);
    expect(r.rentre).toBe(true);
    expect(r.haut - t0).toBeLessThan(courir ? 90 : 145);
  });

  it('parti au milieu du cycle (deux minutes), on ne revient pas', () => {
    const r = allerRetour(240 + 120);
    expect(r.j.mort).toBe('pression');
    expect(r.rentre).toBe(false);
  });
});

describe('Soufflet : la plaine et la Valve', () => {
  const sommet = (p: Vec3): Vec3 => scale(normalize(p), R + f.hauteur!(normalize(p), 0));
  /** Court de so5 à so6, en passant par des points, chacun quitté au plus tôt à l'heure dite. */
  const traverser = (etapes: readonly [Vec3, number][]) => {
    const j = new Joueur(monde, 'soufflet', add(so5, scale(normalize(so5), 0.2)));
    let t = etapes[0]![1];
    for (const [but, depart] of etapes) {
      t = attendre(j, t, depart);
      t = suivre(j, [sommet(but)], t, true, 200, 4);
      expect(j.mort).toBeNull();
      expect(length(sub(j.etat.p, sommet(but)))).toBeLessThan(6);
    }
    return { t, j };
  };

  it('de so5 à so6 d’une seule respiration, au galop', () => {
    expect(traverser([[so6, 257]]).t).toBeLessThan(240 + 170);
  });

  it('ou en deux, avec une nuit de brume sur un refuge, sans manquer d’air', () => {
    const [r0, r1] = o.fixes.ouvrages.filter((x) => x.nom.startsWith('refuge')).map((x) => x.centre); // prettier-ignore
    const { t, j } = traverser([[r0!, 257], [r1!, 257], [so6, 497]]); // prettier-ignore
    expect(t).toBeLessThan(560);
    expect(j.o2).toBeGreaterThan(30);
  });

  it('l’iris est un mur quand le poumon est plein, un passage quand il est vide', () => {
    const v = o.valve;
    const dehors = add(v.centre, scale(v.avant, 6));
    const derriere = add(v.centre, scale(v.avant, -7));
    const passer = (t: number): number => {
      const j = new Joueur(monde, 'soufflet', scale(normalize(dehors), R + 34.3));
      suivre(j, [derriere], t, true, 8);
      expect(j.mort).toBeNull();
      return dot(sub(j.etat.p, v.centre), v.avant);
    };
    expect(passer(220)).toBeGreaterThan(0);
    expect(passer(95)).toBeLessThan(-5);
  });
});
