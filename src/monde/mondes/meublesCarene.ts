/**
 * Mobilier de l'arche (EVO-13), cloué sur les quatre faces : chacune a son usage, et ne sert qu'à son
 * heure. Repère d'un meuble : y vers le haut quand sa face est le sol, z devant.
 */
import { type Quat, qRot } from '../../physics/quat';
import { type Vec3, add, v3 } from '../../physics/vec3';
import { hacher } from '../vegetation';
import type { Boite, Couleur } from './boites';

const BOIS: Couleur = [0.33, 0.25, 0.18];
const SOMBRE: Couleur = [0.2, 0.16, 0.14];
const TOILE: Couleur = [0.72, 0.66, 0.54];
const OCRE: Couleur = [0.6, 0.38, 0.2];
const BLEU: Couleur = [0.24, 0.32, 0.45];
const CUIVRE: Couleur = [0.55, 0.36, 0.2];
const LAINES: readonly Couleur[] = [TOILE, OCRE, BLEU, [0.55, 0.2, 0.17], [0.35, 0.42, 0.26]];

/** Boîte d'un meuble : centre, demi-côtés, teinte. */
type Piece = readonly [Vec3, Vec3, Couleur, number?];

const pieds = (x: number, z: number, h: number): Piece[] =>
  [-1, 1].flatMap((i) => [-1, 1].map((j): Piece => [v3(i * x, h / 2, j * z), v3(0.05, h / 2, 0.05), SOMBRE])); // prettier-ignore

const RECETTES: Readonly<Record<string, (h: (m: number) => number) => Piece[]>> = {
  table: (h) => [
    ...pieds(0.7, 0.4, 0.56),
    [v3(0, 0.6, 0), v3(0.85, 0.05, 0.52), BOIS],
    [v3(h(1) - 0.5, 0.7, h(2) * 0.4 - 0.2), v3(0.11, 0.06, 0.11), OCRE],
    [v3(h(3) - 0.5, 0.67, 0.25), v3(0.18, 0.02, 0.12), TOILE],
  ],
  banc: () => [
    [v3(-0.6, 0.15, 0), v3(0.06, 0.15, 0.2), SOMBRE],
    [v3(0.6, 0.15, 0), v3(0.06, 0.15, 0.2), SOMBRE],
    [v3(0, 0.33, 0), v3(0.85, 0.05, 0.24), BOIS],
    [v3(0, 0.62, -0.22), v3(0.8, 0.16, 0.04), BOIS],
  ],
  berceau: (h) => [
    [v3(0, 0.12, 0), v3(0.36, 0.1, 0.55), SOMBRE],
    [v3(-0.36, 0.34, 0), v3(0.04, 0.22, 0.6), BOIS],
    [v3(0.36, 0.34, 0), v3(0.04, 0.22, 0.6), BOIS],
    [v3(0, 0.42, -0.6), v3(0.38, 0.32, 0.04), BOIS],
    [v3(0, 0.34, 0.6), v3(0.38, 0.22, 0.04), BOIS],
    [v3(0, 0.3, 0.05), v3(0.3, 0.07, 0.5), LAINES[Math.floor(h(1) * 5)]!],
  ],
  etagere: (h) => [
    [v3(-0.85, 0.95, 0), v3(0.05, 0.95, 0.25), BOIS],
    [v3(0.85, 0.95, 0), v3(0.05, 0.95, 0.25), BOIS],
    ...[0.1, 0.7, 1.3, 1.85].map((y): Piece => [v3(0, y, 0), v3(0.85, 0.04, 0.25), BOIS]),
    // Écheveaux rangés, avec des trous.
    ...[0, 1, 2].flatMap((e) =>
      [0, 1, 2, 3, 4].flatMap(
        (i): Piece[] =>
        h(10 + e * 5 + i) < 0.3
          ? []
          : [[v3(-0.66 + i * 0.33, 0.3 + e * 0.6, 0), v3(0.12, 0.15, 0.18), LAINES[Math.floor(h(30 + e * 5 + i) * 5)]!]], // prettier-ignore
      ),
    ),
  ],
  couchette: (h) => [
    ...pieds(0.45, 0.85, 0.26),
    [v3(0, 0.3, 0), v3(0.5, 0.06, 0.95), BOIS],
    [v3(0, 0.41, 0.05), v3(0.45, 0.07, 0.88), TOILE],
    [v3(0, 0.5, -0.72), v3(0.34, 0.06, 0.16), LAINES[Math.floor(h(1) * 5)]!],
    [v3(0, 0.55, -0.95), v3(0.5, 0.3, 0.04), BOIS],
  ],
  coffre: (h) => [
    [v3(0, 0.26, 0), v3(0.5, 0.26, 0.32), BOIS],
    [v3(0, 0.56, 0), v3(0.53, 0.05, 0.35), SOMBRE],
    [v3(0, 0.36, 0.33), v3(0.08, 0.1, 0.02), CUIVRE],
    [v3(h(1) * 0.4 - 0.2, 0.66, 0), v3(0.16, 0.06, 0.16), LAINES[Math.floor(h(2) * 5)]!],
  ],
  machine: (h) => [
    [v3(0, 0.55, 0), v3(0.75, 0.55, 0.8), SOMBRE],
    [v3(0, 1.25, 0), v3(0.5, 0.18, 0.55), CUIVRE],
    [v3(0.55, 1.5, 0.5), v3(0.08, 1.5, 0.08), CUIVRE],
    [v3(-0.55, 1.2, -0.5), v3(0.06, 1.2, 0.06), CUIVRE],
    [v3(0, 0.6, 0.83), v3(0.4, 0.3, 0.04), CUIVRE],
    [v3(0.2, 0.95, 0.85), v3(0.05, 0.05, 0.03), h(1) < 0.3 ? [0.5, 0.85, 0.75] : BLEU, h(1) < 0.3 ? 1 : 0], // prettier-ignore
  ],
  bobine: (h) => [
    [v3(0, 0.12, 0), v3(0.55, 0.12, 0.55), SOMBRE],
    [v3(0, 0.75, 0), v3(0.32, 0.52, 0.32), LAINES[Math.floor(h(1) * 5)]!],
    [v3(0, 1.33, 0), v3(0.5, 0.06, 0.5), BOIS],
    [v3(0, 1.55, 0), v3(0.07, 0.2, 0.07), CUIVRE],
  ],
};

/** Ce qu'on cloue sur chaque face : plancher, tribord, plafond, bâbord. */
const USAGES: readonly (readonly string[])[] = [
  ['table', 'banc', 'banc'],
  ['berceau', 'berceau', 'etagere'],
  ['couchette', 'couchette', 'coffre'],
  ['machine', 'bobine'],
];

/** Un meuble de la face `face`, le pied en `p`. */
export function meuble(face: number, p: Vec3, q: Quat, graine: number): Boite[] {
  const h = (m: number): number => hacher(graine, m, 131);
  const noms = USAGES[face]!;
  const recette = RECETTES[noms[Math.floor(h(0) * noms.length)]!]!;
  return recette(h).map(([c, demi, teinte, lueur]) => ({
    p: add(p, qRot(q, c)),
    q,
    demi,
    teinte,
    lueur: lueur ?? 0,
  }));
}
