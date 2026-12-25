import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { DERIVE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import { VoyageFil, ecartAuPied } from '../../src/jeu/voyageFil';
import { Monde } from '../../src/monde/monde';
import {
  CENTRE_FAILLE_DERIVE,
  SEUIL_MUR_M,
  abscisseFront,
  instantDerive,
} from '../../src/monde/mondes/derive';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('derive')!;
const o = f.derive!;
const lieu = new Map(poserLieux(monde.univers, monde).map((l) => [l.id, l.p]));
const DT = 1 / 60;

function aller(j: Joueur, but: Vec3, t: number, max: number, pres = 1, sauter = false): number {
  const fin = t + max;
  while (t < fin && !j.mort) {
    const v = sub(but, j.etat.p);
    const plat = sub(v, scale(j.haut, dot(v, j.haut)));
    if (length(plat) < pres) break;
    const c = commandesJoueurNeutres();
    j.cap = normalize(plat);
    c.deplacement = { x: 0, y: 1 };
    c.sauter = sauter && j.auSol;
    j.pas(DT, t, c);
    t += DT;
  }
  return t;
}

describe('la Dérive : marcher dans une explosion arrêtée', () => {
  it('à pied de de1 à de7, l’instant décroît sans jamais remonter, et rien ne barre le chemin', () => {
    const j = new Joueur(monde, 'derive', add(lieu.get('de1')!, scale(normalize(lieu.get('de1')!), 0.3))); // prettier-ignore
    let t = 0;
    let bas = 1;
    let long = 0;
    const lus: number[] = [];
    for (const id of ['de1', 'de2', 'de5', 'de8', 'de7']) {
      const but = normalize(lieu.get(id)!);
      const fin = o.chemin.findIndex((c) => dot(c, but) > 1 - 1e-6);
      expect(fin, id).toBeGreaterThanOrEqual(0);
      const ici = normalize(j.etat.p);
      let k = 0;
      o.chemin.forEach((c, i) => {
        if (dot(c, ici) > dot(o.chemin[k]!, ici)) k = i;
      });
      for (k = Math.min(k + 1, fin); k <= fin; k++) {
        const avant = j.etat.p;
        t = aller(j, scale(o.chemin[k]!, 120), t, 6, 0.5);
        long += length(sub(j.etat.p, avant));
        const i = instantDerive(scale(normalize(j.etat.p), 120));
        // Un demi-mètre de jeu dans la marche.
        expect(i).toBeLessThan(bas + 0.5 / 240);
        bas = Math.min(bas, i);
      }
      expect(length(sub(j.etat.p, lieu.get(id)!)), id).toBeLessThan(2.5);
      if (id !== 'de8') lus.push(instantDerive(j.etat.p));
    }
    expect(j.mort).toBeNull();
    for (let i = 1; i < lus.length; i++) expect(lus[i]!).toBeLessThan(lus[i - 1]! - 0.1);
    console.log(`${long.toFixed(0)} m en ${t.toFixed(0)} s ; instants ${lus.map((x) => x.toFixed(2)).join(' → ')}`); // prettier-ignore
  });

  it('quatorze maisons, la même, de l’intacte à l’éclatée', () => {
    expect(o.maisons.length).toBe(14);
    const a = o.maisons.map((m) => abscisseFront(m.p));
    expect(Math.max(...a)).toBeGreaterThan(75);
    expect(Math.min(...a)).toBeLessThan(-75);
    // Écart moyen des pièces hautes : nul au calme, des mètres près du mur.
    const haut = (m: (typeof o.maisons)[0]): number =>
      Math.max(...o.boites.liste.filter((b) => !b.legere && length(sub(b.p, m.p)) < 9).map((b) => length(b.p) - length(m.p))); // prettier-ignore
    const [pres, loin] = [a.indexOf(Math.max(...a)), a.indexOf(Math.min(...a))];
    expect(haut(o.maisons[pres]!)).toBeGreaterThan(haut(o.maisons[loin]!) + 1.5);
  });

  it('les éclats du Fragment se grimpent, à pied et d’un saut', () => {
    const j = new Joueur(monde, 'derive', add(lieu.get('de1')!, scale(normalize(lieu.get('de1')!), 0.3))); // prettier-ignore
    let t = 0;
    for (const m of o.marches) {
      // Un saut, et l'on se retient en l'air à l'approche du bord : comme au clavier.
      for (const fin = t + 12; t < fin; t += DT) {
        const v = sub(m, j.etat.p);
        const plat = sub(v, scale(j.haut, dot(v, j.haut)));
        const l = length(plat);
        const dessus = length(j.etat.p) > length(m) - 0.4;
        if (dessus && j.auSol && l < 1) break;
        const c = commandesJoueurNeutres();
        j.cap = normalize(plat);
        c.deplacement = { x: 0, y: Math.min(1, l / 1.6) };
        c.sauter = j.auSol && !dessus && l < 5;
        j.pas(DT, t, c);
      }
      expect(length(j.etat.p)).toBeGreaterThan(length(m) - 0.4);
    }
    expect(j.mort).toBeNull();
    expect(length(j.etat.p) - length(lieu.get('de1')!)).toBeGreaterThan(DERIVE.marches * 1.3);
  });

  it('le mur est solide, sans danger, et de3 est à son pied', () => {
    const p = lieu.get('de3')!;
    expect(SEUIL_MUR_M - abscisseFront(p)).toBeGreaterThan(0);
    expect(SEUIL_MUR_M - abscisseFront(p)).toBeLessThan(2);
    const j = new Joueur(monde, 'derive', add(p, scale(normalize(p), 0.3)));
    const t = aller(j, v3(-86.5, 82.1, 12.9), 0, 6, 1);
    expect(t).toBeGreaterThan(5.9);
    expect(abscisseFront(j.etat.p)).toBeLessThan(SEUIL_MUR_M);
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
  });

  it('à l’octet près la même à 0:00 et à 21:00, sauf dans la Faille', () => {
    let faille = 0;
    for (let i = 0; i < 6000; i++) {
      const h = (k: number): number => ((Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1 + 1) % 1; // prettier-ignore
      const d = normalize(v3(h(1) - 0.5, h(2) - 0.5, h(3) - 0.5));
      const p = i % 3 ? scale(d, 118 + 16 * h(4)) : add(CENTRE_FAILLE_DERIVE, scale(d, 8 * h(4)));
      expect(f.hauteur!(d, 0)).toBe(f.hauteur!(d, 1260));
      if (length(sub(p, CENTRE_FAILLE_DERIVE)) > 8) expect(f.sdf(p, 0)).toBe(f.sdf(p, 1260));
      else if (f.sdf(p, 0) !== f.sdf(p, 1260)) faille++;
    }
    expect(faille).toBeGreaterThan(20);
    const [a, b] = [o.tuileA(0), o.tuileA(1320)];
    expect(length(a.p) - length(b.p)).toBeGreaterThan(4);
    for (const x of [a, b]) expect(length(sub(x.p, CENTRE_FAILLE_DERIVE))).toBeLessThan(8);
  });

  it('le jour vient du mur : il éclaire de1, et laisse de7 dans la nuit', () => {
    const { dir } = f.lumiereFixe!;
    expect(-dot(dir, normalize(lieu.get('de1')!))).toBeGreaterThan(0.7);
    expect(-dot(dir, normalize(lieu.get('de7')!))).toBeLessThan(-0.9);
    expect(o.lanternes.some((l) => length(sub(l, lieu.get('de7')!)) < 16)).toBe(true);
  });

  it('le fil passe devant ca14 une fois par tour, et mène dans le désastre', () => {
    const p = lieu.get('ca14')!;
    const a = Array.from({ length: 360 }, (_, t) => ecartAuPied(monde, 'carene', p, t));
    const proche = a.map((d, t) => [d, t] as const).filter(([d]) => d < 16);
    console.log('fil à portée de ca14 à', proche.map(([, t]) => t).join(' '), 's');
    expect(proche.length).toBeGreaterThanOrEqual(12);
    const v = new VoyageFil();
    const t0 = proche[proche.length >> 1]![1];
    expect(v.demarrer(monde, 'carene', t0).ok).toBe(true);
    let fin: Vec3 | null = null;
    for (let t = t0; !fin && t < t0 + 90; t += DT)
      fin = v.pas(monde, DT, t).arrivee?.pLocal ?? null;
    expect(instantDerive(fin!)).toBeGreaterThan(0.6);
    const j = new Joueur(monde, 'derive', fin!);
    for (let t = 0; t < 3; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.auSol).toBe(true);
    expect(j.mort).toBeNull();
  });
});
