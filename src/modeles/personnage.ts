import { type Vec3, add, cross, length, normalize, scale, sub, v3 } from '../physics/vec3';

/**
 * Vanniers modelés par le code (EVO-06 S4) : peau lisse, têtes, carrures et tenues variées, sur
 * l'ossature déjà livrée (65 os, clips d'animation conservés). Chaque volume est un champ de
 * distance maillé par « surface nets » ; un personnage = un seul maillage à couleurs de sommets.
 * Repère glTF de l'ossature : y en haut, visage vers +z, pose en T, hauteur 1,2 m.
 */
export const TETES = ['ronde', 'haute', 'large', 'poire', 'menue'] as const;
export const COIFFES = [
  'aucune',
  'feuilles',
  'chignon',
  'tresses',
  'houppe',
  'chapeau',
  'bonnet',
  'capuche',
  'bandeau',
] as const;
export const TENUES = ['tunique', 'robe', 'gilet', 'tablier', 'poncho'] as const;
export const ACCESSOIRES = [
  'echarpe',
  'lunettes',
  'aviateur',
  'sacoche',
  'collier',
  'barbe',
  'ceinture',
  'lichen',
] as const;

export interface Apparence {
  tete: (typeof TETES)[number];
  coiffe: (typeof COIFFES)[number];
  tenue: (typeof TENUES)[number];
  accessoires: (typeof ACCESSOIRES)[number][];
  peau: string;
  cheveux: string;
  tissu: string;
  tissu2: string;
  iris: string;
  /** 0 = fluet, 1 = massif. */
  carrure: number;
  /** 0 = ventre plat, 1 = rond. */
  ventre: number;
  /** Longueur des oreilles-feuilles (0 à 1). */
  oreilles: number;
  /** Paupière mi-close (0 = grand ouvert, 1 = presque fermé). */
  paupiere: number;
  /** Sourire (−1 à 1). */
  sourire: number;
}

export interface MaillagePerso {
  positions: Float32Array;
  normales: Float32Array;
  couleurs: Float32Array;
  indices: Uint32Array;
  /** Quatre os par sommet : indices dans `OS`, et poids. */
  os: Uint8Array;
  poids: Float32Array;
  /** Positions quand les paupières sont fermées (cible de morph). */
  clin: Float32Array;
  /** 1 = sommet à préserver lors de la réduction. */
  verrous: Uint8Array;
}

export type Sdf = (p: Vec3) => number;
export type Rgb = [number, number, number];

/** Os utiles, en pose de repos : nom, début, fin, rayon de chair. */
const cote = (s: 1 | -1, l: 'l' | 'r'): [string, Vec3, Vec3, number][] => [
  [`clavicle_${l}`, v3(s * 0.05, 0.85, 0), v3(s * 0.15, 0.846, -0.05), 0.05],
  [`upperarm_${l}`, v3(s * 0.191, 0.844, -0.066), v3(s * 0.383, 0.844, -0.072), 0.045],
  [`lowerarm_${l}`, v3(s * 0.383, 0.844, -0.072), v3(s * 0.569, 0.844, -0.064), 0.04],
  [`hand_${l}`, v3(s * 0.569, 0.844, -0.064), v3(s * 0.67, 0.84, -0.045), 0.04],
  [`index_01_${l}`, v3(s * 0.681, 0.838, -0.022), v3(s * 0.723, 0.836, -0.022), 0.02],
  [`index_02_${l}`, v3(s * 0.723, 0.836, -0.022), v3(s * 0.759, 0.835, -0.022), 0.02],
  [`index_03_${l}`, v3(s * 0.759, 0.835, -0.022), v3(s * 0.8, 0.834, -0.023), 0.02],
  [`middle_01_${l}`, v3(s * 0.679, 0.84, -0.055), v3(s * 0.728, 0.839, -0.06), 0.02],
  [`middle_02_${l}`, v3(s * 0.728, 0.839, -0.06), v3(s * 0.766, 0.838, -0.063), 0.02],
  [`middle_03_${l}`, v3(s * 0.766, 0.838, -0.063), v3(s * 0.81, 0.836, -0.065), 0.02],
  [`thumb_01_${l}`, v3(s * 0.601, 0.822, -0.021), v3(s * 0.64, 0.801, 0), 0.02],
  [`thumb_02_${l}`, v3(s * 0.64, 0.801, 0), v3(s * 0.675, 0.783, 0.019), 0.02],
  [`thumb_03_${l}`, v3(s * 0.675, 0.783, 0.019), v3(s * 0.72, 0.76, 0.043), 0.02],
  [`thigh_${l}`, v3(s * 0.092, 0.499, -0.029), v3(s * 0.092, 0.286, -0.029), 0.07],
  [`calf_${l}`, v3(s * 0.092, 0.286, -0.029), v3(s * 0.092, 0.059, -0.081), 0.055],
  [`foot_${l}`, v3(s * 0.092, 0.059, -0.081), v3(s * 0.092, 0.02, 0.06), 0.05],
  [`ball_${l}`, v3(s * 0.092, 0.02, 0.098), v3(s * 0.092, 0.02, 0.17), 0.045],
];
const SEGMENTS: [string, Vec3, Vec3, number][] = [
  ['pelvis', v3(0, 0.482, -0.03), v3(0, 0.572, -0.008), 0.11],
  ['spine_01', v3(0, 0.58, -0.006), v3(0, 0.653, 0), 0.11],
  ['spine_02', v3(0, 0.653, 0.002), v3(0, 0.744, 0), 0.11],
  ['spine_03', v3(0, 0.744, 0.002), v3(0, 0.867, -0.03), 0.11],
  ['neck_01', v3(0, 0.888, -0.04), v3(0, 0.926, -0.032), 0.05],
  ['Head', v3(0, 0.96, -0.02), v3(0, 1.12, 0), 0.14],
  ...cote(1, 'l'),
  ...cote(-1, 'r'),
];
export const OS: readonly string[] = SEGMENTS.map((s) => s[0]);
const HEAD = OS.indexOf('Head');

