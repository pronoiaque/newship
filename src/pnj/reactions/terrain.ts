import { REACTIONS } from '../../config/valeurs';
import type { Village } from '../../monde/village/village';
import type { Vec3 } from '../../physics/vec3';
import { type PointSentier, versPoint } from '../reseau';

/** Lit de la rivière et berges : jamais de pas plus près de l'axe, sauf sur un plancher (m). */
const RIVIERE_M = 5.5;
/** Pas de sondage d'une ligne (m), dénivelé permis par pas, vide toléré autour des pieds (m). */
const SONDE_M = 0.35;
const MARCHE_M = 0.3;
const BORD_M = 0.3;
const GRILLE_M = 0.5;

/**
 * Où l'on peut poser le pied (EVO-18d). Une réaction écarte quelqu'un des sentiers calculés
 * d'avance : chaque pas est donc vérifié, sur le sol comme sur les planchers. Ni eau, ni vide, ni mur.
 */
export class Appuis {
  /** Sol relevé une fois tous les demi-mètres : le relief exact est trop cher pour chaque pas. */
  private readonly releves = new Map<number, { h: number; interdit: boolean }>();

  constructor(
    private readonly v: Village,
    /** Pièces des maisons : on n'y entre pas par écart. */
    private readonly dedans: (p: Vec3) => boolean = () => false,
  ) {}

  private releve(i: number, j: number): { h: number; interdit: boolean } {
    const cle = (i + 4096) * 8192 + j + 4096;
    let r = this.releves.get(cle);
    if (!r) {
      const [x, z] = [i * GRILLE_M, j * GRILLE_M];
      const interdit = this.v.bati(x, z) || this.v.combe.surRiviere(x, z).d < RIVIERE_M;
      this.releves.set(cle, (r = { h: this.v.sol(x, z), interdit }));
    }
    return r;
  }

  /** Sol en (x, z), interpolé ; `libre` : ni rivière ni demeure à l'un des quatre coins. */
  private sol(x: number, z: number): { h: number; libre: boolean } {
    const [i, j] = [Math.floor(x / GRILLE_M), Math.floor(z / GRILLE_M)];
    const [u, w] = [x / GRILLE_M - i, z / GRILLE_M - j];
    const [a, b] = [this.releve(i, j), this.releve(i + 1, j)];
    const [c, d] = [this.releve(i, j + 1), this.releve(i + 1, j + 1)];
    return {
      h: (a.h * (1 - u) + b.h * u) * (1 - w) + (c.h * (1 - u) + d.h * u) * w,
      libre: !(a.interdit || b.interdit || c.interdit || d.interdit),
    };
  }

  /** Recale un tracé sur le sol exact : les pieds ne s'y enfoncent pas. */
  affiner(pts: readonly PointSentier[]): PointSentier[] {
    return pts.map((p) => {
      const h = this.v.sol(p[0], p[1]);
      return Math.abs(h - p[2]) < 0.12 ? [p[0], p[1], h] : p;
    });
  }

  /** Hauteur du pied en (x, z), en venant de la hauteur `h` ; null si l'on n'y tient pas. */
  pied(
    x: number,
    z: number,
    h: number,
    dessus = MARCHE_M,
    dessous = MARCHE_M,
    corps = true,
  ): number | null {
    const { composite } = this.v;
    const bati = (y: number): number => composite.sdf(versPoint(this.v, [x, z, y]));
    const { h: sol, libre } = this.sol(x, z);
    let y = h + dessus;
    let plancher = -Infinity;
    for (let k = 0; k < 16 && y > h - dessous - 0.02; k++) {
      const d = bati(y);
      if (d < 0.01) {
        plancher = y;
        break;
      }
      y -= d;
    }
    // Déjà dans la matière : un mur, ou une marche trop haute.
    if (plancher > h + dessus - 0.02) return null;
    const s = Math.max(sol, plancher);
    if (s > h + dessus || s < h - dessous) return null;
    if (s === sol && !libre) return null;
    if (corps && this.dedans(versPoint(this.v, [x, z, s + 0.5]))) return null;
    // Le corps passe, des genoux à la tête.
    if (corps) for (const c of [0.45, 0.95]) if (bati(s + c) < REACTIONS.rayonCorps_m) return null;
    return s;
  }

