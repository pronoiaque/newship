import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import {
  CENTRE_FAILLE_DERIVE,
  RAYON_DERIVE_M,
  abscisseFront,
  etatDerive,
  instantDerive,
  toucheMurLumiere,
} from '../../src/monde/mondes/derive';
import { scale } from '../../src/physics/vec3';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;

function posLieu(id: string) {
  const l = u.lieux.find((x) => x.id === id);
  if (!l?.position) throw new Error(`Lieu introuvable : ${id}`);
  return scale(dirLatLon(l.position.lat, l.position.lon), RAYON_DERIVE_M);
}

describe('la Dérive — explosion figée (A-41)', () => {
  it('reproduit les abscisses du tableau de docs/mondes/carene.md à ±2 m près', () => {
    const attendus: readonly [string, number][] = [
      ['de3', 120],
      ['de1', 92],
      ['de2', 51],
      ['de5', 13],
      ['de8', -79],
      ['de7', -116],
    ];
    for (const [id, x] of attendus) {
      expect(Math.abs(abscisseFront(posLieu(id)) - x), id).toBeLessThanOrEqual(2);
    }
  });

  it('instant(p) décroît strictement tout au long de de1 → de2 → de5 → de7', () => {
    const suite = ['de1', 'de2', 'de5', 'de7'].map((id) => instantDerive(posLieu(id)));
    for (let i = 1; i < suite.length; i++) {
      expect(suite[i]!).toBeLessThan(suite[i - 1]!);
    }
  });

  it('est strictement identique à 0:00 et 21:00 hors Faille, et avance dans de10', () => {
    for (const id of ['de1', 'de2', 'de3', 'de5', 'de7', 'de8']) {
      const p = posLieu(id);
      expect(etatDerive(p, 0)).toEqual(etatDerive(p, 1260));
    }
    const f0 = etatDerive(CENTRE_FAILLE_DERIVE, 0);
    const f1 = etatDerive(CENTRE_FAILLE_DERIVE, 660);
    expect(f0.dansFaille).toBe(true);
    expect(f0.chuteTuile).toBe(0);
    expect(f1.chuteTuile).toBeCloseTo(0.5, 6);
  });

  it('détecte le mur de lumière à de3 et non à de1/de7', () => {
    expect(toucheMurLumiere(posLieu('de3'))).toBe(true);
    expect(toucheMurLumiere(posLieu('de1'))).toBe(false);
    expect(toucheMurLumiere(posLieu('de7'))).toBe(false);
  });
});
