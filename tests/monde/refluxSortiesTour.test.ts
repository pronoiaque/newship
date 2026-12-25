import { describe, expect, it } from 'vitest';
import { v3 } from '../../src/physics/vec3';
import { Visiteur, demeures, portes } from './refluxVisite';

const INSTANTS = Array.from({ length: 20 }, (_, i) => 5 + i * 66);
const { tour } = demeures;

describe('Reflux : à toute heure, on ressort du bas de la Tour', () => {
  it.each(INSTANTS)('Tour, à %i s, portes fermées, de chaque étage', (t) => {
    for (const de of ['chambre', 'cordes']) {
      portes.reinitialiser();
      for (const p of tour.portes) p.ordonner(t - 5, false);
      const n = tour.c.noeuds.find((x) => x.id === de)!;
      const v = new Visiteur(tour, v3(...n.p), t);
      expect(v.suivre(de, 'dehors'), de).toBeNull();
      expect(v.j.mort).toBeNull();
    }
  });
});
