import { describe, expect, it } from 'vitest';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import {
  CHUTES_OURLET,
  OURLET_SPEC,
  hauteurOurlet,
  hauteurPlisOurlet,
  ondePlisOurlet,
  positionLest,
  profondeurPuits,
  puitsOuvert,
} from '../../src/monde/mondes/ourlet';
import { cross, distance, normalize, scale } from '../../src/physics/vec3';

describe('Ourlet — relief plissé, chutes et ondes (A-27 / A-29)', () => {
  it('génère des plis d’étoffe bornés dans [-14, +14] m et variés', () => {
    let min = Infinity;
    let max = -Infinity;
    for (let lat = -70; lat <= 70; lat += 14) {
      for (let lon = -180; lon < 180; lon += 20) {
        const h = hauteurPlisOurlet(dirLatLon(lat, lon));
        expect(h).toBeGreaterThanOrEqual(-14);
        expect(h).toBeLessThanOrEqual(14);
        if (h < min) min = h;
        if (h > max) max = h;
      }
    }
    expect(max - min).toBeGreaterThan(15);
  });

  it('les trois lests lâchés 15 s avant l’heure touchent le sol à < 1 m de leur puits', () => {
    for (const c of CHUTES_OURLET) {
      expect(c.tImpact_s - c.tLacher_s).toBe(OURLET_SPEC.dureeChute_s);
      const avant = positionLest(c, c.tLacher_s - 1);
      expect(avant.phase).toBe('suspendu');
      expect(avant.altitude_m).toBe(OURLET_SPEC.rayonAnneauChute_m - OURLET_SPEC.rayon_m);

      const justeAvant = positionLest(c, c.tImpact_s - 0.001);
      expect(justeAvant.phase).toBe('chute');
      expect(justeAvant.vitesse_ms).toBeCloseTo(OURLET_SPEC.vitesseImpact_ms, 0);

      const impact = positionLest(c, c.tImpact_s);
      expect(impact.phase).toBe('impacte');
      expect(distance(impact.p, scale(c.dir, OURLET_SPEC.rayon_m))).toBeLessThan(1);
    }
  });

  it('ou2 est plein à 11:59 et ouvert de 60 m à 12:01', () => {
    const ou2 = CHUTES_OURLET.find((c) => c.id === 'ou2')!;
    expect(puitsOuvert(ou2, 719)).toBe(false);
    expect(profondeurPuits(ou2.dir, 719)).toBe(0);
    expect(puitsOuvert(ou2, 721)).toBe(true);
    expect(profondeurPuits(ou2.dir, 721)).toBeLessThanOrEqual(-55);
    expect(hauteurOurlet(ou2.dir, 721)).toBeLessThan(hauteurOurlet(ou2.dir, 719) - 40);
  });

  it('l’onde de plis file à 25 m/s puis retombe après 50 s', () => {
    const ou2 = CHUTES_OURLET.find((c) => c.id === 'ou2')!;
    const tangente = normalize(cross(ou2.dir, { x: 0, y: 1, z: 0 }));
    const angle = 250 / OURLET_SPEC.rayon_m;
    const dir250 = normalize({
      x: ou2.dir.x * Math.cos(angle) + tangente.x * Math.sin(angle),
      y: ou2.dir.y * Math.cos(angle) + tangente.y * Math.sin(angle),
      z: ou2.dir.z * Math.cos(angle) + tangente.z * Math.sin(angle),
    });
    expect(ondePlisOurlet(dir250, 720)).toBeLessThan(0.01);
    expect(ondePlisOurlet(dir250, 730)).toBeGreaterThan(3);
    expect(ondePlisOurlet(dir250, 775)).toBe(0);
  });
});
