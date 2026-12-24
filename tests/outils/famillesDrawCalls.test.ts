import { describe, expect, it } from 'vitest';
import {
  agregerFamilles,
  classerMaillage,
  formaterFamilles,
} from '../../src/outils/famillesDrawCalls';

describe('classerMaillage', () => {
  it('reconnaît toutes les familles de maillages du projet (y compris PR #39)', () => {
    expect(classerMaillage('tuile-osier-0-1-2')).toBe('tuiles');
    expect(classerMaillage('grotte-chas')).toBe('grottes');
    expect(classerMaillage('vol-rouet')).toBe('volumes');
    expect(classerMaillage('vil-s0-l0-osier')).toBe('village');
    expect(classerMaillage('imp-vil-s1-l2-osier')).toBe('village');
    expect(classerMaillage('veg-herbe')).toBe('vegetation');
    expect(classerMaillage('imp-decor-osier-galet')).toBe('decors');
    expect(classerMaillage('eau-riviere')).toBe('eau');
    expect(classerMaillage('lit-riviere')).toBe('eau');
    expect(classerMaillage('eau-debout-0')).toBe('eau');
    expect(classerMaillage('primitive0', 'habitants')).toBe('habitants');
    expect(classerMaillage('ouvrage-orgues-0')).toBe('ouvrages');
    expect(classerMaillage('balises-ouvrage-pont-1')).toBe('ouvrages');
    expect(classerMaillage('jet-fond')).toBe('ouvrages');
    expect(classerMaillage('machine-roue', 'mecanisme-mat')).toBe('machines');
    expect(classerMaillage('monument-cadran', 'monument-lueur')).toBe('machines');
    expect(classerMaillage('supports-osier')).toBe('supports');
    expect(classerMaillage('balises-signes-osier')).toBe('supports');
    expect(classerMaillage('v-int-ardoise')).toBe('nasse_diegese');
    expect(classerMaillage('v-coque-osier')).toBe('nasse_diegese');
    expect(classerMaillage('v-verre')).toBe('nasse_diegese');
    expect(classerMaillage('repere')).toBe('nasse_diegese');
    expect(classerMaillage('ciel')).toBe('ciel_systeme');
    expect(classerMaillage('fond-etoiles')).toBe('ciel_systeme');
    expect(classerMaillage('veilleuse')).toBe('ciel_systeme');
    expect(classerMaillage('halo')).toBe('ciel_systeme');
    expect(classerMaillage('atm-osier')).toBe('ciel_systeme');
    expect(classerMaillage('imp-lisiere')).toBe('ciel_systeme');
    expect(classerMaillage('anneau-0')).toBe('ciel_systeme');
    expect(classerMaillage('fil')).toBe('ciel_systeme');
    expect(classerMaillage('queue-fil')).toBe('ciel_systeme');
    expect(classerMaillage('brise-emetteur-0')).toBe('faune_effets');
    expect(classerMaillage('lanternes-coque')).toBe('faune_effets');
    expect(classerMaillage('balises-lanternes')).toBe('faune_effets');
    expect(classerMaillage('o')).toBe('faune_effets');
    expect(classerMaillage('pp')).toBe('faune_effets');
    expect(classerMaillage('machin-inconnu')).toBe('autre');
  });
});

describe('agregerFamilles', () => {
  it('calcule moyennes arrondies et max, omet les zéros et trie par moyenne décroissante', () => {
    const agg = agregerFamilles([
      { tuiles: 40, village: 20, eau: 0, ombres: 60 },
      { tuiles: 50, village: 30, eau: 0, ombres: 80 },
      { tuiles: 45, village: 25, ombres: 70 },
    ]);
    expect(Object.keys(agg)).toEqual(['ombres', 'tuiles', 'village']);
    expect(agg.ombres).toEqual({ moyenne: 70, max: 80 });
    expect(agg.tuiles).toEqual({ moyenne: 45, max: 50 });
    expect(agg.village).toEqual({ moyenne: 25, max: 30 });
    expect(formaterFamilles(agg, 2)).toBe('ombres 70 · tuiles 45');
  });

  it('retourne un objet vide sans relevé', () => {
    expect(agregerFamilles([])).toEqual({});
    expect(formaterFamilles({})).toBe('');
  });
});
