import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { DIAPASON, JOUEUR } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { profondeurVentre, rapport } from '../../src/monde/chant';
import { ID_INTERNE } from '../../src/monde/forme/formes';
import { construireTuile } from '../../src/monde/forme/maillage';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('diapason')!;
const croute = f.croute!;
const mu = monde.rails.def('diapason').mu;
const dir = (id: string): Vec3 => {
  const p = monde.univers.lieux.find((l) => l.id === id)!.position!;
  return dirLatLon(p.lat, p.lon);
};
const dirs = Array.from({ length: 4000 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 4000;
  const r = Math.sqrt(1 - y * y);
  return { x: r * Math.cos(i * 2.399963), y, z: r * Math.sin(i * 2.399963) };
});
const DT = 1 / 60;

/** Le vrai joueur, immobile, de `t0` à `t1`. */
function vivre(d: Vec3, t0: number, t1: number, chaque?: (j: Joueur, t: number) => void): Joueur {
  const j = new Joueur(monde, 'diapason', scale(d, 400 + f.hauteur!(d, t0) + 0.02));
  j.auSol = true;
  for (let t = t0; t < t1 && !j.mort; t += DT) {
    j.pas(DT, t, commandesJoueurNeutres());
    chaque?.(j, t);
  }
  return j;
}

describe('Diapason : les figures du Chant', () => {
  it('chaque figure ouvre 35 % de la surface', () => {
    for (const fig of DIAPASON.figures) {
      const part = dirs.filter((d) => rapport(d, fig) > 1).length / dirs.length;
      expect(Math.abs(part - 0.35)).toBeLessThan(0.02);
    }
  });

  it('les portes sont où le contenu les attend, les refuges ne s’ouvrent jamais', () => {
    const [a, b, c, g, h] = DIAPASON.figures;
    expect(rapport(dir('di2'), a)).toBeGreaterThan(1.8);
    expect(rapport(dir('di6'), b)).toBeGreaterThan(1.8);
    expect(rapport(dir('di8'), c)).toBeGreaterThan(1.02);
    expect(rapport(dir('di2'), b)).toBeLessThan(1);
    for (const fig of [a, b, c, g, h])
      for (const id of ['di1', 'di7']) expect(rapport(dir(id), fig)).toBeLessThan(0.9);
  });

  it('trois figures en boucle, puis la note descend', () => {
    const k = (t: number): number => croute.chant.etat(t).figure.k;
    expect([0, 90, 180, 270].map(k)).toEqual([12, 14, 20, 12]);
    expect([1080, 1170, 1260].map(k)).toEqual([8, 8, 6]);
    expect(croute.chant.ouverte(0)).toBeNull();
    expect(croute.chant.ouverte(5)?.k).toBe(12);
    expect(croute.chant.ouverte(13)).toBeNull();
  });
});

describe('Diapason : la croûte', () => {
  it('de vrais plats : le relief est taillé, et l’on y marche', () => {
    let plats = 0;
    let marche = 0;
    let max = 0;
    for (const d of dirs) {
      const u = normalize({ x: d.z, y: 0, z: -d.x });
      const h = (k: number): number => f.hauteur!(normalize(add(d, scale(u, k / 400))), 0);
      const [a, b, c] = [h(-0.6), h(0), h(0.6)];
      if (Math.abs(a - 2 * b + c) < 0.01) plats++;
      if (Math.abs(c - a) / 1.2 < Math.tan((JOUEUR.penteMarche_deg * Math.PI) / 180)) marche++;
      max = Math.max(max, b);
    }
    expect(plats / dirs.length).toBeGreaterThan(0.7);
    expect(marche / dirs.length).toBeGreaterThan(0.8);
    expect(max).toBeGreaterThan(18);
  });

  it('pleine entre ses deux faces, vide dessous, avec le Cœur au centre', () => {
    for (const d of dirs.slice(0, 400)) {
      const { dedans, dehors } = croute.faces(d);
      expect(dehors - dedans).toBeGreaterThan(4);
      expect(f.sdf(scale(d, (dedans + dehors) / 2), 40)).toBeLessThan(0);
      expect(f.sdf(scale(d, dehors + 1), 40)).toBeGreaterThan(0);
    }
    expect(f.sdf({ x: 0, y: 5, z: 0 }, 40)).toBeLessThan(0);
    expect(f.sdf({ x: 0, y: 60, z: 90 }, 40)).toBeGreaterThan(0);
  });

  it('la pesanteur reste sous 10 m/s² dans la cavité', () => {
    for (const d of dirs)
      for (const r of [1, 15, 22, 30, 80, 200, 340, 375, 395])
        expect(length(f.graviteLocale!(scale(d, r), 0, mu))).toBeLessThan(10);
  });

  it('les quatre lieux cachés sont dans la cavité, posés sur leur sol', () => {
    for (const id of ['di3', 'di9', 'di10', 'di11']) {
      const p = f.ancres!.get(id)!;
      expect(length(p)).toBeLessThan(400 - DIAPASON.croute_m + 0.01);
      expect(Math.abs(f.sdf(p, 40))).toBeLessThan(0.05);
      expect(f.sdf(add(p, scale(f.haut!(p), 1)), 40)).toBeGreaterThan(0.4);
    }
  });

  it('les tuiles de la face interne regardent le Cœur', () => {
    const m = construireTuile(
      monde.formes.get(ID_INTERNE)!,
      { face: 2, niveau: 3, ix: 3, iy: 4 },
      8,
      0,
    );
    const P = (i: number): Vec3 => ({
      x: m.positions[i * 3]! + m.centre.x,
      y: m.positions[i * 3 + 1]! + m.centre.y,
      z: m.positions[i * 3 + 2]! + m.centre.z,
    });
    for (let i = 0; i < 81; i++) {
      const n = { x: m.normales[i * 3]!, y: m.normales[i * 3 + 1]!, z: m.normales[i * 3 + 2]! };
      expect(dot(n, P(i))).toBeLessThan(0);
      expect(length(P(i))).toBeGreaterThanOrEqual(croute.faces(normalize(P(i))).dedans - 0.05);
    }
  });
});

