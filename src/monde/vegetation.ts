/**
 * Placement déterministe de la végétation (EVO-06 S1), indépendant du moteur (testé sous Node).
 * La surface d'une écorce est découpée en cellules sur les six faces du cube-sphère ; chaque
 * cellule produit toujours les mêmes plantes (hachage de la face, des indices et du rang), posées
 * sur la hauteur exacte de la forme. Le rendu (src/rendu/vegetation.ts) n'en garde que les
 * cellules autour du joueur.
 */
import { VEGETATION } from '../config/valeurs';
import type { Forme } from './forme/formes';
import { FACES, directionCube } from './forme/maillage';
import { type Vec3, cross, dot, normalize, scale, sub } from '../physics/vec3';

export const TYPES_PLANTES = ['herbe', 'roseau', 'fougere'] as const;
export type TypePlante = 0 | 1 | 2;

export interface Plante {
  type: TypePlante;
  /** Position dans le repère du corps (m). */
  p: Vec3;
  /** Normale du sol. */
  n: Vec3;
  echelle: number;
  /** Rotation autour de la normale (rad). */
  angle: number;
  /** Teinte (couleur du sol au pied, légèrement variée), linéaire 0..1. */
  teinte: [number, number, number];
}

export interface CleCellule {
  face: number;
  i: number;
  j: number;
}

/** Hachage entier 32 bits → [0, 1). */
export function hacher(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const x of n) {
    h = Math.imul(h ^ (x | 0), 0x01000193);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12;
  }
  return (h >>> 0) / 4294967296;
}

/** Nombre de cellules par côté de face pour une écorce de rayon `rayon`. */
export function cellulesParFace(rayon: number, cote: number = VEGETATION.cellule_m): number {
  return Math.max(1, Math.round(((Math.PI / 2) * rayon) / cote));
}

/** Coordonnées (u, v) ∈ [-1, 1] d'une direction projetée sur le plan d'une face (inverse affinée). */
function uvSurFace(dir: Vec3, face: number): { u: number; v: number } {
  const [n, a, b] = FACES[face]!;
  const k = Math.max(dot(dir, n), 1e-3);
  let u = Math.max(-1, Math.min(1, dot(dir, a) / k));
  let v = Math.max(-1, Math.min(1, dot(dir, b) / k));
  // Quelques corrections pour compenser la projection « spherified ».
  for (let it = 0; it < 4; it++) {
    const d = directionCube(face, u, v);
    const kd = Math.max(dot(d, n), 1e-3);
    u = Math.max(-1, Math.min(1, u + dot(dir, a) / k - dot(d, a) / kd));
    v = Math.max(-1, Math.min(1, v + dot(dir, b) / k - dot(d, b) / kd));
  }
  return { u, v };
}

/** Cellule contenant une direction (repère du corps). */
export function celluleDe(
  dir: Vec3,
  rayon: number,
  cote: number = VEGETATION.cellule_m,
): CleCellule {
  let face = 0;
  let meilleur = -Infinity;
  for (let f = 0; f < 6; f++) {
    const d = dot(dir, FACES[f]![0]);
    if (d > meilleur) {
      meilleur = d;
      face = f;
    }
  }
  const { u, v } = uvSurFace(dir, face);
  const n = cellulesParFace(rayon, cote);
  const indice = (x: number) => Math.min(n - 1, Math.max(0, Math.floor(((x + 1) / 2) * n)));
  return { face, i: indice(u), j: indice(v) };
}

/** Centre (direction) d'une cellule. */
export function centreCellule(
  c: CleCellule,
  rayon: number,
  cote: number = VEGETATION.cellule_m,
): Vec3 {
  const n = cellulesParFace(rayon, cote);
  return directionCube(c.face, -1 + (2 * (c.i + 0.5)) / n, -1 + (2 * (c.j + 0.5)) / n);
}

/**
 * Plantes d'une cellule. `densite` ∈ [0, 1] (préréglage) ; `t` : temps de la boucle (formes
 * datées) ; `exclure` : zones sans végétation (bâtiments, sentiers — S2).
 */
