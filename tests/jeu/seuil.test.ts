import { beforeEach, describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { GRAINE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { GAMME, type GesteCornet } from '../../src/jeu/cornet';
import { poserLieux } from '../../src/jeu/lieux';
import { Savoir } from '../../src/jeu/savoir';
import { SeuilGraine } from '../../src/jeu/seuil';
import { Monde } from '../../src/monde/monde';
import { place } from '../../src/monde/mondes/ouvragesGraine';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const o = monde.formes.get('graine')!.graine!;
const lieu = new Map(poserLieux(monde.univers, monde).map((l) => [l.id, l.p]));
const DT = 1 / 60;
const PAROI = GRAINE.paroi_m;
const RIEN: GesteCornet = { souffle: false, regard: 0, pousse: 0 };

/** Un témoin complet : son corps, son cornet, l'heure. */
class Temoin {
  readonly seuil = new SeuilGraine(o);
  j: Joueur;
  reussis: string[] = [];
  ouvertA: number | null = null;

  constructor(
    p: Vec3,
    public t: number,
  ) {
    this.seuil.reinitialiser();
    this.j = new Joueur(monde, 'graine', p);
    if (length(p) < PAROI + 0.2) this.j.haut = scale(normalize(p), -1);
  }

  /** Une image : le corps et le cornet vivent ensemble, comme dans le jeu. */
  image(g: Partial<GesteCornet>, but: Vec3 | null = null): void {
    const { j, seuil } = this;
    const r = seuil.pas(DT, this.t, { ...RIEN, ...g }, seuil.entend('graine', j.etat.p, this.t));
    this.reussis.push(...r.reussis);
    if (r.ouvre) this.ouvertA = this.t;
    for (let k = 0; k < 2; k++) {
      const c = commandesJoueurNeutres();
      if (but && !seuil.cornet.auxLevres) {
        const d = sub(but, j.etat.p);
        j.cap = normalize(sub(d, scale(j.haut, dot(d, j.haut))));
        c.deplacement.y = 1;
      }
      j.pas(DT / 2, this.t, c);
      this.t += DT / 2;
    }
  }

  pendant(s: number, g: Partial<GesteCornet>): void {
    for (let i = 0; i < s / DT; i++) this.image(g);
  }

  note(degre: number, s: number): void {
    const but = GAMME.findIndex((g) => g.degre === degre);
    const { cornet } = this.seuil;
    if (!cornet.auxLevres) this.image({ souffle: true });
    for (let i = 0; i < 12 && Math.abs(cornet.h - but) > 0.05; i++) {
      this.pendant(0.05, { pousse: Math.sign(but - cornet.h) });
      this.pendant(0.15, {});
    }
    this.pendant(s, { souffle: true });
    this.pendant(0.15, {});
  }

  accords(): void {
    this.note(1, 2.3);
    for (const d of [1, 2, 5, 6, 5, 1]) this.note(d, 0.45);
    this.pendant(2.7, {});
    for (const s of [0.9, 0.35, 0.9, 0.35]) this.note(3, s);
  }

  /** Marche de point en point ; rend vrai s'il arrive. */
  suivre(points: readonly Vec3[]): boolean {
    for (const but of points) {
      const fin = this.t + 12;
      for (;;) {
        const d = sub(but, this.j.etat.p);
        if (length(sub(d, scale(this.j.haut, dot(d, this.j.haut)))) < 0.7) break;
        if (this.t > fin || this.j.mort) return false;
        this.image({}, but);
      }
    }
    return true;
  }
}

describe('Le Seuil de la Graine (gr1)', () => {
  beforeEach(() => o.reinitialiser());
  const gr1 = lieu.get('gr1')!;

  it('le voile ne laisse passer personne tant que les accords ne sont pas joués', () => {
    const a = new Temoin(place(PAROI, 7 / PAROI, 0.6), 1170);
    expect(a.suivre([gr1])).toBe(false);
    expect(length(sub(a.j.etat.p, gr1))).toBeGreaterThan(8);
    expect(a.j.mort).toBeNull();
  });

  it('les trois accords le lèvent, et l’on passe à pied', () => {
    const a = new Temoin(place(PAROI, 7 / PAROI, 0.6), 1170);
    const depart = a.j.etat.p;
    a.accords();
    expect(a.reussis).toEqual(['A-CRISTAL', 'A-REBOURS', 'A-SOUFFLE']);
    expect(a.ouvertA).not.toBeNull();
    // Le cornet aux lèvres, on ne bouge pas.
    expect(length(sub(a.j.etat.p, depart))).toBeLessThan(1);
    a.pendant(GRAINE.voile.leve_s, {});
    expect(a.suivre([gr1])).toBe(true);
    expect(a.j.blessure).toBe(0);
  });

  it('il n’écoute que de 19:00 à 21:30, et de près', () => {
    const s = new SeuilGraine(o);
    const p = place(PAROI, 7 / PAROI, 0.6);
    expect(s.entend('graine', p, 1130)).toBe(false);
    expect(s.entend('graine', p, 1200)).toBe(true);
    expect(s.entend('graine', p, 1295)).toBe(false);
    expect(s.entend('graine', place(PAROI, 1.2, 0), 1200)).toBe(false);
    expect(s.entend('osier', p, 1200)).toBe(false);
  });

  it('à la boucle suivante, le voile est retombé et les accords sont à rejouer', () => {
    o.leverVoile(1200);
    const s = new SeuilGraine(o);
    expect(o.voileLeve).toBe(true);
    s.reinitialiser();
    expect(o.voileLeve).toBe(false);
    expect(s.ecoute.ouvert).toBe(false);
  });
});

describe('La Graine, de l’entrée au choix', () => {
  beforeEach(() => o.reinitialiser());

  it('rejeu complet : entré à 19:30, accords, Seuil, Métier, choix, avant 21:30', () => {
    const savoir = new Savoir(monde.univers, stockage());
    // Ce qu'il a appris ailleurs, avant de venir.
    const seuil = monde.univers.lieux.find((l) => l.id === 'gr1')!;
    const metier = monde.univers.lieux.find((l) => l.id === 'gr2')!;
    const dehors = [...seuil.requis, ...metier.requis.filter((x) => x !== 'V-CHANT')];
    savoir.apprendre(dehors, 0, null);
    expect(savoir.connait('V-CHOIX')).toBe(false);

    // 19:30, posé sur le dos du cocon, à neuf mètres du Seuil.
    const a = new Temoin(place(PAROI + 1.5, 9 / PAROI, 0), 1170);
    expect(a.suivre([place(PAROI, 5.5 / PAROI, Math.PI)])).toBe(true);
    a.pendant(1.5, {});
    expect(dot(a.j.haut, normalize(a.j.etat.p))).toBeLessThan(-0.99);

    a.accords();
    expect(a.ouvertA).not.toBeNull();
    expect(savoir.visiter('gr1', a.t).appris).toContain('V-CHANT');
    a.pendant(GRAINE.voile.leve_s, {});

    // Du Seuil au Métier, par une passerelle de fil.
    const chemin = o.chemins[0]!;
    // On l'aborde par le pied, deux mètres en arrière.
    const recul = normalize(sub(chemin[0]!, chemin[1]!));
    const abord = scale(normalize(add(chemin[0]!, scale(recul, 2))), PAROI);
    expect(a.suivre([abord])).toBe(true);
    expect(a.suivre(chemin.slice(1))).toBe(true);
    const gr2 = lieu.get('gr2')!;
    expect(a.suivre([gr2])).toBe(true);
    expect(length(sub(a.j.etat.p, gr2))).toBeLessThan(2.5);

    expect(savoir.visiter('gr2', a.t).appris).toContain('V-CHOIX');
    expect(savoir.finsDisponibles().length).toBeGreaterThanOrEqual(2);
    expect(a.j.mort).toBeNull();
    expect(a.j.blessure).toBe(0);
    expect(a.t).toBeLessThan(1290);
  });

  it('les trois passerelles mènent au balcon, dans les deux sens, sans tomber', () => {
    for (const c of o.chemins) {
      const a = new Temoin(c[1]!, 1175);
      o.leverVoile(1100);
      expect(a.suivre(c.slice(2))).toBe(true);
      expect(Math.abs(length(a.j.etat.p) - GRAINE.metier.balcon_m)).toBeLessThan(0.5);
      // Arrivé en courant, on ne s'envole pas : une demi-seconde plus tard, on est debout.
      a.pendant(0.5, {});
      expect(a.j.auSol).toBe(true);
      expect(a.suivre([...c].reverse().slice(1, -1))).toBe(true);
      expect(length(a.j.etat.p)).toBeGreaterThan(PAROI - 1.6);
      expect(a.j.blessure).toBe(0);
    }
  });
});

function stockage(): ConstructorParameters<typeof Savoir>[1] {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as ConstructorParameters<typeof Savoir>[1];
}
