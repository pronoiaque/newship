import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MECANISMES } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import {
  type Mouvement,
  NOMS_MECANISMES,
  SITES,
  placerMecanismes,
  sdMecanismes,
  valeur,
} from '../../src/monde/mecanismes';
import { Monde } from '../../src/monde/monde';
import { add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'));
const u = lire('content/universe.json') as Universe;
const mv = lire('content/mecanismes.json') as Record<string, Mouvement>;
const monde = new Monde(u);
const lieux = poserLieux(u, monde);
const poses = placerMecanismes(lieux, (c) => monde.formes.get(c), mv);

describe('mécanismes', () => {
  it('les onze ont leur modèle et leur mouvement', () => {
    for (const n of NOMS_MECANISMES) {
      expect(mv[n], n).toBeDefined();
      expect(existsSync(new URL(`../../public/assets/mecanismes/${n}.glb`, import.meta.url))).toBe(true); // prettier-ignore
      expect(mv[n]!.hauteur_m).toBeGreaterThan(0.8);
      expect(mv[n]!.hauteur_m).toBeLessThan(4.5);
    }
  });

  it('chaque cycle boucle sans saut, et ses parents existent', () => {
    for (const [n, m] of Object.entries(mv)) {
      const noms = new Set(m.groupes.map((g) => g.nom));
      for (const g of m.groupes) {
        if (g.parent && g.parent !== 'socle')
          expect(noms.has(g.parent), `${n}/${g.nom}`).toBe(true);
        const saut = g.cles.at(-1)![1] - g.cles[0]![1];
        const tours = saut / (2 * Math.PI);
        if (g.type === 'tourne')
          expect(Math.abs(tours - Math.round(tours)), `${n}/${g.nom}`).toBeLessThan(0.002);
        // Un retour brusque n'est permis qu'à une pièce qui se cache entre deux passages.
        else expect(Math.abs(saut), `${n}/${g.nom}`).toBeLessThan(0.002);
      }
    }
  });

  it('interpole entre les clés, et avant l’heure zéro', () => {
    const g = { cles: [[0, 0], [0.5, 2], [1, 0]] as const }; // prettier-ignore
    expect(valeur(g, 10, 2.5)).toBeCloseTo(1);
    expect(valeur(g, 10, 17.5)).toBeCloseTo(1);
    expect(valeur(g, 10, -2.5)).toBeCloseTo(1);
  });

  it('chacun a une place, posé au sol et sans rien toucher', () => {
    for (const n of NOMS_MECANISMES)
      expect(poses.filter((p) => p.nom === n).map((p) => p.lieu), n).toEqual([...SITES[n]]); // prettier-ignore
    for (const p of poses) {
      const f0 = monde.formes.get(p.corps)!;
      const f = f0.sec ?? f0;
      const l = lieux.find((x) => x.id === p.lieu)!;
      const ou = `${p.nom} à ${p.lieu}`;
      expect(Math.abs(f.sdf(p.p, 0)), ou).toBeLessThan(MECANISMES.denivele_m);
      expect(f.sdf(add(p.p, scale(p.haut, p.hauteur)), 0), ou).toBeGreaterThan(0.1);
      expect(length(sub(p.p, l.p)), ou).toBeLessThan(MECANISMES.portee_m + 2);
      expect(Math.abs(dot(p.face, p.haut)), ou).toBeLessThan(1e-3);
    }
  });

  it('arrête le joueur au fût, pas à côté', () => {
    const p = poses[0]!;
    const m = add(p.p, scale(p.haut, p.hauteur / 2));
    expect(sdMecanismes(m, poses)).toBeLessThan(0);
    expect(sdMecanismes(add(m, scale(normalize(p.face), p.rayon + 0.5)), poses)).toBeGreaterThan(
      0.4,
    );
  });
});
