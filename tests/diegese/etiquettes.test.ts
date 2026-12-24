import { describe, expect, it } from 'vitest';
import { type Action, Entrees, type ManetteLue } from '../../src/entrees/entrees';
import {
  ATLAS_PX,
  ETIQUETTES,
  type NomEtiquette,
  PANCARTES,
  caseEtiquette,
  casePancarte,
  dessinerAtlas,
} from '../../src/ui/etiquettes';
import { BOUTONS_STANDARD, BOUTONS_T16000M, Legendes, nomTouche } from '../../src/ui/touches';
import { fauxCtx } from './fauxDessin';

const atlas = (l: Legendes, echelle = 1): ReturnType<typeof fauxCtx>['textes'] => {
  const { ctx, textes } = fauxCtx();
  dessinerAtlas(ctx, l, echelle);
  return textes;
};
/** Textes écrits dans la case d'une étiquette. */
const dans = (l: Legendes, nom: NomEtiquette, echelle = 1): string[] => {
  const c = caseEtiquette(nom);
  return atlas(l, echelle)
    .filter((t) => t.x >= c.x && t.x <= c.x + c.l && t.y >= c.y && t.y <= c.y + c.h)
    .map((t) => t.t);
};
const REPOS_T16000M = [0, 0, 0, 0, 0, 0, 0, 0, 0, 3.28];
const pad = (
  id: string,
  n = 17,
): ManetteLue & { buttons: { pressed: boolean; value: number }[] } => ({
  id,
  mapping: 'standard',
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: n }, () => ({ pressed: false, value: 0 })),
});

describe('étiquettes du monde', () => {
  it('suivent une touche remappée', () => {
    const e = new Entrees(null, () => []);
    const l = new Legendes(e, 'fr-FR');
    const avant = l.signature;
    expect(dans(l, 'asseoir')).toEqual(['F', 'S’asseoir']);
    e.reglages.liaisons.interagir = ['KeyU'];
    expect(l.signature).not.toBe(avant);
    expect(dans(l, 'asseoir')).toEqual(['U', 'S’asseoir']);
    expect(dans(l, 'selever')).toContain('U');
    e.reglages.liaisons.monter = ['ShiftRight'];
    expect(dans(l, 'decoller')).toContain('Maj D');
  });

  it('gravent la lettre du clavier réel (AZERTY, QWERTY, disposition lue)', () => {
    const e = new Entrees(null, () => []);
    expect(new Legendes(e, 'fr-FR').touches('deplacer')).toEqual(['Z', 'Q', 'S', 'D']);
    expect(new Legendes(e, 'en-US').touches('deplacer')).toEqual(['W', 'A', 'S', 'D']);
    // La carte est sur la touche marquée « M » des deux claviers.
    expect(new Legendes(e, 'fr-FR').touches('carte')).toEqual(['M']);
    expect(new Legendes(e, 'en-US').touches('carte')).toEqual(['M']);
    expect(nomTouche('KeyY', new Map([['KeyY', 'z']]), false)).toBe('Z');
    expect(nomTouche('Numpad8', null, true)).toBe('Pavé 8');
  });

  it('passent à la manette dès qu’on la touche, et reviennent au clavier', () => {
    const p = pad('Xbox 360 Controller (STANDARD GAMEPAD)');
    const e = new Entrees(null, () => [p]);
    const l = new Legendes(e, 'fr-FR');
    e.lire();
    expect(dans(l, 'asseoir')).toContain('F');
    p.buttons[2] = { pressed: true, value: 1 };
    e.lire();
    expect(dans(l, 'asseoir')).toContain('X');
    expect(l.touches('deplacer')).toEqual(['Stick G']);
    e.peripherique = 'clavier';
    expect(dans(l, 'asseoir')).toContain('F');
  });

  it.each([
    ['manette standard', 'Xbox 360 Controller (STANDARD GAMEPAD)', BOUTONS_STANDARD],
    ['T.16000M', 'T.16000M (Vendor: 044f Product: b10a)', BOUTONS_T16000M],
  ] as const)('la table des boutons dit ce que lit le jeu : %s', (_, id, table) => {
    for (const [bouton, action] of table) {
      // Le vrai T.16000M : dix axes, le chapeau sur le dernier (au repos, hors de [-1, 1]).
      const p = {
        ...pad(id),
        ...(id.startsWith('T.') ? { mapping: '', axes: REPOS_T16000M } : {}),
      };
      const e = new Entrees(null, () => [p]);
      e.lire();
      p.buttons[bouton] = { pressed: true, value: 1 };
      e.lire();
      expect(e.vient(action) || e.enfoncee(action), `${bouton} → ${action}`).toBe(true);
    }
  });

  it('une sauvegarde de touches plus ancienne garde les actions nouvelles', () => {
    const memoire = new Map<string, string>([
      ['newship.entrees.v1', JSON.stringify({ liaisons: { interagir: ['KeyU'] } })],
    ]);
    const g = globalThis as { localStorage?: unknown };
    const avant = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => memoire.get(k) ?? null, setItem: () => undefined },
    });
    try {
      const e = new Entrees(null, () => []);
      expect(e.reglages.liaisons.interagir).toEqual(['KeyU']);
      expect(e.reglages.liaisons.bracelet).toEqual(['KeyB']);
    } finally {
      if (avant) Object.defineProperty(globalThis, 'localStorage', avant);
      else delete g.localStorage;
    }
  });

  it('toutes les actions du joueur sont apprises quelque part dans le monde', () => {
    const vues = new Set<string>([
      ...Object.values(ETIQUETTES).flatMap((x) => [...x.gestes]),
      ...PANCARTES.flatMap((p) => p.lignes.flatMap((x) => [...x.gestes])),
    ]);
    const attendues: (Action | string)[] = [
      'deplacer',
      'regarder',
      'sauter',
      'courir',
      'interagir',
      'bracelet',
      'journal',
      'carte',
      'cornet',
      'lampe',
      'enregistreur',
      'peigne',
      'menu',
      'poussee',
      'verticale',
      'piloter',
      'roulis',
      'boost',
      'frein',
      'assistance',
      'verrou',
      'cibleSuiv',
      'ciblePrec',
      'rejoindre',
      'caler',
    ];
    for (const a of attendues) expect(vues, a).toContain(a);
  });

  it('les cases de l’atlas ne se recouvrent pas et tiennent dedans', () => {
    const cases = [
      ...PANCARTES.map((_, i) => casePancarte(i)),
      ...(Object.keys(ETIQUETTES) as NomEtiquette[]).map(caseEtiquette),
    ];
    cases.forEach((a, i) => {
      expect(a.x + a.l).toBeLessThanOrEqual(ATLAS_PX);
      expect(a.y + a.h).toBeLessThanOrEqual(ATLAS_PX);
      for (const b of cases.slice(i + 1))
        expect(a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(
          true,
        );
    });
  });

  it('la taille de texte agrandit les étiquettes sans déborder', () => {
    const l = new Legendes(new Entrees(null, () => []), 'fr-FR');
    const corps = (e: number): number => atlas(l, e).find((t) => t.t === 'Marcher')!.px;
    expect(corps(1.4)).toBeGreaterThan(corps(1));
    for (const t of atlas(l, 1.6)) expect(t.x).toBeGreaterThanOrEqual(0);
  });
});
