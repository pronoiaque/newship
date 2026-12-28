/**
 * Où se tisse l'auteur d'un écrit : à côté du nœud, à trois mètres au moins du lecteur, juste à côté
 * de la page qu'il tient, sur un sol franc, et sans que rien ne traverse un mur.
 */
import { SOUVENANCES } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import type { Forme } from '../forme/formes';
import type { Support, TypeSupport } from '../supports';

const RAD = Math.PI / 180;
/** Écarts au regard (°) : la page tenue couvre les 39 premiers, l'image s'arrête vers 47. */
const ECARTS = [43, 45, 41, 48, 52, 36, 58];
const DISTANCES = [5, 4.4, 3.8, 3.3];
/** Où est le signe de chaque support (`src/modeles/supports.ts`) : à droite, en haut, devant (m). */
const SIGNES: Record<TypeSupport, readonly [number, number, number]> = {
  noeud: [0, 0.98, 0.03],
  etagere: [0.22, 1.22, 0.02],
  inscription: [0, 0.82, 0.1],
  fresque: [0, 0, 0.1],
  carnet: [0, 0.9, 0.05],
};

type Appui = Pick<Support, 'type' | 'p' | 'haut' | 'face'>;

/** Le fil tient au signe même de l'écrit. */
export const attache = (s: Appui): Vec3 => {
  const [x, y, z] = SIGNES[s.type];
  const droite = cross(s.haut, s.face);
  return add(s.p, add(scale(droite, x), add(scale(s.haut, y), scale(s.face, z))));
};

export interface Lecteur {
  corps: string;
  p: Vec3;
  oeil: Vec3;
  regard: Vec3;
}

export interface Place {
  p: Vec3;
  haut: Vec3;
  /** Vers où l'auteur fait face. */
  avant: Vec3;
}

/** Sol sous un point pris à hauteur d'homme ; null s'il manque ou s'il est déjà dans la matière. */
export function solSous(f: (p: Vec3) => number, p: Vec3, haut: Vec3): Vec3 | null {
  let h = 0;
  for (let i = 0; i < 60; i++) {
    const s = f(add(p, scale(haut, -h)));
    if (s < 0.015) return i === 0 ? null : add(p, scale(haut, -h));
    h += s;
    if (h > 3) return null;
  }
  return null;
}

/** Le segment reste à `marge` de toute matière. */
export function libre(f: (p: Vec3) => number, a: Vec3, b: Vec3, marge: number): boolean {
  const l = length(sub(b, a));
  for (let u = 0; u < l;) {
    const s = f(add(a, scale(sub(b, a), u / l)));
    if (s < marge) return false;
    u += Math.max(0.12, s);
  }
  return true;
}

/** Un corps debout tient là, bras tendu devant compris. */
export function tientDebout(f: (p: Vec3) => number, x: Place, taille: number): boolean {
  for (const [h, m] of [
    [0.6, 0.3],
    [1.2, 0.35],
    [1.8, 0.35],
    [2.4, 0.3],
    [taille + 0.2, 0.12],
  ] as const)
    // prettier-ignore
    if (f(add(x.p, scale(x.haut, h))) < m) return false;
  return [1, 2.5].every((h) => f(add(x.p, add(scale(x.haut, h), scale(x.avant, 0.95)))) > 0.06);
}

export function placeAuteur(forme: Forme, support: Appui, j: Lecteur, t: number): Place | null {
  const f = (p: Vec3): number => forme.sdf(p, t);
  const { haut } = support;
  const devant = sub(j.regard, scale(haut, dot(j.regard, haut)));
  if (length(devant) < 0.05) return null;
  const av = normalize(devant);
  const cote = cross(haut, av);
  const noeud = attache(support);
  for (const e of ECARTS)
    for (const d of DISTANCES)
      for (const s of [1, -1]) {
        const a = e * s * RAD;
        const dir = add(scale(av, Math.cos(a)), scale(cote, Math.sin(a)));
        const p = solSous(f, add(j.p, add(scale(dir, d), scale(haut, 1.3))), haut);
        if (!p || length(sub(p, j.p)) < SOUVENANCES.naissance_m + 0.1) continue;
        const v = sub(support.p, p);
        const plat = sub(v, scale(haut, dot(v, haut)));
        if (length(v) > SOUVENANCES.pres_m || length(plat) < 1) continue;
        const x: Place = { p, haut, avant: normalize(plat) };
        const reins = add(p, scale(haut, 1.45));
        if (
          tientDebout(f, x, SOUVENANCES.auteur_m) &&
          libre(f, noeud, reins, 0.05) &&
          libre(f, j.oeil, add(p, scale(haut, 2)), 0.05)
        )
          return x;
      }
  return null;
}
