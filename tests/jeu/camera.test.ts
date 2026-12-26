import { describe, expect, it } from 'vitest';
import { NASSE_VUE } from '../../src/config/valeurs';
import {
  CameraVaisseau,
  type EntreeCamera,
  type Pose,
  chemin,
  vueSuivante,
} from '../../src/jeu/camera';
import { NASSE, coque } from '../../src/modeles/nasse';
import { distanceCoque } from '../../src/physique/coqueNasse';
import { qAxeAngle, qIdentite, qMul, qRot } from '../../src/physics/quat';
import { add, dot, length, sub, v3 } from '../../src/physics/vec3';

const DT = 1 / 60;
const entree = (e: Partial<EntreeCamera> = {}): EntreeCamera => ({
  vaisseau: { p: v3(0, 100, 0), q: qIdentite() },
  poussee: v3(),
  externe: false,
  regard: { lacet: 0, site: 0 },
  haut: v3(0, 1, 0),
  distanceSol: (p) => p.y,
  ...e,
});
/** Œil dans le repère du vaisseau. */
const relatif = (p: Pose, e: EntreeCamera) => CameraVaisseau.relative(p, e.vaisseau).p;

describe('vue de poursuite', () => {
  it('au cockpit, la caméra est exactement à l’œil du pilote', () => {
    const c = new CameraVaisseau();
    const q = qAxeAngle(v3(1, 2, 3), 1.1);
    const e = entree({ vaisseau: { p: v3(1e4, 2, -3e4), q }, poussee: v3(0, 14, 0) });
    let p = c.pas(DT, e);
    for (let i = 0; i < 100; i++) p = c.pas(DT, e);
    expect(length(sub(relatif(p, e), NASSE.oeil))).toBeLessThan(1e-9);
    expect(Math.abs(p.q.x * q.x + p.q.y * q.y + p.q.z * q.z + p.q.w * q.w)).toBeCloseTo(1, 9);
  });

  it('la bascule se fait sans saut, dans les deux sens, même interrompue', () => {
    const c = new CameraVaisseau();
    let avant = relatif(c.pas(DT, entree()), entree());
    let max = 0;
    let vMax = 0;
    let v = 0;
    const jouer = (externe: boolean, s: number): void => {
      for (let t = 0; t < s; t += DT) {
        const e = entree({ externe });
        const p = relatif(c.pas(DT, e), e);
        const pas = length(sub(p, avant));
        max = Math.max(max, pas);
        vMax = Math.max(vMax, Math.abs(pas - v));
        v = pas;
        avant = p;
      }
    };
    jouer(true, 0.6);
    jouer(false, 0.3);
    jouer(true, 3);
    expect(avant.z).toBeCloseTo(-NASSE_VUE.recul_m, 1);
    jouer(false, 3);
    expect(length(sub(avant, NASSE.oeil))).toBeLessThan(1e-6);
    // 20 m en 1,4 s : moins de 65 cm par image, et pas d'à-coup d'une image à l'autre.
    expect(max).toBeLessThan(0.65);
    expect(vMax).toBeLessThan(0.3);
  });

  it('elle sort par la verrière et ne traverse pas la coque ailleurs', () => {
    let traverse = 0;
    for (let k = 0; k < 1; k += 0.002) {
      const [a, b] = [chemin(k), chemin(k + 0.002)];
      if (distanceCoque(a) < 0 !== distanceCoque(b) < 0) {
        traverse++;
        const d = v3(a.x / NASSE.demiLargeur, a.y / NASSE.demiHauteur, a.z / NASSE.demiLongueur);
        const { angle, site } = NASSE.verriere;
        const cos = (Math.sin(site) * d.y + Math.cos(site) * d.z) / length(d);
        expect(Math.acos(cos)).toBeLessThan(angle - 0.05);
      }
    }
    expect(traverse).toBe(1);
    // Ensuite elle reste au large du toit.
    for (let s = -0.9; s < 0.5; s += 0.1)
      for (let k = 0.5; k <= 1; k += 0.01)
        expect(length(sub(chemin(k), coque(s, Math.PI / 2)))).toBeGreaterThan(0.6);
  });

  it('ne passe jamais sous le relief, même en vol rasant au-dessus d’une bosse', () => {
    const c = new CameraVaisseau();
    const sol = (x: number): number => 12 * Math.exp(-((x / 14) ** 2));
    const q = qAxeAngle(v3(0, 1, 0), Math.PI / 2);
    let prec: number | null = null;
    for (let i = 0; i < 900; i++) {
      const x = -60 + i * 0.2;
      const e = entree({
        externe: true,
        vaisseau: { p: v3(x, sol(x) + 3, 0), q: qMul(q, qAxeAngle(v3(1, 0, 0), -0.3)) },
        distanceSol: (p) => (p.y - sol(p.x)) * 0.7,
      });
      const p = c.pas(DT, e).p;
      if (c.bascule < 1) continue;
      expect(p.y - sol(p.x)).toBeGreaterThan(NASSE_VUE.marge_sol_m);
      if (prec !== null) expect(Math.abs(p.y - prec)).toBeLessThan(0.8);
      prec = p.y;
    }
  });

  it('le ressort recule sous la poussée puis revient, sans osciller', () => {
    const c = new CameraVaisseau();
    for (let i = 0; i < 300; i++) c.pas(DT, entree({ externe: true }));
    const z0 = relatif(c.pas(DT, entree({ externe: true })), entree()).z;
    const zs: number[] = [];
    for (let i = 0; i < 480; i++) {
      const e = entree({ externe: true, poussee: v3(0, 0, i < 240 ? 14 : 0) });
      zs.push(relatif(c.pas(DT, e), e).z - z0);
    }
    expect(Math.min(...zs)).toBeLessThan(-0.8);
    expect(Math.max(...zs)).toBeLessThan(0.02);
    expect(Math.abs(zs.at(-1)!)).toBeLessThan(0.01);
  });

  it('assis ↔ debout : la vue part de l’ancienne place', () => {
    const c = new CameraVaisseau();
    const vaisseau = { p: v3(500, 0, 0), q: qAxeAngle(v3(0, 1, 0), 0.7) };
    const debout: Pose = {
      p: add(vaisseau.p, qRot(vaisseau.q, v3(0, 0.05, 0.2))),
      q: qMul(vaisseau.q, qAxeAngle(v3(0, 1, 0), 2.5)),
    };
    const e = entree({ vaisseau });
    const assis = c.pas(DT, e);
    c.partirDe(CameraVaisseau.relative(assis, vaisseau));
    let p = c.raccorder(DT, debout, vaisseau);
    expect(length(sub(p.p, assis.p))).toBeLessThan(1e-9);
    const regard = (x: Pose) => qRot(x.q, v3(0, 0, 1));
    expect(dot(regard(p), regard(assis))).toBeCloseTo(1, 6);
    for (let i = 0; i < 60; i++) {
      const s = c.raccorder(DT, debout, vaisseau);
      expect(length(sub(s.p, p.p))).toBeLessThan(0.06);
      expect(dot(regard(s), regard(p))).toBeGreaterThan(Math.cos(0.16));
      p = s;
    }
    expect(p.p).toEqual(debout.p);
  });

  it('vue verrière (quasi plein écran) : cycle à 3 vues, devant la proue et transition douce', () => {
    expect(vueSuivante('cabine')).toBe('verriere');
    expect(vueSuivante('verriere')).toBe('externe');
    expect(vueSuivante('externe')).toBe('cabine');

    const c = new CameraVaisseau();
    let avant = relatif(c.pas(DT, entree({ vue: 'cabine' })), entree());
    let maxPas = 0;
    for (let i = 0; i < 60; i++) {
      const e = entree({ vue: 'verriere' });
      const p = relatif(c.pas(DT, e), e);
      maxPas = Math.max(maxPas, length(sub(p, avant)));
      avant = p;
    }
    expect(c.enVerriere).toBe(1);
    expect(c.bascule).toBe(0);
    expect(avant.y).toBeCloseTo(NASSE_VUE.verriere_y_m, 6);
    expect(avant.z).toBeCloseTo(NASSE_VUE.verriere_z_m, 6);
    // Juste devant la proue de la verrière, hors de la coque.
    expect(distanceCoque(avant)).toBeGreaterThan(0);
    expect(maxPas).toBeLessThan(0.25);

    // Enchaînement verrière → externe → cabine sans saut.
    for (let i = 0; i < 120; i++) {
      const e = entree({ vue: 'externe', externe: true });
      const p = relatif(c.pas(DT, e), e);
      expect(length(sub(p, avant))).toBeLessThan(0.65);
      avant = p;
    }
    expect(c.bascule).toBe(1);
    expect(c.enVerriere).toBe(0);
    expect(avant.z).toBeCloseTo(-NASSE_VUE.recul_m, 1);
  });
});
