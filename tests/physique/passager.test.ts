import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BORD, SOI, VAISSEAU } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { NASSE } from '../../src/modeles/nasse';
import { Monde } from '../../src/monde/monde';
import { dirLatLon } from '../../src/monde/forme/formes';
import { distanceCoque, sdNasse } from '../../src/physique/coqueNasse';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Passager } from '../../src/physique/passager';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';
import { qAxeAngle, qMul, qRegard, qRot } from '../../src/physics/quat';
import { add, cross, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;
const monde = new Monde(u);
const H = 1 / 60;

/** La partie, réduite à ce que fait `jeu.pasPhysique` à pied. */
function scene(pente = 0) {
  const sol = monde.formes.poser('osier', normalize(v3(0.2, -0.9, 0.4)), 0);
  const n = normalize(sol);
  const avant = normalize(cross(n, v3(1, 0, 0)));
  const v = new Vaisseau(monde, {
    corps: 'osier',
    p: add(sol, scale(n, -NASSE.sol)),
    v: v3(),
    q: qMul(qAxeAngle(avant, pente), qRegard(avant, n)),
  });
  const j = new Joueur(
    monde,
    'osier',
    add(v.pointLocal(v3(6.8, NASSE.sol, NASSE.porte.z)), scale(n, 0.4)),
  );
  j.obstacle = (_, p) => (v.vol === 'POSE' ? sdNasse(v.versBord(p)) : Infinity);
  const b = new Passager(monde);
  let t = 0;
  const pas = (c = commandesJoueurNeutres()): void => {
    if (v.vol !== 'POSE') v.pas(H, t, commandesNeutres());
    if (b.aBord) b.pas(H, t, j, v, c);
    else {
      j.pas(H, t, c);
      b.guetter(j, v);
    }
    t += H;
  };
  const place = () => v.versBord(j.etat.p);
  const aller = (x: number, z: number, tMax: number, allure = 0.5): boolean => {
    for (let k = 0; k < tMax * 60; k++) {
      const p = place();
      const d = v3(x - p.x, 0, z - p.z);
      if (Math.hypot(d.x, d.z) < 0.2) return true;
      // On tourne la tête comme le ferait la souris : par le lacet.
      const w = qRot(v.etat.q, normalize(d));
      const c = commandesJoueurNeutres();
      c.lacet = Math.atan2(dot(cross(j.cap, w), j.haut), dot(j.cap, w));
      c.deplacement.y = allure;
      pas(c);
    }
    return false;
  };
  return { v, j, b, pas, place, aller, temps: () => t };
}

describe('mode intérieur', () => {
  it.each([0, -0.15])('monter à pied suffit : il s’installe seul, une fois (pente %s rad)', (p) => {
    const { b, aller, pas, j, place } = scene(p);
    for (let k = 0; k < 60; k++) pas();
    expect(aller(5.2, NASSE.porte.z, 6)).toBe(true);
    expect(b.aBord).toBe(false);
    expect(aller(0.4, NASSE.porte.z, 12)).toBe(true);
    expect(b.aBord).toBe(true);
    expect(b.passages).toBe(1);
    // Marche libre dans la cabine : devant le siège, puis près du nid.
    expect(aller(0, 0.25, 6)).toBe(true);
    expect(aller(0.3, -1.1, 6)).toBe(true);
    expect(place().y).toBeCloseTo(NASSE.plancher, 1);
    expect(b.passages).toBe(1);
    // Et on ressort de même.
    expect(aller(0.4, NASSE.porte.z, 6)).toBe(true);
    expect(aller(5.8, NASSE.porte.z, 12)).toBe(true);
    expect(b.aBord).toBe(false);
    expect(b.passages).toBe(2);
    expect(j.mort).toBeNull();
  });

  it('rester ou piétiner sur le seuil ne le fait pas osciller', () => {
    const { b, aller, pas, place } = scene();
    for (let k = 0; k < 60; k++) pas();
    expect(aller(2.6, NASSE.porte.z, 12)).toBe(true);
    // Avance jusqu'à la bascule, puis s'arrête une minute.
    for (let k = 0; k < 600 && !b.aBord; k++) aller(place().x - 0.25, NASSE.porte.z, 0.05, 0.2);
    expect(b.passages).toBe(1);
    for (let k = 0; k < 3600; k++) pas();
    expect(b.passages).toBe(1);
    // Piétinement : un pas en avant, un pas en arrière, quarante fois.
    const xs: number[] = [];
    for (let k = 0; k < 40; k++)
      for (let i = 0; i < 20; i++) {
        const c = commandesJoueurNeutres();
        c.deplacement.y = k % 2 ? 0.2 : -0.2;
        pas(c);
        xs.push(place().x);
      }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.1);
    expect(b.passages).toBe(1);
  });

  it('l’air est celui du bord et la verticale celle du plancher', () => {
    const { b, aller, pas, j, v } = scene(-0.15);
    aller(5.2, NASSE.porte.z, 6);
    aller(0.4, NASSE.porte.z, 12);
    j.o2 = 100;
    for (let k = 0; k < 90; k++) pas();
    expect(b.aBord).toBe(true);
    expect(j.o2).toBeGreaterThan(130);
    expect(dot(j.haut, qRot(v.etat.q, v3(0, 1, 0)))).toBeGreaterThan(0.99999);
  });
});

