/**
 * Feuillets de Cendre, côté maillage : la tuile est faite sur le sol d'après toutes les aubes, et chaque
 * sommet porte ce qu'il a perdu. Le shader le rabaisse à l'heure dite, sans jamais remailler.
 */
import { type Vec3, length, normalize, scale } from '../../physics/vec3';
import type { SolCendre } from './cendre';

/** Pas des épaisseurs dans l'attribut (m) : 255 pas pour chaque couche, 63 pour le partage. */
export const PAS_COUCHE_M = 1 / 64;

/**
 * Deux épaisseurs et le partage de la pente entre elles, en un seul entier exact sur 24 bits. Un sommet
 * nu vaut zéro : aux bouches des grottes, où l'on coupe les triangles, l'interpolation reste juste.
 */
export function coder(haut: number, bas: number, part: number): number {
  const a = Math.min(255, Math.floor(haut / PAS_COUCHE_M));
  const b = Math.min(255, Math.floor(bas / PAS_COUCHE_M));
  if (a + b === 0) return 0;
  return a * 16384 + b * 64 + Math.round(63 * Math.min(1, Math.max(0, part)));
}

export function decoder(w: number): { haut: number; bas: number; part: number } {
  const a = Math.floor(w / 16384);
  const r = w - a * 16384;
  const b = Math.floor(r / 64);
  return { haut: a * PAS_COUCHE_M, bas: b * PAS_COUCHE_M, part: (r - b * 64) / 63 };
}

/**
 * Grille S × S de sommets `pts` (sol sec). Rend la grille du sol entier, et le code de chaque sommet.
 * `milieu(i, j)` : direction du milieu de la cellule (i, j), pour ne jamais passer au-dessus du vrai sol.
 */
export function manteauCendre(
  sol: SolCendre,
  pts: readonly Vec3[],
  S: number,
  milieu: (i: number, j: number) => Vec3,
): { plein: Vec3[]; codes: Float32Array } {
  const haut = new Float64Array(S * S);
  const bas = new Float64Array(S * S);
  pts.forEach((p, q) => {
    const c = sol.couches(normalize(p));
    haut[q] = c.haut;
    bas[q] = c.bas;
  });
  const moins = [new Float64Array(S * S), new Float64Array(S * S)] as const;
  for (let j = 0; j + 1 < S; j++)
    for (let i = 0; i + 1 < S; i++) {
      const coins = [j * S + i, j * S + i + 1, (j + 1) * S + i, (j + 1) * S + i + 1];
      if (coins.every((q) => haut[q] === 0 && bas[q] === 0)) continue;
      const m = sol.couches(milieu(i, j));
      for (const [k, e, vrai] of [
        [0, haut, m.haut],
        [1, bas, m.bas],
      ] as const) {
        const f = coins.reduce((s, q) => s + e[q]!, 0) / 4 - vrai;
        if (f > 0.02) for (const q of coins) moins[k][q] = Math.max(moins[k][q]!, f);
      }
    }
  for (let q = 0; q < S * S; q++) {
    haut[q] = Math.max(0, haut[q]! - moins[0][q]!);
    bas[q] = Math.max(0, bas[q]! - moins[1][q]!);
  }
  const plein = pts.map((p, q) => scale(p, 1 + (haut[q]! + bas[q]!) / length(p)));
  const codes = new Float32Array(S * S);
  for (let j = 1; j + 1 < S; j++)
    for (let i = 1; i + 1 < S; i++) {
      const q = j * S + i;
      const pente = (e: Float64Array): number =>
        Math.hypot(e[q + 1]! - e[q - 1]!, e[q + S]! - e[q - S]!);
      const [a, b] = [pente(haut), pente(bas)];
      codes[q] = coder(haut[q]!, bas[q]!, b / (a + b + 1e-9));
    }
  return { plein, codes };
}
