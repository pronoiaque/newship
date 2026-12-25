import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { FRIMAS, SUPPORTS } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { lieuAPortee, poserLieux } from '../../src/jeu/lieux';
import { Monde } from '../../src/monde/monde';
import { placerSupports, supportAPortee } from '../../src/monde/supports';
import { type Vec3, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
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
