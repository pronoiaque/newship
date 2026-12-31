import { describe, expect, it } from 'vitest';
import { centile, moyenneMax, statsFrames } from '../../src/outils/statistiques';
import { PreReglages, niveauDetecte } from '../../src/config/preReglages';
import { PREREGLAGES } from '../../src/config/valeurs';
import { scalingVoulu } from '../../src/engine/adaptiveScaling';
import { cibleTenue } from '../../src/outils/banc';

describe('statistiques du banc', () => {
  it('centile au rang le plus proche', () => {
    const t = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(centile(t, 50)).toBe(50);
    expect(centile(t, 95)).toBe(95);
    expect(centile(t, 99)).toBe(99);
    expect(centile(t, 100)).toBe(100);
    expect(centile([], 50)).toBe(0);
  });

  it('60 i/s réguliers, puis un accroc visible au p99', () => {
    const s = statsFrames(Array(1000).fill(1000 / 60));
    expect(s.ips).toBeCloseTo(60, 1);
    expect(s.p99Ms).toBeCloseTo(16.67, 1);
    const accrocs = [...Array(980).fill(16), ...Array(20).fill(50)];
    const a = statsFrames(accrocs);
    expect(a.p99Ms).toBe(50);
    expect(a.ips1pcBas).toBe(20);
    expect(a.ips).toBeGreaterThan(55);
  });

  it('ignore les durées nulles ou infinies', () => {
    expect(statsFrames([0, Infinity, 20, 20]).images).toBe(2);
    expect(moyenneMax([100, 200, 300])).toEqual({ moyenne: 200, max: 300 });
  });
});

describe('préréglages graphiques', () => {
  const memoire = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => m.set(k, v),
    };
  };

  it('détection : tactile → Moyen (S25 Ultra), sinon Haut (GTX 960)', () => {
    expect(niveauDetecte(true)).toBe('moyen');
    expect(niveauDetecte(false)).toBe('haut');
  });

  it('?preset= prime sur le choix sauvegardé, qui prime sur la détection', () => {
    const s = memoire();
    const a = new PreReglages(s, false);
    expect(a.niveau).toBe('haut');
    a.definir('ultra');
    expect(new PreReglages(s, false).niveau).toBe('ultra');
    expect(new PreReglages(s, false, 'bas').niveau).toBe('bas');
    expect(new PreReglages(s, false, 'n’importe-quoi').niveau).toBe('ultra');
  });

  it('prévient les abonnés au changement, une seule fois par changement', () => {
    const p = new PreReglages(memoire(), true);
    const vus: string[] = [];
    p.surChangement((n) => vus.push(n));
    p.definir('moyen');
    p.definir('bas');
    p.definir('bas');
    expect(vus).toEqual(['bas']);
    expect(p.valeurs).toBe(PREREGLAGES.bas);
  });

  it('la résolution est verrouillée par défaut ; décochée, elle le reste à la visite suivante', () => {
    const s = memoire();
    const p = new PreReglages(s, true);
    let vus = 0;
    p.surResolution(() => vus++);
    expect(p.resolutionFixe).toBe(true);
    p.fixerResolution(true);
    p.fixerResolution(false);
    expect(vus).toBe(1);
    expect(new PreReglages(s, true).resolutionFixe).toBe(false);
    expect(new PreReglages(null, true).resolutionFixe).toBe(true);
  });

  it('verrouillée, la résolution ne bouge pas quand l’image rame ; sinon elle suit le préréglage', () => {
    const ramer = (o: Parameters<typeof scalingVoulu>[1]): number[] => {
      const a = scalingVoulu('moyen', o);
      const debut = a.level;
      for (let i = 0; i < 200; i++) a.update(60);
      return [debut, a.level];
    };
    expect(ramer({ fixe: true, banc: false })).toEqual([1, 1]);
    expect(ramer({ fixe: false, banc: false })).toEqual([1.5, 2]);
    expect(ramer({ fixe: true, banc: true })).toEqual([1.5, 1.5]);
    expect(ramer({ force: 1.25, fixe: false, banc: false })).toEqual([1.25, 1.25]);
  });

  it('les niveaux sont ordonnés : plus haut = plus de détails', () => {
    const n = [PREREGLAGES.bas, PREREGLAGES.moyen, PREREGLAGES.haut, PREREGLAGES.ultra];
    for (let i = 1; i < n.length; i++) {
      expect(n[i]!.scaling).toBeLessThanOrEqual(n[i - 1]!.scaling);
      expect(n[i]!.vegetation).toBeGreaterThan(n[i - 1]!.vegetation);
      expect(n[i]!.squelettesMax).toBeGreaterThan(n[i - 1]!.squelettesMax);
    }
  });
});

describe('critère de réussite du banc', () => {
  it('60 Hz synchronisé (59,9 i/s, p95 17,4 ms) tient la cible de 60 i/s', () => {
    expect(cibleTenue({ ips: 59.9, p95Ms: 17.4 }, 60)).toBe(true);
  });
  it('50 i/s ou des accrocs fréquents ne la tiennent pas', () => {
    expect(cibleTenue({ ips: 50, p95Ms: 20 }, 60)).toBe(false);
    expect(cibleTenue({ ips: 59, p95Ms: 25 }, 60)).toBe(false);
  });
});
