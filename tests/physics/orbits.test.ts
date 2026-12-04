import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { PHYSIQUE } from '../../src/config/valeurs';
import { OrbitalSystem } from '../../src/physics/orbitalSystem';
import { specificEnergy } from '../../src/physics/gravity';
import { demiGrandAxePourPeriastre } from '../../src/physics/orbits';
import { distance, length } from '../../src/physics/vec3';
import { buildBodyDefs } from '../../src/world/systemDef';

/**
 * Critère de sortie de M1 : « orbites stables 30 min simulées ».
 * On simule 30 minutes de jeu au pas fixe de 60 Hz (108 000 pas) et l'on vérifie, pour chaque
 * corps intégré, la conservation du rayon (orbites circulaires), de l'énergie et des apsides.
 */
const u = universe as unknown as Universe;
const H = 1 / PHYSIQUE.hz;
const DUREE_S = 30 * 60;

function simuler() {
  const system = new OrbitalSystem(buildBodyDefs(u.corps));
  const dyn = system.bodies.filter((b) => b.mode === 'dynamique');
  const e0 = new Map(
    dyn.map((b) => [b.def.id, specificEnergy(b.etat!.pos, b.etat!.vel, b.parentMu, b.parentLoi)]),
  );
  const rMin = new Map<string, number>();
  const rMax = new Map<string, number>();
  let grainePeriastre = { t: 0, r: Infinity };
  let navetteMarge = Infinity;
  let bulleMarge = Infinity;
  let finies = true;
  const diapason = system.get('diapason');
  const soufflet = system.get('soufflet');
  const n = Math.round(DUREE_S / H);
  for (let i = 0; i < n; i++) {
    system.step(H);
    for (const b of dyn) {
      const r = length(b.etat!.pos);
      rMin.set(b.def.id, Math.min(rMin.get(b.def.id) ?? Infinity, r));
      rMax.set(b.def.id, Math.max(rMax.get(b.def.id) ?? 0, r));
    }
    const g = length(system.get('graine').etat!.pos);
    if (g < grainePeriastre.r) grainePeriastre = { t: system.time, r: g };
    const nav = system.get('navette').world;
    navetteMarge = Math.min(
      navetteMarge,
      distance(nav, diapason.world) / diapason.def.rayon,
      distance(nav, soufflet.world) / soufflet.def.rayon,
    );
    bulleMarge = Math.min(
      bulleMarge,
      distance(system.get('bulle').world, soufflet.world) / soufflet.def.rayon,
    );
    if (i % 600 === 0) {
      for (const b of system.bodies)
        finies &&= [b.world.x, b.world.y, b.world.z].every(Number.isFinite);
    }
  }
  return { system, dyn, e0, rMin, rMax, grainePeriastre, navetteMarge, bulleMarge, finies };
}

const r = simuler();

describe('système orbital — 30 min simulées à 60 Hz', () => {
  it('toutes les positions restent finies', () => {
    expect(r.finies).toBe(true);
    expect(r.system.time).toBeCloseTo(DUREE_S, 6);
  });

  it('les orbites circulaires gardent leur rayon (écart < 0,1 %)', () => {
    for (const b of r.dyn) {
      const o = b.def.orbite!;
      if (o.type !== 'kepler' || (o.e ?? 0) !== 0) continue;
      const ecart =
        Math.max(Math.abs(r.rMax.get(b.def.id)! - o.a), Math.abs(r.rMin.get(b.def.id)! - o.a)) /
        o.a;
      expect(ecart, b.def.id).toBeLessThan(1e-3);
    }
  });

  it("l'énergie orbitale ne dérive pas (écart relatif < 1e-6)", () => {
    for (const b of r.dyn) {
      const e1 = specificEnergy(b.etat!.pos, b.etat!.vel, b.parentMu, b.parentLoi);
      const e0 = r.e0.get(b.def.id)!;
      expect(Math.abs(e1 - e0) / Math.abs(e0), b.def.id).toBeLessThan(1e-6);
    }
  });

  it('la Graine atteint son périastre à 20:15 ± 2 s, à la bonne distance (cocon ouvert 19:00–21:30)', () => {
    const o = r.system.get('graine').def.orbite!;
    if (o.type !== 'kepler_periastre') throw new Error('orbite de la Graine inattendue');
    const a = demiGrandAxePourPeriastre(r.system.get('veilleuse').def.mu, o.periastre_s);
    expect(Math.abs(r.grainePeriastre.t - o.periastre_s)).toBeLessThan(2);
    expect(r.grainePeriastre.r / (a * (1 - o.e))).toBeCloseTo(1, 3);
    expect(r.rMax.get('graine')! / (a * (1 + o.e))).toBeCloseTo(1, 3);
  });

  it('la comète reste entre ses apsides', () => {
    const o = r.system.get('errante').def.orbite!;
    if (o.type !== 'kepler') throw new Error('orbite de la comète inattendue');
    const e = o.e ?? 0;
    expect(r.rMin.get('errante')!).toBeGreaterThan(o.a * (1 - e) * 0.999);
    expect(r.rMax.get('errante')!).toBeLessThan(o.a * (1 + e) * 1.001);
  });

  it('la Navette ne heurte jamais Diapason ni Soufflet, la Bulle reste au-dessus de Soufflet', () => {
    expect(r.navetteMarge).toBeGreaterThan(1.3);
    expect(r.bulleMarge).toBeGreaterThan(1.1);
  });

  it('les lunes restent liées à leur planète', () => {
    for (const b of r.dyn) {
      if (b.def.parents[0] === 'veilleuse') continue;
      expect(r.rMax.get(b.def.id)!, b.def.id).toBeLessThan(4000);
    }
  });
});
