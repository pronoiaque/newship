import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { BATIR } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Bati } from '../../src/monde/batir/batis';
import { MAISON_TEMOIN } from '../../src/monde/batir/temoin';
import type { DefPorte, Plan } from '../../src/monde/batir/types';
import { marge, verifier } from '../../src/monde/batir/verifier';
import { Monde } from '../../src/monde/monde';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { qIdentite, qRot } from '../../src/physics/quat';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const osier = monde.formes.get('osier')!;
const batis = osier.batis!;
const maison = batis.bati('maison-temoin')!;
const village = monde.formes.village!;
const DT = 1 / 60;
const plan = (v: Vec3, n: Vec3): Vec3 => sub(v, scale(n, dot(v, n)));

/** Le vrai joueur, posé en un point du plan. */
function debout(p: Vec3): Joueur {
  const j = new Joueur(monde, 'osier', v3(0, 400));
  j.poserSur('osier', maison.versCorps(p));
  return j;
}

interface Marche {
  t: number;
  courir?: boolean;
  portes?: boolean;
  duree?: number;
}

/** Marche vers un point du plan ; rend le temps écoulé, ou null s'il n'arrive pas. */
function marcher(j: Joueur, but: Vec3, m: Marche): number | null {
  const w = maison.versCorps(but);
  for (let i = 0; i < (m.duree ?? 6) / DT; i++) {
    const d = plan(sub(w, j.etat.p), j.haut);
    if (length(d) < 0.12) return i * DT;
    j.cap = normalize(d);
    const c = commandesJoueurNeutres();
    c.deplacement.y = Math.min(1, length(d) * 2.5);
    c.courir = !!m.courir;
    j.pas(DT, m.t + i * DT, c);
    batis.garder(j.etat.p, 0.3, 1.2, m.t + i * DT);
  }
  return null;
}

/** Suit le chemin que le bâtiment propose à ses habitants, en ouvrant les portes. */
function aller(j: Joueur, de: string, vers: string, t0: number): number {
  const c = maison.chemin(de, vers)!;
  expect(c, `${de} → ${vers}`).not.toBeNull();
  let t = t0;
  for (const p of c.portes) if (!maison.porte(p).veutOuvrir(t)) maison.porte(p).manier(t);
  t += 1;
  for (const p of c.points) {
    const dt = marcher(j, p, { t });
    const ou = maison.versPlan(j.etat.p);
    expect(dt, `${de} → ${vers}, vers ${JSON.stringify(p)}, resté en ${JSON.stringify(ou)}`).not.toBeNull(); // prettier-ignore
    t += dt!;
  }
  return t;
}

