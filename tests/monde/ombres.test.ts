import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { rayonEtoile } from '../../src/monde/rails';
import {
  ANNEAU_OURLET,
  SasOmbre,
  VOILE_OMBRELLE,
  aLOmbre,
  aireIntersectionCercles,
  anneauOurlet,
  eclairement,
  occultationAnneau,
  occultationSphere,
  occulteursDe,
  rayonOmbrePleine,
} from '../../src/monde/ombres';
import { add, scale, v3 } from '../../src/physics/vec3';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;

/** Rayon maximal (par dichotomie) pour lequel `eclairement` reste strictement nul. */
function rayonOmbreDichotomie(t: number, R0 = 2000, duree = 1320): number {
  const rE = rayonEtoile(R0, t, duree);
  const etoile = v3(0, 0, -VOILE_OMBRELLE.distanceEtoile);
  const voile = {
    type: 'disque' as const,
    centre: v3(0, 0, 0),
    normale: v3(0, 0, -1),
    rayon: VOILE_OMBRELLE.rayon,
  };
  let lo = 0;
  let hi: number = VOILE_OMBRELLE.rayon;
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi);
    const p = v3(mid, 0, VOILE_OMBRELLE.decalageNacelle);
    if (eclairement(p, etoile, rE, [voile]) === 0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

describe('ombres entre astres — géométrie', () => {
  it('aireIntersectionCercles : disjoint, inclus, partiel symétrique', () => {
    expect(aireIntersectionCercles(10, 5, 20)).toBe(0);
    expect(aireIntersectionCercles(10, 5, 15)).toBe(0);
    expect(aireIntersectionCercles(10, 5, 3)).toBeCloseTo(Math.PI * 25, 6);
    expect(aireIntersectionCercles(5, 10, 0)).toBeCloseTo(Math.PI * 25, 6);
    const a = aireIntersectionCercles(10, 10, 10);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(Math.PI * 100);
    expect(aireIntersectionCercles(10, 7, 12)).toBeCloseTo(aireIntersectionCercles(7, 10, 12), 8);
  });

  it('occultationSphere : plein soleil, ombre pleine, pénombre, derrière le point ou l’étoile', () => {
    const etoile = v3(0, 0, 0);
    const rE = 100;
    const sphere = { type: 'sphere' as const, centre: v3(1000, 0, 0), rayon: 200 };
    expect(occultationSphere(v3(1500, 0, 0), etoile, rE, sphere)).toBe(1);
    expect(occultationSphere(v3(1500, 500, 0), etoile, rE, sphere)).toBe(0);
    // Sphère derrière le point (entre le point et rien)
    expect(occultationSphere(v3(500, 0, 0), etoile, rE, sphere)).toBe(0);
    // Sphère derrière l'étoile
    expect(occultationSphere(v3(-500, 0, 0), etoile, rE, sphere)).toBe(0);
    // Pénombre continue (angle de séparation ~0,34 rad entre aO−aS ~0,28 et aO+aS ~0,41)
    const pen = occultationSphere(v3(1500, 300, 0), etoile, rE, sphere);
    expect(pen).toBeGreaterThan(0);
    expect(pen).toBeLessThan(1);
  });
});

describe('ombres — tableau de l’Ombrelle', () => {
  const attendus: readonly [number, number][] = [
    [0, 55],
    [17 * 60, 50],
    [18 * 60, 44],
    [20 * 60, 28],
    [21 * 60 + 59, 14],
  ];

  it('reproduit le rayon d’ombre pleine à ±1 m près sur toute la boucle', () => {
    for (const [t, attendu] of attendus) {
      const rE = rayonEtoile(2000, t, 1320);
      const analytique = rayonOmbrePleine(
        VOILE_OMBRELLE.rayon,
        rE,
        VOILE_OMBRELLE.distanceEtoile,
        VOILE_OMBRELLE.decalageNacelle,
      );
      const parRayon = rayonOmbreDichotomie(t);
      expect(Math.abs(analytique - attendu), `analytique à t=${t}s`).toBeLessThanOrEqual(1);
      expect(Math.abs(parRayon - attendu), `eclairement à t=${t}s`).toBeLessThanOrEqual(1);
    }
  });

  it('garde la salle om14 (rayon 8 m) à l’ombre jusqu’à 21:59', () => {
    const etoile = v3(0, 0, -VOILE_OMBRELLE.distanceEtoile);
    const voile = {
      type: 'disque' as const,
      centre: v3(0, 0, 0),
      normale: v3(0, 0, -1),
      rayon: VOILE_OMBRELLE.rayon,
    };
    const rE = rayonEtoile(2000, 21 * 60 + 59, 1320);
    expect(eclairement(v3(8, 0, VOILE_OMBRELLE.decalageNacelle), etoile, rE, [voile])).toBe(0);
    expect(
      eclairement(v3(20, 0, VOILE_OMBRELLE.decalageNacelle), etoile, rE, [voile]),
    ).toBeGreaterThan(0);
  });
});

describe('ombres — Frimas et Grésil (vrai Monde)', () => {
  const monde = new Monde(u);

  it('Grésil est à l’ombre de Frimas à 0:00 et 21:59, et éclairé à 11:00', () => {
    for (const [t, attenduOmbre] of [
      [0, true],
      [660, false],
      [1319, true],
    ] as const) {
      const etoile = monde.rails.position('veilleuse', t);
      const rE = monde.rails.rayon('veilleuse', t);
      const gresil = monde.rails.position('gresil', t);
      const occ = occulteursDe(monde.rails, 'gresil', t);
      expect(occ).toHaveLength(1);
      expect(aLOmbre(gresil, etoile, rE, occ), `t=${t}s`).toBe(attenduOmbre);
    }
  });
});

describe('ombres — anneau d’Ourlet, trous et SasOmbre', () => {
  it('masque derrière l’anneau plein et laisse passer une tache de lumière par un trou de 30°', () => {
    const etoile = v3(-32500, 0, 0);
    const rE = 2000;
    const centre = v3(0, 0, 0);
    const plein = {
      type: 'anneau' as const,
      centre,
      normale: v3(0, 1, 0),
      rayonInterne: ANNEAU_OURLET.rayonInterne,
      rayonExterne: ANNEAU_OURLET.rayonExterne,
      axeZero: v3(1, 0, 0),
    };
    const avecTrou = {
      ...plein,
      // Trou centré sur +X (0 rad), face à un point à +X de l'étoile.
      trous: [{ debut_rad: (-15 * Math.PI) / 180, largeur_rad: (30 * Math.PI) / 180 }],
    };
    // Soleil à -X, point à +X légèrement sous le plan de l'anneau : le rayon traverse +X vers -X ?
    // Non : pour passer par +X de l'anneau (rayon ~900 m), plaçons le soleil au-dessus (-X, +Y).
    const soleilHaut = v3(-32500, 12000, 0);
    const p = v3(900 + 2700, -1000, 0); // droite vers (-32500,12000) coupe y=0 près de x=900
    expect(occultationAnneau(p, soleilHaut, 500, plein)).toBeGreaterThan(0.9);
    expect(eclairement(p, soleilHaut, 500, [avecTrou])).toBeGreaterThan(0.5);

    // anneauOurlet crée bien `chutes` trous espacés de 120°
    const a2 = anneauOurlet(centre, 0, 2);
    expect(a2.trous).toHaveLength(2);
    expect(a2.trous![0]!.largeur_rad).toBeCloseTo((30 * Math.PI) / 180, 6);
    expect(a2.trous![1]!.debut_rad - a2.trous![0]!.debut_rad).toBeCloseTo((2 * Math.PI) / 3, 6);

    // Union sphère + anneau sans double comptage (résultat toujours dans [0, 1]).
    const sphere = { type: 'sphere' as const, centre, rayon: 400 };
    const pDerriere = add(centre, scale(v3(1, -0.02, 0), 2880));
    const e = eclairement(pDerriere, etoile, rE, [sphere, plein]);
    expect(e).toBeGreaterThanOrEqual(0);
    expect(e).toBeLessThanOrEqual(1);
  });

  it('SasOmbre tient 3 s de lumière sans battement et se referme après 5 s continues', () => {
    const sas = new SasOmbre(5);
    expect(sas.mettreAJour(false, 1)).toBe(false);
    expect(sas.mettreAJour(true, 1)).toBe(true);
    // Bref retour de soleil (3 s) entre l'anneau et la planète : reste ouvert.
    expect(sas.mettreAJour(false, 1)).toBe(true);
    expect(sas.mettreAJour(false, 2)).toBe(true);
    // Retour à l'ombre : le compteur repart à zéro.
    expect(sas.mettreAJour(true, 0.5)).toBe(true);
    expect(sas.mettreAJour(false, 4.9)).toBe(true);
    expect(sas.mettreAJour(false, 0.1)).toBe(false);
    // Réinitialisation manuelle (nouvelle boucle).
    expect(sas.mettreAJour(true, 1)).toBe(true);
    sas.reinitialiser();
    expect(sas.ouvert).toBe(false);
  });
});
