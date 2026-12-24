import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { VoyageFil, ancresFil, filDepuis } from '../../src/jeu/voyageFil';
import { distance } from '../../src/physics/vec3';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;
const monde = new Monde(u);

function executerTrajet(origine: string, destinationAttendue: string, t0: number): number {
  const voyage = new VoyageFil();
  const dep = voyage.demarrer(monde, origine, t0);
  expect(dep.ok).toBe(true);
  if (!dep.ok) return 0;
  expect(dep.destination).toBe(destinationAttendue);

  const dt = 1 / 60;
  let t = t0;
  let posPrec = voyage.positionMonde;
  let sautMax = 0;
  let termine = false;
  for (let i = 0; i < 120 * 60 && !termine; i++) {
    t += dt;
    const etat = voyage.pas(monde, dt, t);
    const saut = distance(etat.positionMonde, posPrec);
    if (saut > sautMax) sautMax = saut;
    posPrec = etat.positionMonde;
    if (etat.termine) {
      termine = true;
      expect(etat.arrivee?.corps).toBe(destinationAttendue);
      const forme = monde.formes.get(destinationAttendue)!;
      expect(Math.abs(forme.sdf(etat.arrivee!.pLocal, t))).toBeLessThan(1.5);
    }
  }
  expect(termine).toBe(true);
  expect(sautMax).toBeLessThanOrEqual(2);
  return dep.duree_s;
}

describe('voyage par fil continu (J-4)', () => {
  it('refuse avant la jonction (840 s) ou sur un astre sans fil', () => {
    const voyage = new VoyageFil();
    expect(filDepuis(monde, 'osier', 900)).toBeNull();
    expect(voyage.demarrer(monde, 'osier', 900)).toEqual({ ok: false, raison: 'aucun_fil' });
    expect(filDepuis(monde, 'devidoir', 500)?.tendu).toBe(false);
    expect(voyage.demarrer(monde, 'devidoir', 500)).toEqual({ ok: false, raison: 'non_tendu' });
  });

  it('Dévidoir ↔ Rouet : trajet continu ≤ 2 m/image en ~20-35 s après 840 s', () => {
    const dureeAller = executerTrajet('devidoir', 'rouet', 900);
    expect(dureeAller).toBeGreaterThanOrEqual(18);
    expect(dureeAller).toBeLessThanOrEqual(35);
    const dureeRetour = executerTrajet('rouet', 'devidoir', 960);
    expect(dureeRetour).toBeGreaterThanOrEqual(18);
    expect(dureeRetour).toBeLessThanOrEqual(35);
  });

  it('Carène ↔ Dérive et Frimas ↔ Grésil sont parcourus sans saut > 2 m', () => {
    const a = ancresFil(monde, 'carene', 'derive', 300);
    expect(a.longueur_m).toBeGreaterThan(500);
    executerTrajet('carene', 'derive', 220);
    executerTrajet('derive', 'carene', 260);
    executerTrajet('frimas', 'gresil', 300);
    executerTrajet('gresil', 'frimas', 450);
  });

  it('annuler arrête immédiatement le trajet', () => {
    const voyage = new VoyageFil();
    expect(voyage.demarrer(monde, 'devidoir', 900).ok).toBe(true);
    voyage.annuler();
    expect(voyage.actif).toBe(false);
    expect(voyage.pas(monde, 1 / 60, 900).actif).toBe(false);
  });
});
