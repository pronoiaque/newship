/**
 * Les lieux secondaires de la Graine (gr3 à gr6), en fils : la Chambre des témoins, le Fil d'au-delà, le
 * Cocon intérieur et le Nœud des noms. Des listes de segments, les mêmes pour l'œil et la main.
 */
import { type Vec3, add, cross, normalize, scale, v3 } from '../../physics/vec3';
import type { Segment } from './structures';

export interface Chambres {
  /** Fils d'ivoire. */
  fils: Segment[];
  /** Motifs de la Chambre des témoins, un par boucle vécue. */
  motifs: Segment[][];
  /** Brins épais où dort une lueur lente. */
  brins: Segment[][];
}

/** Repère debout sur la paroi, au point `p` : (est, haut, nord), en mètres. */
function sur(p: Vec3): (x: number, y: number, z: number) => Vec3 {
  const haut = scale(normalize(p), -1);
  const est = normalize(cross(Math.abs(haut.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), haut));
  const nord = cross(haut, est);
  return (x, y, z) => add(p, add(scale(est, x), add(scale(haut, y), scale(nord, z))));
}

const chaine = (pts: readonly Vec3[], r: number): Segment[] =>
  pts.slice(1).map((b, i) => ({ a: pts[i]!, b, ra: r, rb: r, matiere: 'fil' }));

/** `n + 1` points d'une courbe paramétrée de 0 à 1. */
const courbe = (n: number, f: (u: number) => Vec3): Vec3[] =>
  Array.from({ length: n + 1 }, (_, i) => f(i / n));

export function chambresGraine(lieux: ReadonlyMap<string, Vec3>): Chambres {
  const c: Chambres = { fils: [], motifs: [], brins: [] };
  const [g3, g4, g5, g6] = ['gr3', 'gr4', 'gr5', 'gr6'].map((id) => sur(lieux.get(id)!)) as [ReturnType<typeof sur>, ReturnType<typeof sur>, ReturnType<typeof sur>, ReturnType<typeof sur>]; // prettier-ignore

  // gr3 : une voûte de cinq arches ; entre elles, des rosaces.
  const VOUTE = 2.7;
  const arche = (a: number, z: number): Vec3 =>
    g3(VOUTE * Math.cos(a), VOUTE * Math.sin(a) - 0.1, z);
  for (let k = 0; k < 5; k++)
    c.fils.push(
      ...chaine(
        courbe(16, (u) => arche(u * Math.PI, (k - 2) * 1.2)),
        0.08,
      ),
    );
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 5; i++) {
      const a0 = ((i + 1) / 6) * Math.PI;
      const z0 = (k - 1.5) * 1.2;
      // Chaque boucle a sa rosace : le nombre de pétales la distingue de sa voisine.
      const petales = 3 + ((k * 5 + i) % 4);
      const rosace = courbe(petales * 6, (u) => {
        const f = 2 * Math.PI * u;
        const r = 0.3 + 0.12 * Math.cos(petales * f);
        return arche(a0 + (r * Math.cos(f)) / VOUTE, z0 + r * Math.sin(f));
      });
      c.motifs.push(chaine(rosace, 0.03));
    }

  // gr4 : l'œillet par où le fil s'en va, et ses six attaches.
  const bout = (a: number, r: number, y: number): Vec3 => v3(r * Math.cos(a), y, r * Math.sin(a));
  c.fils.push(
    ...chaine(
      courbe(20, (u) => bout(2 * Math.PI * u, 0.9, -56.75)),
      0.14,
    ),
  );
  for (let i = 0; i < 6; i++)
    c.fils.push(...chaine([bout((i * Math.PI) / 3, 0.9, -56.75), v3(0, -53.4, 0)], 0.05));
  // Une étagère basse porte ce que d'autres ont laissé là.
  c.fils.push(...chaine([g4(-1.2, 0.02, 2.2), g4(-1.2, 0.5, 2.2), g4(1.2, 0.5, 2.2), g4(1.2, 0.02, 2.2)], 0.06)); // prettier-ignore

  // gr5 : des brins épais, couchés sur la paroi, et des fuseaux qui dorment au-dessus des allées.
  for (let k = 0; k < 6; k++) {
    const x = (k - 2.5) * 2.6;
    const onde = (u: number): number => 0.5 * Math.sin(5 * u + k);
    // La paroi remonte en s'éloignant : le brin la suit.
    const y = (z: number): number => (x * x + z * z) / 114 + 0.1;
    c.brins.push(chaine(courbe(40, (u) => { const z = 16 * (u - 0.5); return g5(x + onde(u), y(z), z); }), 0.32)); // prettier-ignore
    if (k === 5) continue;
    const z = 3.2 * (k % 2 ? 1 : -1);
    const h = 1.9 + (x + 1.3) ** 2 / 114;
    const fuseau = (y0: number): Vec3 => g5(x + 1.3, h + y0, z);
    // Assez haut pour passer dessous.
    [0.14, 0.3, 0.42, 0.47, 0.42, 0.3, 0.14].forEach((r, i) =>
      c.fils.push(...chaine([fuseau(0.27 * i), fuseau(0.27 * i + 0.27)], r)),
    );
    c.fils.push(...chaine([g5(x, 0.3, z), fuseau(1.95), g5(x + 2.6, 0.3, z)], 0.05));
  }

  // gr6 : un grand nœud de trèfle, assez haut pour passer dessous.
  const trefle = courbe(60, (u) => {
    const f = 2 * Math.PI * u;
    return g6(
      0.55 * (Math.sin(f) + 2 * Math.sin(2 * f)),
      3.5 + 0.55 * (Math.cos(f) - 2 * Math.cos(2 * f)),
      1.8 - 0.55 * Math.sin(3 * f),
    );
  });
  c.fils.push(...chaine(trefle, 0.14));
  c.fils.push(...chaine([g6(-1.5, -0.05, 1.8), g6(-0.9, 2.6, 1.8)], 0.06));
  c.fils.push(...chaine([g6(1.5, -0.05, 1.8), g6(0.9, 2.6, 1.8)], 0.06));
  return c;
}
