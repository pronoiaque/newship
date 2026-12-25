import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { dirLatLon } from '../../src/monde/forme/formes';
import { Monde } from '../../src/monde/monde';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  sub,
  v3,
} from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const n = dirLatLon(11.5, -160.3);
const u = normalize(cross(v3(0, 1, 0), n));
const w = cross(n, u);

/** Le vrai joueur marche du bord du champ vers son milieu, de huit côtés. Rend les distances restantes. */
function marches(monde: Monde): number[] {
  const f = monde.formes.get('diapason')!;
  return Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * 2 * Math.PI;
    const d = normalize(add(scale(n, f.rayon), scale(add(scale(u, Math.cos(a)), scale(w, Math.sin(a))), 42))); // prettier-ignore
    const j = new Joueur(monde, 'diapason', scale(d, f.rayon + f.hauteur!(d, 0) + 0.3));
    let bloque = 0;
    let reste = Infinity;
    for (let t = 13; t < 33 && reste > 4; t += 1 / 60) {
      const v: Vec3 = sub(scale(n, f.rayon), j.etat.p);
      const plat = sub(v, scale(j.haut, dot(v, j.haut)));
      reste = length(plat);
      j.cap = normalize(plat);
      // Contre un prisme, on fait un pas de côté.
      bloque = length(j.etat.v) < 1 ? bloque + 1 : Math.max(0, bloque - 0.5);
      j.pas(1 / 60, t, { ...commandesJoueurNeutres(), deplacement: { x: bloque > 10 ? 1 : 0, y: 1 } }); // prettier-ignore
    }
    expect(j.mort).toBeNull();
    return reste;
  });
}

describe('Champ d’arcs-en-ciel (di4)', () => {
  it('les prismes ne ferment aucun chemin que le relief laisse ouvert', () => {
    const plein = new Monde(universe as unknown as Universe);
    const nu = new Monde(universe as unknown as Universe);
    const champ = nu.formes.get('diapason')!.chantants!.fixes.ouvrages.find((o) => o.nom === 'champ-prismes')!; // prettier-ignore
    expect(champ.segments.length).toBe(70);
    champ.segments.length = 0;
    const [avec, sans] = [marches(plein), marches(nu)];
    const ouverts = sans.filter((r) => r <= 4).length;
    expect(ouverts).toBeGreaterThanOrEqual(3);
    sans.forEach((r, i) => {
      if (r <= 4) expect(avec[i], `côté ${i}`).toBeLessThanOrEqual(4);
    });
  }, 60_000);
});