export function plantesCellule(
  forme: Forme,
  c: CleCellule,
  densite: number,
  t: number,
  exclure?: (p: Vec3) => boolean,
): Plante[] {
  if (!forme.hauteur || densite <= 0) return [];
  const h = forme.hauteur.bind(forme);
  const n = cellulesParFace(forme.rayon);
  const du = 2 / n;
  // Densité propre à la cellule : prairies et clairières.
  const local = 0.35 + 0.65 * hacher(c.face, c.i, c.j, 7);
  const nb = Math.round(VEGETATION.parCellule * densite * local);
  const sortie: Plante[] = [];
  const pas = du * 0.05;
  for (let k = 0; k < nb; k++) {
    const a = hacher(c.face, c.i, c.j, k, 1);
    const b = hacher(c.face, c.i, c.j, k, 2);
    const u = -1 + (c.i + a) * du;
    const v = -1 + (c.j + b) * du;
    const dir = directionCube(c.face, u, v);
    const p = scale(dir, forme.rayon + h(dir, t));
    // Normale par différences finies sur la hauteur.
    const d1 = directionCube(c.face, u + pas, v);
    const d2 = directionCube(c.face, u, v + pas);
    const p1 = scale(d1, forme.rayon + h(d1, t));
    const p2 = scale(d2, forme.rayon + h(d2, t));
    let nn = normalize(cross(sub(p2, p), sub(p1, p)));
    if (dot(nn, dir) < 0) nn = scale(nn, -1);
    const pente = dot(nn, dir);
    if (pente < VEGETATION.penteMin) continue;
    if (exclure?.(p)) continue;
    const r = hacher(c.face, c.i, c.j, k, 3);
    const alt = h(dir, t);
    const type: TypePlante =
      r < VEGETATION.partFougeres
        ? 2
        : r < VEGETATION.partFougeres + (alt < VEGETATION.altitudeRoseaux ? 0.35 : 0.04)
          ? 1
          : 0;
    const coul = forme.couleur(p, nn, t);
    const vari = 0.85 + 0.3 * hacher(c.face, c.i, c.j, k, 4);
    sortie.push({
      type,
      p,
      n: nn,
      echelle: 0.75 + 0.5 * hacher(c.face, c.i, c.j, k, 5),
      angle: hacher(c.face, c.i, c.j, k, 6) * Math.PI * 2,
      teinte: [coul[0] * vari, coul[1] * vari, coul[2] * vari],
    });
  }
  return sortie;
}

/** Cellules dont le centre est à moins de `rayonVue` (m, sur la surface) de la direction `dir`. */
export function cellulesAutour(
  dir: Vec3,
  rayon: number,
  rayonVue: number,
  cote: number = VEGETATION.cellule_m,
): CleCellule[] {
  const n = cellulesParFace(rayon, cote);
  const cosMax = Math.cos((rayonVue + cote) / rayon);
  // Marge : la projection étire les cellules jusqu'à ~1,4× près des arêtes du cube.
  const etendue = Math.ceil((1.5 * rayonVue) / cote) + 1;
  const sortie: CleCellule[] = [];
  for (let f = 0; f < 6; f++) {
    // Une face s'étend à 54,7° de sa normale : au-delà (plus l'angle de vue), elle est hors du disque.
    if (dot(dir, FACES[f]![0]) < Math.cos(Math.min(Math.PI, 0.9553 + (rayonVue + cote) / rayon)))
      continue;
    const { u, v } = uvSurFace(dir, f);
    const ci = Math.min(n - 1, Math.max(0, Math.floor(((u + 1) / 2) * n)));
    const cj = Math.min(n - 1, Math.max(0, Math.floor(((v + 1) / 2) * n)));
    for (let j = Math.max(0, cj - etendue); j <= Math.min(n - 1, cj + etendue); j++) {
      for (let i = Math.max(0, ci - etendue); i <= Math.min(n - 1, ci + etendue); i++) {
        const c = { face: f, i, j };
        if (dot(centreCellule(c, rayon, cote), dir) >= cosMax) sortie.push(c);
      }
    }
  }
  return sortie;
}
