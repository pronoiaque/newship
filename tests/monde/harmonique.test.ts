import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { HARMONIQUE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  sub,
  v3,
} from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('harmonique')!;
const h = f.harmonique!;
const R = f.rayon;
const DT = 1 / 60;
const plat = h.ha3;
const auSol = (d: Vec3): Vec3 => scale(d, R + f.hauteur!(d, 0));

/** Un saut du vrai joueur : hauteur atteinte et durée. */
function sauter(t0: number): { haut: number; duree: number } {
  const j = new Joueur(monde, 'harmonique', auSol(plat));
  j.auSol = true;
  let haut = 0;
  let t = t0;
  j.pas(DT, t, { ...commandesJoueurNeutres(), sauter: true });
  for (; t < t0 + 20; t += DT) {
    j.pas(DT, t, commandesJoueurNeutres());
    haut = Math.max(haut, length(j.etat.p) - length(auSol(plat)));
    if (j.auSol && t > t0 + 0.3) break;
  }
  return { haut, duree: t - t0 };
}

describe('Harmonique : le pouls', () => {
  it('le même saut va quatre fois plus haut au repos que pendant le Chant', () => {
    const [chant, repos] = [sauter(91), sauter(140)];
    expect(repos.haut / chant.haut).toBeGreaterThan(3.2);
    expect(repos.duree / chant.duree).toBeGreaterThan(3);
    expect(repos.haut).toBeGreaterThan(4);
  });

  it('la poussière flotte, puis tout retombe d’un bloc au début du Chant', () => {
    const y0 = [1, 3, 6, 9];
    for (const y of y0) {
      expect(h.hauteur(y, 89.9)).toBeCloseTo(y, 1);
      expect(h.hauteur(y, 60)).toBeGreaterThan(y - 0.3);
      expect(h.hauteur(y, 92)).toBe(0);
      expect(h.hauteur(y, 101)).toBe(0);
      expect(h.hauteur(y, 103)).toBeLessThan(0.1);
    }
    // Continue d'une image à l'autre : aucun grain ne saute.
    for (let t = 0; t < 180; t += DT)
      expect(Math.abs(h.hauteur(9, t + DT, 2) - h.hauteur(9, t, 2))).toBeLessThan(0.25);
  });

  it('le vrai joueur, en l’air quand le Chant part, tombe avec elle', () => {
    const j = new Joueur(monde, 'harmonique', add(auSol(plat), scale(plat, 6)));
    let ecart = 0;
    for (let t = 90; t < 91.1; t += DT) {
      j.pas(DT, t, commandesJoueurNeutres());
      const y = length(j.etat.p) - length(auSol(plat));
      ecart = Math.max(ecart, Math.abs(y - h.hauteur(6, t + DT)));
    }
    expect(ecart).toBeLessThan(0.5);
  });

  it('les grains sont posés sur le vrai sol, jamais dans un ouvrage', () => {
    let n = 0;
    for (let face = 0; face < 6; face++)
      for (const g of h.grains({ face, i: 4, j: 5 })) {
        n++;
        expect(g.sol - R - f.hauteur!(g.d, 0)).toBeCloseTo(0.03, 5);
        expect(f.structures!.sdf(scale(g.d, g.sol))).toBeGreaterThan(1.4);
      }
    expect(n).toBeGreaterThan(100);
  });
});

describe('Harmonique : ses lieux', () => {
  it('Écho inversé (ha3) : la dalle s’allume avant que le vrai joueur ne la touche', () => {
    const but = h.dalles[1]!;
    const n = normalize(but.p);
    const u = normalize(sub(but.p, scale(plat, dot(but.p, plat))));
    const j = new Joueur(monde, 'harmonique', auSol(normalize(sub(n, scale(u, 14 / R)))));
    j.auSol = true;
    let [allumee, touchee] = [0, 0];
    for (let t = 30; t < 40 && !touchee; t += DT) {
      const v = sub(but.p, j.etat.p);
      j.cap = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
      j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
      const pied = scale(normalize(j.etat.p), length(but.p));
      if (!allumee && h.echo(but, t, pied, j.etat.v) > 0.5) allumee = t;
      if (length(sub(pied, but.p)) < HARMONIQUE.echo.dalle_m) touchee = t;
    }
    expect(allumee).toBeGreaterThan(0);
    expect(touchee - allumee).toBeGreaterThan(0.4);
  });

  it('avant le Chant, les ronds se referment vers le centre', () => {
    const p = scale(plat, R + 60);
    const front = (t: number): number => {
      const k = h.dalles.map((d) => ({ s: d.s, e: h.echo(d, t, p, v3()) }));
      return k.reduce((a, b) => (b.e > a.e ? b : a)).s;
    };
    expect(front(81.1)).toBeGreaterThan(front(82.4));
    expect(front(82.4)).toBeGreaterThan(front(83.8));
    expect(h.dalles.every((d) => h.echo(d, 50, p, v3()) === 0)).toBe(true);
  });

  it('Diapason géant (ha4) : 60 m, et l’on bute dessus', () => {
    const o = f.structures!.ouvrages.find((x) => x.nom === 'diapason-geant')!;
    const hauts = o.segments.map((s) => length(s.b) - length(auSol(normalize(o.segments[0]!.b))));
    expect(Math.max(...hauts)).toBeGreaterThan(58);
    const axe = normalize(o.segments[0]!.b);
    const cote = normalize(cross(axe, v3(1, 0.2, 0.3)));
    const j = new Joueur(monde, 'harmonique', auSol(normalize(add(axe, scale(cote, 12 / R)))));
    let pres = Infinity;
    for (let t = 30; t < 36; t += DT) {
      const v = sub(scale(axe, R), j.etat.p);
      j.cap = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
      j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
      pres = Math.min(pres, f.sdf(add(j.etat.p, scale(j.haut, 0.6)), t));
    }
    expect(j.mort).toBeNull();
    expect(pres).toBeGreaterThan(0.1);
    expect(length(sub(j.etat.p, scale(axe, length(j.etat.p))))).toBeGreaterThan(2.2);
  });

  it('Grotte du silence (ha6) : on y descend à pied, sous un vrai toit, jusqu’au fil caché', () => {
    const c = f.creusements!;
    const fond = c.sites.get('ha6')!;
    const entree = dirHa6();
    const j = new Joueur(monde, 'harmonique', add(auSol(entree), scale(entree, 0.1)));
    let t = 110;
    for (; t < 170 && length(sub(j.etat.p, fond)) > 2; t += DT) {
      const v = sub(fond, j.etat.p);
      j.cap = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
      j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
    }
    expect(j.mort).toBeNull();
    expect(length(sub(j.etat.p, fond))).toBeLessThan(2.1);
    // Au-dessus de la tête : du vide, puis de la roche, puis le ciel.
    const n = normalize(j.etat.p);
    let roche = false;
    for (let y = 1.5; y < 12; y += 0.2) if (f.sdf(add(j.etat.p, scale(n, y)), t) < 0) roche = true;
    expect(roche).toBe(true);
  });
});

function dirHa6(): Vec3 {
  const { lat, lon } = monde.univers.lieux.find((l) => l.id === 'ha6')!.position!;
  const [a, b] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180];
  return v3(Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b));
}
