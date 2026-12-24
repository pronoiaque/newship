import { describe, expect, it } from 'vitest';
import { melangeJets, melangeLisiere } from '../../src/audio/mondes';

const nuit = { phase: 'nuit', eclaire: false, depuis: 300, givre: 0.5 } as const;
const aube = { phase: 'bande', eclaire: true, depuis: 100, givre: 0.5 } as const;
const jour = { phase: 'jour', eclaire: true, depuis: 500, givre: 0 } as const;

describe('Lisière à l’oreille', () => {
  it('chaque heure a son bruit, et lui seul', () => {
    const [n, a, j] = [nuit, aube, jour].map((m) => melangeLisiere(m, 0, 1e4));
    expect(n!.craquements).toBeGreaterThan(0);
    expect([n!.gouttes, n!.bourdon]).toEqual([0, 0]);
    expect(a!.gouttes).toBeGreaterThan(3);
    expect([a!.craquements, a!.bourdon]).toEqual([0, 0]);
    expect(j!.bourdon).toBe(1);
    expect([j!.gouttes, j!.craquements]).toEqual([0, 0]);
  });

  it('sous terre, le dehors s’éloigne et la roche souffle', () => {
    const m = melangeLisiere(jour, 1, 1e4);
    expect(m.souffleChaud).toBe(1);
    expect(m.bourdon).toBeLessThan(0.2);
  });

  it('les Tours de fil montent en chauffant, et se taisent au loin', () => {
    expect(melangeLisiere(jour, 0, 20).noteHarpes).toBeGreaterThan(
      melangeLisiere(nuit, 0, 20).noteHarpes,
    );
    expect(melangeLisiere(jour, 0, 200).harpes).toBe(0);
  });
});

describe('Escarbille à l’oreille', () => {
  it('siffle avant, gronde pendant, se tait après', () => {
    const m = (depuis: number) => melangeJets(depuis, 180, 8, 15, 5);
    expect(m(100)).toMatchObject({ sifflement: 0, grondement: 0 });
    expect(m(178).sifflement).toBeGreaterThan(m(170).sifflement);
    expect(m(2).grondement).toBeGreaterThan(0.8);
    expect(m(2).sifflement).toBe(0);
  });
});
