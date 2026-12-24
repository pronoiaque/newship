import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { NACELLE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Nacelle } from '../../src/jeu/nacelle';
import { ascenseursDe } from '../../src/monde/chemins/passages';
import { Monde } from '../../src/monde/monde';
import { type Vec3, dot, length, normalize, scale, sub } from '../../src/physics/vec3';

const acces = ascenseursDe(new Monde(universe as unknown as Universe))[0]!;
const H = 1 / 60;

describe('nacelle de la Hune', () => {
  it('porte son passager d’un bout à l’autre sans à-coup, dans l’axe du puits', () => {
    const n = new Nacelle(acces);
    expect(n.agir('osier', acces.bas)).toBe('monter');
    let p: Vec3 = acces.bas;
    let t = 0;
    for (;;) {
      const r = n.pas(H)!;
      t += H;
      expect(length(sub(r.p, p))).toBeLessThan(0.2);
      const [a, b] = acces.axe;
      const u = normalize(sub(b, a));
      const d = sub(r.p, a);
      // Jamais hors du puits (montants à 0,95 m) tant qu'on est entre les deux paliers.
      const k = dot(d, u) / length(sub(b, a));
      if (k > 0.02 && k < 0.98) expect(length(sub(d, scale(u, dot(d, u))))).toBeLessThan(0.3);
      p = r.p;
      if (r.arrivee) break;
      expect(t).toBeLessThan(20);
    }
    expect(length(sub(p, acces.haut))).toBeCloseTo(0, 6);
    expect(n.offre('osier', acces.haut)).toBe('descendre');
  });

  it('vient à vide quand on l’appelle de l’autre bout, en moins de 20 s avec le trajet', () => {
    const n = new Nacelle(acces);
    expect(n.agir('osier', acces.haut)).toBe('appeler');
    expect(n.occupee).toBe(false);
    expect(n.offre('osier', acces.haut)).toBeNull();
    for (let t = 0; t < NACELLE.trajet_s + H; t += H) expect(n.pas(H)).toBeNull();
    expect(n.offre('osier', acces.haut)).toBe('descendre');
    expect(2 * NACELLE.trajet_s).toBeLessThanOrEqual(20);
    n.reinitialiser();
    expect(n.offre('osier', acces.haut)).toBe('appeler');
    expect(n.offre('ourlet', acces.haut)).toBeNull();
  });
});
