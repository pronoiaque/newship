/**
 * Découpage d'une sphère en cellules irrégulières (Voronoï) : plaques de banquise, murs de Frimas.
 * Rend la vraie distance au bord le plus proche, que lisent le relief, le contact et la couleur.
 */
import type { Vec3 } from '../../physics/vec3';
import { alea, hachage } from '../forme/bruit';

export class Cellules {
  private readonly germes: Float64Array;
  private readonly cases = new Map<number, readonly number[]>();
  private readonly brutes = new Map<number, number[]>();
  private readonly pas: number;

  constructor(
    nom: string,
    private readonly R: number,
    /** Écart moyen entre deux germes (m). */
    taille_m: number,
  ) {
    const n = Math.max(12, Math.round((4 * Math.PI * R * R) / (taille_m * taille_m)));
    const r = alea(hachage(nom));
    this.germes = new Float64Array(n * 3);
    this.pas = (1.35 * taille_m) / R;
    const j = (0.62 * taille_m) / R;
    for (let i = 0; i < n; i++) {
      // Spirale régulière, secouée : ni trous, ni alignements.
      const y = 1 - (2 * (i + 0.5)) / n;
      const s = Math.sqrt(1 - y * y);
      const a = i * 2.399963;
      const p = [s * Math.cos(a) + (r() - 0.5) * j, y + (r() - 0.5) * j, s * Math.sin(a) + (r() - 0.5) * j]; // prettier-ignore
      const l = Math.hypot(p[0]!, p[1]!, p[2]!);
      p.forEach((x, k) => (this.germes[i * 3 + k] = x / l));
      const c = this.cle(p[0]! / l, p[1]! / l, p[2]! / l);
      const t = this.brutes.get(c);
      if (t) t.push(i);
      else this.brutes.set(c, [i]);
    }
  }

  private cle(x: number, y: number, z: number, i = 0, j = 0, k = 0): number {
    const p = this.pas;
    return ((Math.floor(x / p) + 128 + i) * 256 + Math.floor(y / p) + 128 + j) * 256 + Math.floor(z / p) + 128 + k; // prettier-ignore
  }

  /** Germes des 27 cases autour du point, gardés en mémoire. */
  private voisins(d: Vec3): readonly number[] {
    const c = this.cle(d.x, d.y, d.z);
    let l = this.cases.get(c);
    if (!l) {
      const out: number[] = [];
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++)
            out.push(...(this.brutes.get(this.cle(d.x, d.y, d.z, i, j, k)) ?? []));
      this.cases.set(c, (l = out));
    }
    return l;
  }

  /** Distance (m) au bord de cellule le plus proche, dans la direction `d`. */
  bord(d: Vec3): number {
    const g = this.germes;
    const l = this.voisins(d);
    let a = -1;
    let da = Infinity;
    for (const i of l) {
      const q = (g[i * 3]! - d.x) ** 2 + (g[i * 3 + 1]! - d.y) ** 2 + (g[i * 3 + 2]! - d.z) ** 2;
      if (q < da) {
        da = q;
        a = i;
      }
    }
    let m = Infinity;
    for (const i of l) {
      if (i === a) continue;
      const q = (g[i * 3]! - d.x) ** 2 + (g[i * 3 + 1]! - d.y) ** 2 + (g[i * 3 + 2]! - d.z) ** 2;
      const e = Math.hypot(g[i * 3]! - g[a * 3]!, g[i * 3 + 1]! - g[a * 3 + 1]!, g[i * 3 + 2]! - g[a * 3 + 2]!); // prettier-ignore
      m = Math.min(m, (q - da) / (2 * e));
    }
    return m * this.R;
  }
}
