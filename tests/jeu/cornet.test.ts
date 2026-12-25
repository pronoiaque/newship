import { describe, expect, it } from 'vitest';
import { CORNET } from '../../src/config/valeurs';
import { Cornet, Ecoute, type EvenementEcoute, GAMME, type GesteCornet, frequence } from '../../src/jeu/cornet'; // prettier-ignore

const DT = 1 / 60;
const RIEN: GesteCornet = { souffle: false, regard: 0, pousse: 0 };

/** Un joueur : il ne touche que le souffle, le regard et les poussées. */
class Musicien {
  readonly cornet = new Cornet();
  readonly recus: EvenementEcoute[] = [];
  constructor(readonly ecoute: Ecoute) {}

  pas(g: Partial<GesteCornet>): void {
    this.cornet.pas(DT, { ...RIEN, ...g });
    this.recus.push(...this.ecoute.pas(DT, this.cornet.hz));
  }

  pendant(s: number, g: Partial<GesteCornet>): void {
    for (let t = 0; t < s - 1e-9; t += DT) this.pas(g);
  }

  /** Au clavier : des poussées, en soufflant à peine pour garder le cornet aux lèvres. */
  viser(degre: number): void {
    const but = GAMME.findIndex((g) => g.degre === degre);
    if (!this.cornet.auxLevres) this.pas({ souffle: true });
    for (let i = 0; i < 12 && Math.abs(this.cornet.h - but) > 0.05; i++) {
      this.pendant(0.05, { pousse: Math.sign(but - this.cornet.h) });
      this.pendant(0.15, {});
    }
  }

  /** À la souris : le regard glisse jusqu'à la note. */
  glisser(degre: number): void {
    const but = GAMME.findIndex((g) => g.degre === degre);
    if (!this.cornet.auxLevres) this.pas({ souffle: true });
    const n = 12;
    const d = ((but - this.cornet.h) * CORNET.regardParNote_rad) / n;
    for (let i = 0; i < n; i++) this.pas({ regard: d });
  }

  note(degre: number, s: number, souris = false): void {
    if (souris) this.glisser(degre);
    else this.viser(degre);
    this.pendant(s, { souffle: true });
    this.pendant(0.1, {});
  }

  accords(): string[] {
    return this.recus.flatMap((e) => (e.type === 'reussi' ? [e.accord] : []));
  }
}

describe('Le cornet : l’instrument', () => {
  it('couvre les six notes, sans quarte, et se réveille entre deux', () => {
    GAMME.forEach((g, i) => expect(frequence(i)).toBeCloseTo(g.hz, 6));
    expect(Math.abs(new Cornet().ecart)).toBeGreaterThan(CORNET.justesse_cents);
  });

  it('une poussée, une note ; tenue, elle n’en fait qu’une', () => {
    const m = new Musicien(new Ecoute());
    m.viser(1);
    expect(m.cornet.h).toBeCloseTo(0, 5);
    m.pendant(1, { pousse: 1 });
    expect(m.cornet.h).toBeCloseTo(1, 5);
  });

  it('se cale seul sur la note la plus proche, et retombe après un silence', () => {
    const c = new Cornet();
    for (let i = 0; i < 60; i++) c.pas(DT, { ...RIEN, souffle: true });
    expect(c.h).toBe(2);
    expect(c.auxLevres).toBe(true);
    for (let i = 0; i < 120; i++) c.pas(DT, RIEN);
    expect(c.auxLevres).toBe(false);
  });
});

describe('Les trois accords', () => {
  for (const souris of [false, true])
    it(`se jouent dans n’importe quel ordre, ${souris ? 'à la souris' : 'au clavier ou à la manette'}`, () => {
      const m = new Musicien(new Ecoute());
      for (const d of [1, 2, 5, 6, 5, 1]) m.note(d, 0.5, souris);
      expect(m.accords()).toEqual(['A-REBOURS']);
      for (const s of [0.85, 0.35, 0.85, 0.35]) m.note(3, s, souris);
      expect(m.accords()).toEqual(['A-REBOURS', 'A-SOUFFLE']);
      m.note(1, 2.2, souris);
      expect(m.accords()).toEqual(['A-REBOURS', 'A-SOUFFLE', 'A-CRISTAL']);
      expect(m.ecoute.ouvert).toBe(true);
    });

  it('après une fausse note, on reprend tout de suite, sans rien annuler', () => {
    const m = new Musicien(new Ecoute());
    for (const d of [1, 2, 5, 3]) m.note(d, 0.4);
    expect(m.recus).toEqual([{ type: 'rompu', endroit: false }]);
    for (const d of [1, 2, 5, 6, 5, 1]) m.note(d, 0.4);
    expect(m.accords()).toEqual(['A-REBOURS']);
  });

  it('la mélodie dans le bon sens ne suffit pas, et le Seuil le dit', () => {
    const m = new Musicien(new Ecoute());
    for (const d of [1, 5, 6, 5, 2, 1]) m.note(d, 0.4);
    expect(m.accords()).toEqual([]);
    expect(m.recus).toContainEqual({ type: 'rompu', endroit: true });
  });

  it('quatre souffles égaux ne font pas le rythme ; une autre note tenue ne fait pas le cristal', () => {
    const m = new Musicien(new Ecoute());
    for (let i = 0; i < 6; i++) m.note(3, 0.6);
    m.note(2, 3);
    expect(m.accords()).toEqual([]);
  });

  it('une porte peut n’attendre qu’un accord (so3)', () => {
    const m = new Musicien(new Ecoute(['A-SOUFFLE']));
    for (const s of [1.2, 0.5, 1.2, 0.5]) m.note(5, s);
    expect(m.ecoute.ouvert).toBe(true);
    m.ecoute.recommencer();
    expect(m.ecoute.ouvert).toBe(false);
  });
});
