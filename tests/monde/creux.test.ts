import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import { mailleCavite } from '../../src/monde/forme/mailleCavite';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const lieux = new Map(poserLieux(universe as unknown as Universe, monde).map((l) => [l.id, l]));
const f = monde.formes.get('lisiere')!;
const cr = f.creusements!;

/** Suit une file de points au vrai scaphandre ; rend le temps mis (s), ou la raison de l'échec. */
function suivre(corps: string, pts: Vec3[], t0: number, courir = true): number | string {
  const p0 = pts[0]!;
  const j = new Joueur(monde, corps, add(p0, scale(normalize(p0), 0.4)));
  const pas = 1 / 30;
  let t = 0;
  for (const [k, but] of pts.entries()) {
    const limite = t + 40;
    for (;;) {
      const h = normalize(j.etat.p);
      const v = sub(but, j.etat.p);
      const plat = sub(v, scale(h, dot(v, h)));
      if (length(plat) < 1.6) break;
      if (t > limite) return `bloqué vers le point ${k}`;
      j.cap = normalize(plat);
      j.pas(pas, t0 + t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 }, courir });
      if (j.mort) return `mort (${j.mort}) vers le point ${k}`;
      t += pas;
    }
  }
  return t;
}

/** Points au sol d'un tunnel, d'après ses tubes. */
function tubes(nom: RegExp): Vec3[] {
  return cr.cavites
    .filter((z) => nom.test(z.nom))
    .flatMap((z) =>
      z.def.vides.flatMap((v) =>
        v.forme === 'tube' ? [scale(z.repere.dir(v.b[0], v.b[2]), f.rayon + v.b[1])] : [],
      ),
    );
}
const crevasse = (): Vec3[] => {
  const z = cr.tranchees.find((q) => q.nom === 'crevasse-chaude')!;
  return z.def.axe.map(([x, y, w]) => scale(z.repere.dir(x, w), f.rayon + y));
};

describe('Lisière : sous la roche', () => {
  it('de la Crevasse chaude à la Cité basse, à pied, à toute heure', () => {
    const chemin = [...crevasse(), ...tubes(/^tunnel-/)];
    expect(chemin.length).toBeGreaterThan(40);
    for (const t0 of [5, 1000]) {
      const d = suivre('lisiere', chemin, t0);
      expect(typeof d === 'string' ? d : 'arrivé').toBe('arrivé');
      expect(d as number).toBeLessThan(200);
    }
  });

  it('et l’on en ressort', () => {
    const d = suivre('lisiere', [...crevasse(), ...tubes(/^tunnel-/)].reverse(), 300);
    expect(typeof d === 'string' ? d : 'arrivé').toBe('arrivé');
  });

  it('le tunnel garde au moins quatre mètres de roche au-dessus de lui', () => {
    for (const z of cr.cavites.filter((q) => q.nom.startsWith('tunnel-')))
      for (const v of z.def.vides) {
        if (v.forme === 'puits') continue;
        const [c, h] = v.forme === 'tube' ? [v.b, 1.5 * v.rb] : [v.c, 1.3 * v.r[1]];
        const d = z.repere.dir(c[0], c[2]);
        expect(f.sec!.hauteur!(d, 0) - (c[1] + h)).toBeGreaterThan(4);
      }
  });

  it('la Cité basse et la Caverne au carnet sont dans le vide de la roche', () => {
    for (const id of ['li8', 'li10', 'li11'])
      expect(
        f.sdf(add(lieux.get(id)!.p, scale(normalize(lieux.get(id)!.p), 1)), 0),
      ).toBeGreaterThan(0.3);
    for (const id of ['li8', 'li11'])
      expect(cr.percee(add(lieux.get(id)!.p, scale(normalize(lieux.get(id)!.p), 1)))).toBeLessThan(
        0,
      );
  });

  it('deux tronçons qui se suivent n’ont pas de cloison entre eux', () => {
    const i = cr.cavites.findIndex((z) => z.nom === 'tunnel-3');
    const m = mailleCavite(f, i, 0);
    expect(m.indices.length).toBeGreaterThan(1000);
    // Au raccord, aucun sommet du maillage dans l'air du passage.
    const z = cr.cavites[i]!;
    const v = z.def.vides[0]!;
    if (v.forme !== 'tube') throw new Error('tube attendu');
    const axe = scale(z.repere.dir(v.a[0], v.a[2]), f.rayon + v.a[1] + 1.2);
    let proche = Infinity;
    for (let k = 0; k < m.positions.length; k += 3)
      proche = Math.min(
        proche,
        Math.hypot(
          m.positions[k]! + m.centre.x - axe.x,
          m.positions[k + 1]! + m.centre.y - axe.y,
          m.positions[k + 2]! + m.centre.z - axe.z,
        ),
      );
    expect(proche).toBeGreaterThan(0.6);
  });
});

describe('les autres grottes', () => {
  it('on entre à pied dans la Caverne au carnet et dans la Grotte de basalte', () => {
    for (const [corps, nom, lieu] of [
      ['lisiere', 'caverne-au-carnet', 'li8'],
      ['escarbille', 'grotte-de-basalte', 'es6'],
    ] as const) {
      const g = monde.formes.get(corps)!;
      const z = g.creusements!.tranchees.find((q) => q.nom === `${nom}-rampe`)!;
      const pts = z.def.axe.map(([x, y, w]) => scale(z.repere.dir(x, w), g.rayon + y));
      const d = suivre(corps, [...pts, lieux.get(lieu)!.p], 100, corps === 'lisiere');
      expect(typeof d === 'string' ? `${nom} ${d}` : 'arrivé').toBe('arrivé');
    }
  });
});
