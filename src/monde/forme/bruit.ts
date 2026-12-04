/**
 * Bruit de gradient 3D (Perlin amélioré) déterministe par graine, et ses compositions (fBm,
 * crêtes, déformation de domaine, Worley). Le même code tourne dans le jeu, les workers et les
 * tests : un corps a exactement la même forme partout.
 */

const GRAD = [
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, -1, 1],
  [0, 1, -1],
  [0, -1, -1],
] as const;

/** Hachage de chaîne en entier 32 bits (graine d'un corps = son id). */
export function hachage(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function alea(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

export class Bruit {
  private readonly perm = new Uint8Array(512);

  constructor(graine: number) {
    const r = alea(graine);
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [p[i], p[j]] = [p[j]!, p[i]!];
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255]!;
  }

  private g(h: number, x: number, y: number, z: number): number {
    const v = GRAD[h % 12]!;
    return v[0] * x + v[1] * y + v[2] * z;
  }

  /** Bruit de gradient dans [-1, 1] environ. */
  n3(x: number, y: number, z: number): number {
    const P = this.perm;
    const X = Math.floor(x);
    const Y = Math.floor(y);
    const Z = Math.floor(z);
    x -= X;
    y -= Y;
    z -= Z;
    const xi = X & 255;
    const yi = Y & 255;
    const zi = Z & 255;
    const u = fade(x);
    const v = fade(y);
    const w = fade(z);
    const A = P[xi]! + yi;
    const AA = P[A]! + zi;
    const AB = P[A + 1]! + zi;
    const B = P[xi + 1]! + yi;
    const BA = P[B]! + zi;
    const BB = P[B + 1]! + zi;
    const l = (a: number, b: number, t: number) => a + t * (b - a);
    return l(
      l(
        l(this.g(P[AA]!, x, y, z), this.g(P[BA]!, x - 1, y, z), u),
        l(this.g(P[AB]!, x, y - 1, z), this.g(P[BB]!, x - 1, y - 1, z), u),
        v,
      ),
      l(
        l(this.g(P[AA + 1]!, x, y, z - 1), this.g(P[BA + 1]!, x - 1, y, z - 1), u),
        l(this.g(P[AB + 1]!, x, y - 1, z - 1), this.g(P[BB + 1]!, x - 1, y - 1, z - 1), u),
        v,
      ),
      w,
    );
  }

  /** Mouvement brownien fractionnaire : somme d'octaves. */
  fbm(x: number, y: number, z: number, octaves: number, lacunarite = 2, gain = 0.5): number {
    let s = 0;
    let a = 1;
    let f = 1;
    let norme = 0;
    for (let i = 0; i < octaves; i++) {
      s += a * this.n3(x * f, y * f, z * f);
      norme += a;
      a *= gain;
      f *= lacunarite;
    }
    return s / norme;
  }

  /** Crêtes (« ridged ») dans [0, 1] : arêtes vives, cristaux, chaînes. */
  cretes(x: number, y: number, z: number, octaves: number): number {
    let s = 0;
    let a = 0.5;
    let f = 1;
    let poids = 1;
    for (let i = 0; i < octaves; i++) {
      let n = 1 - Math.abs(this.n3(x * f, y * f, z * f));
      n *= n * poids;
      poids = Math.min(1, n * 2);
      s += n * a;
      a *= 0.5;
      f *= 2.1;
    }
    return s;
  }

  /** Distance au germe de Worley le plus proche (cellules unitaires) et sa valeur aléatoire. */
  worley(x: number, y: number, z: number): { d: number; id: number } {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    const Z = Math.floor(z);
    let best = 9;
    let id = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const cx = X + i;
          const cy = Y + j;
          const cz = Z + k;
          const h = this.perm[(this.perm[(this.perm[cx & 255]! + cy) & 511]! + cz) & 511]!;
          const h2 = this.perm[(h + 71) & 511]!;
          const h3 = this.perm[(h + 157) & 511]!;
          const dx = cx + h / 255 - x;
          const dy = cy + h2 / 255 - y;
          const dz = cz + h3 / 255 - z;
          const d = dx * dx + dy * dy + dz * dz;
          if (d < best) {
            best = d;
            id = h;
          }
        }
    return { d: Math.sqrt(best), id: id / 255 };
  }
}
