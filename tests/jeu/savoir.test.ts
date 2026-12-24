import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Savoir, type Stockage } from '../../src/jeu/savoir';
import { Monde } from '../../src/monde/monde';
import { lieuAPortee, poserLieux } from '../../src/jeu/lieux';

const u = universe as unknown as Universe;

class Memoire implements Stockage {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

describe('savoir persistant', () => {
  it('une visite sans prérequis révèle le lieu et ce que donnent ses personnages', () => {
    const s = new Savoir(u, new Memoire());
    const v = s.visiter('os1', 10);
    expect(v.manque).toEqual([]);
    expect(v.appris).toContain('K-os1');
    expect(v.appris).toContain('F-PEIGNE');
    expect(v.appris).toContain('R-ACCORDS'); // Doyenne Clisse
  });

  it('un lieu dont il manque les prérequis ne livre que son indice', () => {
    const s = new Savoir(u, new Memoire());
    const v = s.visiter('gr1', 1200);
    expect(v.manque.length).toBeGreaterThan(0);
    expect(s.connait('V-CHANT')).toBe(false);
  });

  it('le savoir survit au rechargement et à la boucle', () => {
    const st = new Memoire();
    const a = new Savoir(u, st);
    a.visiter('os1', 10);
    a.finDeBoucle(1320);
    const b = new Savoir(u, st);
    expect(b.connait('F-PEIGNE')).toBe(true);
    expect(b.connait('F-BOUCLE')).toBe(true);
    expect(b.boucles).toBe(1);
  });

  it('une sauvegarde d’avant le renommage garde ce qu’elle savait', () => {
    const m = new Memoire();
    const journal = [{ id: 'F-CODES', boucle: 1, t: 60, lieu: 'os2' }];
    m.setItem('newship.savoir.v1', JSON.stringify({ version: 1, connu: ['F-CODES'], journal }));
    const s = new Savoir(u, m);
    expect(s.connait('F-NOEUD-ENVOL')).toBe(true);
    expect(s.journal()[0]!.id).toBe('F-NOEUD-ENVOL');
  });

  it('toutes les fins sont atteignables en suivant le graphe (parcours glouton)', () => {
    const s = new Savoir(u, new Memoire());
    for (let tour = 0; tour < 40; tour++) for (const l of u.lieux) s.visiter(l.id, 0);
    const fins = s.finsDisponibles().map((f) => f.id);
    expect(fins).toEqual(expect.arrayContaining(['semer', 'denouer', 'transmettre']));
  });
});

describe('pose des lieux', () => {
  const monde = new Monde(u);
  const lieux = poserLieux(u, monde);
  it('les 262 lieux sont posés, sur la surface de leur corps', () => {
    expect(lieux.length).toBe(u.lieux.length);
    for (const l of lieux) {
      if (l.observe) continue;
      const f = monde.formes.get(l.corps)!;
      // Écorce : sur le sol ; volume : une entrée, au bord d'une ouverture au plus.
      expect(Math.abs((f.sec ?? f).sdf(l.p, 0)), l.id).toBeLessThan(f.type === 'ecorce' ? 1 : 6);
    }
  });
  it('le Hamac est à portée quand on s’y tient', () => {
    const h = lieux.find((l) => l.id === 'os12')!;
    expect(lieuAPortee(lieux, 'osier', h.p)?.id).toBe('os12');
  });
});
