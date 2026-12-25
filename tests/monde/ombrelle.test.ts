import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { OMBRELLE } from '../../src/config/valeurs';
import { Monde } from '../../src/monde/monde';
import { rayonOmbrePleine } from '../../src/monde/ombres';
import { qRot } from '../../src/physics/quat';
import { distance, dot, length, normalize, v3 } from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const { rails } = monde;
const D = (universe as unknown as Universe).boucle.duree_s;

describe('L’Ombrelle : place et orientation', () => {
  it('est à 3 200 m de côté et 3 200 m de haut, voile tournée vers la Veilleuse', () => {
    const p = rails.position('ombrelle', 0);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(3200, 3);
    expect(p.y).toBeCloseTo(3200, 3);
    expect(length(p)).toBeCloseTo(Math.hypot(3200, 3200), 3);
    // Sur toute la boucle, −Z pointe droit vers la Veilleuse.
    for (let t = 0; t <= D; t += 120) {
      const q = rails.rotation('ombrelle', t);
      const versEtoile = normalize(v3(-p.x, -p.y, -p.z));
      expect(dot(qRot(q, v3(0, 0, -1)), versEtoile)).toBeCloseTo(1, 9);
    }
  });

  it('aucun corps n’en approche à moins de 1 000 m sur toute la boucle', () => {
    const pOm = rails.position('ombrelle', 0);
    let minSurface = Infinity;
    let proche = '';
    for (const id of rails.ids) {
      if (id === 'ombrelle' || id === 'veilleuse') continue;
      for (let t = 0; t <= D; t += 1) {
        if (!rails.visible(id, t)) continue;
        const p = rails.position(id, t);
        const dCentre = distance(pOm, p);
        const dSurface = dCentre - rails.rayon(id, t) - OMBRELLE.voileRayon_m;
        if (dSurface < minSurface) {
          minSurface = dSurface;
          proche = `${id} à ${t}s`;
        }
        expect(dCentre, `${id} à ${t}s`).toBeGreaterThan(1000);
      }
    }
    expect(minSurface, proche).toBeGreaterThan(2800);
  });

  it('reproduit les rayons d’ombre pleine du tableau à ±1 m près', () => {
    const dE = length(rails.position('ombrelle', 0));
    const table: readonly [number, number][] = [
      [0, 55],
      [17 * 60, 50],
      [18 * 60, 44],
      [20 * 60, 28],
      [21 * 60 + 59, 14],
    ];
    for (const [t, attendu] of table) {
      const rE = rails.rayon('veilleuse', t);
      const r = rayonOmbrePleine(OMBRELLE.voileRayon_m, rE, dE, OMBRELLE.nacelle_m);
      expect(Math.abs(r - attendu), `t=${t}s`).toBeLessThanOrEqual(1);
    }
  });
});