const segment = (p: Vec3, a: Vec3, b: Vec3): [d: number, k: number] => {
  const ab = sub(b, a);
  const ap = sub(p, a);
  const k = Math.min(
    1,
    Math.max(0, (ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / (ab.x ** 2 + ab.y ** 2 + ab.z ** 2)),
  );
  return [length(sub(ap, scale(ab, k))), k];
};
export const cone =
  (a: Vec3, b: Vec3, ra: number, rb: number): Sdf =>
  (p) => {
    const [d, k] = segment(p, a, b);
    return d - (ra + (rb - ra) * k);
  };
export const ellipse =
  (c: Vec3, r: Vec3): Sdf =>
  (p) => {
    const q = v3((p.x - c.x) / r.x, (p.y - c.y) / r.y, (p.z - c.z) / r.z);
    const k = length(q);
    const g = Math.hypot(q.x / r.x, q.y / r.y, q.z / r.z);
    return g < 1e-9 ? -Math.min(r.x, r.y, r.z) : (k * (k - 1)) / g;
  };
/** Union douce : les volumes se fondent sur la distance k. */
export const fondre =
  (k: number, ...f: Sdf[]): Sdf =>
  (p) => {
    let d = f[0]!(p);
    for (let i = 1; i < f.length; i++) {
      const e = f[i]!(p);
      const h = Math.max(0, k - Math.abs(d - e)) / k;
      d = Math.min(d, e) - (h * h * k) / 4;
    }
    return d;
  };
const miroir =
  (f: Sdf): Sdf =>
  (p) =>
    f(p.x < 0 ? v3(-p.x, p.y, p.z) : p);

export const rgb = (h: string): Rgb => {
  const n = parseInt(h.slice(1), 16);
  const l = (c: number): number => (c / 255) ** 2.2;
  return [l((n >> 16) & 255), l((n >> 8) & 255), l(n & 255)];
};
const mel = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
export const lisse = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export class Sculpture {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  ind: number[] = [];
  /** Os imposé (−1 = poids calculés). */
  fixe: number[] = [];
  clin = new Map<number, Vec3>();
  /** Sommets que la réduction ne doit pas toucher (yeux). */
  verrous = new Set<number>();

  sommet(p: Vec3, n: Vec3, c: Rgb, os = -1): number {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.col.push(...c);
    this.fixe.push(os);
    return this.pos.length / 3 - 1;
  }

  /** Maille un champ de distance dans une boîte (surface nets), couleur par sommet. */
  champ(
    f: Sdf,
    min: Vec3,
    max: Vec3,
    h: number,
    c: (p: Vec3, n: Vec3) => Rgb,
    os = -1,
    coupe?: Sdf,
  ): void {
    const g = coupe ? (p: Vec3): number => Math.max(f(p), coupe(p)) : f;
    const nx = Math.ceil((max.x - min.x) / h) + 1;
    const ny = Math.ceil((max.y - min.y) / h) + 1;
    const nz = Math.ceil((max.z - min.z) / h) + 1;
    const d = new Float32Array(nx * ny * nz);
    const id = (i: number, j: number, k: number): number => (k * ny + j) * nx + i;
    const at = (i: number, j: number, k: number): Vec3 =>
      v3(min.x + i * h, min.y + j * h, min.z + k * h);
    for (let k = 0; k < nz; k++)
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx;) {
          const v = g(at(i, j, k));
          // Loin de la surface, on saute des mailles : le champ est (presque) une distance.
          const saut = Math.max(1, Math.floor((Math.abs(v) * 0.3) / h));
          for (let s = 0; s < saut && i < nx; s++, i++) d[id(i, j, k)] = v;
        }
    const som = new Int32Array(nx * ny * nz).fill(-1);
    const e = 0.002;
    for (let k = 0; k < nz - 1; k++)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          let s = v3();
          let n = 0;
          for (let a = 0; a < 8; a++)
            for (const b of [1, 2, 4]) {
              if (a & b) continue;
              const [x, y] = [a, a | b];
              const va = d[id(i + (x & 1), j + ((x >> 1) & 1), k + (x >> 2))]!;
              const vb = d[id(i + (y & 1), j + ((y >> 1) & 1), k + (y >> 2))]!;
              if (va < 0 === vb < 0) continue;
              const t = va / (va - vb);
              const pa = at(i + (x & 1), j + ((x >> 1) & 1), k + (x >> 2));
              const pb = at(i + (y & 1), j + ((y >> 1) & 1), k + (y >> 2));
              s = add(s, add(pa, scale(sub(pb, pa), t)));
              n++;
            }
          if (!n) continue;
          let p = scale(s, 1 / n);
          const grad = (q: Vec3): Vec3 =>
            normalize(
              v3(
                g(v3(q.x + e, q.y, q.z)) - g(v3(q.x - e, q.y, q.z)),
                g(v3(q.x, q.y + e, q.z)) - g(v3(q.x, q.y - e, q.z)),
                g(v3(q.x, q.y, q.z + e)) - g(v3(q.x, q.y, q.z - e)),
              ),
            );
          // Deux pas vers la surface exacte : la peau est parfaitement lisse.
          for (let r = 0; r < 2; r++)
            p = sub(p, scale(grad(p), Math.max(-h / 2, Math.min(h / 2, g(p)))));
          const nn = grad(p);
          som[id(i, j, k)] = this.sommet(p, nn, c(p, nn), os);
        }
    const quad = (a: number, b: number, q: number, r: number, inv: boolean): void => {
      if (a < 0 || b < 0 || q < 0 || r < 0) return;
      // glTF : sens antihoraire vu de dehors.
      if (inv) this.ind.push(a, b, q, a, q, r);
      else this.ind.push(a, q, b, a, r, q);
    };
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const v = d[id(i, j, k)]! < 0;
          const S = (a: number, b: number, q: number): number => som[id(i - a, j - b, k - q)]!;
          if (v !== d[id(i + 1, j, k)]! < 0)
            quad(S(0, 1, 1), S(0, 0, 1), S(0, 0, 0), S(0, 1, 0), v);
          if (v !== d[id(i, j + 1, k)]! < 0)
            quad(S(1, 0, 1), S(1, 0, 0), S(0, 0, 0), S(0, 0, 1), v);
          if (v !== d[id(i, j, k + 1)]! < 0)
            quad(S(1, 1, 0), S(0, 1, 0), S(0, 0, 0), S(1, 0, 0), v);
        }
  }

  /** Retire les triangles entièrement contenus dans f. */
  retirer(f: Sdf): void {
    const dans = Array.from(
      { length: this.pos.length / 3 },
      (_, i) => f(v3(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2])) < 0,
    );
    const ind: number[] = [];
    for (let i = 0; i < this.ind.length; i += 3) {
      const [a, b, c] = [this.ind[i]!, this.ind[i + 1]!, this.ind[i + 2]!];
      if (!(dans[a] && dans[b] && dans[c])) ind.push(a, b, c);
    }
    this.ind = ind;
  }

  /** Nappe paramétrée, normale calculée ; `clin` = position paupière fermée. */
  nappe(
    nu: number,
    nv: number,
    f: (u: number, v: number) => Vec3,
    c: (u: number, v: number) => Rgb,
    os: number,
    clin?: (u: number, v: number) => Vec3,
    dehors?: Vec3,
  ): void {
    const base = this.pos.length / 3;
    const e = 1e-3;
    let signe = 1;
    if (dehors) {
      const p = f(0.5, 0.31);
      const n = cross(sub(f(0.5 + e, 0.31), p), sub(f(0.5, 0.31 + e), p));
      const o = sub(p, dehors);
      signe = n.x * o.x + n.y * o.y + n.z * o.z < 0 ? -1 : 1;
    }
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const u = Math.min(1 - 2 * e, Math.max(2 * e, i / nu));
        const v = j / nv;
        const n = normalize(cross(sub(f(u + e, v), f(u - e, v)), sub(f(u, v + e), f(u, v - e))));
        const id = this.sommet(f(i / nu, v), scale(n, signe), c(i / nu, v), os);
        if (clin) this.clin.set(id, clin(i / nu, v));
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = base + i * (nv + 1) + j;
        const [b, q, r] = [a + nv + 1, a + nv + 2, a + 1];
        if (signe < 0) this.ind.push(a, q, b, a, r, q);
        else this.ind.push(a, b, q, a, q, r);
      }
  }

  boule(c: Vec3, r: Vec3, col: (d: Vec3) => Rgb, os: number, n = 10): void {
    const dir = (u: number, v: number): Vec3 => {
      const a = u * Math.PI;
      const b = v * 2 * Math.PI;
      return v3(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
    };
    this.nappe(
      n,
      n * 2,
      (u, v) => {
        const d = dir(u, v);
        return add(c, v3(d.x * r.x, d.y * r.y, d.z * r.z));
      },
      (u, v) => col(dir(u, v)),
      os,
      undefined,
      c,
    );
  }

  tube(pts: Vec3[], r: (k: number) => number, col: Rgb, os: number, cotes = 7): void {
    const n = pts.length - 1;
    const at = (x: number): Vec3 => {
      const i = Math.min(n - 1, Math.max(0, Math.floor(x)));
      return add(pts[i]!, scale(sub(pts[i + 1]!, pts[i]!), x - i));
    };
    this.nappe(
      n,
      cotes,
      (u, v) => {
        const k = u * n;
        const t = normalize(sub(at(Math.min(n, k + 0.5)), at(Math.max(0, k - 0.5))));
        const a = normalize(cross(Math.abs(t.y) > 0.8 ? v3(0, 0, 1) : v3(0, 1, 0), t));
        const b = cross(t, a);
        const w = v * 2 * Math.PI;
        return add(at(k), add(scale(a, r(u) * Math.cos(w)), scale(b, r(u) * Math.sin(w))));
      },
      () => col,
      os,
      undefined,
      at(n / 2),
    );
  }
}

