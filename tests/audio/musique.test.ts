import { describe, expect, it } from 'vitest';
import { type Scene, choisirMusique } from '../../src/audio/musique/choix';
import { cordePincee, hertz } from '../../src/audio/musique/instruments';
import { THEMES, assombrir } from '../../src/audio/musique/partitions';

const claie: Scene = {
  corps: 'osier',
  altitudeR: 0,
  village_m: 20,
  fin: -1,
  sousTerre: 0,
  jour: 0.5,
  finie: false,
};

describe('Quelle musique, et quand', () => {
  it('Osier au sol, l’espace en l’air, rien sur un monde sans thème', () => {
    expect(choisirMusique(claie, null)).toEqual({
      theme: 'osier',
      presence: 1,
      tension: 0,
      jour: 0.5,
    });
    expect(choisirMusique({ ...claie, altitudeR: 2 }, 'osier').theme).toBe('espace');
    expect(choisirMusique({ ...claie, corps: 'reflux', village_m: Infinity }, null)).toEqual({
      theme: null,
      presence: 0,
      tension: 0,
      jour: 0.5,
    });
  });

  it('entre deux altitudes, le thème en cours tient', () => {
    const s = { ...claie, altitudeR: 0.5 };
    expect(choisirMusique(s, 'osier').theme).toBe('osier');
    expect(choisirMusique(s, 'espace').theme).toBe('espace');
  });

  it('se tait sous terre et à la fin de la boucle ; la tension ne monte qu’après l’alerte', () => {
    expect(choisirMusique({ ...claie, sousTerre: 1 }, 'osier').theme).toBeNull();
    expect(choisirMusique({ ...claie, finie: true }, 'osier').theme).toBeNull();
    expect(choisirMusique({ ...claie, fin: 0 }, 'osier').tension).toBeGreaterThan(0.5);
    expect(choisirMusique({ ...claie, fin: 1 }, 'osier').tension).toBe(1);
  });
});

describe('Partitions', () => {
  for (const [nom, theme] of Object.entries(THEMES))
    it(`${nom} : notes jouables, reproductibles, plus sombres sous tension`, () => {
      for (let i = 0; i < 6 * theme.mesures; i++) {
        const m = Math.floor(i / 3);
        const jour = (i % 3) / 2;
        const calme = theme.jouer(m, { presence: 1, tension: 0, jour });
        expect(theme.jouer(m, { presence: 1, tension: 0, jour })).toEqual(calme);
        for (const n of calme) {
          expect(n.t).toBeGreaterThanOrEqual(0);
          expect(n.t).toBeLessThan(theme.temps);
          expect(n.d).toBeGreaterThan(0);
          expect(n.v).toBeGreaterThan(0);
          expect(n.v).toBeLessThanOrEqual(1);
          expect(n.midi).toBeGreaterThanOrEqual(28);
          expect(n.midi).toBeLessThanOrEqual(100);
        }
        const tendu = theme.jouer(m, { presence: 1, tension: 1, jour });
        expect(tendu.length).toBeGreaterThan(calme.length);
        for (const n of tendu) expect(assombrir(n.midi)).toBe(n.midi);
      }
    });

  it('Lisière : nuit, aube et jour ne sonnent pas pareil', () => {
    const jeu = (jour: number): string[] =>
      [
        ...new Set(
          [...Array(16).keys()].flatMap((m) =>
            THEMES.lisiere.jouer(m, { presence: 0, tension: 0, jour }).map((n) => n.instrument),
          ),
        ),
      ].sort();
    expect(jeu(0)).toEqual(['cloche', 'nappe', 'verre']);
    expect(jeu(0.5)).toEqual(['basse', 'cloche', 'corde', 'flute', 'nappe']);
    expect(jeu(1)).toEqual(['basse', 'flute', 'nappe', 'verre']);
  });

  it('Diapason ne frotte jamais avec l’accord du Chant (do, sol, mi)', () => {
    for (let m = 0; m < 16; m++)
      for (const n of THEMES.diapason.jouer(m, { presence: 0, tension: 0, jour: 0.5 }))
        if (n.instrument !== 'basse') expect([0, 2, 4, 7, 9]).toContain(n.midi % 12);
  });

  it('la corde pincée est juste et ne sature pas', () => {
    const sr = 44100;
    for (const midi of [40, 60, 79]) {
      const x = cordePincee(hertz(midi), sr, 1.5);
      const energie = (cents: number): number => {
        const f = hertz(midi) * 2 ** (cents / 1200);
        let a = 0;
        let b = 0;
        for (let i = 2000; i < 46000; i++) {
          const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - 2000)) / 44000);
          a += w * x[i]! * Math.cos((2 * Math.PI * f * i) / sr);
          b += w * x[i]! * Math.sin((2 * Math.PI * f * i) / sr);
        }
        return a * a + b * b;
      };
      expect(energie(0)).toBeGreaterThan(energie(-12));
      expect(energie(0)).toBeGreaterThan(energie(12));
      expect(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeLessThanOrEqual(1);
    }
  });
});