  /** Comme `pied`, et le sol continue tout autour : on ne s'arrête pas au bord d'un plancher. */
  sur(x: number, z: number, h: number): number | null {
    const s = this.pied(x, z, h);
    if (s === null) return null;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const)
      // prettier-ignore
      if (this.pied(x + dx * BORD_M, z + dz * BORD_M, s, MARCHE_M, MARCHE_M, false) === null)
        return null;
    return s;
  }

  /** Marche tout droit de `a` vers (x, z) ; s'arrête au dernier pas sûr. */
  droit(a: PointSentier, x: number, z: number): { pts: PointSentier[]; entier: boolean } {
    const l = Math.hypot(x - a[0], z - a[1]);
    const n = Math.max(1, Math.ceil(l / SONDE_M));
    const pts: PointSentier[] = [a];
    let h = a[2];
    for (let i = 1; i <= n; i++) {
      const [px, pz] = [a[0] + ((x - a[0]) * i) / n, a[1] + ((z - a[1]) * i) / n];
      const s = this.sur(px, pz, h);
      if (s === null) return { pts, entier: false };
      pts.push([px, pz, (h = s)]);
    }
    return { pts, entier: true };
  }

  /**
   * S'écarter de `centre` jusqu'à `rayon` : tout droit si l'on peut, sinon de biais. null si aucun
   * côté ne fait gagner `gain` mètres : on reste sur place, plutôt que de tomber.
   */
  fuir(
    a: PointSentier,
    centre: readonly [number, number],
    rayon: number,
    gain: number,
    libre: (p: PointSentier) => boolean = () => true,
  ): PointSentier[] | null {
    const d0 = Math.hypot(a[0] - centre[0], a[1] - centre[1]);
    const az = d0 > 0.05 ? Math.atan2(a[1] - centre[1], a[0] - centre[0]) : 0;
    let mieux: PointSentier[] | null = null;
    let loin = d0 + gain;
    for (const biais of [0, 30, -30, 60, -60, 90, -90, 120, -120]) {
      const u = az + (biais * Math.PI) / 180;
      // Longueur du rayon qui sort du cercle dans cette direction.
      const c = d0 * Math.cos(u - az);
      const l = -c + Math.sqrt(Math.max(0, c * c + rayon * rayon - d0 * d0));
      const { pts } = this.droit(a, a[0] + Math.cos(u) * l, a[1] + Math.sin(u) * l);
      while (pts.length > 1 && !libre(pts[pts.length - 1]!)) pts.pop();
      const p = pts[pts.length - 1]!;
      const d = Math.hypot(p[0] - centre[0], p[1] - centre[1]);
      if (pts.length > 1 && d > loin) {
        mieux = pts;
        loin = d + 0.3;
      }
      if (d > rayon - 0.1) break;
    }
    return mieux && this.affiner(mieux);
  }
}

/**
 * Chemins vers la Nasse posée : une seule recherche, partie d'elle, sert à tous les enfants. Elle
 * avance de quelques cases par image, pour ne jamais retenir le jeu.
 */
export class Champ {
  private readonly cases = new Map<number, { p: PointSentier; de: number }>();
  private readonly refusees = new Set<number>();
  private readonly file: number[] = [];
  private tete = 0;
  private readonly n: number;
  /** Bouts de chemin, autour de la Nasse. */
  readonly bouts: PointSentier[] = [];

  constructor(
    private readonly appuis: Appuis,
    readonly centre: PointSentier,
    private readonly rayon: number = REACTIONS.enfants_m,
    private readonly pas: number = REACTIONS.maille_m,
  ) {
    this.n = Math.ceil(rayon / pas);
    const [r0, r1] = [REACTIONS.rond_m, REACTIONS.rond_m + pas * 1.5];
    const k = Math.ceil(r1 / pas);
    for (let j = -k; j <= k; j++)
      for (let i = -k; i <= k; i++) {
        const r = Math.hypot(i, j) * pas;
        if (r < r0 || r > r1) continue;
        const [x, z] = this.xz(i, j);
        const h = appuis.pied(x, z, centre[2], 2, 5);
        if (h === null || appuis.sur(x, z, h) === null) continue;
        const cle = this.cle(i, j);
        this.cases.set(cle, { p: [x, z, h], de: -1 });
        this.file.push(cle);
        this.bouts.push([x, z, h]);
      }
  }

