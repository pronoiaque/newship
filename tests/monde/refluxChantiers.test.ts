import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { ECHAFAUD, GRAVURE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { type Piece, poseEn } from '../../src/monde/mobiles';
import { Monde } from '../../src/monde/monde';
import { qConj, qRot } from '../../src/physics/quat';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('reflux')!;
const o = f.reflux!;
const { pont, cirque } = o.sol;
const DT = 1 / 60;
const bois = o.mobiles.pieces.filter((x) => x.site === 'echafaud');
const dresses = ECHAFAUD.pas_s * bois.length + ECHAFAUD.trajet_s + 1140;

const chevauche = (a: Piece, b: Piece, t: number): boolean => {
  // Boîtes parallèles : tous les bois dressés ont l'orientation de leur pile.
  const [pa, pb] = [poseEn(a, t), poseEn(b, t)];
  const d = qRot(qConj(pa.q), sub(pb.p, pa.p));
  return (['x', 'y', 'z'] as const).every((k) => Math.abs(d[k]) < a.demi[k] + b.demi[k] - 0.01);
};

describe('Reflux : les échafaudages de 19:00', () => {
  it('au dépôt jusqu’à 19:00, dressés avant 19:35, rendus au dépôt après 20:00', () => {
    expect(bois).toHaveLength(84);
    expect(dresses).toBeLessThan(1175);
    for (const x of bois) {
      expect(poseEn(x, 1140)).toEqual(x.depart);
      expect(poseEn(x, dresses)).toEqual(poseEn(x, 1200));
      expect(poseEn(x, 1319)).toEqual(x.depart);
    }
    // Du bas vers le haut, puis du haut vers le bas : aucun bois n'attend en l'air.
    const h = (x: Piece): number => length(x.trajets[0]!.a.p);
    const haut = bois.filter((x) => h(x) > h(bois[0]!) + 20);
    const bas = bois.filter((x) => h(x) < h(bois[0]!) + 4);
    expect(Math.min(...haut.map((x) => x.trajets[0]!.t0))).toBeGreaterThan(Math.max(...bas.map((x) => x.trajets[0]!.t0))); // prettier-ignore
    expect(Math.max(...haut.map((x) => x.trajets[1]!.t0))).toBeLessThan(Math.min(...bas.map((x) => x.trajets[1]!.t0))); // prettier-ignore
  });

  it.each([0, 1180])('à %d s, aucun bois n’en traverse un autre', (t) => {
    let n = 0;
    for (let i = 0; i < bois.length; i++)
      for (let k = i + 1; k < bois.length; k++) {
        const [a, b] = [bois[i]!, bois[k]!];
        // Au dépôt, un poteau est couché : on compare les distances entre axes.
        if (t === 0) {
          const [p, q] = [pont.local(normalize(poseEn(a, t).p)), pont.local(normalize(poseEn(b, t).p))]; // prettier-ignore
          const plat = (x: Piece): boolean => x.demi.y < 0.06;
          const [lx, lz] = [plat(a) ? 1.4 : 2.4, plat(a) ? 0.9 : 0.1];
          const [mx, mz] = [plat(b) ? 1.4 : 2.4, plat(b) ? 0.9 : 0.1];
          if (Math.abs(p.x - q.x) < lx + mx && Math.abs(p.z - q.z) < lz + mz) n++;
        } else if (chevauche(a, b, t)) n++;
      }
    expect(n).toBe(0);
  });

  it('le vrai joueur passe du tablier au dernier plancher, et s’y tient', () => {
    const haut = bois.filter((x) => x.demi.y < 0.06).sort((a, b) => length(b.trajets[0]!.a.p) - length(a.trajets[0]!.a.p))[0]!; // prettier-ignore
    const p = haut.trajets[0]!.a.p;
    const n = normalize(p);
    const j = new Joueur(monde, 'reflux', add(p, scale(n, haut.demi.y + 0.05)));
    let t = dresses;
    for (; t < dresses + 3; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.auSol).toBe(true);
    expect(length(sub(j.etat.p, p))).toBeLessThan(0.4);
    // Un mètre sous le tablier au plus : on y descend d'un pas.
    expect(Math.abs(length(p) - 400 - pont.h)).toBeLessThan(1);
  });

  it('il descend d’étage en étage jusqu’au fond, sans se blesser', () => {
    const planchers = bois.filter((x) => x.demi.y < 0.06 && pont.local(normalize(x.trajets[0]!.a.p)).x < 0).sort((a, b) => length(b.trajets[0]!.a.p) - length(a.trajets[0]!.a.p)); // prettier-ignore
    const j = new Joueur(monde, 'reflux', add(planchers[0]!.trajets[0]!.a.p, scale(normalize(planchers[0]!.trajets[0]!.a.p), 0.1))); // prettier-ignore
    let t = dresses;
    const cibles: Vec3[] = [...planchers.slice(1).map((x) => x.trajets[0]!.a.p), pont.pt(-13.4, -3.8, -30)]; // prettier-ignore
    for (const c of cibles) {
      for (const fin = t + 4; t < fin; t += DT) {
        const v = sub(c, j.etat.p);
        const plat = sub(v, scale(j.haut, dot(v, j.haut)));
        const loin = length(plat) > 0.25;
        if (loin) j.cap = normalize(plat);
        j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: loin ? 0.5 : 0 } });
      }
      expect(Math.abs(dot(sub(c, j.etat.p), j.haut))).toBeLessThan(0.4);
    }
    expect(t).toBeLessThan(ECHAFAUD.fin_s);
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
  });
});

describe('Reflux : la dalle gravée du Champ de débris', () => {
  const dalle = o.mobiles.pieces.find((x) => x.site === 'gravure')!;

  it('elle passe devant re1 à chaque minute, sans toucher ce qui l’entoure', () => {
    expect(dalle.trajets.length).toBeGreaterThan(20);
    const autres = o.mobiles.pieces.filter((x) => x.site === 'champ');
    for (const j of dalle.trajets) {
      const m = cirque.local(normalize(poseEn(dalle, (j.t0 + j.t1) / 2).p));
      expect(Math.abs(m.x)).toBeLessThan(0.2);
      for (let t = j.t0; t <= j.t1; t += 1) {
        const { p, q } = poseEn(dalle, t);
        for (const x of autres) {
          const c = poseEn(x, t).p;
          const l = qRot(qConj(q), sub(c, p));
          const e = [Math.abs(l.x) - dalle.demi.x, Math.abs(l.y) - dalle.demi.y, Math.abs(l.z) - dalle.demi.z]; // prettier-ignore
          expect(Math.hypot(...e.map((k) => Math.max(0, k)))).toBeGreaterThan(length(x.demi) * 0.9);
        }
      }
    }
  });

  it('le vrai joueur, debout à re1, la voit passer à cinq mètres et n’est pas touché', () => {
    const j = new Joueur(monde, 'reflux', cirque.pt(0, 0, 0.3));
    let pres = Infinity;
    const debut = GRAVURE.premiere_s - 2;
    for (let t = debut; t < debut + GRAVURE.passage_s + 4; t += DT) {
      j.pas(DT, t, commandesJoueurNeutres());
      pres = Math.min(pres, length(sub(poseEn(dalle, t).p, j.etat.p)));
    }
    expect(j.blessure).toBe(0);
    expect(length(sub(j.etat.p, cirque.pt(0, 0)))).toBeLessThan(0.6);
    expect(pres).toBeLessThan(5.5);
    expect(pres).toBeGreaterThan(4);
  });
});
