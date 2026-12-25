/**
 * Pièces mobiles de Reflux qui ne sont pas des blocs (EVO-17d) : la vaisselle du repas et les rangs de
 * rouleaux de la Bibliothèque. Chacune tient dans le cube de −1 à 1, que l'instance met à sa taille.
 */
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { MatierePiece } from '../monde/mobiles';

/** Tourne un profil (rayon, hauteur) autour de y ; `place` pose ensuite chaque point. */
function tourner(
  profil: readonly (readonly [number, number])[],
  n: number,
  teinte: Color3,
  places: readonly ((x: number, y: number, z: number) => [number, number, number])[],
): VertexData {
  const vd = new VertexData();
  const [pos, col, idx]: [number[], number[], number[]] = [[], [], []];
  for (const place of places) {
    const debut = pos.length / 3;
    for (const [r, y] of profil)
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 2 * Math.PI;
        pos.push(...place(r * Math.cos(a), y, r * Math.sin(a)));
        col.push(teinte.r, teinte.g, teinte.b, 1);
      }
    for (let j = 0; j + 1 < profil.length; j++)
      for (let i = 0; i < n; i++) {
        const [a, b] = [debut + j * (n + 1) + i, debut + (j + 1) * (n + 1) + i];
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  vd.positions = pos;
  vd.colors = col;
  vd.indices = idx;
  const nor: number[] = [];
  VertexData.ComputeNormals(pos, idx, nor);
  vd.normals = nor;
  return vd;
}

/** Un bol : le dehors, le bord, puis le creux. */
const BOL = [[0, -1], [0.45, -1], [0.55, -0.9], [0.85, -0.2], [1, 0.9], [0.97, 1], [0.92, 0.9], [0.75, -0.1], [0.45, -0.7], [0, -0.75]] as const; // prettier-ignore
const ROULEAU = [
  [0, -1],
  [0.85, -1],
  [1, -0.9],
  [1, 0.9],
  [0.85, 1],
  [0, 1],
] as const;
const RANG = 6;

export const FORMES: Partial<Record<MatierePiece, (teinte: Color3) => VertexData>> = {
  bol: (c) => tourner(BOL, 20, c, [(x, y, z) => [x, y, z]]),
  // Couchés côte à côte le long de z, un bout vers la salle.
  rouleaux: (c) =>
    tourner(ROULEAU, 12, c, Array.from({ length: RANG }, (_, i) => (x: number, y: number, z: number) => [y, x, (z * 0.96 + 2 * i + 1) / RANG - 1] as [number, number, number])), // prettier-ignore
};
