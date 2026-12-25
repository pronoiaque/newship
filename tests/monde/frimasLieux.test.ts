import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { FRIMAS, SUPPORTS } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { lieuAPortee, poserLieux } from '../../src/jeu/lieux';
import { Monde } from '../../src/monde/monde';
import { ASCENSEUR_X, EPAIS_M, sdPlancher } from '../../src/monde/mondes/ouvragesFrimas';
import { placerSupports, supportAPortee } from '../../src/monde/supports';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const f = monde.formes.get('frimas')!;
const b = f.banquise!;
const o = b.ouvrages;
const R = f.rayon;
const DT = 1 / 60;
const lieux = poserLieux(u, monde);
const lieu = (id: string): Vec3 => lieux.find((l) => l.id === id)!.p;
const supports = placerSupports(lieux, (c) => monde.formes.get(c));

/** Pose un scaphandre au sol, à la verticale du point. */
function poser(p: Vec3, t: number): Joueur {
  const d = normalize(p);
  const j = new Joueur(monde, 'frimas', scale(d, R + b.hauteur(d, t) + 0.02));
  j.auSol = true;
  return j;
}
/** Marche vers `but` jusqu'à `fin` ; rend l'heure d'arrivée, ou l'heure de fin. */
function marcher(j: Joueur, but: Vec3, t: number, fin: number, arret = 1.5): number {
  while (t < fin && !j.mort && length(sub(j.etat.p, but)) > arret) {
    const v = sub(but, j.etat.p);
    j.cap = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
    t += DT;
    j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 }, courir: true });
  }
  return t;
}
const attendre = (j: Joueur, t: number, fin: number): number => {
  while (t < fin) j.pas(DT, (t += DT), commandesJoueurNeutres());
  return t;
};

describe('Frimas : 18:00, la glace cède', () => {
  it('l’Île est accessible à pied à 17:59 : on y entre et on y lit', () => {
    const c = o.cale('fr3');
    const j = poser(c.pt(40, 0, 0), 1050);
    const t = marcher(j, lieu('fr3'), 1050, 1079);
    expect(length(sub(j.etat.p, lieu('fr3')))).toBeLessThan(1.6);
    expect(t).toBeLessThan(1079);
    expect(lieuAPortee(lieux, 'frimas', j.etat.p)?.id).toBe('fr3');
    expect(supportAPortee(supports, 'frimas', j.etat.p, () => SUPPORTS.portee_m + 2, t)?.lieu).toBe('fr3'); // prettier-ignore
  });

  it('à 18:01:20 elle est engloutie de 40 m : ni lieu ni support à portée du bord', () => {
    const c = o.cale('fr3');
    const t = 1081 + 20;
    expect(b.hauteur(c.rep.n, 1079) - b.hauteur(c.rep.n, t)).toBeCloseTo(FRIMAS.ile.enfonce_m, 1);
    for (let a = 0; a < 6; a += 0.5) {
      const bord = c.pt(31.5 * Math.cos(a), 31.5 * Math.sin(a), 0);
      expect(lieuAPortee(lieux, 'frimas', bord)).toBeNull();
    }
    // Même en survolant le trou, le support n'est plus là.
    expect(supportAPortee(supports, 'frimas', lieu('fr3'), () => SUPPORTS.portee_m, t)).toBeNull();
  });

  it('le scaphandre resté dessus descend avec elle, sans choc, et le froid le prend', () => {
    const j = poser(lieu('fr3'), 1070);
    const haut = length(j.etat.p);
    const t = attendre(j, 1070, 1101);
    expect(j.mort).toBeNull();
    expect(j.auSol).toBe(true);
    expect(j.blessure).toBe(0);
    expect(haut - length(j.etat.p)).toBeCloseTo(FRIMAS.ile.enfonce_m, 0);
    attendre(j, t, 1135);
    expect(j.mort).toBe('givre');
  });

  it('ailleurs, la banquise se fend mais on tient toujours debout', () => {
    expect(b.aurores.fente(1079)).toBe(0);
    expect(b.aurores.fente(1130)).toBe(1);
    const n = 4000;
    let neuves = 0;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      const d = { x: r * Math.cos(i * 2.399963), y, z: r * Math.sin(i * 2.399963) };
      const l = b.lit(d);
      if (l.bord < l.fente && l.mur === 0) {
        neuves++;
        expect(b.sol(d, 1200)).toBeLessThan(b.sol(d, 1000));
      }
    }
    expect(neuves).toBeGreaterThan(20);
  });
});

