import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { CREUSEMENTS, JOUEUR } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { alea } from '../../src/monde/forme/bruit';
import { mailleCavite } from '../../src/monde/forme/mailleCavite';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, length, normalize, scale } from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const osier = monde.formes.get('osier')!;
const c = osier.creusements!;
const village = monde.formes.village!;
const R = osier.rayon;

/** Terrain lu dans une direction, en remontant du fond : altitudes où l'on change de milieu. */
function traversees(p: Vec3, de: number, a: number): number[] {
  const d = normalize(p);
  const out: number[] = [];
  let avant = osier.sdf(scale(d, R + de), 0) > 0;
  for (let y = de; y < a; y += 0.1) {
    const vide = osier.sdf(scale(d, R + y), 0) > 0;
    if (vide !== avant) out.push(y);
    avant = vide;
  }
  return out;
}

describe('creusements d’Osier (EVO-06 S5)', () => {
  it('compte trois grottes, un canyon et une vraie montagne', () => {
    expect(c.cavites.map((z) => z.nom).sort()).toEqual(['chas', 'ourdissoir', 'puits-aux-echos']);
    expect(c.tranchees.filter((z) => z.def.genre === 'canyon').map((z) => z.nom)).toContain(
      'lezarde',
    );
    const cime = length(c.etapes['echeveau-cime']!) - R;
    const pied = length(c.etapes['echeveau-pied']!) - R;
    expect(cime - pied).toBeGreaterThan(60);
  });

  it('les grottes ont un toit de roche au-dessus de leur salle', () => {
    for (const nom of ['ourdissoir', 'chas-salle', 'puits-galerie']) {
      const p = c.etapes[nom]!;
      const y = length(p) - R;
      const t = traversees(p, y + 1, y + 60);
      expect(t.length, nom).toBeGreaterThanOrEqual(2);
      // Hauteur libre, puis au moins 2 m de roche.
      expect(t[0]! - y, nom).toBeGreaterThan(1.8);
      expect(t[1]! - t[0]!, nom).toBeGreaterThan(2);
    }
  });

  it('le Puits aux échos est ouvert sur le ciel et os3 est au fond', () => {
    const p = c.sites.get('os3')!;
    expect(Math.abs(osier.sdf(p, 0))).toBeLessThan(0.05);
    const margelle = length(c.etapes['puits-margelle']!);
    expect(margelle - length(p)).toBeGreaterThan(12);
  });

  it('la combe de Claie n’a pas bougé d’un millimètre', () => {
    for (let x = -100; x <= 100; x += 5)
      for (let z = -70; z <= 130; z += 5) {
        const d = village.repere.dir(x, z);
        expect(osier.hauteur!(d, 0)).toBe(osier.hauteurSansCreusements!(d, 0));
      }
  });

  it('le champ reste sûr : la boule de rayon sdf(p) ne mord pas dans la roche', () => {
    const r = alea(71);
    const o = () => (r() - 0.5) * 24;
    let mord = 0;
    let n = 0;
    for (const a of [...Object.values(c.etapes), ...c.sites.values()])
      for (let i = 0; i < 1500; i++) {
        const p = add(a, { x: o(), y: o(), z: o() });
        const s = osier.sdf(p, 0);
        if (s < 0.02) continue;
        n++;
        const v = osier.sdf(add(p, scale(normalize({ x: o(), y: o(), z: o() }), s * 0.98)), 0);
        // Moins de la moitié du rayon de la capsule, et presque jamais.
        expect(v).toBeGreaterThan(-JOUEUR.rayonCapsule / 2);
        if (v < -0.02) mord++;
      }
    expect(n).toBeGreaterThan(5000);
    expect(mord / n).toBeLessThan(0.002);
  });

  it('le maillage d’une grotte suit la surface de collision', () => {
    const i = c.cavites.findIndex((z) => z.nom === 'ourdissoir');
    const m = mailleCavite(osier, i, 0);
    expect(m.indices.length).toBeGreaterThan(3000);
    const ecarts: number[] = [];
    for (let k = 0; k < m.positions.length; k += 3) {
      const p = add(m.centre, {
        x: m.positions[k]!,
        y: m.positions[k + 1]!,
        z: m.positions[k + 2]!,
      });
      ecarts.push(Math.abs(osier.sdf(p, 0)));
    }
    ecarts.sort((a, b) => a - b);
    expect(ecarts[Math.floor(ecarts.length * 0.95)]).toBeLessThan(0.05);
    // Le fond n'est pas éclairé, l'entrée l'est.
    const jours = [];
    for (let k = 3; k < m.couleurs.length; k += 4) jours.push(m.couleurs[k]!);
    expect(Math.min(...jours)).toBeLessThan(CREUSEMENTS.jourMin + 0.05);
    expect(Math.max(...jours)).toBeGreaterThan(0.7);
  });

  it('est déterministe', () => {
    const b = new Monde(universe as unknown as Universe).formes.get('osier')!;
    const r = alea(5);
    for (const a of Object.values(c.etapes))
      for (let i = 0; i < 40; i++) {
        const p = add(a, { x: r() * 9 - 4, y: r() * 9 - 4, z: r() * 9 - 4 });
        expect(b.sdf(p, 0)).toBe(osier.sdf(p, 0));
      }
  });

  it('aucune plante ne pousse aux bouches des grottes ni sur la cime', () => {
    expect(c.sansVegetation(c.sites.get('os3')!)).toBe(true);
    expect(c.sansVegetation(c.etapes['echeveau-cime']!)).toBe(true);
    expect(c.sansVegetation(c.etapes['lezarde-nord']!)).toBe(false);
  });
});
