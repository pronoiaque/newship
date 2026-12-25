import { beforeEach, describe, expect, it } from 'vitest';
import mouvements from '../../content/mecanismes.json';
import { poserLieux } from '../../src/jeu/lieux';
import { verifier } from '../../src/monde/batir/verifier';
import { placerMecanisme, sdMecanismes } from '../../src/monde/mecanismes';
import { type Vec3, add, normalize, scale, v3 } from '../../src/physics/vec3';
import { aller, batis, debout, lisiere, marcher, monde, piece } from './lisiereMarche';

const { observatoire: obs } = lisiere.cite!;
const coupole = batis.bati('observatoire')!;
const lieu = new Map(poserLieux(monde.univers, monde).map((l) => [l.id, l.p]));
const place = (b: typeof coupole, id: string): Vec3 => {
  const p = b.versCorps(v3(...b.c.noeuds.find((n) => n.id === id)!.p));
  return add(p, scale(normalize(p), 0.05));
};
beforeEach(() => batis.reinitialiser());

describe('Lisière : l’Observatoire du terminateur', () => {
  it('le plan est sain, et li9 est dehors, devant la porte du jour', () => {
    expect(verifier(coupole.c.plan)).toEqual([]);
    const q = coupole.versPlan(lieu.get('li9')!);
    expect(q.x).toBeGreaterThan(11);
    expect(Math.abs(q.z)).toBeLessThan(0.5);
    // Le moulin à vent du lieu tourne dehors, et laisse la porte libre.
    const l = { id: 'li9', corps: 'lisiere', p: lieu.get('li9')! };
    const m = placerMecanisme(lisiere, l, 'moulin', mouvements.moulin)!;
    const p = coupole.versPlan(m.p);
    expect(Math.hypot(p.x, p.z)).toBeGreaterThan(10.5);
    for (let x = 4; x < 13; x += 0.5)
      expect(sdMecanismes(coupole.versCorps(v3(x, 1)), [m]), `${x} m`).toBeGreaterThan(0.6);
  });

  /** Depuis le seuil d'une moitié, le joueur entre-t-il ? */
  const entre = (cote: 'jour' | 'nuit', t: number): boolean => {
    const j = debout(place(coupole, `dehors-${cote}`));
    const ok = marcher(j, place(coupole, cote), t, { duree: 6, saut: true }) !== null;
    expect(j.mort).toBeNull();
    expect(piece(coupole, j)).toBe(ok ? cote : null);
    return ok;
  };

  it('la porte est du côté du jour le matin, devant un mur au crépuscule, puis du côté de la nuit', () => {
    expect([entre('jour', 60), entre('nuit', 60)]).toEqual([true, false]);
    expect([entre('jour', 460), entre('nuit', 460)]).toEqual([false, false]);
    expect([entre('jour', 760), entre('nuit', 760)]).toEqual([false, true]);
  });

  it('l’anneau tourne sans à-coup et toujours dans le même sens tant que le soir tombe', () => {
    let avant = obs.angle(200);
    expect(avant).toBe(0);
    for (let t = 205; t <= 720; t += 5) {
      const a = obs.angle(t);
      expect(a).toBeGreaterThanOrEqual(avant);
      expect(a - avant).toBeLessThan(0.1);
      avant = a;
    }
    expect(avant).toBeCloseTo(Math.PI, 5);
  });

  it('on ne passe pas d’une moitié à l’autre par dedans ; on en fait le tour par dehors', () => {
    const j = debout(place(coupole, 'jour'));
    expect(marcher(j, place(coupole, 'nuit'), 60, { duree: 5, saut: true })).toBeNull();
    const k = debout(place(coupole, 'dehors-jour'));
    aller(k, coupole, 'dehors-jour', 'dehors-nuit', 60);
  });
});
