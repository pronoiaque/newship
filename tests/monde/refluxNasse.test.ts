import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { REFLUX, VAISSEAU } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { type Piece, poseEn } from '../../src/monde/mobiles';
import { Monde } from '../../src/monde/monde';
import { qConj, qRot } from '../../src/physics/quat';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Passager } from '../../src/physique/passager';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';

const monde = new Monde(universe as unknown as Universe);
const o = monde.formes.get('reflux')!.reflux!;
const DT = 1 / 60;

/** La Nasse, patins à `h` mètres au-dessus de la pièce, à l'heure `t`. */
function nasse(x: Piece, t: number, h: number): Vaisseau {
  const { p, q } = poseEn(x, t);
  const haut = qRot(q, v3(0, 1, 0));
  return new Vaisseau(monde, {
    corps: 'reflux',
    p: add(p, scale(haut, x.demi.y + VAISSEAU.rayonCoque + h)),
    v: v3(),
    q,
  });
}
/** Place de la Nasse dans le repère de la pièce. */
const dessus = (x: Piece, v: Vaisseau, t: number): Vec3 => {
  const { p, q } = poseEn(x, t);
  return qRot(qConj(q), sub(v.etat.p, p));
};

describe('La Nasse posée sur une pièce de Reflux', () => {
  it.each([0, 9, 31])('dalle %d : elle y reste posée du départ à l’arrivée', (k) => {
    const d = o.dalles[k]!;
    const v = nasse(d.piece, d.t0 - 6, 0.4);
    v.vol = 'APPROCHE';
    let t = d.t0 - 6;
    // Elle tombe de 40 cm et se pose vraiment, par la physique.
    for (; t < d.t0 - 1; t += DT) v.pas(DT, t, commandesNeutres());
    expect(v.vol).toBe('POSE');
    const place = dessus(d.piece, v, t - DT);
    const depart = v.etat.p;
    let pire = 0;
    for (; t < d.t1 + 1; t += DT) {
      v.suivreSol(DT, t);
      expect(v.vol).toBe('POSE');
      pire = Math.max(pire, length(sub(dessus(d.piece, v, t), place)));
    }
    expect(pire).toBeLessThan(0.02);
    expect(v.degats).toBe(0);
    expect(length(sub(v.etat.p, depart))).toBeGreaterThan(d.haut - 0.4);
  });

  it('aux commandes, le résultat est le même', () => {
    const d = o.dalles[31]!;
    const [a, b] = [nasse(d.piece, d.t0, 0), nasse(d.piece, d.t0, 0)];
    for (let t = d.t0; t < d.t1; t += DT) {
      a.suivreSol(DT, t);
      b.pas(DT, t, commandesNeutres());
    }
    expect(length(sub(a.etat.p, b.etat.p))).toBeLessThan(1e-9);
  });

  it('qui se tient debout dans la cabine monte avec elle', () => {
    const d = o.dalles[31]!;
    const v = nasse(d.piece, d.t0 - 1, 0);
    const j = new Joueur(monde, 'reflux', v.deboutPresDuSiege());
    const passager = new Passager(monde);
    passager.embarquer(j, v);
    let t = d.t0 - 1;
    for (; t < d.t0; t += DT) passager.pas(DT, t, j, v, commandesJoueurNeutres());
    const avant = v.versBord(j.etat.p);
    for (; t < d.t1 + 1; t += DT) {
      v.suivreSol(DT, t);
      passager.pas(DT, t, j, v, commandesJoueurNeutres());
    }
    expect(passager.aBord).toBe(true);
    expect(length(sub(v.versBord(j.etat.p), avant))).toBeLessThan(0.05);
    expect(length(j.etat.p) - length(d.piece.depart.p)).toBeGreaterThan(d.haut - 1);
  });

  it('on se pose sur une dalle en marche, et l’on en décolle avec son élan', () => {
    const d = o.dalles[31]!;
    const n = normalize(d.piece.depart.p);
    let t = d.t0 + 3;
    const v = nasse(d.piece, t, 1.5);
    v.vol = 'APPROCHE';
    v.etat.v = scale(n, REFLUX.levage_ms - 1);
    for (; t < d.t0 + 6; t += DT) v.pas(DT, t, commandesNeutres());
    expect(v.vol).toBe('POSE');
    expect(v.degats).toBe(0);
    v.pas(DT, t, { ...commandesNeutres(), poussee: v3(0, 1, 0) });
    expect(v.vol).toBe('APPROCHE');
    expect(dot(v.etat.v, n)).toBeGreaterThan(REFLUX.levage_ms);
    for (let k = 0; k < 60; k++, t += DT) v.pas(DT, t + DT, { ...commandesNeutres(), poussee: v3(0, 1, 0) }); // prettier-ignore
    expect(dessus(d.piece, v, t).y).toBeGreaterThan(d.piece.demi.y + VAISSEAU.rayonCoque + 1);
  });

  it('une pierre lancée la projette et l’abîme', () => {
    // Une pierre du champ, couchée à plat, pas sous une autre, qui monte de plus de 20 m.
    const x = o.mobiles.pieces.find((q) => {
      const j = q.trajets[0];
      if (j?.genre !== 'chute') return false;
      const n = normalize(j.de.p);
      if (dot(qRot(j.de.q, v3(0, 1, 0)), n) < 0.99 || dot(sub(j.a.p, j.de.p), n) < 20) return false;
      const c = add(j.de.p, scale(n, q.demi.y + VAISSEAU.rayonCoque));
      return o.mobiles.touche(c, j.t0 - 0.1, VAISSEAU.rayonCoque) === q;
    })!;
    const j = x.trajets[0]!;
    const v = nasse(x, j.t0 - 0.1, 0);
    for (let t = j.t0 - 0.1; t < j.t0 + 0.2; t += DT)
      if (v.vol === 'POSE') v.suivreSol(DT, t);
      else v.pas(DT, t, commandesNeutres());
    expect(v.vol).not.toBe('POSE');
    expect(v.degats).toBeGreaterThan(0.1);
  });

  it('sur un sol sans pièce, rien ne change', () => {
    const d = o.sol.cite.dir(58, 0);
    const p = scale(d, 400 + monde.formes.get('reflux')!.hauteur!(d, 0) + VAISSEAU.rayonCoque);
    const v = new Vaisseau(monde, { corps: 'reflux', p, v: v3(), q: { x: 0, y: 0, z: 0, w: 1 } });
    for (let t = 600; t < 605; t += DT) v.suivreSol(DT, t);
    expect(v.etat.p).toEqual(p);
    expect(v.vol).toBe('POSE');
  });
});