describe('la maison témoin', () => {
  it('le plan est sain', () => {
    expect(verifier(MAISON_TEMOIN)).toEqual([]);
    expect(MAISON_TEMOIN.pieces).toHaveLength(3);
    expect(maison.portes).toHaveLength(2);
  });

  it('la fiche montre le plan tel qu’il est', () => {
    const lire = (p: string): string =>
      readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
    expect(lire('docs/BATIR.md')).toContain(lire('src/monde/batir/temoin.ts'));
  });

  it('le repère du plan est debout, et regarde du côté voulu', () => {
    const o = maison.pose.p;
    const y = qRot(maison.pose.q, v3(0, 1));
    expect(dot(y, normalize(o))).toBeCloseTo(1, 6);
    const p = v3(1.2, 0.7, -2.1);
    expect(length(sub(maison.versPlan(maison.versCorps(p)), p))).toBeLessThan(1e-6);
    // Repère main gauche comme le monde : x × y = z.
    const x = qRot(maison.pose.q, v3(1));
    const z = qRot(maison.pose.q, v3(0, 0, 1));
    expect(dot(v3(x.y * y.z - x.z * y.y, x.z * y.x - x.x * y.z, x.x * y.y - x.y * y.x), z)).toBeCloseTo(1, 6); // prettier-ignore
  });

  it('elle est posée à plat : le sol affleure tout autour, jamais dans les pièces', () => {
    for (let a = 0; a < 360; a += 15)
      for (const r of [0, 2, 3.5, 4.4, 5.2]) {
        const q = v3(r * Math.cos((a * Math.PI) / 180), 0, r * Math.sin((a * Math.PI) / 180));
        const d = normalize(maison.versCorps(q));
        const sol = maison.versPlan(scale(d, osier.rayon + osier.hauteur!(d, 0))).y;
        expect(Math.abs(sol), `${a}° ${r} m`).toBeLessThan(0.05);
      }
  });

  it.each([0, 25, 330, 345])('on rejoint la porte à pied, de 26 m, à %i°', (a) => {
    const g = (a * Math.PI) / 180;
    const d = normalize(maison.versCorps(v3(26 * Math.cos(g), 0, 26 * Math.sin(g))));
    const j = new Joueur(monde, 'osier', v3(0, 400));
    j.poserSur('osier', scale(d, osier.rayon + osier.hauteur!(d, 0) + 0.05));
    expect(marcher(j, v3(5.4, 0, 0), { t: 0, duree: 12 })).not.toBeNull();
  });

  it('on entre, on fait le tour, on monte à l’étage et l’on ressort', () => {
    batis.reinitialiser();
    const j = debout(v3(5.6, 0.05, 0));
    let t = aller(j, 'entree.av', 'cuisine', 10);
    expect(maison.piece(add(j.etat.p, scale(j.haut, 1)))).toBe('salle');
    t = aller(j, 'cuisine', 'reserve', t);
    expect(maison.piece(add(j.etat.p, scale(j.haut, 1)))).toBe('reserve');
    t = aller(j, 'reserve', 'ruelle', t);
    expect(maison.piece(add(j.etat.p, scale(j.haut, 1)))).toBe('chambre');
    expect(maison.versPlan(j.etat.p).y).toBeGreaterThan(2.25);
    aller(j, 'ruelle', 'entree.av', t);
    expect(maison.piece(add(j.etat.p, scale(j.haut, 1)))).toBeNull();
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
    batis.reinitialiser();
  });

  it.each([
    ['monte', false],
    ['monte', true],
    ['descend', false],
    ['descend', true],
  ])('on %s l’escalier sans décoller (en courant : %s)', (sens, courir) => {
    const { points } = maison.chemin('escalier.bas', 'escalier.haut')!;
    if (sens === 'descend') points.reverse();
    const j = debout(points[0]!);
    let [t, envol, pas] = [0, 0, 0];
    for (const p of points.slice(1)) {
      const w = maison.versCorps(p);
      for (let i = 0; i < 120; i++) {
        const d = plan(sub(w, j.etat.p), j.haut);
        if (length(d) < 0.15) break;
        j.cap = normalize(d);
        const c = commandesJoueurNeutres();
        c.deplacement.y = 1;
        c.courir = courir;
        j.pas(DT, (t += DT), c);
        pas++;
        if (!j.auSol || j.glisse) envol++;
      }
    }
    expect(maison.versPlan(j.etat.p).y).toBeCloseTo(sens === 'monte' ? 2.3 : 0.05, 1);
    expect(envol / pas).toBeLessThan(0.05);
  });

  it('on saute aussi dans la maison', () => {
    const j = debout(v3(0.75, 0.05, 0.6));
    const c = commandesJoueurNeutres();
    c.sauter = true;
    j.pas(DT, 0, c);
    for (let i = 0; i < 10; i++) j.pas(DT, 0, commandesJoueurNeutres());
    expect(maison.versPlan(j.etat.p).y).toBeGreaterThan(0.4);
  });

  it('une porte fermée arrête, ouverte elle laisse passer', () => {
    for (const nom of ['entree', 'porte-reserve']) {
      batis.reinitialiser();
      const p = maison.porte(nom);
      const [av, ar] = [`${nom}.av`, `${nom}.ar`].map((id) => v3(...maison.c.noeuds.find((n) => n.id === id)!.p)); // prettier-ignore
      const ferme = debout(av!);
      expect(marcher(ferme, ar!, { t: 0, duree: 3 }), nom).toBeNull();
      p.manier(5);
      const ouvert = debout(av!);
      expect(marcher(ouvert, ar!, { t: 6, duree: 3 }), nom).not.toBeNull();
      p.manier(10);
      const referme = debout(av!);
      expect(marcher(referme, ar!, { t: 11, duree: 3 }), nom).toBeNull();
    }
    batis.reinitialiser();
  });

  it('une porte ne coince personne : elle se rouvre sur qui est dans le passage', () => {
    for (const p of maison.portes) {
      batis.reinitialiser();
      p.manier(0);
      const j = debout(v3(p.c.c.x, p.c.c.y + 0.05, p.c.c.z));
      p.manier(2);
      for (let i = 0; i < 180; i++) {
        j.pas(DT, 2 + i * DT, commandesJoueurNeutres());
        batis.garder(j.etat.p, 0.3, 1.2, 2 + i * DT);
      }
      expect(p.ouverture(5), p.nom).toBe(1);
      expect(length(sub(maison.versPlan(j.etat.p), p.c.c))).toBeLessThan(0.2);
    }
    batis.reinitialiser();
  });

  it('aucun mur ne se traverse en courant', () => {
    batis.reinitialiser();
    const departs = [v3(0.75, 0.05, 0.6), v3(-2.5, 0.05, -0.6), v3(0.3, 2.35, 0.6)];
    for (const p of departs) {
      const piece = maison.piece(maison.versCorps(add(p, v3(0, 0.3))))!;
      for (let a = 0; a < 360; a += 10) {
        const j = debout(p);
        const but = add(p, v3(12 * Math.cos((a * Math.PI) / 180), 0, 12 * Math.sin((a * Math.PI) / 180))); // prettier-ignore
        marcher(j, but, { t: 0, courir: true, duree: 1.6 });
        const fin = maison.piece(add(j.etat.p, scale(j.haut, 0.3)));
        // De la chambre on peut redescendre par l'escalier, et de la salle y monter.
        const permises = piece === 'reserve' ? ['reserve'] : ['salle', 'chambre'];
        expect(permises, `de ${piece} à ${a}° : ${fin}`).toContain(fin);
      }
    }
    // Et du dehors, on n'entre pas.
    for (let a = 0; a < 360; a += 10) {
      const j = debout(v3(6 * Math.cos((a * Math.PI) / 180), 0.05, 6 * Math.sin((a * Math.PI) / 180))); // prettier-ignore
      marcher(j, v3(), { t: 0, courir: true, duree: 1.6 });
      expect(maison.piece(add(j.etat.p, scale(j.haut, 0.3))), `${a}°`).toBeNull();
    }
    // 180 courses simulées : 41 s sur un vieux portable.
  }, 120_000);

  it('le champ ne ment pas : jamais plus que la vraie distance', () => {
    let g = 7;
    const h = (): number => ((g = (g * 16807) % 2147483647) / 2147483647) * 2 - 1;
    // Une bille grosse comme la distance annoncée ne touche rien, dans aucune direction.
    for (let i = 0; i < 2500; i++) {
      const p = v3(h() * 5.5, 3 + h() * 3.6, h() * 5.5);
      const s = maison.sdfPlan(p, 0);
      if (s <= 0) continue;
      for (let k = 0; k < 8; k++) {
        const q = add(p, scale(normalize(v3(h(), h(), h())), s));
        expect(maison.sdfPlan(q, 0), JSON.stringify([p, q])).toBeGreaterThan(-0.004);
      }
    }
  });

  it('chaque lit, siège et poste se rejoint à pied', () => {
    const places = maison.c.places;
    expect(new Set(places.map((p) => p.genre))).toEqual(new Set(['seuil', 'assise', 'poste', 'lit'])); // prettier-ignore
    for (const p of places) expect(maison.chemin('entree.av', p.id), p.id).not.toBeNull();
    expect(maison.chemin('entree.av', 'lit-a.lit')!.portes).toEqual(['entree']);
  });

  it('le village ne sème rien dans ses murs', () => {
    for (const p of village.props)
      expect(length(sub(p.origine, maison.pose.p)), p.id).toBeGreaterThan(maison.c.emprise);
  });

  it('le maillage du sol ignore la maison', () => {
    const c = maison.versCorps(v3(0, 0.1, 3.8));
    expect(osier.sdf(c, 0)).toBeLessThan(0);
    expect(osier.coque!.sdf(c, 0)).toBeGreaterThan(0);
  });
});