/** Demi-axes et centre du crâne par forme de tête. */
const CRANES: Record<Apparence['tete'], { r: Vec3; c: number; joue: number; menton: number }> = {
  ronde: { r: v3(0.158, 0.15, 0.148), c: 1.075, joue: 0.09, menton: 0 },
  haute: { r: v3(0.128, 0.182, 0.138), c: 1.1, joue: 0.075, menton: 0.02 },
  large: { r: v3(0.188, 0.128, 0.148), c: 1.06, joue: 0.1, menton: -0.01 },
  poire: { r: v3(0.128, 0.146, 0.13), c: 1.095, joue: 0.125, menton: -0.01 },
  menue: { r: v3(0.138, 0.134, 0.132), c: 1.06, joue: 0.07, menton: 0.028 },
};

/** Construit un Vannier. `maille` = finesse (m) : 0,018 de près, 0,034 pour la foule. */
export function sculpter(a: Apparence, maille = 0.018): MaillagePerso {
  const s = new Sculpture();
  const fin = maille < 0.022;
  const peau = rgb(a.peau);
  const clair = mel(peau, [0.95, 0.85, 0.68], 0.42);
  const sombre = mel(peau, [0.05, 0.03, 0.02], 0.4);
  const tissu = rgb(a.tissu);
  const tissu2 = rgb(a.tissu2);
  const chev = rgb(a.cheveux);
  const g = 0.82 + a.carrure * 0.42;
  const cr = CRANES[a.tete];
  const C = v3(0, cr.c, 0.005);
  const R = cr.r;

  // --- Corps : volumes fondus, trois doigts ---
  const torse = fondre(
    0.09,
    ellipse(v3(0, 0.79, -0.015), v3(0.125 * g, 0.105, 0.088 * g)),
    ellipse(
      v3(0, 0.625, 0.008 + a.ventre * 0.025),
      v3((0.1 + a.ventre * 0.045) * g, 0.13, (0.082 + a.ventre * 0.06) * g),
    ),
    ellipse(v3(0, 0.51, -0.02), v3(0.12 * g, 0.075, 0.09 * g)),
    cone(v3(0, 0.86, -0.03), v3(0, 0.96, -0.02), 0.05, 0.045),
  );
  const bras = miroir(
    fondre(
      0.03,
      cone(v3(0.1, 0.835, -0.045), v3(0.383, 0.844, -0.072), 0.052 * g, 0.034 * g),
      cone(v3(0.383, 0.844, -0.072), v3(0.57, 0.844, -0.064), 0.034 * g, 0.028 * g),
      ellipse(v3(0.625, 0.84, -0.045), v3(0.062, 0.026, 0.044)),
      cone(v3(0.66, 0.838, -0.022), v3(0.795, 0.834, -0.02), 0.019, 0.017),
      cone(v3(0.66, 0.84, -0.062), v3(0.805, 0.836, -0.07), 0.019, 0.017),
      cone(v3(0.6, 0.824, -0.025), v3(0.71, 0.764, 0.038), 0.02, 0.017),
    ),
  );
  const jambes = miroir(
    fondre(
      0.045,
      cone(v3(0.075, 0.49, -0.028), v3(0.092, 0.286, -0.029), 0.075 * g, 0.05 * g),
      cone(v3(0.092, 0.286, -0.029), v3(0.092, 0.07, -0.078), 0.05 * g, 0.036),
      ellipse(v3(0.095, 0.034, 0.02), v3(0.056, 0.036, 0.115)),
    ),
  );
  const joues = miroir(
    ellipse(v3(0.055, C.y - R.y * 0.42, 0.045), scale(v3(1, 0.85, 0.85), cr.joue)),
  );
  const oreilleL = 0.05 + a.oreilles * 0.15;
  // Oreille-feuille : ellipsoïde plat orienté le long de l'oreille, pointe tombante.
  const oA = v3(R.x * 0.86, C.y + 0.015, -0.015);
  const oD = normalize(v3(0.93, 0.35 - a.oreilles * 0.75, -0.3));
  const oN = normalize(cross(oD, cross(v3(0, 0, 1), oD)));
  const oT = cross(oN, oD);
  const oreille: Sdf = miroir((p) => {
    const q = sub(p, add(oA, scale(oD, oreilleL / 2)));
    const along = q.x * oD.x + q.y * oD.y + q.z * oD.z;
    const lat = q.x * oT.x + q.y * oT.y + q.z * oT.z;
    const plat = q.x * oN.x + q.y * oN.y + q.z * oN.z;
    const larg = 0.045 - 0.022 * lisse(-0.1, oreilleL / 2, along);
    return ellipse(v3(), v3(oreilleL / 2 + 0.02, larg, 0.014))(v3(along, lat, plat));
  });
  const tete = fondre(
    0.05,
    ellipse(C, R),
    joues,
    ellipse(v3(0, C.y - R.y * 0.72 - cr.menton, 0.045), v3(0.06, 0.05, 0.06)),
    ellipse(v3(0, C.y - 0.034, R.z + 0.012), v3(0.027, 0.022, 0.032)),
  );
  const corps = fondre(0.03, torse, bras, jambes);
  const face = (p: Vec3): number =>
    lisse(0.05, 0.12, p.z) * lisse(C.y + 0.05, C.y - 0.05, p.y) * lisse(0.15, 0.06, Math.abs(p.x));
  const couleurPeau = (p: Vec3): Rgb => {
    let c = mel(peau, clair, face(p) * 0.75);
    const jx = Math.abs(p.x) - R.x * 0.62;
    const jy = p.y - (C.y - 0.055);
    const rose = lisse(0.042, 0.008, Math.hypot(jx, jy)) * lisse(0.03, 0.08, p.z);
    c = mel(c, [0.72, 0.2, 0.12], rose * 0.35);
    // Extrémités un peu plus sombres ; lichen des anciens sur le front et les épaules.
    c = mel(c, sombre, 0.35 * lisse(0.56, 0.72, Math.abs(p.x)));
    if (a.accessoires.includes('lichen')) {
      const t = Math.sin(p.x * 41 + 1.3) * Math.sin(p.y * 37) * Math.sin(p.z * 39 + 0.7);
      const haut = p.y > C.y + 0.02 ? 1 : lisse(0.8, 0.86, p.y) * (p.y < 0.95 ? 1 : 0);
      c = mel(c, [0.42, 0.52, 0.34], lisse(0.12, 0.3, t) * haut * 0.8);
    }
    return c;
  };
  s.champ(corps, v3(-0.86, -0.06, -0.24), v3(0.86, 0.97, 0.26), maille, couleurPeau);
  s.retirer((p) => tete(p) + 0.004);
  s.champ(
    fondre(0.02, tete, oreille),
    v3(-0.42, 0.88, -0.2),
    v3(0.42, 1.34, 0.22),
    maille,
    couleurPeau,
    HEAD,
  );

  // --- Vêtements : le corps épaissi, coupé net aux ourlets ---
  const plis = (p: Vec3, n: number, q: number): number =>
    Math.sin(Math.atan2(p.x, p.z) * n) * q * lisse(0.62, 0.42, p.y);
  const coupeP: Sdf = (p) => Math.max(0.135 - p.y, p.y - 0.6);
  const pantalon: Sdf = (p) =>
    fondre(0.03, jambes, ellipse(v3(0, 0.51, -0.02), v3(0.12 * g, 0.075, 0.09 * g)))(p) - 0.014;
  s.retirer((p) => Math.max(pantalon(p) + 0.003, coupeP(p) + 0.02));
  s.champ(
    pantalon,
    v3(-0.3, 0.1, -0.22),
    v3(0.3, 0.64, 0.18),
    maille,
    (p) => (p.y < 0.17 ? mel(tissu2, [0, 0, 0], 0.25) : tissu2),
    -1,
    coupeP,
  );
  const ourlet = { tunique: 0.42, robe: 0.17, gilet: 0.53, tablier: 0.45, poncho: 0.5 }[a.tenue];
  const evase = { tunique: 0.05, robe: 0.1, gilet: 0.012, tablier: 0.04, poncho: 0.16 }[a.tenue];
  const manche = { tunique: 0.5, robe: 0.53, gilet: 0.2, tablier: 0.36, poncho: 0.27 }[a.tenue];
  const jupe: Sdf = (p) => {
    const k = lisse(0.66, ourlet, p.y);
    const hanche = lisse(0.67, 0.53, p.y);
    const rx = (0.105 + a.ventre * 0.03) * g + evase * k + (0.036 * g + 0.016) * hanche;
    const rz = (0.088 + a.ventre * 0.045) * g + evase * 0.85 * k + (0.03 * g + 0.02) * hanche;
    const q = Math.hypot(p.x / rx, (p.z + 0.012 - a.ventre * 0.015) / rz);
    return Math.max((q - 1) * Math.min(rx, rz), p.y - 0.68) - plis(p, 9, 0.006);
  };
  const epais = a.tenue === 'poncho' ? 0.03 : 0.017;
  const habit: Sdf = (p) => fondre(0.05, torse, bras)(p) - epais;
  const vetement = fondre(0.05, habit, jupe);
  const coupeV: Sdf = (p) => Math.max(ourlet - p.y, p.y - 0.915, Math.abs(p.x) - manche);
  // Ce que le tissu cache est retiré : rien ne peut traverser, et c'est autant de triangles gagnés.
  s.retirer((p) => Math.max(vetement(p) + 0.003, coupeV(p) + 0.02));
  const liseré = (p: Vec3): boolean =>
    p.y < ourlet + 0.028 || Math.abs(p.x) > manche - 0.024 || (p.y > 0.888 && Math.abs(p.x) < 0.1);
  s.champ(
    vetement,
    v3(-0.56, ourlet - 0.03, -0.27),
    v3(0.56, 0.95, 0.3),
    maille,
    (p) => {
      if (liseré(p)) return tissu2;
      if (a.tenue === 'gilet' && Math.abs(p.x) < 0.035 && p.z > 0) return clair;
      if (a.tenue === 'tablier' && p.z > 0.02 && Math.abs(p.x) < 0.085 && p.y < 0.8)
        return mel(tissu2, [0.8, 0.7, 0.5], 0.5);
      if (a.tenue === 'poncho' && Math.abs(((p.y * 14) % 1) - 0.5) < 0.17) return tissu2;
      return tissu;
    },
    -1,
    coupeV,
  );

  // --- Visage : grands yeux, paupières, sourcils, bouche ---
  const surface = (x: number, y: number): number => {
    let z = 0.3;
    for (let i = 0; i < 24; i++) z -= tete(v3(x, y, z)) * 0.9;
    return z;
  };
  const ex = R.x * 0.47;
  const ey = C.y + 0.012;
  const re = 0.041;
  const iris = rgb(a.iris);
  for (const c of [-1, 1]) {
    const o = v3(c * ex, ey, surface(c * ex, ey) - re * 0.42);
    // Œil par anneaux : blanc, cerne, iris ; la pupille horizontale (signe de l'espèce) et le
    // reflet sont des pastilles à part, donc nettes quelle que soit la finesse.
    const blanc: Rgb = [0.86, 0.8, 0.68];
    const verrou = s.pos.length / 3;
    const anneaux: [number, Rgb][] = [
      [0, iris],
      [0.3, iris],
      [0.52, mel(iris, [0.05, 0.02, 0], 0.55)],
      [0.6, mel(iris, [0.02, 0.01, 0], 0.85)],
      [0.605, blanc],
      [1.1, blanc],
      [1.75, blanc],
    ];
    const vise = (rho: number, w: number, gx = 0, gy = 0, e = 1): Vec3 => {
      const x = Math.sin(rho) * Math.cos(w) + gx;
      const y = Math.sin(rho) * Math.sin(w) + gy;
      const z = Math.cos(rho);
      const l = Math.hypot(x, y, z) / e;
      return add(o, v3((x / l) * re, (y / l) * re * 1.08, (z / l) * re));
    };
    s.nappe(
      anneaux.length - 1,
      fin ? 22 : 12,
      (u, v) => {
        const q = u * (anneaux.length - 1);
        const k = Math.min(anneaux.length - 2, Math.floor(q));
        return vise(
          anneaux[k]![0] + (anneaux[k + 1]![0] - anneaux[k]![0]) * (q - k),
          v * 2 * Math.PI,
        );
      },
      (u) => anneaux[Math.round(u * (anneaux.length - 1))]![1],
      HEAD,
      undefined,
      o,
    );
    const pastille = (rx: number, ry: number, gx: number, gy: number, e: number, c2: Rgb): void =>
      s.nappe(
        2,
        fin ? 18 : 8,
        (u, v) =>
          vise(
            0,
            0,
            gx + u * rx * Math.cos(v * 2 * Math.PI),
            gy + u * ry * Math.sin(v * 2 * Math.PI),
            e,
          ),
        () => c2,
        HEAD,
        undefined,
        o,
      );
    pastille(0.34, 0.19, 0, 0, 1.015, [0.01, 0.008, 0.008]);
    pastille(0.1, 0.1, 0.17, 0.25, 1.03, [1, 1, 1]);
    for (let q = verrou; q < s.pos.length / 3; q++) s.verrous.add(q);
    // Paupière : calotte qui pivote autour de l'œil ; fermée, elle couvre tout le devant.
    const calotte =
      (bas: number) =>
      (u: number, v: number): Vec3 => {
        const az = (v - 0.5) * Math.PI;
        const el = Math.PI / 2 + 0.5 - u * (Math.PI / 2 + 0.5 - bas);
        const r = re * 1.09;
        return add(
          o,
          v3(
            r * Math.cos(el) * Math.sin(az),
            r * 1.08 * Math.sin(el),
            r * Math.cos(el) * Math.cos(az),
          ),
        );
      };
    s.nappe(
      6,
      12,
      calotte(0.95 - a.paupiere * 0.85),
      (u) => (u > 0.85 ? sombre : mel(peau, clair, 0.25)),
      HEAD,
      calotte(-0.75),
      o,
    );
    // Sourcil.
    const y = ey + re * 1.55;
    s.tube(
      Array.from({ length: 6 }, (_, i) => {
        const k = i / 5 - 0.5;
        const x = c * (ex + k * 0.062);
        const yy = y + 0.012 * (1 - 4 * k * k) - k * 0.016 * (a.sourire > 0 ? 1 : -1);
        return v3(x, yy, surface(x, yy) + 0.003);
      }),
      (k) => 0.0035 + 0.005 * Math.sin(Math.PI * k),
      mel(chev, [0, 0, 0], 0.25),
      HEAD,
      6,
    );
  }
  const yb = C.y - R.y * 0.52;
  s.tube(
    Array.from({ length: 13 }, (_, i) => {
      const k = i / 6 - 1;
      const x = k * 0.046;
      const y = yb + a.sourire * 0.02 * (k * k - 0.3);
      return v3(x, y, surface(x, y) + 0.0005);
    }),
    (k) => 0.0012 + 0.004 * Math.sin(Math.PI * k) ** 0.5,
    mel(sombre, [0.2, 0.02, 0.02], 0.5),
    HEAD,
    6,
  );

  // --- Coiffe ---
  const B = maille;
  const bo = v3(0.36, 0, 0.3);
  const crane = (e: number): Sdf => ellipse(C, add(R, v3(e, e, e)));
  const tetePeau = (e: number) => (p: Vec3) => fondre(0.05, ellipse(C, R), joues)(p) - e;
  const ligne = (p: Vec3): number =>
    // Plan incliné : front dégagé, nuque couverte.
    C.y + 0.055 - (0.06 - p.z) * 0.75 - p.y;
  const boite = (f: Sdf, c: Rgb | ((p: Vec3) => Rgb), coupe?: Sdf, haut = 0.24): void =>
    s.champ(
      f,
      v3(-bo.x, 0.84, -bo.z),
      v3(bo.x, C.y + R.y + haut, 0.3),
      B,
      typeof c === 'function' ? c : () => c,
      HEAD,
      coupe,
    );
  const calotteCheveux = (): void => boite(crane(0.014), chev, ligne);
  const feuille = (o: Vec3, d: Vec3, l: number, w: number, c: Rgb): void => {
    const t = normalize(cross(Math.abs(d.y) > 0.95 ? v3(0, 0, 1) : v3(0, 1, 0), d));
    const n = cross(d, t);
    const e = 0.006;
    s.nappe(
      7,
      8,
      (u, v) => {
        const q = v * 2 * Math.PI;
        const la = w * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) ** 0.8;
        return add(
          add(o, scale(d, u * l)),
          add(add(scale(t, Math.cos(q) * la), scale(n, Math.sin(q) * e)), v3(0, -u * u * l * 0.35)),
        );
      },
      (u) => mel(c, [0.75, 0.75, 0.4], u * 0.25),
      HEAD,
      undefined,
      add(o, scale(d, l / 2)),
    );
  };
  switch (a.coiffe) {
    case 'aucune':
      break;
    case 'feuilles':
      calotteCheveux();
      for (let i = 0; i < 34; i++) {
        const t = i * 2.399;
        const q = Math.sqrt((i + 0.5) / 34) * 1.45;
        const d = v3(Math.sin(q) * Math.cos(t), Math.cos(q), Math.sin(q) * Math.sin(t));
        const o = add(C, v3(d.x * R.x, d.y * R.y, d.z * R.z));
        if (o.z > 0.075 && o.y < C.y + R.y * 0.62) continue;
        feuille(
          o,
          normalize(add(d, v3(0, 0.35, -0.35))),
          0.1 + (i % 4) * 0.012,
          0.028,
          i % 3 ? chev : mel(chev, [1, 1, 0.6], 0.12),
        );
      }
      break;
    case 'chignon':
      boite(
        fondre(0.025, crane(0.014), ellipse(v3(0, C.y + R.y + 0.045, -0.04), v3(0.07, 0.06, 0.07))),
        (p) => (Math.sin(p.x * 95 + p.y * 45) > 0.72 ? mel(chev, [1, 1, 1], 0.12) : chev),
        (p) => (p.y > C.y + R.y ? -1 : ligne(p)),
      );
      break;
    case 'tresses':
      calotteCheveux();
      for (const c of [-1, 1])
        for (let i = 0; i < 9; i++) {
          const k = i / 8;
          s.boule(
            v3(c * (R.x * 0.95 + 0.012 + 0.01 * (i % 2)), C.y - 0.03 - k * 0.2, -0.05 + 0.025 * k),
            v3(0.026 - k * 0.008, 0.02, 0.026 - k * 0.008),
            () => (i === 7 ? tissu : chev),
            HEAD,
            fin ? 7 : 5,
          );
        }
      break;
    case 'houppe':
      for (let i = 0; i < 9; i++) {
        const t = (i / 9) * 2 * Math.PI;
        const o = v3(0.022 * Math.cos(t), C.y + R.y - 0.012, 0.02 + 0.022 * Math.sin(t));
        s.tube(
          Array.from({ length: 6 }, (_, j) => {
            const k = j / 5;
            return add(
              o,
              v3(
                Math.cos(t) * 0.075 * k * k,
                0.13 * k - 0.05 * k * k,
                Math.sin(t) * 0.075 * k * k + 0.03 * k,
              ),
            );
          }),
          (k) => 0.015 * (1 - k) + 0.003,
          chev,
          HEAD,
          6,
        );
      }
      break;
    case 'chapeau': {
      // Chapeau de vannerie : cône large, anneaux de brins, ruban.
      const y = C.y + R.y * 0.42;
      const pr = (u: number): [number, number] =>
        u < 0.6
          ? [0.31 - (u / 0.6) * 0.15, y - 0.015 + (u / 0.6) * 0.055]
          : [
              0.16 * Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.4) ** 2)),
              y + 0.04 + Math.sin(((u - 0.6) / 0.4) * 1.57) * (R.y * 0.72),
            ];
      const paille = mel([0.62, 0.42, 0.17], chev, 0.12);
      for (const e of [0, -0.008])
        s.nappe(
          fin ? 30 : 10,
          fin ? 40 : 18,
          (u, v) => {
            const [r, h] = pr(u);
            const t = v * 2 * Math.PI;
            return v3(Math.cos(t) * (r + e), h + e, Math.sin(t) * (r + e));
          },
          (u, v) =>
            u > 0.6 && u < 0.72
              ? tissu
              : scale3(paille, 0.8 + 0.25 * Math.sign(Math.sin(u * 95) * Math.sin(v * 150.8))),
          HEAD,
          undefined,
          e === 0 ? v3(0, y - 0.3, 0) : v3(0, y + 1.3, 0),
        );
      break;
    }
    case 'bonnet':
      boite(
        fondre(
          0.03,
          crane(0.022),
          ellipse(v3(0.03, C.y + R.y + 0.045, -0.07), v3(0.06, 0.055, 0.075)),
        ),
        (p) =>
          Math.abs(ligne(p)) < 0.045 && p.y < C.y + R.y * 0.8
            ? tissu2
            : Math.sin(p.y * 130) > 0.6
              ? mel(tissu, [0, 0, 0], 0.18)
              : tissu,
        (p) => (p.y > C.y + R.y * 0.7 ? -1 : ligne(p) + 0.01),
      );
      s.boule(v3(0.05, C.y + R.y + 0.075, -0.15), v3(0.034, 0.034, 0.034), () => tissu2, HEAD, 9);
      break;
    case 'capuche':
      boite(
        fondre(
          0.05,
          tetePeau(0.024),
          ellipse(v3(0, C.y + R.y * 0.75, -0.13), v3(0.07, 0.07, 0.09)),
        ),
        (p) => (p.z > 0.035 ? tissu2 : tissu),
        (p) => Math.max(p.z - 0.06 - (p.y - C.y) * 0.12, 0.93 - p.y),
      );
      break;
    case 'bandeau':
      calotteCheveux();
      boite(crane(0.021), tissu, (p) => Math.abs(p.y - C.y - 0.075 - p.z * 0.12) - 0.017);
      feuille(
        v3(R.x * 0.85, C.y + 0.08, 0.02),
        normalize(v3(0.45, 0.8, -0.35)),
        0.15,
        0.024,
        [0.75, 0.35, 0.1],
      );
      break;
  }

  // --- Accessoires ---
  const tour = (
    y: number,
    rx: number,
    rz: number,
    r: number,
    c: Rgb,
    zc: number,
    os: string,
  ): void =>
    s.nappe(
      fin ? 32 : 14,
      8,
      (u, v) => {
        const t = u * 2 * Math.PI;
        const w = v * 2 * Math.PI;
        const q = r * (1 + 0.14 * Math.sin(t * 7));
        return v3(
          Math.sin(t) * (rx + q * Math.cos(w)),
          y + q * 0.85 * Math.sin(w) + Math.cos(t) * -0.012,
          zc + Math.cos(t) * (rz + q * Math.cos(w)),
        );
      },
      () => c,
      OS.indexOf(os),
      undefined,
      v3(0, y, zc + rz),
    );
  for (const x of a.accessoires) {
    if (x === 'echarpe') {
      tour(0.905, 0.095, 0.098, 0.032, tissu2, -0.022, 'spine_03');
      s.champ(
        (p) => ellipse(v3(0.05, 0.79, 0.088 * g + 0.026), v3(0.03, 0.1, 0.02))(p),
        v3(-0.02, 0.66, 0.04),
        v3(0.12, 0.94, 0.17),
        maille,
        (p) => (Math.sin(p.y * 160) > 0.5 ? mel(tissu2, [1, 1, 1], 0.3) : tissu2),
        OS.indexOf('spine_03'),
      );
    } else if (x === 'ceinture') {
      const bord = (w: number): Vec3 => {
        let q = 0.42;
        const at = (d: number): Vec3 => v3(Math.sin(w) * d, 0.585, Math.cos(w) * d);
        for (let k = 0; k < 40; k++) q -= vetement(at(q)) * 0.7;
        return at(q + 0.004);
      };
      const n = fin ? 28 : 12;
      s.tube(
        Array.from({ length: n + 1 }, (_, k) => bord((k / n) * 2 * Math.PI)),
        () => 0.014,
        [0.12, 0.06, 0.03],
        -1,
        6,
      );
    } else if (x === 'collier')
      for (let i = 0; i < 9; i++) {
        const t = (i / 8 - 0.5) * 2.4;
        const p = v3(
          Math.sin(t) * 0.09,
          0.885 - Math.cos(t) * 0.06,
          -0.02 + Math.cos(t) * (0.105 + 0.03 * g),
        );
        s.boule(
          p,
          v3(0.014, 0.014, 0.014),
          () => (i % 2 ? [0.75, 0.42, 0.08] : [0.1, 0.3, 0.42]),
          OS.indexOf('spine_03'),
          6,
        );
      }
    else if (x === 'sacoche') {
      const c = v3(0.18 * g + 0.02, 0.47, 0);
      s.champ(
        ellipse(c, v3(0.05, 0.075, 0.08)),
        sub(c, v3(0.08, 0.1, 0.11)),
        add(c, v3(0.08, 0.1, 0.11)),
        maille,
        (p) =>
          scale3(
            [0.5, 0.31, 0.12],
            0.85 + 0.3 * Math.sign(Math.sin(p.y * 210) * Math.sin(p.z * 150)),
          ),
        OS.indexOf('pelvis'),
      );
      s.tube(
        Array.from({ length: 15 }, (_, i) => {
          const k = i / 14;
          const y = 0.52 + k * 0.36;
          const xx = 0.17 * g - k * 0.25;
          let z = 0.32;
          for (let q = 0; q < 26; q++) z -= Math.min(vetement(v3(xx, y, z)), 0.05) * 0.8;
          return v3(xx, y, Math.max(z, -0.05) + 0.004);
        }),
        () => 0.009,
        [0.16, 0.08, 0.035],
        -1,
        6,
      );
    } else if (x === 'barbe')
      s.champ(
        fondre(
          0.03,
          ellipse(v3(0, C.y - R.y * 0.95, 0.085), v3(0.085, 0.075, 0.06)),
          ellipse(v3(0, C.y - R.y * 1.35, 0.095), v3(0.045, 0.075, 0.04)),
        ),
        v3(-0.13, C.y - R.y * 2.1, 0),
        v3(0.13, C.y - R.y * 0.3, 0.2),
        maille,
        (p) => (Math.sin(p.x * 150 + Math.sin(p.y * 40)) > 0.5 ? mel(chev, [1, 1, 1], 0.2) : chev),
        HEAD,
        (p) => p.y - (yb - 0.014),
      );
    else if (x === 'lunettes' || x === 'aviateur') {
      const haut = x === 'aviateur' ? 0.092 : 0;
      const cuivre: Rgb = [0.6, 0.3, 0.08];
      for (const c of [-1, 1]) {
        const yy = ey + haut;
        const zz = surface(c * ex, yy) + (haut ? 0.012 : re * 0.75);
        const r = haut ? 0.036 : 0.05;
        s.nappe(
          fin ? 20 : 10,
          6,
          (u, v) => {
            const t = u * 2 * Math.PI;
            const w = v * 2 * Math.PI;
            const q = r + 0.007 * Math.cos(w);
            return v3(
              c * ex + Math.cos(t) * q,
              yy + Math.sin(t) * q,
              zz + 0.007 * Math.sin(w) - Math.abs(Math.cos(t)) * 0.004,
            );
          },
          () => cuivre,
          HEAD,
          undefined,
          v3(c * ex + r * -1, yy, zz),
        );
        if (haut)
          s.boule(v3(c * ex, yy, zz - 0.004), v3(r, r, 0.012), () => [0.05, 0.2, 0.25], HEAD, 9);
        s.tube(
          Array.from({ length: 7 }, (_, i) => {
            const t = 0.55 + (i / 6) * 1.6;
            const q = Math.sqrt(Math.max(0.2, 1 - ((yy - C.y) / (R.y + 0.02)) ** 2));
            const e = haut ? 0.02 : 0.024;
            return v3(
              c * Math.sin(t) * (R.x + e) * q,
              yy + 0.005,
              C.z + Math.cos(t) * (R.z + e) * q,
            );
          }),
          () => (haut ? 0.011 : 0.004),
          haut ? [0.13, 0.06, 0.03] : cuivre,
          HEAD,
          6,
        );
      }
      const zb = surface(0, ey + haut) + 0.012;
      s.tube(
        [v3(-0.026, ey + haut, zb), v3(0, ey + haut + 0.006, zb + 0.004), v3(0.026, ey + haut, zb)],
        () => 0.005,
        cuivre,
        HEAD,
        6,
      );
    }
  }
  return finir(s);
}

