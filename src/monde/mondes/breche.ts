/**
 * Brèche du pôle (EVO-08, di12) : une fissure permanente de 3 m à travers la croûte. Une de ses parois
 * attire comme un sol : on passe la lèvre, on marche dans la fente, et l'on ressort de l'autre côté, sans
 * Chant ni saut. La même formule sert au contact, à la pesanteur et au dessin.
 */
import { DIAPASON } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';

const B = DIAPASON.breche;
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** Demi-largeur de la fente (m). */
const W = B.large_m / 2;

interface Place {
  /** En travers et le long de la fente (m), rayon, direction. */
  u: number;
  z: number;
  r: number;
  d: Vec3;
  /** Écart au bord de la fente, vers l'extérieur (m). */
  o: number;
}

export class Breche {
  readonly n: Vec3;
  readonly ex: Vec3;
  readonly ez: Vec3;
  private readonly cosMax: number;

  constructor(
    readonly R: number,
    centre: Vec3,
    /** Hauteurs des deux faces, aplanies autour de la fente. */
    readonly dehors: number,
    readonly dedans: number,
  ) {
    this.n = normalize(centre);
    this.ez = normalize(cross(this.n, Math.abs(this.n.y) < 0.99 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })); // prettier-ignore
    this.ex = cross(this.ez, this.n);
    this.cosMax = Math.cos((B.long_m + B.plat_m + B.fondu_m + 6) / R);
  }

  private place(d: Vec3, r: number): Place | null {
    const c = dot(d, this.n);
    if (c < this.cosMax) return null;
    const u = (dot(d, this.ex) / c) * this.R;
    const z = (dot(d, this.ez) / c) * this.R;
    return { u, z, r, d, o: Math.hypot(u, Math.max(0, Math.abs(z) - B.long_m)) - W };
  }

  /** Direction du point (u, z) : `u` en travers de la fente, `z` le long. */
  dir(u: number, z: number): Vec3 {
    return normalize(add(scale(this.n, this.R), add(scale(this.ex, u), scale(this.ez, z))));
  }

  /** Aplanit une face autour de la fente : `h` devient `h0`. */
  aplanir(d: Vec3, h: number, h0: number): number {
    const q = this.place(d, this.R);
    return q ? h + (h0 - h) * lisse((B.plat_m + B.fondu_m - q.o) / B.fondu_m) : h;
  }

  /** Autour de la fente, le quartz ne fond jamais. */
  scellee(d: Vec3): boolean {
    const q = this.place(d, this.R);
    return !!q && q.o < B.margelle_m;
  }

  /** Écart horizontal au bord de la fente (m) : négatif dans le vide ; Infinity loin d'elle. */
  bord(d: Vec3): number {
    return this.place(d, this.R)?.o ?? Infinity;
  }

  /** Écart au trou découpé dans les tuiles : la margelle le recouvre. */
  percee(p: Vec3): number {
    return this.bord(normalize(p)) - (B.margelle_m - 2);
  }

  /** Une tuile (centre, demi-angle) approche-t-elle la fente ? */
  touche(d: Vec3, demiAngle: number): boolean {
    return dot(d, this.n) > Math.cos(Math.min(Math.PI, demiAngle + 40 / this.R));
  }

  /** Hauteur au-dessus de la face la plus proche : négative dans l'épaisseur. */
  private epaisseur(r: number): number {
    return Math.max(r - this.R - this.dehors, this.R + this.dedans - r);
  }

  /** Champ de la croûte percée, ou null hors de la margelle. */
  sdf(r: number, d: Vec3): number | null {
    const q = this.place(d, r);
    if (!q || q.o > B.plat_m) return null;
    const a = this.epaisseur(r);
    const b = -q.o * 0.93;
    const k = B.levre_m;
    return Math.min(-k, Math.max(a, b)) + Math.hypot(Math.max(a + k, 0), Math.max(b + k, 0));
  }

  /** Assez près pour voir au travers. */
  proche(p: Vec3): boolean {
    return length(sub(p, scale(this.n, this.R))) < B.vue_m;
  }

  /** Dans la fente, entre les deux faces. */
  dans(p: Vec3): boolean {
    const r = length(p);
    const q = this.place(scale(p, 1 / Math.max(r, 1e-6)), r);
    return !!q && q.o < B.levre_m && this.epaisseur(r) < 0;
  }

  /**
   * Pesanteur près de la fente : `g` est celle de la croûte. Du côté `u` négatif, elle suit la paroi et
   * tourne avec les deux lèvres ; ailleurs elle ne change pas.
   */
  gravite(p: Vec3, g: Vec3, haute: number, basse: number): Vec3 {
    const r = Math.max(length(p), 1e-6);
    const q = this.place(scale(p, 1 / r), r);
    if (!q || q.o > B.margelle_m) return g;
    const a = this.epaisseur(r);
    const k = B.levre_m;
    const profond = lisse((-a - 0.3 * k) / k);
    const poids =
      (1 - lisse((Math.abs(q.z) - B.long_m - W) / 5)) *
      Math.max(1 - lisse((q.u - 0.5) / 3), profond) *
      (1 - lisse((a - 4) / 8)) *
      (1 - lisse((q.o - B.margelle_m + 4) / 4));
    if (poids <= 0) return g;
    const n = q.d;
    const sens = r > this.R + (this.dehors + this.dedans) / 2 ? 1 : -1;
    const cote = normalize(sub(this.ex, scale(n, dot(this.ex, n))));
    const [ka, kb] = [Math.max(a + k, 0), Math.max(q.u + W + k, 0)];
    const l = Math.hypot(ka, kb);
    const haut = l > 1e-6 ? add(scale(n, (sens * ka) / l), scale(cote, kb / l)) : scale(n, sens);
    const part = Math.min(1, Math.max(0, (this.R + this.dehors - r) / (this.dehors - this.dedans)));
    const voulue = scale(haut, -(haute + (basse - haute) * part));
    return add(scale(g, 1 - poids), scale(voulue, poids));
  }

  /** Point sur la paroi qui porte, à la part `k` de l'épaisseur (0 : dehors, 1 : dedans). */
  paroi(k: number, z = 0): Vec3 {
    return scale(this.dir(-W, z), this.R + this.dehors + (this.dedans - this.dehors) * k);
  }

  /** Profil de la fente, du dehors vers le dedans : écart au bord et rayon, pour le dessin. */
  profil(): { o: number; r: number }[] {
    const k = B.levre_m;
    const out: { o: number; r: number }[] = [];
    const [haut, bas] = [this.R + this.dehors, this.R + this.dedans];
    out.push({ o: B.margelle_m, r: haut - 0.25 }, { o: B.margelle_m - 0.6, r: haut + 0.04 });
    for (const o of [8.5, 6.5, 5]) out.push({ o, r: haut + 0.04 });
    const N = 8;
    for (let i = 0; i <= N; i++) {
      const w = ((i / N) * Math.PI) / 2;
      out.push({ o: k - k * Math.sin(w), r: haut - k + k * Math.cos(w) });
    }
    for (let i = 1; i < 6; i++) out.push({ o: 0, r: haut - k + ((bas + k - haut + k) * i) / 6 });
    for (let i = N; i >= 0; i--) {
      const w = ((i / N) * Math.PI) / 2;
      out.push({ o: k - k * Math.sin(w), r: bas + k - k * Math.cos(w) });
    }
    for (const o of [5, 6.5, 8.5]) out.push({ o, r: bas - 0.04 });
    out.push({ o: B.margelle_m - 0.6, r: bas - 0.04 }, { o: B.margelle_m, r: bas + 0.25 });
    return out;
  }

  /** Tour de la fente à l'écart `o` : `n` directions, dans l'ordre. */
  tour(o: number, n: number): Vec3[] {
    const r = W + o;
    const long = 4 * B.long_m + 2 * Math.PI * W;
    return Array.from({ length: n }, (_, i) => {
      // Les points suivent le bord de la fente : même répartition à tous les écarts.
      let s = (i / n) * long;
      if (s < 2 * B.long_m) return this.dir(r, s - B.long_m);
      s -= 2 * B.long_m;
      if (s < Math.PI * W) return this.dir(r * Math.cos(s / W), B.long_m + r * Math.sin(s / W));
      s -= Math.PI * W;
      if (s < 2 * B.long_m) return this.dir(-r, B.long_m - s);
      s -= 2 * B.long_m;
      return this.dir(-r * Math.cos(s / W), -B.long_m - r * Math.sin(s / W));
    });
  }
}
