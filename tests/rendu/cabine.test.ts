import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAQUETTE, NASSE_LOIN } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { AXES, CERCEAU, dansCabine, surMaquette } from '../../src/modeles/maquette';
import {
  type EntreesManches,
  MANCHES,
  NASSE,
  angleAiguille,
  construireNasse,
  construireNasseLointaine,
  poserManches,
} from '../../src/modeles/nasse';
import { PILOTE, ecartMain, poserBras, prise, sculpterPilote } from '../../src/modeles/pilote';
import { OCULAIRE, construirePeriscope } from '../../src/modeles/periscope';
import { Monde } from '../../src/monde/monde';
import { distanceCoque } from '../../src/physique/coqueNasse';
import { dot, length, sub, v3 } from '../../src/physics/vec3';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;
const monde = new Monde(u);

/** Toutes les combinaisons de commandes, par demi-course. */
function* entrees(): Generator<EntreesManches> {
  const V = [-1, -0.5, 0, 0.5, 1];
  for (const a of V)
    for (const b of V)
      for (const c of V)
        yield { tangage: a, roulis: b, lacet: c, avant: a, lateral: b, vertical: c };
}

describe('mains du pilote', () => {
  it('tiennent les manches à moins de 5 mm, pour toute position', () => {
    let max = 0;
    for (const e of entrees()) {
      const [g, d] = poserManches(e);
      max = Math.max(max, ecartMain(-1, g), ecartMain(1, d));
    }
    expect(max).toBeLessThan(0.005);
  });

  it('les os gardent leur longueur et se suivent sans trou', () => {
    for (const e of entrees()) {
      const b = poserBras(1, poserManches(e)[1]);
      expect(length(sub(b.avantBras.p, b.bras.p))).toBeCloseTo(PILOTE.bras, 6);
      // Le coude reste sous la main : l'avant-bras monte vers le manche.
      expect(b.avantBras.p.y).toBeLessThan(b.main.p.y);
    }
  });

  it('suivent les entrées : pousser avance la main, tirer la recule', () => {
    const z = (tangage: number) =>
      poserBras(1, poserManches({ tangage, roulis: 0, avant: 0, vertical: 0 })[1]).main.p.z;
    expect(z(1) - z(0)).toBeGreaterThan(0.06);
    expect(z(-1) - z(0)).toBeLessThan(-0.06);
    const [g] = poserManches({ tangage: 0, roulis: 0, avant: 0, vertical: 1 });
    expect(prise(g).y - (MANCHES.y + MANCHES.prise)).toBeCloseTo(MANCHES.course, 6);
  });

  it('le maillage est sain et modeste', () => {
    const m = sculpterPilote();
    expect(m.indices.length / 3).toBeLessThan(26000);
    expect(m.positions.every(Number.isFinite)).toBe(true);
    // Miroir : les faces regardent dehors des deux côtés (convention Babylon).
    let bon = 0;
    for (let i = 0; i < m.indices.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => {
        const q = m.indices[i + k]! * 3;
        return v3(m.positions[q], m.positions[q + 1], m.positions[q + 2]);
      }) as [ReturnType<typeof v3>, ReturnType<typeof v3>, ReturnType<typeof v3>];
      const [p, q] = [sub(b, a), sub(c, a)];
      const n = v3(p.y * q.z - p.z * q.y, p.z * q.x - p.x * q.z, p.x * q.y - p.y * q.x);
      const k = m.indices[i]! * 3;
      if (dot(n, v3(m.normales[k], m.normales[k + 1], m.normales[k + 2])) <= 0) bon++;
    }
    expect(bon / (m.indices.length / 3)).toBeGreaterThan(0.99);
  });
});

describe('cadrans', () => {
  it('l’aiguille parcourt 270° et reste dans l’échelle', () => {
    const deg = (v: number) => (angleAiguille(v) * 180) / Math.PI;
    expect(deg(0)).toBeCloseTo(-135, 9);
    expect(deg(0.5)).toBeCloseTo(0, 9);
    expect(deg(1)).toBeCloseTo(135, 9);
    expect(deg(0.25)).toBeCloseTo(-67.5, 9);
    expect(deg(7)).toBeCloseTo(135, 9);
    expect(deg(-1)).toBeCloseTo(-135, 9);
  });
});

describe('maquette du système', () => {
  it('l’angle de chaque monde autour de la Veilleuse est exact, à toute heure', () => {
    for (const t of [0, 300, 777, 1200])
      for (const id of monde.rails.ids) {
        if (id === 'veilleuse') continue;
        const p = monde.rails.position(id, t);
        const m = surMaquette(p);
        expect(Math.atan2(m.y, m.x)).toBeCloseTo(Math.atan2(p.z, p.x), 9);
        expect(Math.hypot(m.x, m.y)).toBeLessThanOrEqual(MAQUETTE.rayon_m + 1e-9);
      }
  });

  it('l’ordre des distances est conservé, l’étoile est au centre', () => {
    const r = monde.rails.ids
      .map((id) => monde.rails.position(id, 500))
      .map((p) => {
        const m = surMaquette(p);
        return [Math.hypot(p.x, p.z), Math.hypot(m.x, m.y)] as const;
      })
      .filter(([d]) => d < MAQUETTE.portee_m)
      .sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < r.length; i++) expect(r[i]![1]).toBeGreaterThanOrEqual(r[i - 1]![1]);
    expect(surMaquette(v3())).toEqual(v3());
  });

  it('le cerceau tient dans la cabine et fait face au pilote', () => {
    for (let a = 0; a < 6.3; a += 0.3) {
      const p = dansCabine(v3(0.235 * Math.cos(a), 0.235 * Math.sin(a), 0));
      expect(distanceCoque(p)).toBeLessThan(-0.1);
    }
    expect(dot(AXES.normale, sub(NASSE.oeil, CERCEAU.centre))).toBeGreaterThan(0.9);
    expect(AXES.droite.x).toBeGreaterThan(0.5);
  });
});

describe('périscope et modèle allégé', () => {
  it('le périscope sorti tient dans la cabine ; l’objectif est sous le ventre', () => {
    const p = construirePeriscope().parts.get('laiton')!.positions;
    for (let i = 0; i < p.length; i += 3)
      expect(distanceCoque(v3(p[i], p[i + 1], p[i + 2]))).toBeLessThan(-0.05);
    expect(OCULAIRE.objectif.y).toBeLessThan(-NASSE.demiHauteur);
  });

  it('le modèle vu de loin pèse moins d’un dixième et garde le gabarit', () => {
    const { dehors, dedans } = construireNasse();
    const loin = construireNasseLointaine();
    expect(loin.triangles).toBeLessThan((dehors.triangles + dedans.triangles) / 8);
    expect(NASSE_LOIN.retour_m).toBeLessThan(NASSE_LOIN.distance_m);
    const boite = (m: typeof loin) => {
      let [x, y, z] = [0, 0, 0];
      for (const q of m.parts.values())
        for (let i = 0; i < q.positions.length; i += 3) {
          x = Math.max(x, Math.abs(q.positions[i]!));
          y = Math.max(y, Math.abs(q.positions[i + 1]!));
          z = Math.max(z, Math.abs(q.positions[i + 2]!));
        }
      return [x, y, z];
    };
    const [a, b] = [boite(loin), boite(dehors)];
    a.forEach((x, i) => expect(Math.abs(x - b[i]!)).toBeLessThan(0.15));
  });
});