describe('Diapason : traverser', () => {
  it('à 4:30 dans la Faille, on atteint la face interne debout, avant la fin du Chant', () => {
    let sortie = 0;
    const j = vivre(dir('di2'), 269, 300, (x, t) => {
      if (!sortie && t > 271 && croute.dansCavite(x.etat.p) && x.auSol) sortie = t;
    });
    expect(j.mort).toBeNull();
    expect(sortie).toBeGreaterThan(272);
    expect(sortie).toBeLessThan(282);
    expect(j.auSol).toBe(true);
    expect(dot(j.haut, normalize(j.etat.p))).toBeLessThan(-0.8);
    expect(j.blessure).toBe(0);
  });

  it('à 4:38, il est trop tard : pris dans le cristal', () => {
    expect(vivre(dir('di2'), 278, 290).mort).toBe('cristal');
  });

  it('au Chant suivant, on ressort : tête vers le ciel', () => {
    const d = dir('di2');
    const j = new Joueur(monde, 'diapason', croute.poserDedans(d, 0.05));
    for (let t = 535; t < 565 && !j.mort; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.mort).toBeNull();
    expect(length(j.etat.p)).toBeGreaterThan(croute.faces(normalize(j.etat.p)).dehors - 0.3);
    expect(dot(j.haut, normalize(j.etat.p))).toBeGreaterThan(0.8);
  });

  it('sur la poussière, le sol tient', () => {
    const fig = DIAPASON.figures[0];
    const sur = dirs.filter((d) => profondeurVentre(d, fig, 400) < -8).slice(0, 12);
    for (const d of sur) {
      let bas = Infinity;
      vivre(d, 269, 283, (j) => {
        const p = j.etat.p;
        bas = Math.min(bas, length(p) - 400 - f.hauteur!(normalize(p), 0));
      });
      expect(bas).toBeGreaterThan(-0.05);
    }
  });

  it('la coque de la Nasse ne s’enfonce jamais', () => {
    const p = scale(dir('di2'), 400 + f.hauteur!(dir('di2'), 0) - 2);
    expect(f.sdf(p, 275)).toBeGreaterThan(0);
    expect(f.dure!.sdf(p, 275)).toBeLessThan(0);
  });
});

describe('Diapason : les Racines de lumière', () => {
  it('on marche de la face interne jusqu’au Cœur', () => {
    const o = croute.racines!.ouvrages[0]!;
    const seg = o.segments.slice(0, 26);
    const d = normalize(seg[0]!.a);
    const cote = normalize(sub(seg[3]!.b, scale(d, dot(seg[3]!.b, d))));
    const depart = croute.poserDedans(normalize(add(d, scale(cote, 9 / 400))), 0.05);
    const j = new Joueur(monde, 'diapason', depart);
    let vise = 2;
    for (let t = 20; t < 200 && !j.mort; t += DT) {
      while (vise < 25 && length(sub(j.etat.p, seg[vise]!.b)) < 5) vise++;
      const v = sub(vise < 25 ? seg[vise]!.b : { x: 0, y: 0, z: 0 }, j.etat.p);
      const plat = sub(v, scale(j.haut, dot(v, j.haut)));
      if (length(plat) > 0.1) j.cap = normalize(plat);
      j.pas(DT, 20, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
      if (length(j.etat.p) < DIAPASON.coeur_m + 1) break;
    }
    expect(j.mort).toBeNull();
    expect(length(j.etat.p)).toBeLessThan(DIAPASON.coeur_m + 1.5);
  });
});
