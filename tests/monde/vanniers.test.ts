import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import { verifier } from '../../src/monde/batir/verifier';
import { Monde } from '../../src/monde/monde';
import { placerSupports, supportAPortee } from '../../src/monde/supports';
import { SUPPORTS } from '../../src/config/valeurs';
import { Joueur } from '../../src/physique/joueur';
import { add, length, normalize, scale, v3 } from '../../src/physics/vec3';
import { aller, marcher, noeudDevant } from './visite';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const osier = monde.formes.get('osier')!;
const batis = osier.batis!;
const village = monde.formes.village!;
const DEMEURES = ['maison-cinq-bols', 'maison-trouvailles', 'maison-corderie', 'atelier-de-jonc', 'cabane-de-rotin', 'musee-bas'] as const; // prettier-ignore

describe('les demeures des Vanniers', () => {
  it.each(DEMEURES)('%s : le plan est sain', (id) => {
    expect(verifier(batis.bati(id)!.c.plan)).toEqual([]);
  });

  it.each(DEMEURES)('%s : posée à plat, porte au ras du sol, sous aucune montagne', (id) => {
    const b = batis.bati(id)!;
    const r = length(b.pose.p) - osier.rayon;
    for (let a = 0; a < 360; a += 15)
      for (const k of [0, 2.5, 5]) {
        const q = b.versCorps(v3(k * Math.cos((a * Math.PI) / 180), 0, k * Math.sin((a * Math.PI) / 180))); // prettier-ignore
        expect(Math.abs(osier.hauteur!(normalize(q), 0) - r), `${a}° ${k} m`).toBeLessThan(0.08);
      }
  });

  it.each(DEMEURES)('%s : le joueur visite chaque pièce et ressort', (id) => {
    batis.reinitialiser();
    const b = batis.bati(id)!;
    const j = new Joueur(monde, 'osier', v3(0, 400));
    j.poserSur('osier', b.versCorps(v3(6.4, 0.05, 0)));
    let t = 700;
    let ici = 'entree.av';
    const vues = new Set<string>();
    for (const n of b.c.plan.noeuds) {
      t = aller(b, j, ici, n.id, t);
      ici = n.id;
      const p = b.piece(add(j.etat.p, scale(j.haut, 0.6)));
      if (p) vues.add(p);
    }
    expect([...vues].sort()).toEqual(b.c.plan.pieces.map((p) => p.id).sort());
    aller(b, j, ici, 'entree.av', t);
    expect(b.piece(add(j.etat.p, scale(j.haut, 0.6)))).toBeNull();
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
    batis.reinitialiser();
  });

  it.each(DEMEURES)('%s : on arrive à la porte à pied, de 16 m', (id) => {
    const b = batis.bati(id)!;
    const ok = [-90, -60, -40, -20, 0, 20, 40, 60, 90].filter((a) => {
      const g = (a * Math.PI) / 180;
      const d = normalize(b.versCorps(v3(6 + 10 * Math.cos(g), 0, 10 * Math.sin(g))));
      const j = new Joueur(monde, 'osier', v3(0, 400));
      j.poserSur('osier', scale(d, osier.rayon + osier.hauteur!(d, 0) + 0.05));
      return marcher(b, j, b.versCorps(v3(6, 0, 0)), 0, 6) !== null;
    });
    expect(ok.length, `depuis ${ok.join(', ')}°`).toBeGreaterThanOrEqual(4);
  });

  const supports = placerSupports(poserLieux(u, monde), (c) => monde.formes.get(c));
  it.each([
    ['os6', 'atelier-de-jonc', 'atelier'],
    ['os8', 'cabane-de-rotin', 'cartes'],
    ['os9', 'musee-bas', 'salle'],
  ])('le secret de %s se lit dans %s', (lieu, id, piece) => {
    batis.reinitialiser();
    const b = batis.bati(id)!;
    const s = supports.find((x) => x.lieu === lieu)!;
    expect(b.piece(add(s.p, scale(s.haut, 0.4)))).toBe(piece);
    // Le vrai joueur entre, va devant et l'a sous la main ; dehors, il ne l'a pas.
    const j = new Joueur(monde, 'osier', v3(0, 400));
    j.poserSur('osier', b.versCorps(v3(6.4, 0.05, 0)));
    const lu = (): string | undefined => supportAPortee(supports, 'osier', j.etat.p, () => SUPPORTS.portee_m)?.lieu; // prettier-ignore
    expect(lu()).toBeUndefined();
    aller(b, j, 'entree.av', noeudDevant(b, s), 700);
    expect(lu()).toBe(lieu);
    batis.reinitialiser();
  });

  it('la réserve du musée est fermée, s’aère au milieu de la boucle et se referme', () => {
    batis.reinitialiser();
    const p = batis.bati('musee-bas')!.porte('porte-reserve');
    expect([100, 400, 700].map((t) => p.ouverture(t))).toEqual([0, 1, 0]);
  });

  it('aucun sentier ne traverse une maison ni son talus', () => {
    // Les intérieurs de l'EVO-18e sont dans des maisons que le village a déjà : les sentiers y mènent.
    const poses = batis.tous.filter((b) => !/^(cabane|panier|logis)-/.test(b.id));
    for (const r of poses) {
      const l = village.repere.local(normalize(r.pose.p));
      expect(village.bati(l.x, l.z), r.id).toBe(true);
    }
  });
});