describe('Frimas : la Station de glace', () => {
  const c = o.cale('fr4');
  const pied = c.pt(ASCENSEUR_X, 0, 0);
  const passage = (): number => {
    const l = b.aurores.longitude(normalize(pied));
    const t = (l * FRIMAS.tour_s) / (2 * Math.PI);
    return t - 240 * Math.floor(t / 240) + 240;
  };

  it('un scaphandre immobile au pied est porté à hauteur du plancher, puis y marche', () => {
    const t0 = passage();
    const j = poser(pied, t0 - 5);
    const bas = length(j.etat.p);
    let t = attendre(j, t0 - 5, t0 + 25);
    expect(j.mort).toBeNull();
    expect(j.auSol).toBe(true);
    expect(length(j.etat.p) - bas).toBeGreaterThan(FRIMAS.station.haut_m - 0.6);
    t = marcher(j, lieu('fr4'), t, t0 + 78);
    expect(length(sub(j.etat.p, lieu('fr4')))).toBeLessThan(1.6);
    // Le mur retombe : la Station, elle, reste en l'air, et l'on y est à l'abri du froid.
    t = attendre(j, t, t0 + 200);
    expect(length(j.etat.p) - bas).toBeGreaterThan(FRIMAS.station.haut_m - 0.6);
    expect(j.givre).toBeLessThan(0.02);
    for (const id of ['fr5', 'fr4', 'fr6']) {
      t = marcher(j, lieu(id), t, t + 40);
      expect(length(sub(j.etat.p, lieu(id))), id).toBeLessThan(1.6);
      expect(supports.find((s) => s.lieu === id)).toBeDefined();
    }
  });

  it('sans mur, le plancher est hors d’atteinte d’un saut', () => {
    const t = passage() - 5;
    expect(b.hauteur(normalize(pied), t)).toBeLessThan(c.sol + 0.5);
    for (const p of o.planchers) expect(sdPlancher(pied, p)).toBeGreaterThan(8);
    expect(EPAIS_M).toBeGreaterThan(0.2);
  });
});

describe('Frimas : les autres lieux', () => {
  it('le Cimetière : trente sphères, un sol plat au milieu, une entrée du côté des Aurores-fils', () => {
    expect(o.graines).toHaveLength(30);
    for (const g of o.graines) expect(f.sdf(g.c, 0)).toBeCloseTo(-g.r, 1);
    const c = o.cale('fr8');
    const vers = c.rep.local(b.aurores.pole);
    const j = poser(c.pt((75 * vers.x) / vers.s, (75 * vers.z) / vers.s, 0), 100);
    marcher(j, lieu('fr8'), 100, 140, 3);
    expect(length(sub(j.etat.p, lieu('fr8')))).toBeLessThan(3.1);
  });

  it('le Pôle chantant : des aiguilles de 5 à 18 m, où l’on circule', () => {
    const pole = f.structures!.ouvrages.find((x) => x.nom === 'pole-chantant')!;
    expect(pole.segments).toHaveLength(FRIMAS.aiguilles);
    for (const s of pole.segments) {
      const h = length(s.b) - length(s.a) - 1;
      expect(h).toBeGreaterThan(4.5);
      expect(h).toBeLessThan(18.5);
    }
    const c = o.cale('fr10');
    const j = poser(c.pt(45, 0, 0), 100);
    marcher(j, lieu('fr10'), 100, 150, 5);
    expect(length(sub(j.etat.p, lieu('fr10')))).toBeLessThan(5.1);
  });

  it('le Nœud : la coupole se dresse au passage d’un rideau, sans jamais emprisonner', () => {
    const n = o.axeNoeud;
    const l = b.aurores.longitude(n);
    const t0 = 240 + (((l * 720) / (2 * Math.PI)) % 240);
    expect(o.descenteNoeud(t0 + 40)).toBeCloseTo(0, 6);
    expect(o.descenteNoeud(t0 - 10)).toBeLessThan(-FRIMAS.noeud.haut_m);
    // Un scaphandre au centre voit les fils monter autour de lui, et il ressort entre eux.
    const j = poser(lieu('fr9'), t0 - 5);
    const t = attendre(j, t0 - 5, t0 + 30);
    expect(j.mort).toBeNull();
    const c = o.cale('fr9');
    const u = normalize(cross(n, { x: 0, y: 1, z: 0 }));
    let sorti = 0;
    for (let k = 0; k < 6 && !sorti; k++) {
      const a = (k * Math.PI) / 3 + 0.17;
      const l2 = c.rep.local(normalize(add(n, scale(u, 0.05))));
      const s = 40 / l2.s;
      const but = c.pt(s * (l2.x * Math.cos(a) - l2.z * Math.sin(a)), s * (l2.x * Math.sin(a) + l2.z * Math.cos(a)), 0); // prettier-ignore
      const g = poser(lieu('fr9'), t);
      marcher(g, but, t, t + 16, 2);
      if (c.rep.local(normalize(g.etat.p)).s > 34) sorti++;
    }
    expect(sorti).toBeGreaterThan(0);
    attendre(j, t, t0 + 130);
    expect(j.mort).toBeNull();
  });

  it('tout lieu de Frimas est posé sur quelque chose de solide', () => {
    for (const l of lieux.filter((x) => x.corps === 'frimas')) {
      const s = f.sec!.sdf(l.p, 0);
      expect(Math.abs(s), l.id).toBeLessThan(3.2);
    }
  });
});
