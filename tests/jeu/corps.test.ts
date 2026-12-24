import { describe, expect, it } from 'vitest';
import { CORPS, JOUEUR } from '../../src/config/valeurs';
import { CorpsJoueur, type EntreeCorps, longueurPas, viser } from '../../src/jeu/corps';
import { poserBrasDroit } from '../../src/modeles/brasDroit';
import { BRAS_DROIT } from '../../src/modeles/portes';
import { qRot } from '../../src/physics/quat';
import { add, length, scale, sub, v3 } from '../../src/physics/vec3';

const DT = 1 / 60;
const base: EntreeCorps = {
  v: v3(),
  auSol: true,
  gravite: 8,
  jet: v3(),
  tenu: false,
  balancement: true,
  versOeil: (p) => p,
};
const jouer = (c: CorpsJoueur, s: number, e: Partial<EntreeCorps>) =>
  Array.from({ length: Math.round(s / DT) }, () => c.pas(DT, { ...base, ...e }));

describe('Corps du joueur à pied', () => {
  it("à l'arrêt, la vue ne bouge pas", () => {
    for (const a of jouer(new CorpsJoueur(), 2, {})) expect(length(a.oeil)).toBeLessThan(1e-6);
  });

  it('en marchant, l’œil balance, un peu plus en courant, jamais au-delà des réglages', () => {
    const haut = (v: number): number => {
      const y = jouer(new CorpsJoueur(), 4, { v: v3(0, 0, v) }).slice(120).map((a) => a.oeil.y); // prettier-ignore
      return Math.max(...y) - Math.min(...y);
    };
    expect(haut(5)).toBeGreaterThan(0.02);
    expect(haut(8.5)).toBeGreaterThan(haut(5));
    expect(haut(8.5)).toBeLessThanOrEqual(2 * CORPS.hauteur_m + 1e-6);
  });

  it('les deux bras balancent en opposition', () => {
    const a = jouer(new CorpsJoueur(), 4, { v: v3(0, 0, 8) }).slice(120);
    const z = a.map((x) => x.mainDroite.z);
    const m = z.reduce((p, q) => p + q, 0) / z.length;
    expect(a.reduce((p, x) => p + (x.mainDroite.z - m) * x.elanGauche.z, 0)).toBeLessThan(0);
  });

  it('le pas s’allonge avec la vitesse et quand la gravité faiblit', () => {
    expect(longueurPas(8, 8)).toBeGreaterThan(longueurPas(4, 8));
    expect(longueurPas(4, 2)).toBeGreaterThan(longueurPas(4, 8));
  });

  it('une réception fléchit les jambes selon la chute, puis elles se redressent', () => {
    const creux = (chute: number): number => {
      const c = new CorpsJoueur();
      jouer(c, 0.5, { auSol: false, v: v3(0, -chute, 0) });
      const y = jouer(c, 1.5, {}).map((a) => a.oeil.y);
      expect(Math.abs(y[y.length - 1]!)).toBeLessThan(0.002);
      return Math.min(...y);
    };
    expect(creux(3)).toBeLessThan(-0.03);
    expect(creux(10)).toBeLessThan(creux(3));
    expect(creux(40)).toBeGreaterThanOrEqual(-CORPS.flexionMax_m);
  });

  it('un cahot d’une ou deux images ne compte pas pour une chute', () => {
    const c = new CorpsJoueur();
    jouer(c, 0.05, { auSol: false, v: v3(0, -4, 0) });
    for (const a of jouer(c, 0.5, {})) expect(Math.abs(a.oeil.y)).toBeLessThan(1e-6);
  });

  it('le saut détend les jambes ; le jetpack penche et fait trembler', () => {
    const c = new CorpsJoueur();
    const y = jouer(c, 0.3, { auSol: false, v: v3(0, JOUEUR.saut, 0) }).map((a) => a.oeil.y);
    expect(Math.min(...y)).toBeLessThan(-0.015);
    const j = jouer(new CorpsJoueur(), 1, { auSol: false, jet: v3(0, 0, 1) });
    expect(j[59]!.vue.x).toBeGreaterThan(0.01);
    expect(new Set(j.slice(40).map((a) => a.oeil.x.toFixed(6))).size).toBeGreaterThan(10);
  });

  it('sans balancement, la vue reste fixe et les bras vivent encore', () => {
    const a = jouer(new CorpsJoueur(), 2, { v: v3(0, 0, 8), jet: v3(0, 1, 0), balancement: false });
    for (const x of a) expect([length(x.oeil), x.vue.w]).toEqual([0, 1]);
    expect(new Set(a.map((x) => x.mainDroite.y)).size).toBeGreaterThan(30);
  });

  it('la main droite va à la commande, y reste tant que la touche est tenue, puis revient', () => {
    const c = new CorpsJoueur();
    const p = v3(0.3, -0.2, 1.4);
    c.tendre('prendre', p);
    const tenu = jouer(c, 3, { tenu: true }).pop()!;
    expect(length(sub(tenu.mainDroite, viser(p)))).toBeLessThan(0.01);
    expect(tenu.poing).toBeGreaterThan(0.95);
    const fin = jouer(c, 1, {}).pop()!;
    expect(fin.mainDroite.y).toBeLessThan(-0.45);
  });

  it('le bras garde ses longueurs et mène la paume au but', () => {
    const { bras, avant } = BRAS_DROIT;
    for (const but of [
      v3(0.29, -0.5, 0.26),
      viser(v3(0, 0, 2)),
      viser(v3(-3, 2, 2)),
      viser(v3(2, -2, 1)),
    ]) {
      // prettier-ignore
      const b = poserBrasDroit(but, 0);
      expect(length(sub(b.avant.p, b.bras.p))).toBeCloseTo(bras, 5);
      expect(length(sub(b.main.p, b.avant.p))).toBeCloseTo(avant, 5);
      expect(length(sub(add(b.main.p, scale(qRot(b.main.q, v3(0, 0, 1)), 0.06)), but))).toBeLessThan(0.02); // prettier-ignore
    }
  });

  it('pour saluer, les doigts pointent vers le haut et la paume vers l’avant', () => {
    const { q } = poserBrasDroit(v3(0.25, 0, 0.44), 1).main;
    expect(qRot(q, v3(0, 0, 1)).y).toBeGreaterThan(0.95);
    expect(qRot(q, v3(-1, 0, 0)).z).toBeGreaterThan(0.9);
  });
});
