import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { dirLatLon } from '../../src/monde/forme/formes';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';
import { add, length, normalize, scale } from '../../src/physics/vec3';
import { qRegard } from '../../src/physics/quat';
import { JOUEUR } from '../../src/config/valeurs';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const H = 1 / 60;
const os12 = u.lieux.find((l) => l.id === 'os12')!;
const dirHamac = dirLatLon(os12.position!.lat, os12.position!.lon);
const sol = monde.formes.poser('osier', dirHamac, 0);

function joueurAuHamac(): Joueur {
  const j = new Joueur(monde, 'osier', add(sol, scale(dirHamac, 0.05)));
  return j;
}

describe('scaphandre : collide-and-slide', () => {
  it('souris à droite : le regard tourne du côté où la touche D fait aller', () => {
    const j = joueurAuHamac();
    const droite = j.droite();
    const cap0 = j.cap;
    j.pas(H, 100, { ...commandesJoueurNeutres(), lacet: 0.2 });
    const d = j.cap;
    expect(d.x * droite.x + d.y * droite.y + d.z * droite.z).toBeGreaterThan(0.1);
    expect(d.x * cap0.x + d.y * cap0.y + d.z * cap0.z).toBeGreaterThan(0.9);
  });

  it('reste debout sur Osier sans traverser le sol (10 s)', () => {
    const j = joueurAuHamac();
    let t = 100;
    for (let i = 0; i < 600; i++) j.pas(H, (t += H), commandesJoueurNeutres());
    expect(j.auSol).toBe(true);
    expect(j.mort).toBeNull();
    const f = monde.formes.get('osier')!;
    expect(f.sdf(j.etat.p, t)).toBeGreaterThan(-0.2);
    expect(f.sdf(j.etat.p, t)).toBeLessThan(0.6);
  });

  it('marche : avance sans dépasser le plafond de Froude ni 6 m/s', () => {
    const j = joueurAuHamac();
    const c = { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } };
    const p0 = j.etat.p;
    let t = 0;
    for (let i = 0; i < 180; i++) j.pas(H, (t += H), c);
    const parcouru = length({ x: j.etat.p.x - p0.x, y: j.etat.p.y - p0.y, z: j.etat.p.z - p0.z });
    expect(parcouru).toBeGreaterThan(8);
    expect(length(j.etat.v)).toBeLessThanOrEqual(JOUEUR.marche + 0.5);
    expect(j.mort).toBeNull();
  });

  it('saute et retombe au sol', () => {
    const j = joueurAuHamac();
    let t = 0;
    for (let i = 0; i < 30; i++) j.pas(H, (t += H), commandesJoueurNeutres());
    j.pas(H, (t += H), { ...commandesJoueurNeutres(), sauter: true });
    expect(j.auSol).toBe(false);
    for (let i = 0; i < 240; i++) j.pas(H, (t += H), commandesJoueurNeutres());
    expect(j.auSol).toBe(true);
    expect(j.mort).toBeNull();
  });

  it('Vannier de 1,2 m : œil à 1,05 m, passe une porte de 1,5 m, saute environ 1 m', () => {
    const j = joueurAuHamac();
    let t = 0;
    for (let i = 0; i < 60; i++) j.pas(H, (t += H), commandesJoueurNeutres());
    const f = monde.formes.get('osier')!;
    const hautOeil = length(j.oeil()) - length(j.etat.p);
    expect(hautOeil).toBeCloseTo(1.05, 1);
    expect(JOUEUR.hauteur).toBeLessThan(1.5 - 0.1);
    const sol0 = f.sdf(j.etat.p, t);
    j.pas(H, (t += H), { ...commandesJoueurNeutres(), sauter: true });
    let apogee = 0;
    for (let i = 0; i < 180; i++) {
      j.pas(H, (t += H), commandesJoueurNeutres());
      apogee = Math.max(apogee, f.sdf(j.etat.p, t) - sol0);
    }
    // SDF d'écorce sous-estimée (×0,85) : la hauteur réelle est un peu plus grande que mesurée.
    expect(apogee).toBeGreaterThan(0.7);
    expect(apogee).toBeLessThan(1.4);
  });

  it('une chute de haut tue (au-delà de 20 m/s)', () => {
    const j = new Joueur(monde, 'osier', add(sol, scale(dirHamac, 60)));
    let t = 0;
    for (let i = 0; i < 600 && !j.mort; i++) j.pas(H, (t += H), commandesJoueurNeutres());
    expect(j.mort).toBe('chute');
  });

  it('l’O₂ ne baisse pas dans l’air respirable d’Osier', () => {
    const j = joueurAuHamac();
    let t = 0;
    for (let i = 0; i < 120; i++) j.pas(H, (t += H), commandesJoueurNeutres());
    expect(j.o2).toBe(JOUEUR.o2_s);
  });
});

describe('vaisseau : contact et états', () => {
  function vaisseauAuDessus(alt: number, vitesse: number): Vaisseau {
    const p = add(sol, scale(dirHamac, alt + 3));
    const q = qRegard(normalize({ x: -dirHamac.z, y: 0, z: dirHamac.x }), dirHamac);
    const v = new Vaisseau(monde, { corps: 'osier', p, v: scale(dirHamac, -vitesse), q });
    v.vol = 'APPROCHE';
    return v;
  }

  it('se pose en douceur avec l’assistance', () => {
    const v = vaisseauAuDessus(80, 5);
    let t = 0;
    for (let i = 0; i < 60 * 60 && v.vol !== 'POSE'; i++) v.pas(H, (t += H), commandesNeutres());
    expect(v.vol).toBe('POSE');
    expect(v.degats).toBe(0);
  });

  it('s’écrase à 40 m/s (sans assistance)', () => {
    const v = vaisseauAuDessus(30, 40);
    v.assistance = false;
    let t = 0;
    for (let i = 0; i < 600 && v.vol !== 'IMPACT'; i++) v.pas(H, (t += H), commandesNeutres());
    expect(v.vol).toBe('IMPACT');
  });

  it('décolle quand la poussée verticale l’emporte, puis repasse en approche', () => {
    const v = vaisseauAuDessus(1, 0);
    v.vol = 'POSE';
    let t = 0;
    const c = { ...commandesNeutres(), poussee: { x: 0, y: 1, z: 0 } };
    for (let i = 0; i < 120; i++) v.pas(H, (t += H), c);
    expect(v.vol).not.toBe('POSE');
    expect(v.altitude(t)).toBeGreaterThan(5);
  });

  it('ne traverse pas le sol à grande vitesse (CCD)', () => {
    const v = vaisseauAuDessus(50, 30);
    v.assistance = false;
    let t = 0;
    for (let i = 0; i < 300; i++) v.pas(H, (t += H), commandesNeutres());
    const f = monde.formes.get('osier')!;
    expect(f.sdf(v.etat.p, t)).toBeGreaterThan(0);
  });
});
