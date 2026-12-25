import { beforeEach, describe, expect, it } from 'vitest';
import { maillerBati } from '../../src/modeles/batir';
import { verifier } from '../../src/monde/batir/verifier';
import { TOUR_ECOUTE } from '../../src/monde/mondes/refluxTour';
import { v3 } from '../../src/physics/vec3';
import { Visiteur, demeures, portes, ruines } from './refluxVisite';

const b = demeures.tour;
beforeEach(() => portes.reinitialiser());

describe('Reflux : la Tour d’écoute inverse', () => {
  it('le plan est sain, une pièce par étage, et re7 est au sommet', () => {
    expect(verifier(TOUR_ECOUTE)).toEqual([]);
    expect(b.portes).toHaveLength(3);
    expect(b.versPlan(ruines.ancres.get('re7')!).y).toBeCloseTo(13.5, 1);
  });

  it('de loin les portes sont ouvertes ; elles claquent quand il arrive, avant qu’il y touche', () => {
    const v = new Visiteur(b, v3(9, 0.02, 0), 100);
    const p = b.porte('porte-0');
    v.attendre(0.5);
    expect(p.ouverture(v.t)).toBe(1);
    expect(v.vers(v3(4.6, 0.02, 0))).toBe(true);
    v.attendre(0.6);
    expect(p.ouverture(v.t)).toBe(0);
    // Celle du dessus n'a rien entendu.
    expect(b.porte('porte-1').ouverture(v.t)).toBe(1);
    // Fermée, elle arrête ; F l'ouvre, et elle ne claque plus.
    expect(v.vers(v3(1.4, 0.02, 0), 2)).toBe(false);
    v.ouvrir('porte-0');
    expect(v.vers(v3(1.4, 0.02, 0))).toBe(true);
    v.attendre(2);
    expect(p.ouverture(v.t)).toBe(1);
    // Au réveil suivant, tout recommence.
    portes.reinitialiser();
    expect(p.ouverture(10)).toBe(1);
    expect(p.intacte).toBe(true);
  });

  it('elle ne se ferme pas sur celui qui est déjà dans le passage', () => {
    const c = b.porte('porte-0').c.c;
    const v = new Visiteur(b, v3(c.x, 0.02, c.z), 100);
    v.attendre(2);
    expect(b.porte('porte-0').ouverture(v.t)).toBe(1);
  });

  it('le vrai joueur visite les trois pièces, puis monte à la conque', () => {
    const v = new Visiteur(b, v3(7.2, 0.02, 0), 100);
    const visite = ['dehors', 'chambre', 'cordes', 'bruits', 'conque'];
    for (let i = 1; i < visite.length; i++) expect(v.suivre(visite[i - 1]!, visite[i]!)).toBeNull();
    expect(v.ici.y).toBeCloseTo(13.5, 1);
    expect(v.j.blessure).toBe(0);
    expect(v.t).toBeLessThan(250);
  });

  it('la conque ne prive pas les pièces de leur lumière : leurs murs sont des murs du dedans', () => {
    const dansLaSalle = (g: 'coque-uni' | 'dedans-uni'): number => {
      const p = maillerBati(b)[g].positions;
      let n = 0;
      for (let i = 0; i < p.length; i += 3)
        if (p[i + 1]! > 5 && p[i + 1]! < 8 && Math.hypot(p[i]!, p[i + 2]!) < 3.35) n++;
      return n;
    };
    expect(dansLaSalle('dedans-uni')).toBeGreaterThan(100);
    expect(dansLaSalle('coque-uni')).toBe(0);
  });

  it('du sommet, on voit l’escalier par la trémie', () => {
    expect(b.interieurVisible(b.versCorps(v3(-4.2, 14.6, -1.5)), 600)).toBe(true);
  });
});
