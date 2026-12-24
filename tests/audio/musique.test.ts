import { describe, expect, it } from 'vitest';
import { type Scene, choisirMusique } from '../../src/audio/musique/choix';
import { cordePincee, hertz } from '../../src/audio/musique/instruments';
import {
  FREQUENCE_CRISTAL_HZ,
  MELODIE_ARCHIVE,
  MELODIE_REBOURS,
  evaluerRythme,
} from '../../src/jeu/accords';
import { THEMES, assombrir } from '../../src/audio/musique/partitions';

const claie: Scene = {
  corps: 'osier',
  altitudeR: 0,
  village_m: 20,
  fin: -1,
  sousTerre: 0,
  jour: 0.5,
  souffle: 0,
  harpes_m: Infinity,
  reste_s: 900,
  finie: false,
};

describe('Quelle musique, et quand', () => {
  it('Osier au sol, l’espace en l’air, rien sur un monde sans thème', () => {
    expect(choisirMusique(claie, null)).toMatchObject({
      theme: 'osier',
      presence: 1,
      tension: 0,
      jour: 0.5,
    });
    expect(choisirMusique({ ...claie, altitudeR: 2 }, 'osier').theme).toBe('espace');
    expect(choisirMusique({ ...claie, corps: 'ourlet', village_m: Infinity }, null)).toMatchObject({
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

  it('se tait dix secondes avant la supernova, et s’efface près des harpes de Lisière', () => {
    expect(choisirMusique({ ...claie, reste_s: 5 }, 'osier').theme).toBeNull();
    const li = { ...claie, corps: 'lisiere' };
    expect(choisirMusique(li, null).place).toBe(1);
    expect(choisirMusique({ ...li, harpes_m: 50 }, null).place).toBe(0.25);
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
        const calme = theme.jouer(m, { presence: 1, tension: 0, jour, souffle: jour });
        expect(theme.jouer(m, { presence: 1, tension: 0, jour, souffle: jour })).toEqual(calme);
        for (const n of calme) {
          expect(n.t).toBeGreaterThanOrEqual(0);
          expect(n.t).toBeLessThan(theme.temps);
          expect(n.d).toBeGreaterThan(0);
          expect(n.v).toBeGreaterThan(0);
          expect(n.v).toBeLessThanOrEqual(1);
          expect(n.midi).toBeGreaterThanOrEqual(28);
          expect(n.midi).toBeLessThanOrEqual(100);
        }
        const tendu = theme.jouer(m, { presence: 1, tension: 1, jour, souffle: jour });
        expect(tendu.length).toBeGreaterThan(calme.length);
        for (const n of tendu) expect(assombrir(n.midi)).toBe(n.midi);
      }
    });

  it('Lisière : nuit, aube et jour ne sonnent pas pareil', () => {
    const jeu = (jour: number): string[] =>
      [
        ...new Set(
          [...Array(16).keys()].flatMap((m) =>
            THEMES.lisiere
              .jouer(m, { presence: 0, tension: 0, jour, souffle: jour })
              .map((n) => n.instrument),
          ),
        ),
      ].sort();
    expect(jeu(0)).toEqual(['cloche', 'nappe', 'verre']);
    expect(jeu(0.5)).toEqual(['basse', 'cloche', 'corde', 'flute', 'nappe']);
    expect(jeu(1)).toEqual(['basse', 'flute', 'nappe', 'verre']);
  });

  it('Diapason ne frotte jamais avec l’accord du Chant, et tient la note de cristal', () => {
    const { ton, jouer } = THEMES.diapason;
    for (let m = 0; m < 16; m++) {
      const notes = jouer(m, { presence: 0, tension: 0, jour: 0.5, souffle: 0 });
      // Ré, mi, fa dièse, la, si.
      for (const n of notes)
        if (n.instrument !== 'basse') expect([2, 4, 6, 9, 11]).toContain((n.midi + ton) % 12);
      const tenue = notes.find((n) => n.d === THEMES.diapason.temps)!;
      expect(hertz(tenue.midi + ton)).toBeCloseTo(FREQUENCE_CRISTAL_HZ, 1);
    }
  });

  /** Notes d'un instrument sur plusieurs mesures, à la hauteur entendue. */
  const suite = (nom: 'osier' | 'reflux', instrument: string, mesures: number) =>
    [...Array(mesures).keys()].flatMap((m) =>
      THEMES[nom]
        .jouer(m, { presence: 1, tension: 0, jour: 0.5, souffle: 0 })
        .filter((n) => n.instrument === instrument && n.v >= 0.5)
        .sort((a, b) => a.t - b.t)
        .map((n) => n.midi + THEMES[nom].ton),
    );
  /** Degrés des tables (1 = tonique), d'après la première note de la mélodie. */
  const degres = (l: number[], tonique: number): number[] =>
    l.map((x) => ({ 0: 1, 2: 2, 7: 5, 9: 6 })[(x - tonique + 24) % 12]!);

  it('Osier s’ouvre sur la mélodie de l’Archive, Reflux la joue retournée', () => {
    expect(degres(suite('osier', 'flute', 4), 74)).toEqual(MELODIE_ARCHIVE);
    expect(degres(suite('reflux', 'envers', 4), 70)).toEqual(MELODIE_REBOURS);
  });

  it('la percussion de Soufflet est l’accord de souffle', () => {
    const frappes = [0, 1].flatMap((m) =>
      THEMES.soufflet
        .jouer(m, { presence: 0, tension: 0, jour: 0.5, souffle: 1 })
        .filter((n) => n.instrument === 'bois')
        .map((n) => 6 * m + n.t),
    );
    expect(evaluerRythme(frappes.slice(0, 5).map((t) => t * 0.6)).etat).toBe('reussi');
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
