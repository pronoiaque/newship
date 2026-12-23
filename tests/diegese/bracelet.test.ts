import { describe, expect, it } from 'vitest';
import { DIEGESE, JOUEUR } from '../../src/config/valeurs';
import { type InfosBracelet, cleBracelet, dessinerCadran, lireBracelet } from '../../src/ui/cadran';
import { fauxCtx } from './fauxDessin';

const infos = (o: Partial<InfosBracelet> = {}): InfosBracelet => ({
  cap_deg: 0,
  reperes: [],
  o2_s: JOUEUR.o2_s,
  jetpack_s: JOUEUR.jetpack_s,
  gravite: 9.04,
  air: 'Air respirable',
  corps: 'Osier',
  t: 200,
  avertissement: false,
  boucle: null,
  globe: { lat: 12, lon: -98, lieux: [{ lat: 14, lon: -96, visite: true }] },
  message: null,
  ...o,
});

describe('bracelet : valeurs affichées', () => {
  it('perles pleines, puis à moitié, puis vides', () => {
    const n = DIEGESE.perlesJauge;
    expect(lireBracelet(infos()).o2).toBe(n);
    expect(lireBracelet(infos()).jetpack).toBe(n);
    expect(lireBracelet(infos({ o2_s: JOUEUR.o2_s / 2 })).o2).toBeCloseTo(n / 2, 9);
    expect(lireBracelet(infos({ jetpack_s: 3 })).jetpack).toBeCloseTo(
      (3 / JOUEUR.jetpack_s) * n,
      9,
    );
    expect(lireBracelet(infos({ o2_s: -1 })).o2).toBe(0);
  });

  it('alerte d’air en deux temps', () => {
    const a = (o2_s: number): number => lireBracelet(infos({ o2_s })).alerte;
    expect(a(DIEGESE.o2Bas_s + 1)).toBe(0);
    expect(a(DIEGESE.o2Bas_s - 1)).toBe(1);
    expect(a(DIEGESE.o2Critique_s - 1)).toBe(2);
  });

  it('écrit corps, heure, gravité et air sur l’émail', () => {
    const { ctx, textes } = fauxCtx();
    const i = infos();
    dessinerCadran(ctx, lireBracelet(i), i.globe, 1, false);
    const t = textes.map((x) => x.t);
    expect(t).toContain('Osier');
    expect(t).toContain('03:20');
    expect(t).toContain('9,0 m/s²');
    expect(t).toContain('Air respirable');
  });

  it('nomme le repère visé, au passage du nord aussi, et le plus proche des deux', () => {
    const reperes: InfosBracelet['reperes'] = [
      { nom: 'La Nasse', azimut_deg: 355, niveau: 0, distance: 22.4, genre: 'vaisseau' },
      { nom: 'La Hune', azimut_deg: 4, niveau: 1, distance: 143, genre: 'visite' },
    ];
    expect(lireBracelet(infos({ cap_deg: 2, reperes })).bas).toBe('La Nasse\u00a0· 22\u00a0m');
    expect(lireBracelet(infos({ cap_deg: 12, reperes })).bas).toBe('▲ La Hune\u00a0· 140\u00a0m');
    expect(lireBracelet(infos({ cap_deg: 90, reperes })).bas).toBe('');
    expect(lireBracelet(infos({ cap_deg: 2, reperes, message: 'Noté.' })).bas).toBe('Noté.');
  });

  it('ne redessine que si une valeur lue change', () => {
    const cle = (o: Partial<InfosBracelet>, e = 1): string => {
      const i = infos(o);
      return cleBracelet(lireBracelet(i), i.globe, e);
    };
    expect(cle({ t: 200.1, gravite: 9.01, o2_s: 300 })).toBe(cle({ t: 200.9, gravite: 9.04 }));
    expect(cle({ t: 201 })).not.toBe(cle({}));
    expect(cle({}, 1.6)).not.toBe(cle({}));
  });

  it('la taille de texte réglée agrandit l’émail', () => {
    const corps = (e: number): number => {
      const { ctx, textes } = fauxCtx();
      dessinerCadran(ctx, lireBracelet(infos()), null, e, false);
      return textes.find((x) => x.t === '9,0 m/s²')!.px;
    };
    expect(corps(1.3)).toBeGreaterThan(corps(1));
    expect(corps(0.8)).toBeLessThan(corps(1));
  });
});
