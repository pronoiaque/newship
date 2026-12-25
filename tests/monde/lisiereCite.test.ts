import { beforeEach, describe, expect, it } from 'vitest';
import { LISIERE_CITE } from '../../src/config/valeurs';
import { poserLieux } from '../../src/jeu/lieux';
import { verifier } from '../../src/monde/batir/verifier';
import { type Vec3, add, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { aller, batis, debout, lisiere, marcher, monde, piece } from './lisiereMarche';

const cite = lisiere.cite!;
const { tour, basse } = cite;
const lieu = new Map(poserLieux(monde.univers, monde).map((l) => [l.id, l.p]));
const place = (b: typeof tour, id: string): Vec3 =>
  b.versCorps(v3(...b.c.noeuds.find((n) => n.id === id)!.p));
/** Point du sol (glace comprise) à `r` mètres de la tour, dans la direction `a` de son plan. */
const dehors = (r: number, a: number, t: number): Vec3 => {
  const g = (a * Math.PI) / 180;
  const d = normalize(tour.versCorps(v3(r * Math.cos(g), 0, r * Math.sin(g))));
  return scale(d, lisiere.rayon + lisiere.hauteur!(d, t) + 0.05);
};
/** Écart entre les pieds du joueur et un étage de la tour. */
const etage = (p: Vec3): number => tour.versPlan(p).y / LISIERE_CITE.tour.etage_m;

beforeEach(() => batis.reinitialiser());

describe('Lisière : la tour habitée', () => {
  it('les deux plans sont sains', () => {
    expect(verifier(tour.c.plan)).toEqual([]);
    expect(verifier(basse.c.plan)).toEqual([]);
  });

  it('au réveil, elle dépasse de la glace, qui arrive au ras de son débarcadère', () => {
    expect(cite.glace(0)).toBeCloseTo(4 * LISIERE_CITE.tour.etage_m, 0);
    const sol = tour.versPlan(dehors(12.3, 172, 0)).y;
    // Le bout du débarcadère est pris dans la glace, à une marche près.
    expect(Math.abs(sol - 24)).toBeLessThan(0.45);
    expect(tour.c.hauteur - cite.glace(0)).toBeGreaterThan(9);
    // Elle fond avec le reste de la Cité.
    expect(cite.glace(700)).toBe(0);
  });

  it('la glace n’entre pas : dedans c’est l’air, juste dehors c’est plein', () => {
    for (const y of [2, 8, 14, 20])
      for (const a of [40, 160, 280]) {
        const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
        const terrain = (r: number): number =>
          lisiere.coque!.sdf(tour.versCorps(v3(r * c, y, r * s)), 100);
        expect(terrain(5.6), `${y} m, ${a}°`).toBeGreaterThan(0);
        expect(terrain(6.6), `${y} m, ${a}°`).toBeLessThan(0);
      }
  });

  it('avant l’aube, on n’entre pas par la rue ; on arrive par le glacier et le balcon', () => {
    const j = debout(dehors(26, 172, 200));
    let t = 200;
    const d = marcher(j, place(tour, 'balcon'), t, { duree: 15, saut: true });
    expect(d).not.toBeNull();
    t = aller(j, tour, 'balcon', 'veille', t + d!);
    expect(piece(tour, j)).toBe('veille');
    // Porte de la rue ouverte de force : derrière, la glace.
    t = aller(j, tour, 'veille', 'palier-0', t);
    tour.porte('entree').manier(t);
    expect(marcher(j, place(tour, 'entree.av'), t + 1, { duree: 3 })).toBeNull();
    expect(j.mort).toBeNull();
  });

  it('du haut de la tour à la Cité basse, et retour avant que la fenêtre ne se referme', () => {
    const j = debout(add(place(tour, 'veille'), scale(normalize(place(tour, 'veille')), 0.05)));
    let t = 480;
    t = aller(j, tour, 'veille', 'palier-0', t, { courir: true });
    expect(Math.abs(etage(j.etat.p))).toBeLessThan(0.05);
    t = aller(j, basse, 'descente-1.haut', 'rue-basse', t, { courir: true });
    const li11 = lieu.get('li11')!;
    const d = marcher(j, li11, t, { duree: 12, courir: true, arret: 1.5 });
    expect(d, JSON.stringify(basse.versPlan(j.etat.p))).not.toBeNull();
    t += d!;
    expect(length(sub(j.etat.p, li11))).toBeLessThan(2.5);
    const bas = t;
    // Et l'on remonte.
    const r = marcher(j, place(basse, 'rue-basse'), t, { duree: 12, courir: true });
    expect(r).not.toBeNull();
    t = aller(j, basse, 'rue-basse', 'descente-1.haut', t + r!, { courir: true });
    t = aller(j, tour, 'palier-0', 'veille', t, { courir: true });
    expect(piece(tour, j)).toBe('veille');
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
    console.info(`descente ${(bas - 480).toFixed(0)} s, retour à ${t.toFixed(0)} s, air ${j.o2.toFixed(0)}`); // prettier-ignore
    expect(t).toBeLessThan(780);
  });

  it('pièce par pièce : réfectoire, couches, atelier, et la passerelle vers la tour voisine', () => {
    const j = debout(add(place(tour, 'palier-0'), scale(normalize(place(tour, 'palier-0')), 0.05)));
    let t = 700;
    let de = 'palier-0';
    for (const id of ['commune', 'refectoire', 'dortoir', 'atelier']) {
      t = aller(j, tour, de, id, t);
      expect(piece(tour, j)).toBe(id);
      de = id;
    }
    t = aller(j, tour, 'atelier', 'belvedere', t);
    expect(etage(j.etat.p)).toBeCloseTo(3, 1);
    aller(j, tour, 'belvedere', 'palier-3', t);
  });

  it('les deux salles du bas, et leurs portes', () => {
    const p = place(basse, 'palier-3');
    const j = debout(add(p, scale(normalize(p), 0.05)));
    let t = 100;
    t = aller(j, basse, 'palier-3', 'metier', t);
    expect(piece(basse, j)).toBe('atelier-arrete');
    t = aller(j, basse, 'metier', 'table-mise', t);
    expect(piece(basse, j)).toBe('salle-mise');
    aller(j, basse, 'table-mise', 'depart', t);
    expect(piece(basse, j)).toBe('salle-du-depart');
  });

  it('la rue rouvre avec la fonte : de la dalle de li2 à la salle commune', () => {
    const li2 = lieu.get('li2')!;
    const j = debout(add(li2, scale(normalize(li2), 0.05)));
    const d = marcher(j, place(tour, 'entree.av'), 700, { duree: 15, saut: true });
    expect(d, JSON.stringify(tour.versPlan(j.etat.p))).not.toBeNull();
    aller(j, tour, 'entree.av', 'commune', 700 + d!);
    expect(piece(tour, j)).toBe('commune');
  });
});
