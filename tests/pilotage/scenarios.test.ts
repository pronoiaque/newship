import { describe, expect, it } from 'vitest';
import { PILOTAGE, VAISSEAU } from '../../src/config/valeurs';
import { commandesNeutres } from '../../src/physique/vaisseau';
import { ShipAutopilotService } from '../../src/pilotage/service';
import { H, monde, nasse, voler } from './vol';

/** Six scénarios chiffrés, sur les vrais astres et la vraie propulsion (docs/PILOTAGE.md §6). */
describe('pilote d’appoint : scénarios de validation', () => {
  it('1. voisine : du sol d’Osier à Bobine en moins de 90 s, sans dépasser de 1 m', () => {
    const v = nasse('osier', 300);
    const p = new ShipAutopilotService(monde);
    p.engager('APPROACH', 'bobine');
    const b = voler(p, v, 300, 90);
    expect(p.lecture.etat).toBe('SETTLE');
    expect(b.depasse).toBeLessThan(1);
    expect(v.degats).toBe(0);
    // Il tient sa place 20 s : moins d'un mètre d'écart.
    voler(p, v, b.t, 20, () => false);
    expect(Math.abs(p.lecture.reste_m)).toBeLessThan(1);
    expect(p.lecture.derive_ms).toBeLessThan(0.5);
  });

  it('2. planète sur l’axe : Lisière → Escarbille contourne et ne touche rien', () => {
    const v = nasse('lisiere', 600);
    const p = new ShipAutopilotService(monde);
    p.engager('APPROACH', 'escarbille');
    const b = voler(p, v, 600, 110);
    expect(b.etats).toContain('AVOID_LINE_OF_SIGHT');
    expect(p.lecture.etat).toBe('SETTLE');
    expect(v.degats).toBe(0);
  });

  it('3. étoile sur l’axe : Osier → l’Ombrelle garde 200 m au-dessus de la Veilleuse', () => {
    const v = nasse('osier', 300);
    const p = new ShipAutopilotService(monde);
    p.engager('APPROACH', 'ombrelle');
    const b = voler(p, v, 300, 200, undefined, ['veilleuse']);
    expect(p.lecture.etat).toBe('SETTLE');
    expect(b.frole).toBeGreaterThan(200);
  });

  it('4. cible rapide : l’Errante (plus de 100 m/s) est rejointe et suivie à 0,5 m/s près', () => {
    const v = nasse('osier', 620);
    const p = new ShipAutopilotService(monde);
    p.engager('APPROACH', 'errante');
    const b = voler(p, v, 620, 130);
    expect(p.lecture.etat).toBe('SETTLE');
    // Plusieurs zones d'influence traversées, sans à-coup de vitesse relative.
    expect(b.corps.size).toBeGreaterThan(2);
    voler(p, v, b.t, 15, () => false);
    expect(Math.abs(p.lecture.rapprochement_ms)).toBeLessThan(0.5);
    expect(p.lecture.derive_ms).toBeLessThan(0.5);
  });

  it('5. changement de cible en plein freinage : pas d’à-coup, et la nouvelle est atteinte', () => {
    const v = nasse('osier', 300);
    const p = new ShipAutopilotService(monde);
    p.engager('APPROACH', 'bobine');
    const b = voler(p, v, 300, 90, () => p.lecture.etat === 'BRAKE');
    expect(p.lecture.etat).toBe('BRAKE');
    let avant = p.pas(H, b.t, v, commandesNeutres()).poussee;
    p.engager('APPROACH', 'pelote');
    let saut = 0;
    let t = b.t;
    for (let i = 0; i < 120; i++) {
      const c = p.pas(H, t, v, commandesNeutres());
      for (const k of ['x', 'y', 'z'] as const)
        saut = Math.max(saut, Math.abs(c.poussee[k] - avant[k]));
      avant = c.poussee;
      v.pas(H, t, c);
      t += H;
    }
    // La poussée monte en `montee_s`, jamais d'un coup.
    expect(saut).toBeLessThanOrEqual(H / PILOTAGE.adaptateur.montee_s + 1e-9);
    voler(p, v, t, 150);
    expect(p.lecture.cible).toBe('pelote');
    expect(p.lecture.etat).toBe('SETTLE');
    expect(v.degats).toBe(0);
  });

  it('6. forte pesanteur : décolle de Soufflet (12 m/s²) et garde plus de la moitié du plein', () => {
    const v = nasse('soufflet', 500);
    const p = new ShipAutopilotService(monde);
    p.engager('APPROACH', 'navette');
    voler(p, v, 500, 140);
    expect(p.lecture.etat).toBe('SETTLE');
    expect(v.degats).toBe(0);
    expect(v.carburant).toBeGreaterThan(VAISSEAU.carburant_s / 2);
  });
});
