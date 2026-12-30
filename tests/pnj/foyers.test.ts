import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { lireFoyers } from '../../src/content/schemaGestes';
import { verifier } from '../../src/monde/batir/verifier';
import { Monde } from '../../src/monde/monde';
import { Joueur } from '../../src/physique/joueur';
import { type Vec3, add, length, scale, sub, v3 } from '../../src/physics/vec3';
import { aller } from '../monde/visite';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8'));
const u = lire('universe.json') as Universe;
const monde = new Monde(u);
const osier = monde.formes.get('osier')!;
const batis = osier.batis!;
const village = monde.formes.village!;
const { foyers } = lireFoyers(lire('pnj/foyers.json'));
const NEUVES = batis.tous.filter((b) => /^(panier|logis)-/.test(b.id));

describe('chacun a un chez-soi', () => {
  it('les 47 habitants de Claie ont une maison, un lit et une place à table, à eux seuls', () => {
    const vus = foyers.flatMap((f) => f.membres.map((m) => m.habitant));
    expect(new Set(vus).size).toBe(47);
    expect(vus.length).toBe(47);
    for (const f of foyers) {
      const b = batis.bati(f.maison)!;
      expect(b, f.maison).toBeDefined();
      const genres = new Map(b.c.places.map((p) => [p.id, p.genre]));
      for (const m of f.membres) {
        expect(genres.get(m.lit!), `${m.habitant} : ${m.lit}`).toBe('lit');
        expect(genres.get(m.siege!), `${m.habitant} : ${m.siege}`).toBe('assise');
        if (m.borde) expect(f.membres.map((x) => x.habitant)).toContain(m.borde);
      }
      for (const k of ['lit', 'siege'] as const)
        expect(new Set(f.membres.map((m) => m[k])).size, `${f.id} : ${k}`).toBe(f.membres.length);
      expect(f.membres.filter((m) => m.role === 'cuisine').length, f.id).toBe(1);
    }
  });

  it.each(NEUVES.map((b) => b.id))(
    '%s : le plan est sain, posé sur le plancher du village',
    (id) => {
      const b = batis.bati(id)!;
      expect(verifier(b.c.plan)).toEqual([]);
      for (const n of b.c.noeuds) {
        if (n.id === 'entree.av') continue;
        const p = b.versCorps(v3(...n.p));
        const haut = scale(p, 1 / length(p));
        expect(Math.abs(village.composite.sdf(add(p, scale(haut, 0.02)))), n.id).toBeLessThan(0.09);
      }
    },
  );

  it.each(NEUVES.map((b) => b.id))('%s : le vrai joueur entre, fait le tour et ressort', (id) => {
    batis.reinitialiser();
    const b = batis.bati(id)!;
    const seuil = id === 'logis-hune' ? 'seuil' : 'entree.av';
    const j = new Joueur(monde, 'osier', v3(0, 400));
    j.poserSur('osier', b.versCorps(add(v3(...b.c.noeuds.find((n) => n.id === seuil)!.p), v3(0, 0.05))));
    const pieds = (): Vec3 => b.versPlan(j.etat.p);
    let t = 300;
    let ici = seuil;
    for (const n of b.c.plan.noeuds) {
      t = aller(b, j, ici, n.id, t);
      ici = n.id;
      expect(length(sub(pieds(), v3(...n.p))), n.id).toBeLessThan(0.35);
    }
    expect(b.piece(add(j.etat.p, scale(j.haut, 0.5)))).not.toBeNull();
    aller(b, j, ici, seuil, t);
    expect(j.blessure).toBe(0);
    batis.reinitialiser();
  }); // prettier-ignore
});