/** Vaisseau en vol libre, haut au-dessus d'Osier, joueur levé du siège. */
function derive(vitesse = v3()) {
  const s = scene();
  const R = monde.rails.def('osier').rayon;
  const { v, j, b } = s;
  const n = normalize(v.etat.p);
  v.etat.p = scale(n, R * (SOI.pleinR + 2));
  v.etat.v = vitesse;
  v.vol = 'ESPACE';
  j.etat.corps = v.etat.corps;
  j.etat.p = v.deboutPresDuSiege();
  j.haut = normalize(qRot(v.etat.q, v3(0, 1, 0)));
  j.cap = normalize(qRot(v.etat.q, v3(0, 0, -1)));
  b.embarquer(j, v);
  return s;
}

describe('se lever en vol', () => {
  it('à l’arrêt dans l’espace : on marche dans la cabine, on y reste, on revient au siège', () => {
    const { v, b, j, pas, aller, place } = derive();
    expect(Passager.peutSeLever(v)).toBe(true);
    for (let k = 0; k < 120; k++) pas();
    expect(j.auSol).toBe(true);
    expect(aller(0.2, -1.1, 6)).toBe(true);
    // La porte est close : on ne sort pas.
    aller(4, NASSE.porte.z, 4, 1);
    expect(distanceCoque(add(place(), v3(0, 0.5, 0)))).toBeLessThan(-0.2);
    expect(aller(0, 0.25, 6)).toBe(true);
    expect(b.aBord).toBe(true);
    expect(b.passages).toBe(1);
    expect(j.mort).toBeNull();
  });

  it('si le vaisseau file et tourne, le joueur immobile ne bouge pas dans la cabine', () => {
    const { v, pas, place } = derive(v3(40, -25, 60));
    v.w = v3(0.5, 0.9, -0.4);
    for (let k = 0; k < 60; k++) pas();
    const p0 = place();
    const q0 = v.etat.p;
    for (let k = 0; k < 600; k++) pas();
    expect(length(sub(v.etat.p, q0))).toBeGreaterThan(300);
    expect(length(sub(place(), p0))).toBeLessThan(0.01);
  });

  it('au décollage, le joueur debout reste solidaire, même surpris sur le seuil', () => {
    const { v, b, pas, aller, place } = scene();
    for (let k = 0; k < 60; k++) pas();
    aller(2.4, NASSE.porte.z, 12);
    for (let k = 0; k < 600 && !b.aBord; k++) aller(place().x - 0.25, NASSE.porte.z, 0.05, 0.2);
    v.vol = 'APPROCHE';
    v.etat.v = scale(normalize(v.etat.p), 40);
    for (let k = 0; k < 180; k++) pas();
    expect(b.aBord).toBe(true);
    expect(-distanceCoque(add(place(), v3(0, 0.5, 0)))).toBeGreaterThan(0.1);
  });

  it('près du sol ou en rotation, on ne lâche pas les manches', () => {
    const { v } = derive();
    v.w = v3(0, BORD.rotation_max * 2, 0);
    expect(Passager.peutSeLever(v)).toBe(false);
    v.w = v3();
    v.vol = 'APPROCHE';
    expect(Passager.peutSeLever(v)).toBe(false);
  });

  it('une téléportation fait quitter le bord', () => {
    const { j, b, pas } = derive();
    j.poserSur('osier', monde.formes.poser('osier', v3(0, 1, 0), 0));
    pas();
    expect(b.aBord).toBe(false);
  });
});

describe('décoller et se poser', () => {
  it.each([
    [10, 20],
    [-20, 60],
    [40, -50],
    [-35, 130],
  ])(
    'Osier %s°, %s° : la poussée verticale enlève la Nasse, qui se repose sur ses pieds',
    (la, lo) => {
      const sol = monde.formes.poser('osier', dirLatLon(la, lo), 0);
      const n = normalize(sol);
      const v = new Vaisseau(monde, {
        corps: 'osier',
        p: add(sol, scale(n, VAISSEAU.rayonCoque)),
        v: v3(),
        q: qRegard(normalize(cross(n, v3(0, 1, 0))), n),
      });
      v.vol = 'POSE';
      let t = 0;
      const c = commandesNeutres();
      c.poussee.y = 1;
      for (let k = 0; k < 180; k++) v.pas(H, (t += H), c);
      expect(v.altitude(t)).toBeGreaterThan(12);
      for (let k = 0; k < 60 * 60 && v.vol !== 'POSE'; k++) v.pas(H, (t += H), commandesNeutres());
      expect(v.vol).toBe('POSE');
      // Les pieds touchent : le centre est à trois mètres du sol, mesurés d'aplomb à la pente.
      const f = monde.formes.get('osier')!;
      const haut = qRot(v.etat.q, v3(0, 1, 0));
      const g = (f.sdf(add(v.etat.p, haut), t) - f.sdf(sub(v.etat.p, haut), t)) / 2;
      expect(Math.abs(f.sdf(v.etat.p, t) / g - VAISSEAU.rayonCoque)).toBeLessThan(0.25);
    },
  );
});
