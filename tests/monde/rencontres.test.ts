import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { FAUNE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { TERRIERS } from '../../src/monde/faune/curieux';
import { Passage, voit } from '../../src/monde/faune/passage';
import { BASSINS } from '../../src/monde/faune/poissons';
import { Troupeau } from '../../src/monde/faune/trouvhs';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { Monde } from '../../src/monde/monde';
import {
  type Vec3,
  add,
  cross,
  distance,
  dot,
  normalize,
  scale,
  sub,
} from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const forme = (id: string) => monde.formes.get(id)!;
const DUREE = monde.univers.boucle.duree_s;
/** L'œil d'un marcheur, debout sur le sol à la place de chaque lieu. */
const yeux = (corps: string): [string, Vec3][] =>
  monde.univers.lieux
    .filter((l) => l.corps === corps && l.position)
    .map((l) => [l.id, oeil(corps, dirLatLon(l.position!.lat, l.position!.lon))]);
const oeil = (corps: string, d: Vec3): Vec3 =>
  scale(d, forme(corps).rayon + forme(corps).hauteur!(d, 0) + 1.7);
/** Lieux d'où l'on voit une bête à moins de 200 m, et pendant combien de secondes de la boucle. */
const enVue = (
  corps: string,
  groupes: ((t: number) => Vec3)[],
  pas: number,
): Map<string, number> => {
  const out = new Map<string, number>();
  for (const [id, e] of yeux(corps))
    for (let t = 0; t < FAUNE.soir_s; t += pas)
      if (
        groupes.some((g) => {
          const p = g(t);
          return distance(p, e) < 200 && voit(forme(corps), e, p, t);
        })
      )
        // prettier-ignore
        out.set(id, (out.get(id) ?? 0) + pas);
  return out;
};
const pose = (corps: string) => (d: Vec3) => () =>
  scale(d, forme(corps).rayon + forme(corps).hauteur!(d, 0) + 0.8);

describe('on croise des bêtes en excursion', () => {
  it('poissons et curieux : en vue depuis au moins un lieu sur trois', () => {
    for (const [corps, ou] of [['ourlet', BASSINS], ['diapason', TERRIERS]] as const) {
      const vus = enVue(corps, ou.map(pose(corps)), FAUNE.soir_s);
      expect(vus.size / yeux(corps).length, [...vus.keys()].join()).toBeGreaterThan(1 / 3);
    } // prettier-ignore
  });

  it('trouvhs : en vue depuis au moins quatre lieux de Lisière', () => {
    const tr = FAUNE.trouvhs.lats.map((_, i) => new Troupeau(forme('lisiere'), i));
    const vus = enVue('lisiere', tr.map((x) => (t: number) => add(x.centre(t), normalize(x.centre(t)))), 10); // prettier-ignore
    expect(vus.size, JSON.stringify([...vus])).toBeGreaterThanOrEqual(4);
  });
});

describe.each([
  ['soufflet', null],
  ['reflux', DUREE],
] as const)('passage d’une nuée sur %s', (corps, rebours) => {
  const f = forme(corps);
  const marche = (d: Vec3, de: number, a: number, vu = false, vitesse = 0) => {
    const p = new Passage(f, rebours);
    const haut = normalize(d);
    const est = normalize(cross({ x: 0, y: 1, z: 0 }, haut));
    const r = { debuts: [] as number[], fins: [] as number[], vues: [] as number[], surgit: 0, bas: Infinity, pas: 0, recule: 0, n: 0 }; // prettier-ignore
    let avant: Vec3 | null = null;
    for (let t = de; t < a; t += 1 / 20) {
      const ici = normalize(add(haut, scale(est, (vitesse * (t - de)) / f.rayon)));
      const e = oeil(corps, ici);
      const volait = p.enCours;
      p.pas(t, { oeil: e, cap: est, dehors: true }, e, () => vu);
      if (p.enCours !== volait) {
        (volait ? r.fins : r.debuts).push(t);
        if (!volait) r.vues.push(0);
        // Elle vient d'apparaître : la voit-on ?
        if (!volait) for (let i = 0; i < 180; i += 6) if (voit(f, e, p.nuee.oiseau(i, t).p, t)) r.surgit++; // prettier-ignore
        avant = null;
      }
      if (!p.enCours) continue;
      const c = p.nuee.centre(t);
      if (avant) r.pas = Math.max(r.pas, distance(avant, c));
      avant = c;
      if (Math.round(t * 20) % 10) continue;
      if (distance(c, e) < 150 && voit(f, e, c, t)) r.vues[r.vues.length - 1]! += 0.5;
      for (let i = 0; i < 180; i += 20) {
        const b = p.nuee.oiseau(i, t);
        r.bas = Math.min(r.bas, f.sdf(b.p, t));
        r.n++;
        if (dot(sub(p.nuee.oiseau(i, t + 0.05).p, b.p), b.avant) < 0) r.recule++;
      }
    }
    return r;
  };

  it('elle vient à qui n’a rien vu, d’où qu’il marche, sans surgir ni traverser le sol', () => {
    for (const [id, e] of yeux(corps)) {
      const r = marche(normalize(e), 300, 480);
      expect(r.vues.length, id).toBe(1);
      expect(r.vues[0], id).toBeGreaterThan(2);
      expect(r.debuts[0]! - 300, id).toBeLessThan(90);
      expect(r.surgit, id).toBeLessThanOrEqual(1);
      expect(r.bas, id).toBeGreaterThan(1);
      expect(r.pas, id).toBeLessThan(1.2);
      if (rebours) expect(r.recule / r.n, id).toBeGreaterThan(0.95);
      else expect(r.recule, id).toBe(0);
    }
  });

  it('elle le rejoint même s’il marche, et repasse au plus toutes les 4 min 30', () => {
    const r = marche(normalize(yeux(corps)[0]![1]), 200, 1100, false, 3);
    expect(r.vues.filter((s) => s > 2).length).toBeGreaterThanOrEqual(2);
    for (const [i, t] of r.debuts.slice(1).entries())
      if (r.vues[i]! > 2) expect(t - r.fins[i]!).toBeGreaterThanOrEqual(FAUNE.nuee.passage.repos_s);
  });

  it('elle ne vient pas si l’on voit déjà une bête, ni quand les sansonnets dorment', () => {
    const d = normalize(yeux(corps)[0]![1]);
    expect(marche(d, 300, 500, true).debuts).toEqual([]);
    expect((rebours ? marche(d, 0, 110) : marche(d, 1130, 1310)).debuts).toEqual([]);
  });
});
