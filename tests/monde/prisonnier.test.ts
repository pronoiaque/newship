import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { DIAPASON } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { profondeurVentre, rapport } from '../../src/monde/chant';
import { MODELES } from '../../src/monde/mondes/objetsCavite';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('diapason')!;
const croute = f.croute!;
const p = croute.prisonnier!;
const DT = 1 / 60;
const r = (v: Vec3): number => length(v) - 400 - p.h;

describe('Diapason : le Prisonnier du cristal (di8)', () => {
  it('à 3 m sous la surface, une main levée vers elle', () => {
    const corps = p.corps().filter((s) => s.matiere !== 'lueur');
    const hauts = corps.flatMap((s) => [r(s.a), r(s.b)]);
    expect(Math.min(...hauts)).toBeCloseTo(-3, 0);
    expect(r(p.main)).toBeCloseTo(-1.05, 1);
    expect(Math.max(...hauts)).toBeLessThan(-1);
    // Il est dans l'épaisseur du cristal, à l'aplomb du pan.
    for (const s of corps) {
      expect(p.ecart(normalize(s.a))).toBeLessThan(DIAPASON.prisonnier.pan_m - 0.9);
      expect(f.sdf(s.a, 40)).toBeLessThan(0);
    }
  });

  it('pris dans un ventre de la troisième figure', () => {
    expect(rapport(p.n, DIAPASON.figures[2])).toBeGreaterThan(1.02);
  });

  it('le pan porte le vrai joueur, qui le traverse à pied de part en part', () => {
    const j = new Joueur(monde, 'diapason', p.pt(-5, 0.1, 0));
    j.cap = p.ex;
    let bas = 0;
    for (let t = 20; t < 22.2; t += DT) {
      j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
      bas = Math.min(bas, r(j.etat.p));
    }
    expect(bas).toBeGreaterThan(-0.1);
    expect(dot(sub(j.etat.p, p.pt(0, 0, 0)), p.ex)).toBeGreaterThan(3);
  });
});

describe('Diapason : les objets de la face interne', () => {
  const objets = croute.objets!.objets;
  const solides = objets.filter((o) => MODELES[o.modele]!.solide);

  it('nombreux, variés, debout la tête vers le Cœur', () => {
    expect(objets.length).toBeGreaterThan(800);
    expect(new Set(objets.map((o) => o.modele)).size).toBe(MODELES.length);
    for (const o of objets) {
      expect(dot(o.y, normalize(o.p))).toBeLessThan(-0.85);
      expect(Math.abs(length(o.p) - croute.faces(normalize(o.p)).dedans)).toBeLessThan(0.01);
    }
  });

  it('rien de haut sur un sol qui s’ouvre : on ne ressort jamais dans un objet', () => {
    for (const o of solides)
      for (const g of MODELES[o.modele]!.segments)
        for (const q of [g.a, g.b]) {
          const m = add(o.p, scale(add(add(scale(o.x, q.x), scale(o.y, q.y)), scale(o.z, q.z)), o.echelle)); // prettier-ignore
          for (const fig of DIAPASON.figures)
            expect(profondeurVentre(normalize(m), fig, 400)).toBeLessThan(0);
        }
  });

  it('on bute dessus : le vrai joueur ne traverse ni une aiguille ni un cairn', () => {
    for (const modele of [0, 2])
      for (const o of solides.filter((x) => x.modele === modele).slice(0, 6)) {
        const n = normalize(o.p);
        const u = normalize(cross(n, { x: 0.3, y: 0.9, z: 0.1 }));
        const depart = croute.poserDedans(normalize(add(n, scale(u, 5 / 400))), 0.1);
        const j = new Joueur(monde, 'diapason', depart);
        let pres = Infinity;
        for (let t = 20; t < 23; t += DT) {
          const v = sub(o.p, j.etat.p);
          const plat = sub(v, scale(j.haut, dot(v, j.haut)));
          if (length(plat) > 0.05) j.cap = normalize(plat);
          j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
          const c = add(j.etat.p, scale(j.haut, 0.3));
          pres = Math.min(pres, croute.objets!.sdf(c));
        }
        expect(j.mort).toBeNull();
        expect(pres).toBeGreaterThan(0.2);
        expect(pres).toBeLessThan(1.5);
      }
  });
});