const scale3 = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

/** Poids d'ossature : les quatre os les plus proches, fondus aux articulations. */
function finir(s: Sculpture): MaillagePerso {
  const n = s.pos.length / 3;
  const os = new Uint8Array(n * 4);
  const poids = new Float32Array(n * 4);
  const clin = Float32Array.from(s.pos);
  for (const [i, p] of s.clin) clin.set([p.x, p.y, p.z], i * 3);
  const w = new Float64Array(SEGMENTS.length);
  for (let i = 0; i < n; i++) {
    if (s.fixe[i]! >= 0) {
      os[i * 4] = s.fixe[i]!;
      poids[i * 4] = 1;
      continue;
    }
    const p = v3(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]);
    SEGMENTS.forEach(([, a, b, r], k) => {
      // Un os ne tire pas la chair de l'autre moitié du corps, ni la tête le buste.
      const oppose = (a.x > 0.01 && p.x < -0.02) || (a.x < -0.01 && p.x > 0.02);
      w[k] = oppose || k === HEAD ? 0 : 1 / Math.max(0.012, segment(p, a, b)[0] - r * 0.7) ** 2.8;
    });
    const t = [...w.keys()].sort((x, y) => w[y]! - w[x]!).slice(0, 4);
    const somme = t.reduce((q, k) => q + w[k]!, 0);
    t.forEach((k, j) => {
      os[i * 4 + j] = k;
      poids[i * 4 + j] = w[k]! / somme;
    });
  }
  return {
    positions: Float32Array.from(s.pos),
    normales: Float32Array.from(s.nor),
    couleurs: Float32Array.from({ length: n * 4 }, (_, i) =>
      i % 4 === 3 ? 1 : s.col[Math.floor(i / 4) * 3 + (i % 4)]!,
    ),
    indices: Uint32Array.from(s.ind),
    os,
    poids,
    clin,
    verrous: Uint8Array.from({ length: n }, (_, i) => (s.verrous.has(i) ? 1 : 0)),
  };
}
