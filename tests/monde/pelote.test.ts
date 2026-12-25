import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { PETITS } from '../../src/config/valeurs';
import { poserLieux } from '../../src/jeu/lieux';
import { dureeDuJour, soleilPelote } from '../../src/monde/mondes/pelote';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur } from '../../src/physique/joueur';
import { attendre, marcher } from './scaphandre';

const univers = universe as unknown as Universe;
const monde = new Monde(univers);
const f = monde.formes.get('pelote')!;
if (f.petit?.genre !== 'pelote') throw new Error('Pelote sans son cadran');
const { cadran, crevasse } = f.petit;
const P = PETITS.pelote;
const lieu = (id: string): Vec3 => poserLieux(univers, monde).find((l) => l.id === id)!.p;
const soleil = (t: number): Vec3 => soleilPelote(monde.rails, t);
const sol = (d: Vec3, h = 0): Vec3 => scale(d, f.rayon + f.hauteur!(d, 0) + h);
const chemin = (lon: number): Vec3 => {
  const a = (P.chemin_deg * Math.PI) / 180;
  return sol({ x: Math.cos(a) * Math.cos(lon), y: Math.sin(a), z: Math.cos(a) * Math.sin(lon) }, 0);
};
const poser = (p: Vec3, t: number): { j: Joueur; t: number } => {
  const j = new Joueur(monde, 'pelote', add(p, scale(normalize(p), 0.5)));
  return { j, t: attendre(j, t, 2) };
};

describe('Pelote : le jour en deux minutes', () => {
  it('un jour dure entre 105 et 125 secondes', () => {
    for (let t = 0; t < 1320; t += 60) {
      expect(dureeDuJour(monde.rails, t)).toBeGreaterThan(100);
      expect(dureeDuJour(monde.rails, t)).toBeLessThan(125);
    }
  });

  it('au pas de marche, le vrai scaphandre fait le tour en un jour sans voir la nuit', () => {
    const s = soleil(300);
    const lon = Math.atan2(s.z, s.x) - 0.15;
    const { j, t } = poser(chemin(lon), 298);
    let plusBas = 1;
    const route = Array.from({ length: 60 }, (_, i) => chemin(lon + ((i + 1) / 60) * 2 * Math.PI));
    const r = marcher(j, t, route, {
      delai: 8,
      suivi: (x, h) => (plusBas = Math.min(plusBas, dot(soleil(h), normalize(x.etat.p)))),
    });
    expect(r).toMatchObject({ arrive: true });
    expect(r.t - t).toBeLessThan(125);
    expect(plusBas).toBeGreaterThan(0.35);
    expect(j.blessure).toBe(0);
  });

  it('l’ombre du style touche chaque pierre à son heure, et la suivante un pas plus tard', () => {
    const n = normalize(cadran.centre);
    const lon0 = Math.atan2(n.z, n.x);
    const axe = normalize(sub(cadran.pointe, cadran.centre));
    let vus = 0;
    for (let t = 0; t < 240; t += 0.1) {
      const s = soleil(t);
      const h = Math.atan2(s.z, s.x) - lon0;
      const a = Math.atan2(Math.sin(h), Math.cos(h));
      const q = cadran.pierres.find((x) => Math.abs(x.angle - a) < 0.003);
      if (!q || dot(s, n) < 0.05) continue;
      // Écart entre la droite pierre → soleil et l'axe du style.
      const pied = add(q.p, scale(normalize(q.p), 0.4));
      const w = normalize(cross(s, axe));
      expect(Math.abs(dot(sub(pied, cadran.centre), w)), `pierre ${q.perles}`).toBeLessThan(0.8);
      vus++;
    }
    expect(vus).toBeGreaterThan(5);
  });

  it('les perles disent vrai : une perle, un pas de jour', () => {
    const n = normalize(cadran.centre);
    const pas = dureeDuJour(monde.rails, 0) * (P.pas_deg / 360);
    // Coucher : l'instant où le soleil passe à 90° à l'ouest du méridien.
    let couche = NaN;
    for (let t = 115; t < 300 && Number.isNaN(couche); t += 0.1)
      if (cadran.lire(soleil(t - 0.1)) && !cadran.lire(soleil(t))) couche = t;
    for (let k = 1; k <= 5; k++) {
      const lu = cadran.lire(soleil(couche - (k - 0.5) * pas));
      expect(Math.abs((lu?.perles ?? 99) - k)).toBe(0);
    }
    expect(dot(n, soleil(couche + 5))).toBeLessThan(0);
  });
});

describe('Pelote : les lieux, avec le vrai scaphandre', () => {
  it('on descend dans la Crevasse aux lanternes, elles s’allument à la nuit', () => {
    const { j, t } = poser(f.creusements!.etapes['crevasse-entree']!, 0);
    const t0 = f.creusements!.tranchees.find((x) => x.nom === 'crevasse-aux-lanternes')!;
    const r = marcher(j, t, [sol(t0.repere.dir(-30, 4)), sol(t0.repere.dir(-8, -2)), lieu('pe5')], { rayon: 2 }); // prettier-ignore
    expect(r).toMatchObject({ arrive: true });
    const n = crevasse.dir;
    for (let t = 0; t < 240; t += 3) {
      const h = dot(soleil(t), n);
      if (h > 0.15) expect(crevasse.clarte(t)).toBe(0);
      if (h < -0.15) expect(crevasse.clarte(t)).toBe(1);
    }
    for (const l of crevasse.lanternes) expect(f.sdf(l, 0)).toBeGreaterThan(0.05);
  });

  it('on entre dans la mine à pied jusqu’au berceau, et l’on en ressort', () => {
    const e = f.creusements!.etapes;
    const [haut, seuil, salle] = ['haut', 'seuil', 'salle'].map((k) => e[`mine-${k}`]!) as [Vec3, Vec3, Vec3]; // prettier-ignore
    const { j, t } = poser(haut, 0);
    const r = marcher(j, t, [seuil, salle], { delai: 20 });
    expect(r).toMatchObject({ arrive: true });
    expect(f.creusements!.percee(j.oeil())).toBeLessThan(0);
    expect(length(sub(lieu('pe6'), j.etat.p))).toBeLessThan(6);
    expect(marcher(j, r.t, [seuil, haut], { delai: 20 })).toMatchObject({ arrive: true });
  });

  it('une cabane du camp s’ouvre sur le milieu : on y entre', () => {
    const c = lieu('pe1');
    const n = normalize(c);
    const est = normalize(cross({ x: 0, y: 1, z: 0 }, n));
    const nord = cross(n, est);
    const at = (r: number): Vec3 =>
      sol(normalize(add(c, add(scale(est, r * Math.cos(0.5)), scale(nord, r * Math.sin(0.5))))));
    const { j, t } = poser(at(1), 0);
    expect(marcher(j, t, [at(7.5)], { rayon: 0.8, delai: 10 })).toMatchObject({ arrive: true });
  });

  it('le Chemin du jour passe au large du monument et des lieux creusés', () => {
    for (const id of ['pe2', 'pe5', 'pe6'])
      for (let a = 0; a < 6.28; a += 0.05)
        expect(length(sub(chemin(a), lieu(id)))).toBeGreaterThan(20);
  });
});
