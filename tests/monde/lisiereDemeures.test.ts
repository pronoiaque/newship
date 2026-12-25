import { beforeEach, describe, expect, it } from 'vitest';
import mouvements from '../../content/mecanismes.json';
import { LISIERE_CITE } from '../../src/config/valeurs';
import { poserLieux } from '../../src/jeu/lieux';
import { verifier } from '../../src/monde/batir/verifier';
import { placerMecanisme, sdMecanismes } from '../../src/monde/mecanismes';
import { type Vec3, add, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { aller, batis, debout, lisiere, marcher, monde, piece } from './lisiereMarche';

const { maison, observatoire: obs, tour } = lisiere.cite!;
const coupole = batis.bati('observatoire')!;
const lieu = new Map(poserLieux(monde.univers, monde).map((l) => [l.id, l.p]));
const place = (b: typeof maison, id: string): Vec3 => {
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

describe('Lisière : la maison aux quatre alvéoles', () => {
  it('le plan est sain, et elle dort sous la glace jusqu’à la fonte', () => {
    expect(verifier(maison.c.plan)).toEqual([]);
    const toit = maison.c.hauteur;
    const n = normalize(maison.pose.p);
    const glace = (t: number): number => lisiere.hauteur!(n, t) - lisiere.sec!.hauteur!(n, t);
    expect(glace(300)).toBeGreaterThan(toit);
    expect(glace(720)).toBeLessThan(0.05);
  });

  it('de la place de li2, on entre, et l’on va voir chaque chambre', () => {
    const j = debout(add(lieu.get('li2')!, scale(normalize(lieu.get('li2')!), 0.05)));
    let t = 700;
    const d = marcher(j, place(maison, 'rue'), t, { duree: 20, saut: true });
    expect(d, JSON.stringify(maison.versPlan(j.etat.p))).not.toBeNull();
    t += d!;
    let de = 'rue';
    for (const id of ['salle', 'parents', 'enfants', 'ouvrage']) {
      t = aller(j, maison, de, id, t, { saut: true });
      expect(piece(maison, j)).toBe(id);
      de = id;
    }
    t = aller(j, maison, 'ouvrage', 'rue', t, { saut: true });
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
    expect(t).toBeLessThan(780);
  });

  it('la haute marche du seuil se monte sans sauter', () => {
    const j = debout(place(maison, 'rue'));
    expect(marcher(j, place(maison, 'perron'), 720, { duree: 4 })).not.toBeNull();
    expect(maison.versPlan(j.etat.p).y).toBeCloseTo(LISIERE_CITE.maison.seuil_m, 1);
  });

  it('elle ne touche ni la tour ni ses fils', () => {
    expect(length(sub(maison.pose.p, tour.pose.p))).toBeGreaterThan(maison.c.emprise + 12);
    for (const y of [1, 2.5])
      for (let a = 0; a < 360; a += 15) {
        const g = (a * Math.PI) / 180;
        const p = maison.versCorps(v3(3 * Math.cos(g), y, 3 * Math.sin(g)));
        expect(lisiere.structures!.sdf(p)).toBeGreaterThan(0.5);
      }
  });
});
