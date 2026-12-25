import { describe, expect, it } from 'vitest';
import { controlerRecits } from '../../src/content/schemaRecits';
import { Entrees } from '../../src/entrees/entrees';
import { inverserTexte } from '../../src/jeu/peigne';
import { Savoir } from '../../src/jeu/savoir';
import { type RepliqueLibre, bavarder, momentDe } from '../../src/pnj/bavardage';
import { peupler } from '../../src/pnj/habitants';
import { type Recit, Recits, varianteDe } from '../../src/recits/recits';
import { type Lecture, Journal } from '../../src/ui/journal';
import type { Ctx } from '../../src/ui/dessin';
import { Legendes } from '../../src/ui/touches';
import { lireFichiers, lireUnivers } from '../../tools/recits/lire';

const u = lireUnivers();
const fichiers = lireFichiers();
const recits = Object.values(fichiers.recits).flatMap((f) => (f as { lieux: Recit[] }).lieux);

describe('contenu', () => {
  it('les récits passent le contrôle', () => {
    expect(controlerRecits(u, fichiers).erreurs).toEqual([]);
  });

  it('le contrôle voit un oubli, un savoir faux, un doublon et une faute de frappe', () => {
    const casse = structuredClone(fichiers) as typeof fichiers & {
      recits: Record<string, { lieux: Recit[] }>;
    };
    const l = casse.recits['envol']!.lieux;
    const parti = l.pop()!.id;
    l[0]!.porte = ['F-FAUX'];
    l[1]!.fragment = l[2]!.fragment;
    l[3]!.description = l[3]!.description.replace(/’/, "'");
    const e = controlerRecits(u, casse).erreurs.join('\n');
    expect(e).toContain(`${parti} oublié`);
    expect(e).toContain('porte F-FAUX');
    expect(e).toContain('même texte que');
    expect(e).toContain('guillemet droit');
  });
});

describe('variantes', () => {
  it('stable dans une boucle, différente à la suivante', () => {
    expect(recits.length).toBeGreaterThan(0);
    for (const r of recits)
      for (let b = 0; b < 6; b++) {
        expect(varianteDe(r, b)).toEqual(varianteDe(r, b));
        expect(varianteDe(r, b).description).not.toBe(varianteDe(r, b + 1).description);
        expect(varianteDe(r, b).fragment).not.toBe(varianteDe(r, b + 1).fragment);
      }
    expect(varianteDe(recits[0]!, 0).fragment).toBe(recits[0]!.fragment);
  });

  it('un lieu non écrit rend null : le jeu garde l’indice', () => {
    expect(new Recits().lieu('os1', 0)).toBeNull();
  });
});

describe('bavardage', () => {
  const h = peupler(() => 30).find((x) => x.id === 'jonc')!;
  const lignes: RepliqueLibre[] = [
    { texte: 'toujours' },
    { texte: 'matin', quand: 'matin' },
    { texte: 'rouge', quand: 'rouge' },
    { texte: 'sait', sait: ['F-X'] },
    { texte: 'ignore', ignore: ['F-X'] },
    { texte: 'insiste', fois: 3 },
  ];
  const dire = (dits: string[], sait: boolean, t: number): string =>
    bavarder(h, lignes, ['courante'], dits, () => sait, t);
  const tout = (sait: boolean, t: number): string[] => {
    const dits: string[] = [];
    for (let i = 0; i < 6; i++) dits.push(dire(dits, sait, t));
    return dits;
  };

  it('suit l’heure, le savoir et l’insistance, sans se répéter tant qu’il reste du neuf', () => {
    expect([0, 599, 600, 1139, 1140].map(momentDe)).toEqual([
      'matin',
      'matin',
      'apres-midi',
      'apres-midi',
      'rouge',
    ]);
    expect(dire([], true, 10)).toBe('sait');
    expect(dire([], false, 10)).toBe('matin');
    expect(dire([], false, 1200)).toBe('rouge');
    expect(tout(false, 10)).not.toContain('sait');
    expect(tout(true, 10)).not.toContain('ignore');
    expect(tout(true, 700)).not.toContain('matin');
    const dits = tout(false, 10).slice(0, 5);
    expect(new Set(dits).size).toBe(5);
    expect(dits.indexOf('insiste')).toBeGreaterThanOrEqual(2);
  });

  it('quand tout est dit, reprend le plus ancien', () => {
    const dits = tout(false, 10);
    expect(dits[5]).toBe(dits[0]);
  });
});

describe('page de lecture du carnet', () => {
  const monter = () => {
    const s = new Savoir(u, null);
    const j = new Journal(u, s, new Legendes(new Entrees(null, () => []), 'fr-FR'), () => {});
    const ecrits = (): string => {
      const t: string[] = [];
      const ctx = new Proxy({} as Record<string, unknown>, {
        get: (o, k) =>
          k === 'measureText'
            ? (x: string) => ({ width: x.length * 12 })
            : k === 'fillText'
              ? (x: string) => t.push(x)
              : (o[k as string] ?? (() => undefined)),
        set: (o, k, v) => ((o[k as string] = v), true),
      }) as unknown as Ctx;
      j.dessiner(ctx, 1);
      return t.join(' ');
    };
    return { s, j, ecrits };
  };
  const page = (o: Partial<Lecture>): Lecture => ({
    lieu: 're3',
    corps: 'reflux',
    nom: 'L’Archive',
    titre: 'Un nœud',
    voix: 'tisserand',
    indice: 'Indice',
    description: 'Je vois',
    fragment: 'La mélodie revient',
    ...o,
  });

  it('sur Reflux, un nœud est illisible jusqu’à F-REFLUX-SENS, puis se retourne', () => {
    const { s, j, ecrits } = monter();
    j.ouvrir(page({}));
    expect(ecrits()).toContain(inverserTexte('La mélodie revient'));
    expect(j.retourner()).toBe(false);
    expect(ecrits()).not.toContain('La mélodie revient');
    s.apprendre(['F-REFLUX-SENS'], 0, null);
    expect(ecrits()).toContain('retourner le Peigne');
    const cle = j.cle(1);
    expect(j.retourner()).toBe(true);
    expect(j.cle(1)).not.toBe(cle);
    expect(ecrits()).toContain('La mélodie revient');
  });

  it('ailleurs, ou d’une autre main, le texte est clair', () => {
    for (const o of [{ corps: 'bobine' }, { voix: 'vannier' }] as Partial<Lecture>[]) {
      const { j, ecrits } = monter();
      j.ouvrir(page(o));
      expect(ecrits()).toContain('La mélodie revient');
      expect(j.retourner()).toBe(false);
    }
  });

  it('savoir manquant : l’indice, pas le fragment ; la suite vient à la fermeture', () => {
    const { j, ecrits } = monter();
    let suite = 0;
    j.ouvrir(page({ fragment: '' }), true, () => suite++);
    expect(ecrits()).toContain('Il manque quelque chose');
    expect(suite).toBe(0);
    j.valider();
    expect([suite, j.visible]).toEqual([1, false]);
  });

  it('observé en vol : la page attend que le carnet s’ouvre', () => {
    const { j, ecrits } = monter();
    j.ouvrir(page({ corps: 'veilleuse' }), false);
    expect([j.visible, j.neuf]).toEqual([false, true]);
    j.basculer();
    expect(ecrits()).toContain('La mélodie revient');
    j.basculer();
    expect(j.visible).toBe(false);
  });
});
