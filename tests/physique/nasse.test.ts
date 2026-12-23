import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { NASSE, coque } from '../../src/modeles/nasse';
import { construireNasse } from '../../src/modeles/nasse';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Vaisseau } from '../../src/physique/vaisseau';
import { aBord, distanceCoque, sdNasse } from '../../src/physique/coqueNasse';
import { add, cross, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { qRegard, qRot } from '../../src/physics/quat';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;
const monde = new Monde(u);

describe('la Nasse', () => {
  it('la coque solide coïncide avec la coque dessinée (3 cm)', () => {
    for (let s = -0.9; s < 0.95; s += 0.1)
      for (let a = 0; a < 6.28; a += 0.2)
        expect(Math.abs(distanceCoque(coque(s, a)))).toBeLessThan(0.03);
  });

  it('dehors, dedans, porte ouverte', () => {
    expect(aBord(v3(0, -0.4, 0))).toBe(true);
    expect(aBord(v3(3, -0.4, 0))).toBe(false);
    expect(sdNasse(v3(1.8, NASSE.porte.y, NASSE.porte.z))).toBeGreaterThan(0.25);
    expect(sdNasse(v3(-1.88, NASSE.porte.y, NASSE.porte.z))).toBeLessThan(0.05);
  });

  it('modèle : budget de triangles et nombres finis', () => {
    const { dehors, dedans } = construireNasse();
    expect(dehors.triangles + dedans.triangles).toBeLessThan(90000);
    for (const m of [dehors, dedans])
      for (const p of m.parts.values()) {
        expect(p.positions.every(Number.isFinite)).toBe(true);
        expect(p.normales.every(Number.isFinite)).toBe(true);
      }
  });

  it('on monte à bord à pied : sol → passerelle → porte → siège, puis on ressort', () => {
    // Un pré plat d'Osier, loin du village.
    const n0 = normalize(v3(0.2, -0.9, 0.4));
    const sol = monde.formes.poser('osier', n0, 0);
    const n = normalize(sol);
    const avant = normalize(cross(n, v3(1, 0, 0)));
    const v = new Vaisseau(monde, {
      corps: 'osier',
      p: add(sol, scale(n, -NASSE.sol)),
      v: v3(),
      q: qRegard(avant, n),
    });
    const j = new Joueur(
      monde,
      'osier',
      add(v.pointLocal(v3(6.8, NASSE.sol, NASSE.porte.z)), scale(n, 0.4)),
    );
    j.obstacle = (corps, p) => (corps === 'osier' ? sdNasse(v.versBord(p)) : Infinity);
    const bord = () => v.versBord(j.etat.p);
    const aller = (x: number, z: number, tMax: number): boolean => {
      for (let k = 0; k < tMax * 60; k++) {
        const b = bord();
        const d = v3(x - b.x, 0, z - b.z);
        if (Math.hypot(d.x, d.z) < 0.25) return true;
        const w = qRot(v.etat.q, normalize(d));
        j.cap = normalize(sub(w, scale(j.haut, dot(w, j.haut))));
        const c = commandesJoueurNeutres();
        c.deplacement.y = 0.5;
        j.pas(1 / 60, 0, c);
      }
      return false;
    };
    for (let k = 0; k < 60; k++) j.pas(1 / 60, 0, commandesJoueurNeutres());
    expect(aller(5.2, NASSE.porte.z, 6)).toBe(true);
    expect(aller(0.6, NASSE.porte.z, 10)).toBe(true);
    expect(aBord(add(bord(), v3(0, 0.5, 0)))).toBe(true);
    expect(bord().y).toBeGreaterThan(NASSE.plancher - 0.05);
    expect(aller(0, 0.25, 5)).toBe(true);
    // Le mur opposé arrête le joueur.
    aller(-4, 0.2, 3);
    expect(bord().x).toBeGreaterThan(-NASSE.demiLargeur);
    expect(aller(0.6, NASSE.porte.z, 5)).toBe(true);
    expect(aller(6.5, NASSE.porte.z, 10)).toBe(true);
    expect(bord().y).toBeLessThan(NASSE.plancher - 1);
    expect(length(j.etat.v)).toBeLessThan(6);
    expect(j.mort).toBeNull();
  });
});
