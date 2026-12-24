import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { VILLAGE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { galets } from '../../src/monde/village/galets';
import { SurfaceEau } from '../../src/monde/village/surfaceEau';
import { type Vec3, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const v = monde.formes.village!;
const f = monde.formes.get('osier')!;
const sol = (d: Parameters<NonNullable<typeof f.hauteur>>[0]): number => f.hauteur!(d, 0);
const c = v.combe;
const eau = new SurfaceEau(v, sol);
/** Direction à `s` mètres de l'axe, à l'abscisse `u`. */
const travers = (u: number, s: number): ReturnType<typeof v.repere.dir> => {
  const [x, z] = c.pointRiviere(u);
  const [a, b] = c.pointRiviere(u + 0.5);
  const [p, q] = c.pointRiviere(u - 0.5);
  const l = Math.hypot(a - p, b - q);
  return v.repere.dir(x - ((b - q) / l) * s, z + ((a - p) / l) * s);
};

describe('La rivière de Claie', () => {
  it('l’eau tient entre deux berges, d’un bout à l’autre', () => {
    let n = 0;
    for (let u = 2; u < c.longueurRiviere - 2; u += 0.25)
      for (const s of [-eau.bord, eau.bord]) {
        const [x, z] = eau.point(u, s);
        // Dans un virage serré, ce coin du ruban est déjà sur le tronçon voisin : il ne se voit pas.
        if (eau.deborde(x, z, s)) continue;
        n++;
        expect(sol(v.repere.dir(x, z)), `u = ${u}, s = ${s}`).toBeGreaterThan(eau.niveau(u, s));
      }
    expect(n).toBeGreaterThan(1200);
  });

  it('elle reste presque plate d’une rive à l’autre, sans dos d’âne ni marche', () => {
    let penche = 0;
    for (let u = 0; u < c.longueurRiviere - 0.5; u += 0.5)
      for (let s = -5; s <= 5; s += 0.5) {
        const h = eau.niveau(u, s);
        expect(h).toBeLessThanOrEqual(c.niveauEau(u) + 1e-9);
        expect(Math.abs(eau.niveau(u, s + 0.5) - h)).toBeLessThan(0.5);
        penche = Math.max(penche, c.niveauEau(u) - h);
      }
    expect(penche).toBeLessThan(0.5);
  });

  it('elle descend toujours, et garde un vrai fond', () => {
    for (let u = 4; u < c.longueurRiviere - 3; u += 1) {
      expect(c.niveauEau(u + 1)).toBeLessThanOrEqual(c.niveauEau(u) + 1e-9);
      expect(c.niveauEau(u) - sol(travers(u, 0))).toBeGreaterThan(0.6);
    }
  });

  it('les galets reposent sur le lit : ni flottants, ni perdus dans l’herbe', () => {
    const g = galets(v, eau, sol, 600);
    expect(g).toHaveLength(600);
    expect(g).toEqual(galets(v, eau, sol, 600));
    for (const x of g) {
      const h = length(x.p) - v.rayon - sol(x.haut);
      expect(h).toBeGreaterThan(0);
      expect(h).toBeLessThan(x.taille[2]);
      expect(x.taille[0]).toBeLessThanOrEqual(VILLAGE.galets.gros_m);
    }
    expect(g.filter((x) => x.mouille).length).toBeGreaterThan(100);
    expect(g.filter((x) => !x.mouille).length).toBeGreaterThan(50);
  });
});

describe('L’eau qui coule en rond', () => {
  /** Marche le long de la rivière, de `u0` vers `vise`, jusqu'à franchir un anneau. */
  const marcher = (u0: number, vise: number): Joueur => {
    const d = travers(u0, 0);
    const j = new Joueur(monde, 'osier', scale(d, v.rayon + sol(d) + 0.05));
    for (let t = 100; t < 115 && !j.anneauFranchi && !j.mort; t += 1 / 60) {
      const l = v.repere.local(normalize(j.etat.p));
      const u = c.surRiviere(l.x, l.z).u;
      const but = travers(u + Math.sign(vise - u0) * 2, 0);
      const vers = sub(scale(but, length(j.etat.p)), j.etat.p);
      j.cap = normalize(sub(vers, scale(j.haut, dot(vers, j.haut))));
      j.pas(1 / 60, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
    }
    return j;
  };
  const abscisse = (p: Vec3): number => {
    const l = v.repere.local(normalize(p));
    return c.surRiviere(l.x, l.z).u;
  };
  const [aval, amont] = f.anneauxEau!.anneaux;

  it('en suivant le courant, on ressort en amont, dans le sens de l’eau', () => {
    const j = marcher(aval.u - 8, aval.u + 5);
    expect(j.anneauFranchi).toBe(true);
    expect(j.mort).toBeNull();
    expect(Math.abs(abscisse(j.etat.p) - amont.u)).toBeLessThan(1.5);
    expect(dot(j.cap, amont.aval)).toBeGreaterThan(0.8);
    expect(dot(j.haut, amont.haut)).toBeGreaterThan(0.95);
    // Et l'on tient debout de l'autre côté.
    j.anneauFranchi = false;
    for (let t = 120; t < 123; t += 1 / 60) j.pas(1 / 60, t, commandesJoueurNeutres());
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
    expect(j.auSol).toBe(true);
    expect(j.anneauFranchi).toBe(false);
  });

  it('en la remontant, on ressort en aval', () => {
    const j = marcher(amont.u + 8, amont.u - 5);
    expect(j.anneauFranchi).toBe(true);
    expect(Math.abs(abscisse(j.etat.p) - aval.u)).toBeLessThan(1.5);
    expect(dot(j.cap, aval.aval)).toBeLessThan(-0.8);
  });

  it('à côté de l’anneau, rien ne se passe', () => {
    const an = f.anneauxEau!;
    const p = (s: number, z: number): Vec3 => {
      const q = scale(aval.cote, s);
      const r = scale(aval.aval, z);
      return { x: aval.c.x + q.x + r.x, y: aval.c.y + q.y + r.y, z: aval.c.z + q.z + r.z };
    };
    expect(an.franchir(p(0, -0.1), p(0, 0.1))).not.toBeNull();
    expect(an.franchir(p(3.2, -0.1), p(3.2, 0.1))).toBeNull();
    expect(an.franchir(p(0, 0.1), p(0, -0.1))).toBeNull();
  });
});
