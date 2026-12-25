import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import type { Forme } from '../../src/monde/forme/formes';
import {
  CacheBlocs,
  blocsAutour,
  cleBlocId,
  maillerBloc,
  tailleBloc,
} from '../../src/monde/forme/blocs';
import { length, v3 } from '../../src/physics/vec3';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;

function formeSphere(rayon: number): Forme {
  return {
    id: 'sphere-test',
    type: 'volume',
    rayon,
    rayonEnglobant: rayon,
    sdf: (p) => length(p) - rayon,
    couleur: () => [0.7, 0.7, 0.7],
  };
}

/** Arrondit une coordonnée monde au demi-millimètre pour comparer les sommets partagés. */
const cleSommet = (x: number, y: number, z: number): string =>
  `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`;

describe('maillage par blocs 16^3 (B8)', () => {
  it('ignore les blocs lointains et colle à la sphère analytique', () => {
    const sphere = formeSphere(15);
    const cfg = { cellules: 8, pas_m: 1.5 };
    expect(maillerBloc(sphere, { ix: 5, iy: 0, iz: 0 }, 0, cfg)).toBeNull();

    const m = maillerBloc(sphere, { ix: 1, iy: 0, iz: 0 }, 0, cfg);
    expect(m).not.toBeNull();
    expect(m!.indices.length).toBeGreaterThan(0);
    for (let i = 0; i < m!.positions.length; i += 3) {
      const p = {
        x: m!.positions[i]! + m!.centre.x,
        y: m!.positions[i + 1]! + m!.centre.y,
        z: m!.positions[i + 2]! + m!.centre.z,
      };
      expect(Math.abs(sphere.sdf(p, 0))).toBeLessThan(0.5 * cfg.pas_m);
    }
  });

  it('assure la couture exacte sans doublon à travers le plan x = 0', () => {
    const sphere = formeSphere(10);
    const cfg = { cellules: 8, pas_m: 1.5 };
    const L = tailleBloc(cfg);
    // Couvre entièrement la sphère avec des blocs de part et d'autre de x = 0.
    const cles = blocsAutour(v3(0, 0, 0), 16, 12, L);
    const aretes = new Map<string, number>();

    for (const cle of cles) {
      const m = maillerBloc(sphere, cle, 0, cfg);
      if (!m) continue;
      const clePos = (vi: number): string =>
        cleSommet(
          m.positions[vi * 3]! + m.centre.x,
          m.positions[vi * 3 + 1]! + m.centre.y,
          m.positions[vi * 3 + 2]! + m.centre.z,
        );
      for (let i = 0; i < m.indices.length; i += 3) {
        const tri = [m.indices[i]!, m.indices[i + 1]!, m.indices[i + 2]!] as const;
        for (let e = 0; e < 3; e++) {
          const a = clePos(tri[e]!);
          const b = clePos(tri[(e + 1) % 3]!);
          const cleArete = a < b ? `${a}|${b}` : `${b}|${a}`;
          aretes.set(cleArete, (aretes.get(cleArete) ?? 0) + 1);
        }
      }
    }

    expect(aretes.size).toBeGreaterThan(100);
    // Une surface fermée maillée sans trou ni doublon : chaque arête appartient à exactement 2 triangles.
    for (const [k, n] of aretes) {
      expect(n, `arête ${k} partagée par ${n} triangles`).toBe(2);
    }
  });

  it('CacheBlocs : budget, invalidation zonale et remaillage sur changement de version (Maille)', () => {
    const monde = new Monde(u);
    // Maille elle-même ne se remaille plus (son sas est mobile) : on lui prête une version datée.
    const maille = Object.create(monde.formes.get('maille')!) as Forme;
    maille.version = (t) => (t < 100 ? 'avant' : 'après');
    const cache = new CacheBlocs({ cellules: 8, pas_m: 12 });
    const t0 = 0;
    const foyer = v3(0, 0, 0);

    // Budget très serré : ne maille qu'une partie des blocs en une frame.
    const r1 = cache.mettreAJour(maille, foyer, 120, t0, 0.001);
    expect(r1.ajoutes.length).toBeGreaterThanOrEqual(1);
    expect(r1.restants).toBeGreaterThan(0);

    // Budget large : finit tous les blocs.
    const r2 = cache.mettreAJour(maille, foyer, 120, t0, 5000);
    expect(r2.restants).toBe(0);
    const nbTotal = cache.actifs.size;
    expect(nbTotal).toBeGreaterThan(4);

    // Invalidation locale : ne touche qu'un sous-ensemble des blocs.
    const invalides = cache.invaliderZone(v3(0, 0, 0), 10);
    expect(invalides).toBeGreaterThan(0);
    expect(invalides).toBeLessThan(nbTotal);

    // Remaillage au changement de version temporelle (sas ouvert à t = 150 s).
    const r3 = cache.mettreAJour(maille, foyer, 120, 150, 5000);
    expect(r3.ajoutes.length).toBe(nbTotal);
    const premier = cache.actifs.get(cleBlocId(r3.ajoutes[0]!.cle));
    expect(premier?.version).toBe(maille.version?.(150) ?? 0);
  });
});
