import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { construireTuile } from '../../src/monde/forme/maillage';
import { attributSol, fabriquerTuile, transferables } from '../../src/monde/forme/tuileAtelier';
import { RELIEF } from '../../src/config/valeurs';

const u = universe as unknown as Universe;

describe('atelier de tuiles (EVO-06 S1)', () => {
  // Le Worker construit son propre Monde à partir de l'univers reçu par copie structurée.
  const principal = new Monde(u);
  const travailleur = new Monde(structuredClone(u));
  const cles = [
    { corps: 'osier', cle: { face: 0, niveau: 0, ix: 0, iy: 0 } },
    { corps: 'osier', cle: { face: 3, niveau: 4, ix: 5, iy: 9 } },
    { corps: 'lisiere', cle: { face: 5, niveau: 2, ix: 1, iy: 3 } },
  ];

  it('la tuile du Worker est identique au bit près à celle du fil principal', () => {
    for (const { corps, cle } of cles) {
      if (!principal.formes.get(corps)?.hauteur) continue;
      const t = 123.5;
      const ref = construireTuile(principal.formes.get(corps)!, cle, RELIEF.segmentsTuile, t);
      const recue = structuredClone(
        fabriquerTuile(travailleur, { id: 1, corps, cle, segments: RELIEF.segmentsTuile, t }),
      );
      expect(recue.positions).toEqual(ref.positions);
      expect(recue.normales).toEqual(ref.normales);
      expect(recue.couleurs).toEqual(ref.couleurs);
      expect(recue.indices).toEqual(ref.indices);
      expect(recue.centre).toEqual(ref.centre);
      expect(recue.solLocal).toEqual(
        attributSol(ref.positions, ref.centre, principal.formes.get(corps)!.rayon),
      );
    }
  });

  it('les tampons transférables sont distincts et complets', () => {
    const t = fabriquerTuile(principal, {
      id: 7,
      corps: 'osier',
      cle: { face: 1, niveau: 1, ix: 0, iy: 1 },
      segments: RELIEF.segmentsTuile,
      t: 0,
    });
    const b = transferables(t);
    expect(b).toHaveLength(5);
    expect(new Set(b).size).toBe(5);
    expect(t.id).toBe(7);
  });

  it('un corps inconnu est refusé', () => {
    expect(() =>
      fabriquerTuile(principal, {
        id: 1,
        corps: 'nulle-part',
        cle: { face: 0, niveau: 0, ix: 0, iy: 0 },
        segments: 4,
        t: 0,
      }),
    ).toThrow();
  });

  it('attributSol donne la position dans le corps et l’altitude', () => {
    const s = attributSol(new Float32Array([1, 2, 2]), { x: 0, y: 0, z: 0 }, 2);
    expect(Array.from(s)).toEqual([1, 2, 2, 1]);
  });
});
