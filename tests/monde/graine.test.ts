import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import {
  GRAINE_SPEC,
  anneauxCocon,
  eclairementGraine,
  graviteInterneGraine,
  largeurPassageSeuil,
  projeterSurMetier,
  tamponMetier,
} from '../../src/monde/mondes/graine';
import { dot, length, v3 } from '../../src/physics/vec3';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;
const monde = new Monde(u);

describe('la Graine et le Métier (A-42)', () => {
  it('éclairement réel cohérent avec docs/mondes/graine.md', () => {
    const e900 = eclairementGraine(monde.rails, 900);
    const e1140 = eclairementGraine(monde.rails, 1140);
    const e1215 = eclairementGraine(monde.rails, 1215);
    const e1290 = eclairementGraine(monde.rails, 1290);
    expect(e900).toBeLessThan(4.6);
    expect(Math.abs(e1140 - 4.6)).toBeLessThan(0.5);
    expect(Math.abs(e1215 - 6.9)).toBeLessThan(0.5);
    expect(Math.abs(e1290 - 6.0)).toBeLessThan(0.5);
  });

  it('cocon de 60 anneaux fermé hors [19:00, 21:30] et ouvert de ≥ 6 m pendant le créneau', () => {
    expect(largeurPassageSeuil(monde.rails, 1139)).toBeLessThan(1);
    expect(largeurPassageSeuil(monde.rails, 1291)).toBeLessThan(1);
    expect(largeurPassageSeuil(monde.rails, 1170)).toBeGreaterThanOrEqual(6);
    expect(largeurPassageSeuil(monde.rails, 1215)).toBeGreaterThanOrEqual(6);

    const aFerme = anneauxCocon(monde.rails, 600);
    const aOuvert = anneauxCocon(monde.rails, 1215);
    expect(aFerme).toHaveLength(GRAINE_SPEC.nbAnneaux);
    expect(aOuvert).toHaveLength(GRAINE_SPEC.nbAnneaux);
    expect(aOuvert[30]!.ecart_m).toBeGreaterThan(aFerme[30]!.ecart_m);
  });

  it('gravité interne dirigée vers la paroi, nulle au centre et ≤ 2,5 m/s²', () => {
    expect(length(graviteInterneGraine(v3(0, 0, 0)))).toBe(0);
    for (const p of [v3(10, 0, 0), v3(0, 30, 0), v3(20, 20, 20), v3(0, 0, 60)]) {
      const g = graviteInterneGraine(p);
      expect(dot(g, p)).toBeGreaterThan(0);
      expect(length(g)).toBeLessThanOrEqual(2.5);
    }
  });

  it('tamponMetier contient les 30 astres et coïncide avec Rails à toute heure', () => {
    const tab = tamponMetier(monde.rails, 10);
    expect(tab.size).toBe(monde.rails.ids.length);
    for (const id of ['osier', 'maille', 'devidoir', 'rouet', 'graine']) {
      const buf = tab.get(id)!;
      expect(buf).toBeDefined();
      for (const i of [0, 30, 60, 120]) {
        const t = i * 10;
        const p = projeterSurMetier(monde.rails.position(id, t));
        expect(buf[i * 3]).toBeCloseTo(p.x, 4);
        expect(buf[i * 3 + 1]).toBeCloseTo(t * GRAINE_SPEC.avanceTissu_ms, 4);
        expect(buf[i * 3 + 2]).toBeCloseTo(p.z, 4);
      }
    }
  });
});
