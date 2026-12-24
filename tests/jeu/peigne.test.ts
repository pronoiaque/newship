import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import {
  Peigne,
  SAVOIR_LECTURE_REBOURS,
  estNoeudInverse,
  inverserTexte,
  peutLireARebours,
} from '../../src/jeu/peigne';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;

describe('lecture à rebours du Peigne (J-3)', () => {
  it('inverserTexte est strictement involutive sur l’Unicode français et le multi-lignes', () => {
    const echantillons = [
      'Le Pont à rebours est entier entre 15:00 et 19:00.',
      'Écoute l’écho : « trois chants ouvrent la porte du ciel ».\nSeconde ligne à déchiffrer !',
      '',
    ];
    for (const s of echantillons) {
      expect(inverserTexte(inverserTexte(s))).toBe(s);
    }
    expect(inverserTexte(echantillons[0]!)).not.toBe(echantillons[0]);
  });

  it('F-REFLUX-SENS existe dans universe.json et débloque la bascule du Peigne', () => {
    expect(u.connaissances.some((c) => c.id === SAVOIR_LECTURE_REBOURS)).toBe(true);
    expect(peutLireARebours((id) => id === SAVOIR_LECTURE_REBOURS)).toBe(true);
    expect(peutLireARebours(() => false)).toBe(false);
    expect(estNoeudInverse('reflux')).toBe(true);
    expect(estNoeudInverse('osier')).toBe(false);
  });

  it('refuse la bascule avant F-REFLUX-SENS et déchiffre Reflux après', () => {
    const clair = 'L’Archive se souvient de la supernova.';
    const peigne = new Peigne();

    // Avant savoir : Osier lisible, Reflux inversé, bascule refusée.
    expect(peigne.lire(clair, 'osier', false)).toEqual({
      texte: clair,
      lisible: true,
      sens: 'endroit',
      peutBasculer: false,
    });
    const refluxAvant = peigne.lire(clair, 'reflux', false);
    expect(refluxAvant.lisible).toBe(false);
    expect(refluxAvant.texte).toBe(inverserTexte(clair));
    expect(peigne.basculer(false)).toBe(false);
    expect(peigne.sens).toBe('endroit');

    // Après savoir : bascule réussie, Reflux lisible, Osier inversé jusqu'au retour.
    expect(peigne.basculer(true)).toBe(true);
    expect(peigne.sens).toBe('rebours');
    expect(peigne.lire(clair, 'reflux', true)).toEqual({
      texte: clair,
      lisible: true,
      sens: 'rebours',
      peutBasculer: true,
    });
    expect(peigne.lire(clair, 'osier', true).lisible).toBe(false);

    peigne.reinitialiser();
    expect(peigne.sens).toBe('endroit');
  });
});