/** Une cellule carrée d'essai, avec la porte que l'on veut et une échelle. */
const cellule = (porte: DefPorte): Plan => ({
  id: 'cellule',
  nom: 'essai',
  famille: 'vannier',
  pieces: [{ id: 'p', nom: 'p', contour: { forme: 'rect', de: [-2, -2], a: [2, 2] }, y0: -0.1, y1: 3 }], // prettier-ignore
  elements: [
    { genre: 'plancher', nom: 'sol', contour: { forme: 'rect', de: [-2, -2], a: [2, 2] }, y: 0 },
    {
      genre: 'mur', nom: 'm', de: [2, -2], a: [2, 2], y: 0, h: 3,
      ouvertures: [{ nom: 'o', u: 2, bas: 0, l: 1, h: 1.6, porte }],
    }, // prettier-ignore
    { genre: 'echelle', nom: 'e', pied: [-1.4, 0], cap: 180, y0: 0, y1: 2.4 },
  ],
  noeuds: [{ id: 'n', p: [0, 0, 0] }],
  passages: [{ de: 'n', vers: 'o.ar' }],
});

describe('les portes', () => {
  const genres = ['battante', 'coulissante', 'iris'] as const;

  it.each(genres)('%s : fermée elle bouche, ouverte elle dégage le passage', (genre) => {
    const b = new Bati(cellule({ genre }), { p: v3(), q: qIdentite() });
    const p = b.porte('o');
    const seuil = v3(p.c.c.x, 0.02, p.c.c.z);
    expect(marge(b, seuil, true, 0)).toBeLessThan(-0.15);
    p.manier(0);
    expect(marge(b, seuil, true, 5)).toBeGreaterThan(0);
  });

  it('l’état est une fonction du temps : on peut le relire à n’importe quelle heure', () => {
    const p = new Bati(cellule({ genre: 'battante', duree_s: 1 }), { p: v3(), q: qIdentite() }).porte('o'); // prettier-ignore
    p.manier(10);
    p.manier(10.5);
    expect(p.ouverture(9)).toBe(0);
    expect(p.ouverture(10.25)).toBeCloseTo(0.25);
    expect(p.ouverture(10.5)).toBeCloseTo(0.5);
    expect(p.ouverture(10.75)).toBeCloseTo(0.25);
    expect(p.ouverture(20)).toBe(0);
    expect(p.ouverture(10.25)).toBeCloseTo(0.25);
  });

  it('un habitant l’ouvre à son heure ; le joueur a le dernier mot, jusqu’au réveil', () => {
    const horaires = [{ t: 100, ouvrir: true }, { t: 200, ouvrir: false }]; // prettier-ignore
    const p = new Bati(cellule({ genre: 'coulissante', horaires }), { p: v3(), q: qIdentite() }).porte('o'); // prettier-ignore
    expect(p.ouverture(99)).toBe(0);
    expect(p.ouverture(150)).toBe(1);
    p.manier(150);
    expect(p.ouverture(160)).toBe(0);
    p.manier(170);
    expect(p.ouverture(180)).toBe(1);
    expect(p.ouverture(210)).toBe(0);
    p.reinitialiser();
    expect(p.ouverture(150)).toBe(1);
    expect(p.ouverture(50)).toBe(0);
  });
});

describe('l’échelle', () => {
  it('on y monte en marchant vers elle, on descend en reculant, on tient immobile', () => {
    const b = new Bati(cellule({ genre: 'iris' }), { p: v3(), q: qIdentite() });
    const e = b.c.echelles[0]!;
    const bs = Object.assign(Object.create(batis) as typeof batis, { tous: [b] });
    const p = add(e.pied, add(scale(e.cap, -0.35), v3(0, 0.5)));
    expect(bs.grimper(p, scale(e.cap, 3), false)!.y).toBeCloseTo(BATIR.echelle_ms);
    expect(bs.grimper(p, scale(e.cap, -3), false)!.y).toBeCloseTo(-BATIR.echelle_ms);
    expect(bs.grimper(p, v3(), false)!.y).toBeCloseTo(0);
    expect(bs.grimper(p, v3(), true)).toBeNull();
    expect(bs.grimper(add(p, scale(e.cap, -1)), scale(e.cap, 3), true)).toBeNull();
  });
});
