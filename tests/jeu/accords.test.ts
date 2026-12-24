import { describe, expect, it } from 'vitest';
import {
  AccordCristal,
  AccordRebours,
  AccordSouffle,
  FREQUENCE_CRISTAL_HZ,
  MELODIE_ARCHIVE,
  MELODIE_REBOURS,
  SeuilAccords,
  ecartCents,
  evaluerRythme,
} from '../../src/jeu/accords';

describe('trois accords au cornet (J-1)', () => {
  it('AccordCristal guide trop bas / trop haut, valide 2 s justes et gère l’erreur', () => {
    expect(ecartCents(440, 440)).toBeCloseTo(0, 6);
    expect(ecartCents(880, 440)).toBeCloseTo(1200, 6);

    const a = new AccordCristal();
    expect(a.pas(220, 0.2).guidage).toBe('trop_bas');
    expect(a.pas(380, 0.2).guidage).toBe('trop_haut');
    expect(a.pas(220, 0.5).etat).toBe('faux');

    a.recommencer();
    let dernier = a.pas(FREQUENCE_CRISTAL_HZ, 0.5);
    expect(dernier.guidage).toBe('juste');
    for (let i = 0; i < 4; i++) dernier = a.pas(FREQUENCE_CRISTAL_HZ, 0.5);
    expect(dernier.etat).toBe('reussi');
    expect(dernier.progression).toBe(1);
  });

  it('AccordSouffle accepte deux tempos différents, rejette un rythme plat et se recommence', () => {
    // Tempo rapide (long = 0.85 s, bref = 0.35 s)
    expect(evaluerRythme([0, 0.85, 1.2, 2.05, 2.4]).etat).toBe('reussi');
    // Tempo lent ×1.6
    expect(evaluerRythme([1, 2.36, 2.92, 4.28, 4.84]).etat).toBe('reussi');
    // Rythme régulier : faux
    expect(evaluerRythme([0, 1, 2, 3, 4]).etat).toBe('faux');

    const s = new AccordSouffle();
    expect(s.frapper(0).etat).toBe('en_cours');
    expect(s.frapper(1).etat).toBe('en_cours');
    expect(s.frapper(2).etat).toBe('en_cours');
    expect(s.frapper(3).etat).toBe('en_cours');
    expect(s.frapper(4).etat).toBe('faux');

    s.recommencer();
    const temps = [0, 0.85, 1.2, 2.05, 2.4];
    let etat = 'en_cours';
    for (const t of temps) etat = s.frapper(t).etat;
    expect(etat).toBe('reussi');
  });

  it('AccordRebours signale sens_endroit et fausse_note, puis valide la mélodie inversée', () => {
    const r = new AccordRebours();
    let res = r.jouerNote(MELODIE_ARCHIVE[0]!);
    for (let i = 1; i < MELODIE_ARCHIVE.length; i++) res = r.jouerNote(MELODIE_ARCHIVE[i]!);
    expect(res.etat).toBe('faux');
    expect(res.raison).toBe('sens_endroit');

    r.recommencer();
    expect(r.jouerNote(3).raison).toBe('fausse_note');

    r.recommencer();
    let fin = r.jouerNote(MELODIE_REBOURS[0]!);
    for (let i = 1; i < MELODIE_REBOURS.length; i++) fin = r.jouerNote(MELODIE_REBOURS[i]!);
    expect(fin.etat).toBe('reussi');
    expect(fin.progression).toBe(1);
  });

  it('SeuilAccords ne s’ouvre qu’une fois les trois accords validés', () => {
    const seuil = new SeuilAccords();
    expect(seuil.tousJoues).toBe(false);
    expect(seuil.manquants()).toHaveLength(3);
    seuil.valider('A-CRISTAL');
    seuil.valider('A-SOUFFLE');
    expect(seuil.tousJoues).toBe(false);
    expect(seuil.manquants()).toEqual(['A-REBOURS']);
    seuil.valider('A-REBOURS');
    expect(seuil.tousJoues).toBe(true);
    seuil.reinitialiser();
    expect(seuil.tousJoues).toBe(false);
  });
});
