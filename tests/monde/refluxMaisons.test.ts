import { beforeEach, describe, expect, it } from 'vitest';
import { DEMEURES_REFLUX } from '../../src/config/valeurs';
import { verifier } from '../../src/monde/batir/verifier';
import { poseEn } from '../../src/monde/mobiles';
import { CHAMBRE_LECTURE, MAISON_CITE } from '../../src/monde/mondes/refluxMaisons';
import { type Vec3, v3 } from '../../src/physics/vec3';
import { commandesJoueurNeutres } from '../../src/physique/joueur';
import { DT, Visiteur, demeures, portes, ruines } from './refluxVisite';

const { maison, chambre } = demeures;
const M = DEMEURES_REFLUX.maison;
const objets = ruines.mobiles.pieces.filter((x) => x.site === 'repas');
beforeEach(() => portes.reinitialiser());

describe('Reflux : la maison du repas', () => {
  it('le plan est sain ; on entre, et l’on passe dans la chambre', () => {
    expect(verifier(MAISON_CITE)).toEqual([]);
    for (const t of [0, 600, 1310]) {
      portes.reinitialiser();
      const v = new Visiteur(maison, v3(6.5, 0.02, 0), t);
      expect(v.vers(v3(5.42, 0.02, 0))).toBe(true);
      expect(v.suivre('entree.av', 'chambre')).toBeNull();
      expect(maison.piece(v.j.oeil())).toBe('chambre');
      expect(v.suivre('chambre', 'metier')).toBeNull();
    }
  });

  it('le repas est par terre au réveil, un objet remonte toutes les deux minutes, tout est mis à 20:45', () => {
    const y = (t: number): number[] => objets.map((x) => maison.versPlan(poseEn(x, t).p).y - x.demi.y); // prettier-ignore
    expect(Math.max(...y(0))).toBeLessThan(0.03);
    for (let t = M.repas_debut_s; t < M.repas_fin_s - 135; t += 60)
      expect(y(t + 135).filter((h) => h > 1).length).toBeGreaterThan(y(t).filter((h) => h > 1).length); // prettier-ignore
    for (const h of y(M.repas_fin_s + 1)) expect(h).toBeCloseTo(1.23, 2);
  });

  it('aucun objet ne traverse la table ni un siège', () => {
    for (const x of objets) {
      const j = x.trajets[0]!;
      for (let t = j.t0; t < j.t1; t += DT) {
        const c = maison.versPlan(poseEn(x, t).p);
        expect(maison.sdfPlan(c, t), `${j.t1.toFixed(0)} à ${(j.t1 - t).toFixed(2)}`).toBeGreaterThan(x.demi.y - 0.03); // prettier-ignore
      }
    }
    // Une fois mis, le couvert ne se chevauche pas.
    const l = objets.map((x) => ({ p: maison.versPlan(poseEn(x, 1300).p), r: x.demi.x }));
    l.forEach((a, i) => l.slice(i + 1).forEach((c) => expect(Math.hypot(a.p.x - c.p.x, a.p.z - c.p.z)).toBeGreaterThan(a.r + c.r))); // prettier-ignore
  });

  it('debout près de la table, le joueur n’est jamais blessé', () => {
    for (const x of objets) {
      const j = x.trajets[0]!;
      const c = maison.versPlan(x.depart.p);
      const v = new Visiteur(maison, v3(c.x, c.y + x.demi.y, c.z), j.t0 - 0.5);
      v.attendre(3.5);
      expect(v.j.blessure).toBe(0);
      expect(v.j.mort).toBeNull();
      expect(maison.piece(v.j.oeil())).toBe('salle');
    }
  });
});

describe('Reflux : la Chambre de lecture', () => {
  it('le plan est sain ; on entre jusqu’au pupitre', () => {
    expect(verifier(CHAMBRE_LECTURE)).toEqual([]);
    const v = new Visiteur(chambre, v3(5.2, 0.02, 0), 300);
    expect(v.vers(v3(4.02, 0.02, 0))).toBe(true);
    expect(v.suivre('entree.av', 'lecteur')).toBeNull();
    expect(chambre.piece(ruines.ancres.get('re12')!)).toBe('chambre');
  });

  it('le siège est trop haut pour un seul bond, mais le marchepied y mène', () => {
    const siege = v3(-0.3, 1.27, 1.75);
    // Le bond d'un Vannier, sur place : son sommet est plus bas que l'assise.
    const direct = new Visiteur(chambre, v3(1.4, 0.02, -0.6), 300);
    let haut = 0;
    direct.pas({ ...commandesJoueurNeutres(), sauter: true });
    for (let i = 0; i < 60; i++) {
      direct.pas();
      haut = Math.max(haut, direct.ici.y);
    }
    expect(haut).toBeGreaterThan(0.9);
    expect(haut).toBeLessThan(siege.y);
    const v = new Visiteur(chambre, v3(1.6, 0.02, 0.9), 300);
    const etapes: Vec3[] = [v3(0.55, 0.52, 1.75), siege];
    for (const p of etapes) expect(v.vers(p), `${JSON.stringify(p)} depuis ${JSON.stringify(v.ici)}`).toBe(true); // prettier-ignore
  });
});