  private cle(i: number, j: number): number {
    return (j + this.n + 2) * (2 * this.n + 5) + i + this.n + 2;
  }
  private xz(i: number, j: number): [number, number] {
    return [this.centre[0] + i * this.pas, this.centre[1] + j * this.pas];
  }

  get fini(): boolean {
    return this.tete >= this.file.length;
  }

  /** Explore encore `n` cases. */
  avancer(n: number): void {
    const L = 2 * this.n + 5;
    for (; n > 0 && !this.fini; n--) {
      const cle = this.file[this.tete++]!;
      const { p } = this.cases.get(cle)!;
      const [i, j] = [(cle % L) - this.n - 2, Math.floor(cle / L) - this.n - 2];
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        // prettier-ignore
        const [ii, jj] = [i + di, j + dj];
        const r = Math.hypot(ii, jj) * this.pas;
        if (r > this.rayon || r < REACTIONS.rond_m) continue;
        const k = this.cle(ii, jj);
        if (this.cases.has(k)) continue;
        if (this.refusees.has(k)) continue;
        const [x, z] = this.xz(ii, jj);
        const mi = this.appuis.pied((p[0] + x) / 2, (p[1] + z) / 2, p[2]);
        const h = mi === null ? null : this.appuis.sur(x, z, mi);
        if (h === null) {
          // Un mur vu de face se contourne ; une case où l'on ne tient pas, non.
          if (mi !== null) this.refusees.add(k);
          continue;
        }
        this.cases.set(k, { p: [x, z, h], de: cle });
        this.file.push(k);
      }
    }
  }

  /** Chemin sûr de `a` jusqu'à la Nasse ; null si l'on n'y va pas, ou pas encore. */
  chemin(a: PointSentier): PointSentier[] | null {
    const [i, j] = [(a[0] - this.centre[0]) / this.pas, (a[1] - this.centre[1]) / this.pas];
    let depart = -1;
    let dm = Infinity;
    for (let jj = Math.floor(j) - 1; jj <= Math.floor(j) + 2; jj++)
      for (let ii = Math.floor(i) - 1; ii <= Math.floor(i) + 2; ii++) {
        if (Math.max(Math.abs(ii), Math.abs(jj)) > this.n) continue;
        const k = this.cle(ii, jj);
        const c = this.cases.get(k);
        if (!c || Math.abs(c.p[2] - a[2]) > 0.8) continue;
        const d = Math.hypot(ii - i, jj - j);
        if (d < dm && this.appuis.droit(a, c.p[0], c.p[1]).entier) [depart, dm] = [k, d];
      }
    if (depart < 0) return null;
    const brut: PointSentier[] = [a];
    for (let k = depart; k >= 0; k = this.cases.get(k)!.de) brut.push(this.cases.get(k)!.p);
    return this.appuis.affiner(this.arrondir(brut));
  }

  /** Adoucit les coudes de la grille ; garde le tracé d'origine là où l'arrondi ne tiendrait pas. */
  private arrondir(brut: PointSentier[]): PointSentier[] {
    const doux = brut.map((p, i): PointSentier => {
      if (!i || i === brut.length - 1) return p;
      const [q, r] = [brut[i - 1]!, brut[i + 1]!];
      return [(q[0] + 2 * p[0] + r[0]) / 4, (q[1] + 2 * p[1] + r[1]) / 4, p[2]];
    });
    let ici = brut[0]!;
    const out: PointSentier[] = [ici];
    for (let i = 1; i < doux.length; i++) {
      const vu = this.appuis.droit(ici, doux[i]![0], doux[i]![1]);
      if (!vu.entier) return brut;
      out.push(...vu.pts.slice(1));
      ici = out[out.length - 1]!;
    }
    return out;
  }
}
