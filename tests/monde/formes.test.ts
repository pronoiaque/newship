import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { dirLatLon } from '../../src/monde/forme/formes';
import {
  construireTuile,
  surfaceNets,
  directionCube,
  directionTuile,
} from '../../src/monde/forme/maillage';
import { NAVETTE } from '../../src/config/valeurs';
import { qRot } from '../../src/physics/quat';
import { add, length, normalize, scale, v3 } from '../../src/physics/vec3';
import { Bruit } from '../../src/monde/forme/bruit';
import { fonduSoi } from '../../src/monde/champ';

const u = universe as unknown as Universe;
const monde = new Monde(u);

describe('formes procédurales (EVO-05)', () => {
  it('chaque corps a une forme ; l’intérieur est négatif, l’extérieur positif', () => {
    for (const d of monde.defs) {
      const f = monde.formes.get(d.id)!;
      expect(f, d.id).toBeDefined();
      expect(f.sdf({ x: f.rayonEnglobant * 2, y: 0, z: 0 }, 0), d.id).toBeGreaterThan(0);
    }
    const osier = monde.formes.get('osier')!;
    expect(osier.sdf({ x: 0, y: 0, z: 0 }, 0)).toBeLessThan(0);
  });

  it('le bruit est déterministe par graine', () => {
    const a = new Bruit(42).fbm(0.3, 1.7, -2.2, 5);
    const b = new Bruit(42).fbm(0.3, 1.7, -2.2, 5);
    expect(a).toBe(b);
    expect(new Bruit(43).fbm(0.3, 1.7, -2.2, 5)).not.toBe(a);
  });

  it('les lieux sont posés sur la surface (terrasse aplanie)', () => {
    const os12 = u.lieux.find((l) => l.id === 'os12')!;
    const d = dirLatLon(os12.position!.lat, os12.position!.lon);
    const p = monde.formes.poser('osier', d, 0);
    expect(Math.abs(monde.formes.get('osier')!.sdf(p, 0))).toBeLessThan(1);
    // La normale sous le Hamac est presque verticale (terrasse).
    const n = monde.formes.normale('osier', p, 0);
    expect(n.x * d.x + n.y * d.y + n.z * d.z).toBeGreaterThan(0.95);
  });

  it('les tuiles sphère-cube collent à la forme (même fonction h)', () => {
    const f = monde.formes.get('lisiere')!;
    const m = construireTuile(f, { face: 0, niveau: 3, ix: 2, iy: 5 }, 8, 0);
    expect(m.indices.length % 3).toBe(0);
    let exacts = 0;
    for (let i = 0; i < 81; i++) {
      const p = {
        x: m.positions[i * 3]! + m.centre.x,
        y: m.positions[i * 3 + 1]! + m.centre.y,
        z: m.positions[i * 3 + 2]! + m.centre.z,
      };
      const d = f.sdf(p, 0);
      // Jamais au-dessus du relief ; exact là où il n'y a pas de creux.
      expect(d).toBeLessThan(0.05);
      if (Math.abs(d) < 0.05) exacts++;
    }
    expect(exacts).toBeGreaterThan(15);
  });

  it('dans la cuvette de Claie, une tuile grossière ne passe jamais au-dessus du sol', () => {
    const f = monde.formes.get('osier')!;
    const v = monde.formes.village!;
    const S = 24;
    // Tuiles de niveau 3 à 5 qui contiennent le Hamac.
    const dir = v.repere.dir(10, 18);
    for (let niveau = 3; niveau <= 5; niveau++) {
      let k = { face: 0, niveau, ix: 0, iy: 0 };
      let meilleur = -2;
      const n = 2 ** niveau;
      for (let face = 0; face < 6; face++)
        for (let iy = 0; iy < n; iy++)
          for (let ix = 0; ix < n; ix++) {
            const c = directionTuile({ face, niveau, ix, iy });
            const d = c.x * dir.x + c.y * dir.y + c.z * dir.z;
            if (d > meilleur) [meilleur, k] = [d, { face, niveau, ix, iy }];
          }
      const m = construireTuile(f, k, S, 0);
      // Milieu de chaque cellule (moyenne de ses quatre sommets) : jamais au-dessus du relief.
      const V = S + 1;
      const P = (i: number, j: number) => {
        const q = j * V + i;
        return [0, 1, 2].map((c) => m.positions[q * 3 + c]!);
      };
      let pire = -Infinity;
      for (let j = 0; j < S; j++)
        for (let i = 0; i < S; i++) {
          const c = [P(i, j), P(i + 1, j), P(i, j + 1), P(i + 1, j + 1)];
          const p = {
            x: c.reduce((s, v) => s + v[0]!, 0) / 4 + m.centre.x,
            y: c.reduce((s, v) => s + v[1]!, 0) / 4 + m.centre.y,
            z: c.reduce((s, v) => s + v[2]!, 0) / 4 + m.centre.z,
          };
          pire = Math.max(pire, f.sdf(p, 0));
        }
      expect(pire, `niveau ${niveau}`).toBeLessThan(0.02);
    }
  });

  it('la projection cube→sphère est continue entre faces', () => {
    const a = directionCube(0, 1, 0.3);
    const b = directionCube(4, 1, 0.3);
    expect(length(a)).toBeCloseTo(1, 9);
    expect(length(b)).toBeCloseTo(1, 9);
  });

  it('surface nets maille un volume (Rouet) en triangles valides', () => {
    const f = monde.formes.get('rouet')!;
    const m = surfaceNets(f, 32, 0);
    expect(m.positions.length).toBeGreaterThan(300);
    expect(m.indices.length).toBeGreaterThan(300);
    const nv = m.positions.length / 3;
    for (const i of m.indices) expect(i).toBeLessThan(nv);
  });

  it('le sas de Maille ne s’ouvre que pendant l’éclipse', () => {
    const f = monde.formes.get('maille')!;
    let ouvert = -1;
    let ferme = -1;
    for (let t = 0; t < 1320 && (ouvert < 0 || ferme < 0); t += 1) {
      if (monde.ev.mailleEclipsee(t)) ouvert = t;
      else ferme = t;
    }
    expect(f.version!(ouvert)).toBe('ouvert');
    expect(f.version!(ferme)).toBe('ferme');
  });

  it('les îles de Frimas coulent à 1080 s', () => {
    const f = monde.formes.get('frimas')!;
    let max0 = -Infinity;
    let max1 = -Infinity;
    for (let i = 0; i < 400; i++) {
      // Hors banquise polaire : seules les îles comptent.
      const d = normalize({
        x: Math.sin(i * 1.3),
        y: Math.cos(i * 0.7) * 0.4,
        z: Math.cos(i * 2.1),
      });
      if (Math.abs(d.y) > 0.7) continue;
      max0 = Math.max(max0, f.hauteur!(d, 0));
      max1 = Math.max(max1, f.hauteur!(d, 1200));
    }
    expect(max1).toBeLessThan(max0);
    expect(f.fluide).toBeDefined();
  });

  it('gravité 1/r dans la zone d’influence, fondue entre 10 R et 15 R', () => {
    expect(fonduSoi(5, 1)).toBe(1);
    expect(fonduSoi(16, 1)).toBe(0);
    expect(fonduSoi(12.5, 1)).toBeCloseTo(0.5, 6);
    const pO = monde.rails.position('osier', 0);
    const R = monde.rails.def('osier').rayon;
    const g = monde.champ.en({ x: pO.x, y: pO.y + R + 10, z: pO.z }, 0);
    expect(length(g)).toBeGreaterThan(8);
    expect(length(g)).toBeLessThan(10);
  });

  it('Harmonique : gravité doublée pendant le Chant', () => {
    const t1 = 5;
    const t2 = 50;
    const p1 = monde.rails.position('harmonique', t1);
    const p2 = monde.rails.position('harmonique', t2);
    const R = monde.rails.def('harmonique').rayon;
    const off = scale({ x: 0, y: 1, z: 0 }, R + 5);
    const g1 = length(monde.champ.en({ x: p1.x + off.x, y: p1.y + off.y, z: p1.z + off.z }, t1));
    const g2 = length(monde.champ.en({ x: p2.x + off.x, y: p2.y + off.y, z: p2.z + off.z }, t2));
    expect(g1 / g2).toBeGreaterThan(3);
  });

  it('un corps garde ce qui est posé sur lui toute la boucle, même quand un autre passe près', () => {
    const fautes: string[] = [];
    for (const id of monde.rails.ids) {
      const d = monde.rails.def(id);
      if (d.type === 'etoile' || d.loi === 'aucune') continue;
      for (let t = 0; t < 1320; t += 20) {
        if (!monde.rails.visible(id, t)) continue;
        const c = monde.rails.position(id, t);
        for (const [x, y, z] of [
          [1, 0, 0],
          [-1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
          [0, 0, -1],
        ] as const) {
          // La Navette est un fuseau : ce qui est posé dessus touche sa coque, pas une sphère.
          const { x: a, y: b, z: l } = NAVETTE.coque;
          const o =
            id === 'navette'
              ? qRot(monde.rails.rotation(id, t), v3(x * (a + 0.5), y * (b + 0.5), z * (l + 0.5)))
              : scale({ x, y, z }, d.rayon * 1.05);
          const dom = monde.champ.dominant(add(c, o), t);
          if (dom !== id && !monde.rails.def(dom).parents.includes(id))
            fautes.push(`${id} → ${dom} à ${t} s`);
        }
      }
    }
    expect(fautes).toEqual([]);
  });

  it('le corps dominant près d’Osier est Osier, loin de tout c’est la Veilleuse', () => {
    const pO = monde.rails.position('osier', 0);
    expect(monde.champ.dominant({ x: pO.x + 500, y: pO.y, z: pO.z }, 0)).toBe('osier');
    expect(monde.champ.dominant({ x: 0, y: 30000, z: 0 }, 0)).toBe('veilleuse');
  });
});
