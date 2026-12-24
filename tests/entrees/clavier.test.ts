import { describe, expect, it } from 'vitest';
import { Entrees, LIAISONS_DEFAUT, fusionnerReglages } from '../../src/entrees/entrees';
import { niveauDe, permise } from '../../src/entrees/niveaux';
import { HAUTEUR, LARGEUR, cases, dessinerClavier } from '../../src/ui/clavierSouris';

describe('clavier et souris', () => {
  it('toutes les touches par défaut sont sur le dessin, sans se recouvrir', () => {
    const c = cases();
    const codes = c.map((x) => x.code);
    for (const x of Object.values(LIAISONS_DEFAUT).flat()) expect(codes).toContain(x);
    expect(new Set(codes).size).toBe(codes.length);
    c.forEach((a, i) => {
      expect(a.x + a.l).toBeLessThanOrEqual(LARGEUR);
      expect(a.y + a.h).toBeLessThanOrEqual(HAUTEUR);
      for (const b of c.slice(i + 1)) {
        const libre = a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(libre, `${a.code} / ${b.code}`).toBe(true);
      }
    });
  });

  it('changer une touche garde l’autre rang ; un vide libère', () => {
    const e = new Entrees(null, () => []);
    const lier = (rang: number, code: string | null): string[] => {
      e.enRemappage = 'cornet';
      e.rangRemappage = rang;
      e.lier(code);
      expect(e.enRemappage).toBeNull();
      return e.reglages.liaisons.cornet;
    };
    expect(lier(1, 'Mouse3')).toEqual(['KeyG', 'Mouse3']);
    expect(lier(0, 'KeyO')).toEqual(['KeyO', 'Mouse3']);
    // La même touche aux deux rangs n'en fait qu'une.
    expect(lier(0, 'Mouse3')).toEqual(['Mouse3']);
    expect(lier(0, null)).toEqual([]);
  });

  it('d’anciens réglages gagnent la souris et F1 sans perdre leurs touches', () => {
    const { commandes, ...anciennes } = structuredClone(LIAISONS_DEFAUT);
    anciennes.interagir = ['KeyO'];
    const r = fusionnerReglages({ liaisons: anciennes as typeof LIAISONS_DEFAUT });
    expect(r.liaisons.commandes).toEqual(commandes);
    expect(r.liaisons.interagir).toEqual(['KeyO', 'Mouse0']);
    // Une fois enregistrés, un bouton de souris retiré le reste.
    r.liaisons.interagir = ['KeyO'];
    expect(fusionnerReglages(r).liaisons.interagir).toEqual(['KeyO']);
  });

  it('une touche modifiée est marquée, et son texte échappé', () => {
    const svg = dessinerClavier(
      (c) => (c === 'IntlBackslash' ? '<' : c),
      (c) => ({ courts: [], longs: c === 'KeyG' ? ['Cornet'] : [], change: c === 'KeyG' }),
    );
    expect(svg).toMatch(/class="k prise change" data-code="KeyG"/);
    expect(svg).toContain('>&lt;</text>');
  });
});

describe('niveaux de commandes', () => {
  const avec = (
    niveau: 'basique' | 'simple' | 'complet',
    a: 'carte' | 'peigne' | 'interagir',
  ): Entrees => {
    // prettier-ignore
    const e = new Entrees(null, () => []);
    e.reglages.niveau = niveau;
    e.appuyer(a);
    return e;
  };

  it('chaque niveau contient le précédent ; le complet a tout', () => {
    for (const a of Object.keys(LIAISONS_DEFAUT) as (keyof typeof LIAISONS_DEFAUT)[]) {
      if (permise('basique', a)) expect(permise('simple', a), a).toBe(true);
      expect(permise('complet', a), a).toBe(true);
    }
    // De quoi quitter Osier dès le premier niveau, et toujours atteindre les réglages.
    for (const a of [
      'avant',
      'sauter',
      'interagir',
      'monter',
      'descendre',
      'frein',
      'boost',
      'menu',
      'commandes',
    ] as const)
      // prettier-ignore
      expect(niveauDe(a), a).toBe('basique');
  });

  it('une commande au-dessus du niveau ne se déclenche pas, et le jeu peut le dire', () => {
    expect(avec('basique', 'carte').vient('carte')).toBe(false);
    expect(avec('basique', 'carte').refusee()).toBe('carte');
    expect(avec('simple', 'carte').vient('carte')).toBe(true);
    expect(avec('simple', 'peigne').refusee()).toBe('peigne');
    expect(avec('basique', 'interagir').refusee()).toBeNull();
    // Bouton partagé avec une commande permise : elle seule agit, sans message.
    const e = avec('basique', 'carte');
    e.appuyer('interagir');
    expect(e.refusee()).toBeNull();
  });

  it('nouvelle partie : basique ; réglages d’avant les niveaux : complet', () => {
    expect(new Entrees(null, () => []).reglages.niveau).toBe('basique');
    expect(fusionnerReglages({ sensibilite: 2 }).niveau).toBe('complet');
    expect(fusionnerReglages({ niveau: 'simple' }).niveau).toBe('simple');
  });
});
