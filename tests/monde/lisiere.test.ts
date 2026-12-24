import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { LISIERE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { construireTuile, directionCube } from '../../src/monde/forme/maillage';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { qConj, qRot } from '../../src/physics/quat';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('lisiere')!;
const sol = f.givre!;
const dir = (id: string): Vec3 => {
  const p = monde.univers.lieux.find((l) => l.id === id)!.position!;
  return dirLatLon(p.lat, p.lon);
};
const dirs = Array.from({ length: 400 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 400;
  const r = Math.sqrt(1 - y * y);
  return { x: r * Math.cos(i * 2.399963), y, z: r * Math.sin(i * 2.399963) };
});
const instants = Array.from({ length: 20 }, (_, i) => i * 69);

/** Bornes de la bande sur un lieu, au dixième de seconde. */
function bande(d: Vec3): [number, number] {
  let a = NaN;
  let b = NaN;
  for (let t = 0; t <= 1320; t += 0.5) {
    const m = sol.moment(d, t).phase === 'bande';
    if (m && Number.isNaN(a)) a = t;
    if (m) b = t;
  }
  return [a, b];
}

describe('Lisière : le ciel', () => {
  it('l’angle horaire est celui des rails', () => {
    for (const t of instants) {
      const vers = normalize(
        sub(monde.rails.position('veilleuse', t), monde.rails.position('lisiere', t)),
      );
      const local = qRot(qConj(monde.rails.rotation('lisiere', t)), vers);
      const { lon } = sol.ciel(t);
      expect(dot(local, { x: Math.cos(lon), y: 0, z: Math.sin(lon) })).toBeCloseTo(1, 9);
    }
  });

  it('l’aube passe sur la Cité givrée de 8:00 à 13:00', () => {
    const [a, b] = bande(dir('li2'));
    expect(Math.abs(a - 480)).toBeLessThan(10);
    expect(Math.abs(b - 780)).toBeLessThan(10);
  });

  it('le Camp de Vime est dans la nuit jusqu’à 10:00, la Chambre des plis après la Cité', () => {
    for (let t = 0; t <= 600; t += 10) expect(sol.moment(dir('li1'), t).phase).toBe('nuit');
    const [a] = bande(dir('li3'));
    expect(a).toBeGreaterThan(780);
  });
});

describe('Lisière : le manteau', () => {
  it('la Cité est sous la glace à 7:00, dégagée à 11:30', () => {
    const p = scale(dir('li2'), length(monde.formes.poser('lisiere', dir('li2'), 0, true)) + 1);
    expect(f.sdf(p, 420)).toBeLessThan(-5);
    expect(f.sdf(p, 690)).toBeGreaterThan(0.3);
  });

  it('les lieux tisserands restent à nu', () => {
    for (const id of ['li1', 'li3', 'li5', 'li13'])
      for (const t of instants)
        expect(f.hauteur!(dir(id), t)).toBeCloseTo(f.sec!.hauteur!(dir(id), t), 6);
  });

  it('le sol ne saute jamais : moins de 0,25 m/s', () => {
    for (const d of dirs)
      for (let t = 0; t < 1320; t += 3)
        expect(Math.abs(f.hauteur!(d, t + 1) - f.hauteur!(d, t))).toBeLessThan(0.25);
  });

  it('le champ ne surestime jamais la distance', () => {
    for (const t of instants)
      for (const [i, d] of dirs.entries()) {
        const p = scale(d, f.rayon + f.hauteur!(d, t));
        const e = dirs[(i * 7 + 3) % dirs.length]!;
        for (const pas of [0.3, 3]) {
          const q = add(p, scale(e, pas));
          expect(Math.abs(f.sdf(q, t) - f.sdf(p, t))).toBeLessThanOrEqual(pas * 1.001);
        }
      }
  });

  it('l’image reste au sol, jamais au-dessus, à tout instant', () => {
    // La cuvette de la Cité et une tuile quelconque, au pas le plus fin.
    let vus = 0;
    const cles = [{ face: 5, niveau: 5, ix: 9, iy: 20 }];
    let best = -1;
    for (let face = 0; face < 6; face++)
      for (let i = 0; i < 32; i++)
        for (let j = 0; j < 32; j++) {
          const c = dot(directionCube(face, (i + 0.5) / 16 - 1, (j + 0.5) / 16 - 1), dir('li2'));
          if (c > best) {
            best = c;
            cles[1] = { face, niveau: 5, ix: i, iy: j };
          }
        }
    for (const k of cles) {
      const m = construireTuile(f, k, 16, 0);
      for (const t of instants)
        for (let v = 0; v < 17 * 17; v++) {
          const p = {
            x: m.positions[v * 3]! + m.centre.x,
            y: m.positions[v * 3 + 1]! + m.centre.y,
            z: m.positions[v * 3 + 2]! + m.centre.z,
          };
          const d = normalize(p);
          const image = length(p) + sol.moment(d, t).givre * m.manteau![v * 4 + 3]!;
          const vrai = f.rayon + f.hauteur!(d, t);
          expect(image).toBeLessThan(vrai + 0.05);
          expect(image).toBeGreaterThan(vrai - 0.6);
          vus++;
        }
    }
    expect(vus).toBeGreaterThan(1000);
    expect(LISIERE.fonte_s).toBe(200);
  });
});

describe('Lisière : le chemin critique, avec le vrai scaphandre', () => {
  /** Marche tout droit vers une direction ; rend le temps mis (s), ou null si l'on n'arrive pas. */
  const marcher = (de: Vec3, vers: Vec3, t0: number, maxi: number, arret = 3): number | null => {
    const p0 = scale(de, f.rayon + f.hauteur!(de, t0) + 0.2);
    const j = new Joueur(monde, 'lisiere', p0);
    const but = scale(vers, f.rayon + f.sec!.hauteur!(vers, 0));
    const pas = 1 / 30;
    let contourne = 0;
    let ref = length(sub(but, p0));
    for (let i = 0; i < maxi / pas; i++) {
      const t = t0 + i * pas;
      if (length(sub(but, j.etat.p)) < arret) return i * pas;
      // Bloqué par une tour : on la contourne quelques instants.
      if (i % 60 === 59) {
        const d = length(sub(but, j.etat.p));
        if (contourne > 0) contourne--;
        else if (ref - d < 1) contourne = 2;
        ref = d;
      }
      const h = normalize(j.etat.p);
      const v = sub(but, j.etat.p);
      const c = normalize(sub(v, scale(h, dot(v, h))));
      const cote = cross(h, c);
      j.cap = contourne > 0 ? normalize(add(scale(c, 0.2), cote)) : c;
      j.pas(pas, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 }, courir: true });
      if (j.mort) return null;
    }
    return null;
  };

  it('du Camp à la Cité pendant la fonte, puis à la Chambre des plis, dans une seule boucle', () => {
    const a = marcher(dir('li1'), dir('li2'), 640, 200, 6);
    expect(a).not.toBeNull();
    const b = marcher(dir('li2'), dir('li3'), 640 + a! + 30, 300, 4);
    expect(b).not.toBeNull();
    expect(640 + a! + 30 + b!).toBeLessThan(1200);
  });

  it('avant l’aube, la glace barre la Cité', () => {
    expect(marcher(dir('li1'), dir('li2'), 200, 200, 6)).toBeNull();
  });
});
