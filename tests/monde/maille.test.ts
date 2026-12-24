import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { MAILLE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { lieuAPortee, poserLieux } from '../../src/jeu/lieux';
import { surfaceNets } from '../../src/monde/forme/maillage';
import { AnneauOurlet } from '../../src/monde/mondes/anneauOurlet';
import { mailleALOmbre } from '../../src/monde/mondes/maille';
import { Monde } from '../../src/monde/monde';
import {
  type Vec3,
  cross,
  distance,
  dot,
  length,
  normalize,
  scale,
  sub,
} from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { lame } from '../../src/rendu/maille';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('maille')!;
const m = f.maille!;
const { sas } = m;
const lieux = poserLieux(monde.univers, monde);
const lieu = (id: string): Vec3 => lieux.find((l) => l.id === id)!.p;
const DT = 1 / 60;
const surLIris = (): Joueur => new Joueur(monde, 'maille', m.point(3, 1, 109));

const attendre = (j: Joueur, t: number, fin: number): number => {
  for (; t < fin && !j.mort; t += DT) j.pas(DT, t, commandesJoueurNeutres());
  return t;
};
function suivre(j: Joueur, points: readonly Vec3[], t0: number, max: number): number {
  let t = t0;
  for (const but of points)
    for (;;) {
      const v = sub(but, j.etat.p);
      const plat = sub(v, scale(j.haut, dot(v, j.haut)));
      if (length(plat) < 1) break;
      if (j.mort || t > t0 + max) return t;
      const c = commandesJoueurNeutres();
      j.cap = normalize(plat);
      c.deplacement = { x: 0, y: 1 };
      j.pas(DT, t, c);
      t += DT;
    }
  return t;
}

describe('Maille : le sas à l’ombre', () => {
  it('une fenêtre toutes les cinq minutes, d’une demi-minute au moins', () => {
    expect(sas.fenetres.length).toBe(4);
    for (const [a, b] of sas.fenetres) {
      expect(b - a).toBeGreaterThan(30);
      expect(b - a).toBeLessThan(60);
    }
    for (let i = 1; i < 4; i++)
      expect(sas.fenetres[i]![0] - sas.fenetres[i - 1]![0]).toBeCloseTo(300, -1.5);
  });

  it('il s’ouvre à l’ombre, attend cinq secondes de soleil, et ne bat jamais', () => {
    const anneau = new AnneauOurlet(monde.rails, 400);
    const ombre = (t: number): boolean => mailleALOmbre(monde.rails, anneau, t);
    for (const [a, b] of sas.fenetres) {
      expect(ombre(a + 0.3)).toBe(true);
      expect(ombre(a - 1)).toBe(false);
      for (let t = b - MAILLE.sas.delai_s + 0.5; t < b + 30; t += 0.5) expect(ombre(t)).toBe(false);
    }
    let [avant, sens, bascules] = [sas.ouverture(0), 0, 0];
    for (let t = 0; t < 1320; t += 0.1) {
      const o = sas.ouverture(t);
      const s = Math.sign(o - avant);
      if (s && s !== sens) [sens, bascules] = [s, bascules + 1];
      avant = o;
    }
    expect(bascules).toBe(2 * sas.fenetres.length);
  });

  it('rien ne se remaille : la coque maillée ignore l’heure', () => {
    expect(f.version).toBeUndefined();
    const p = m.point(2, 0, MAILLE.sas.altitude_m);
    expect(f.sec!.sdf(p, 0)).toBeGreaterThan(5);
    expect(f.sdf(p, 0)).toBeLessThan(0);
    expect(f.sdf(p, sas.fenetres[1]![0] + 5)).toBeGreaterThan(2);
  });

  it('la coque se dessine par le dehors : faces avant de Babylon vers le vide', () => {
    const { positions: P, normales: N, indices: I } = surfaceNets(f.sec!, 72, 0);
    let dehors = 0;
    const pt = (A: Float32Array, i: number): Vec3 => ({ x: A[3 * i]!, y: A[3 * i + 1]!, z: A[3 * i + 2]! }); // prettier-ignore
    for (let i = 0; i < I.length; i += 3) {
      const a = pt(P, I[i]!);
      const c = cross(sub(pt(P, I[i + 1]!), a), sub(pt(P, I[i + 2]!), a));
      if (dot(c, pt(N, I[i]!)) < 0) dehors++;
    }
    expect(dehors / (I.length / 3)).toBeGreaterThan(0.95);
  });

  it('les lames dessinées sont celles que l’on touche', () => {
    const { positions } = lame();
    for (const recul of [0, 0.5, 1]) {
      const [a] = sas.fenetres[1]!;
      let t = a;
      while (sas.ouverture(t) < recul) t += 0.01;
      const r = sas.recul(t);
      for (let i = 0; i < positions!.length; i += 3) {
        // Troisième lame, même pose que VueMaille.
        const [x, y, z] = [positions![i]! + r, positions![i + 1]! + MAILLE.sas.altitude_m, positions![i + 2]!]; // prettier-ignore
        const k = (2 * Math.PI * 3) / MAILLE.sas.lames;
        const p = { x: x * Math.cos(k) - z * Math.sin(k), y, z: x * Math.sin(k) + z * Math.cos(k) };
        expect(Math.abs(sas.sdf(p, t))).toBeLessThan(0.03);
      }
    }
  });

  it('la coque est fermée partout ailleurs', () => {
    for (let i = 0; i < 3000; i++) {
      const y = 1 - (2 * (i + 0.5)) / 3000;
      const a = i * 2.39996;
      const d = { x: Math.sqrt(1 - y * y) * Math.cos(a), y, z: Math.sqrt(1 - y * y) * Math.sin(a) };
      if (y > 0 && Math.hypot(d.x, d.z) * MAILLE.coque_m < 13) continue;
      expect(f.sdf(scale(d, MAILLE.coque_m), 0)).toBeLessThan(0);
    }
  });
});

describe('Maille : du sas à l’Observatoire', () => {
  it('hors de l’ombre, on marche sur l’iris fermé ; ma2 reste hors de portée', () => {
    const j = surLIris();
    attendre(j, 200, 230);
    expect(j.mort).toBeNull();
    expect(length(j.etat.p)).toBeGreaterThan(108);
    expect(lieuAPortee(lieux, 'maille', j.etat.p)).toBeNull();
  });

  it('dans l’ombre, il s’ouvre : le palier, la passerelle, ma2 puis ma1', () => {
    const [a] = sas.fenetres[1]!;
    const j = surLIris();
    let t = attendre(j, a - 3, a + 10);
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
    expect(length(j.etat.p)).toBeCloseTo(MAILLE.palier_m + 0.5, 0);
    const vus = new Set<string>();
    for (const p of m.descente) {
      t = suivre(j, [p], t, 12);
      const l = lieuAPortee(lieux, 'maille', j.etat.p);
      if (l) vus.add(l.id);
    }
    expect(j.mort).toBeNull();
    expect(distance(j.etat.p, lieu('ma1'))).toBeLessThan(3);
    expect(vus.has('ma2') && vus.has('ma1')).toBe(true);
    expect(t - a).toBeLessThan(120);
  });

  it('on ressort au jetpack à l’ombre suivante, jamais avant', () => {
    const sortir = (t0: number): number => {
      const j = new Joueur(monde, 'maille', m.point(1, 0, MAILLE.palier_m + 0.8));
      let t = attendre(j, t0 - 2, t0);
      let haut = 0;
      for (; t < t0 + 9; t += DT) {
        const c = commandesJoueurNeutres();
        c.sauter = j.auSol;
        c.jetpack = { x: 0, y: 1, z: 0 };
        j.pas(DT, t, c);
        haut = Math.max(haut, length(j.etat.p));
      }
      return haut;
    };
    expect(sortir(sas.fenetres[2]![0] + 4)).toBeGreaterThan(115);
    expect(sortir(sas.fenetres[2]![1] + 60)).toBeLessThan(108);
  });
});
