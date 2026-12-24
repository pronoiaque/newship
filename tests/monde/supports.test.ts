import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { SUPPORTS } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import { modeleSupport } from '../../src/modeles/supports';
import { Monde } from '../../src/monde/monde';
import { TYPES_SUPPORT, placerSupports, supportAPortee } from '../../src/monde/supports';
import { dot, length, sub } from '../../src/physics/vec3';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const lieux = poserLieux(u, monde);
const supports = placerSupports(lieux, (c) => monde.formes.get(c));

describe('supports de secret (EVO-06 S5)', () => {
  it('chaque lieu où l’on se rend en a un, et un seul', () => {
    const attendus = lieux.filter((l) => !l.observe).map((l) => l.id);
    expect(supports.map((s) => s.lieu).sort()).toEqual(attendus.sort());
  });

  it('aucun ne flotte : au plus 0,3 m entre l’appui et une surface', () => {
    for (const s of supports) {
      // Lisière : les secrets sont sur le sol sec, parfois sous la glace au réveil.
      const f = monde.formes.get(s.corps)!;
      expect(Math.abs((f.sec ?? f).sdf(s.p, 0)), s.lieu).toBeLessThan(0.3);
    }
  });

  it('repère orthonormé, et cinq sortes d’objets', () => {
    for (const s of supports) {
      expect(length(s.haut)).toBeCloseTo(1, 6);
      expect(length(s.face)).toBeCloseTo(1, 6);
      expect(Math.abs(dot(s.haut, s.face))).toBeLessThan(1e-6);
    }
    expect(new Set(supports.map((s) => s.type)).size).toBe(TYPES_SUPPORT.length);
  });

  it('sur Osier, l’objet se tient près du lieu et ne gêne pas son habitant', () => {
    for (const s of supports.filter((x) => x.corps === 'osier')) {
      const l = lieux.find((x) => x.id === s.lieu)!;
      const d = length(sub(s.p, l.p));
      expect(d, s.lieu).toBeLessThan(8);
      if (l.personnage) expect(d, s.lieu).toBeGreaterThan(1.8);
    }
  });

  it('se lit à portée de main, pas au-delà', () => {
    const s = supports.find((x) => x.lieu === 'os3')!;
    const portee = () => SUPPORTS.portee_m;
    expect(supportAPortee(supports, 'osier', s.p, portee)?.lieu).toBe('os3');
    const loin = { x: s.p.x * 1.05, y: s.p.y * 1.05, z: s.p.z * 1.05 };
    expect(supportAPortee(supports, 'osier', loin, portee)).toBeNull();
  });

  it('modèles : des signes luisants, moins de 9 000 triangles', () => {
    for (const t of TYPES_SUPPORT) {
      const m = modeleSupport(t);
      expect(m.parts.has('signe')).toBe(true);
      expect(m.triangles, t).toBeLessThan(9000);
    }
  });
});
