/** Le vrai scaphandre dans les demeures de Lisière : marcher, sauter une marche, pousser une porte. */
import { expect } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import type { Bati } from '../../src/monde/batir/batis';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

export const monde = new Monde(universe as unknown as Universe);
export const lisiere = monde.formes.get('lisiere')!;
export const batis = lisiere.batis!;
const DT = 1 / 60;

export function debout(p: Vec3): Joueur {
  const j = new Joueur(monde, 'lisiere', p);
  j.poserSur('lisiere', p);
  return j;
}

export interface Options {
  courir?: boolean;
  duree?: number;
  arret?: number;
  /** Saute quand une marche l'arrête. */
  saut?: boolean;
}

/** Marche tout droit vers un point du corps ; rend le temps mis (s), ou null s'il n'y arrive pas. */
export function marcher(j: Joueur, but: Vec3, t0: number, o: Options = {}): number | null {
  let bloque = 0;
  for (let i = 0; i < (o.duree ?? 8) / DT; i++) {
    const v = sub(but, j.etat.p);
    const d = sub(v, scale(j.haut, dot(v, j.haut)));
    if (length(d) < (o.arret ?? 0.25)) return i * DT;
    j.cap = normalize(d);
    const c = commandesJoueurNeutres();
    c.deplacement.y = Math.min(1, length(d) * 2.5);
    c.courir = !!o.courir;
    c.sauter = !!o.saut && bloque > 6 && j.auSol;
    const avant = j.etat.p;
    j.pas(DT, t0 + i * DT, c);
    bloque = length(sub(j.etat.p, avant)) < 0.3 * DT ? bloque + 1 : 0;
    batis.garder(j.etat.p, 0.3, 1.2, t0 + i * DT);
    if (j.mort) return null;
  }
  return null;
}

/** Suit le chemin que la demeure propose à ses habitants, en ouvrant les portes ; rend l'heure. */
export function aller(
  j: Joueur,
  b: Bati,
  de: string,
  vers: string,
  t0: number,
  o: Options = {},
): number {
  // prettier-ignore
  const c = b.chemin(de, vers)!;
  expect(c, `${de} → ${vers}`).not.toBeNull();
  let t = t0;
  for (const p of c.portes) if (!b.porte(p).veutOuvrir(t)) b.porte(p).manier(t);
  t += 1;
  for (const p of c.points) {
    const dt = marcher(j, b.versCorps(p), t, o);
    expect(dt, `${de} → ${vers} : vers ${JSON.stringify(p)}, resté en ${JSON.stringify(b.versPlan(j.etat.p))}, ${j.mort ?? 'vivant'}`).not.toBeNull(); // prettier-ignore
    t += dt!;
  }
  return t;
}

export const piece = (b: Bati, j: Joueur): string | null =>
  b.piece(add(j.etat.p, scale(j.haut, 0.5)));
