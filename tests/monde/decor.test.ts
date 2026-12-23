import { describe, expect, it } from 'vitest';
import { DECOR } from '../../src/config/valeurs';
import { poserLieux } from '../../src/jeu/lieux';
import { alleger } from '../../src/modeles/astres/alleger';
import { ASTRES, MONDES, typesDecor } from '../../src/modeles/astres';
import { type Objet, degager, objetsCellule, objetsVolume, sdObjets } from '../../src/monde/decor';
import { directionCube } from '../../src/monde/forme/maillage';
import { Monde } from '../../src/monde/monde';
import { cellulesAutour } from '../../src/monde/vegetation';
import { length, scale, sub, v3 } from '../../src/physics/vec3';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';

const univers = universe as unknown as Universe;
const monde = new Monde(univers);
const lieux = poserLieux(univers, monde);
const astres = monde.rails.ids.filter((id) => id !== 'veilleuse');
/** Trois coins de l'astre suffisent : le placement est le même partout. */
const poser = (id: string): Objet[] => {
  const f = monde.formes.get(id)!;
  const types = typesDecor(id).map((t) => ({ ...t, solide: t.recette.solide }));
  const claie = id === 'osier' ? scale(monde.formes.village!.repere.dir(0, 0), f.rayon) : null;
  const ex = degager(
    lieux.filter((l) => l.corps === id).map((l) => l.p),
    claie,
  );
  if (f.type !== 'ecorce') return objetsVolume(f, types, 1, ex);
  return [
    [0, 0.2, 0.3],
    [2, -0.1, 0.1],
    [4, 0.4, -0.5],
  ].flatMap(([face, u, v]) =>
    cellulesAutour(directionCube(face!, u!, v!), f.rayon, 90, DECOR.cellule_m).flatMap((c) =>
      objetsCellule(f, c, types, 1, 0, ex),
    ),
  );
};

describe('Objets des autres astres', () => {
  it('chaque astre a ses objets, chaque recette sert, chaque monde a ses propres modèles', () => {
    expect(astres.filter((id) => !MONDES[id])).toEqual([]);
    const servis = new Set(Object.values(MONDES).flatMap((m) => Object.keys(m.objets)));
    expect(Object.keys(ASTRES).filter((n) => !servis.has(n))).toEqual([]);
    const tous = Object.keys(MONDES).flatMap((id) => typesDecor(id));
    expect(tous.length).toBeGreaterThan(300);
  });

  it('les modèles tiennent le budget et sont complets', () => {
    for (const id of Object.keys(MONDES))
      for (const t of typesDecor(id)) {
        expect(t.etabli.m.triangles, t.cle).toBeLessThanOrEqual(1500);
        for (const d of t.etabli.m.parts.values())
          for (const x of [d.positions, d.normales])
            expect(x.every(Number.isFinite), t.cle).toBe(true);
        expect(t.hauteur, t.cle).toBeGreaterThan(0.02);
        expect(t.rayon, t.cle).toBeLessThan(5);
      }
  });

  it.each(astres)('%s : posés au sol, loin des lieux, sans se chevaucher', (id) => {
    const f = monde.formes.get(id)!;
    const types = typesDecor(id);
    const o = poser(id);
    expect(o.length).toBeGreaterThan(5);
    for (const x of o) {
      const s = f.sdf(x.p, 0);
      // Jamais au-dessus du sol ; enfoncé de l'écart de pente au plus.
      expect(s, id).toBeLessThanOrEqual(0.06);
      expect(s, id).toBeGreaterThan(-types[x.type]!.rayon * x.echelle);
      for (const l of lieux)
        if (l.corps === id) expect(length(sub(l.p, x.p))).toBeGreaterThanOrEqual(DECOR.lieu_m);
    }
    expect(poser(id)).toEqual(o);
  });

  it('la version lointaine est bien plus légère, sans jamais disparaître', () => {
    let pres = 0;
    let loin = 0;
    for (const id of ['lisiere', 'ourlet', 'carene'])
      for (const t of typesDecor(id))
        for (const d of t.etabli.m.parts.values()) {
          const g = { ...d, couleurs: d.positions.flatMap((_, i) => (i % 3 ? [] : [1, 1, 1, 1])) };
          const a = alleger(g, DECOR.lodTriangles);
          expect(a.indices.length, t.cle).toBeGreaterThan(0);
          expect(a.positions.every(Number.isFinite), t.cle).toBe(true);
          pres += g.indices.length;
          loin += a.indices.length;
        }
    expect(loin / pres).toBeLessThan(0.45);
  });

  it('un objet solide arrête, un objet léger se traverse', () => {
    const o: Objet = { type: 0, p: v3(0, 100, 0), n: v3(0, 1, 0), echelle: 1, angle: 0 };
    const type = { poids: 1, rayon: 1, hauteur: 2, solide: 0.8 };
    expect(sdObjets(v3(3, 101, 0), [o], [type])).toBeCloseTo(2.2, 6);
    expect(sdObjets(v3(0, 101, 0), [o], [type])).toBeLessThan(0);
    expect(sdObjets(v3(0, 101, 0), [o], [{ ...type, solide: undefined }])).toBe(Infinity);
  });
});
