import { JOUEUR } from '../../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../physics/vec3';
import type { Forme } from '../forme/formes';
import { gradient } from '../forme/sdf';
import { RepereCombe } from '../village/repere';

/**
 * Marchabilité d'un corps entier (EVO-06 S5), sous les contraintes du contrôleur : même principe
 * que `Marchabilite` (colonnes, surfaces où l'on tient debout, A*), mais la grille est explorée au
 * fur et à mesure et lue directement dans le champ du corps. Une colonne peut porter plusieurs sols
 * (le toit d'une grotte et son fond) : on marche donc aussi sous terre.
 */
export interface NoeudMarche {
  i: number;
  j: number;
  /** Altitude du sol (au-dessus du rayon nominal). */
  h: number;
}

export interface OptionsExplorateur {
  /** Pas de la grille (m). */
  pas?: number;
  /** Nœuds visités au plus avant d'abandonner. */
  noeudsMax?: number;
  /** Poids de l’heuristique : 1 = plus court chemin, au-delà = recherche plus directe. */
  gourmandise?: number;
}

const HANCHE = 0.45;
const cleArete = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
/** Pente la plus raide franchie entre deux nœuds (le contrôleur glisse au-delà de 50°). */
const COS_PASSAGE = Math.cos((42 * Math.PI) / 180);

export class Explorateur {
  readonly pas: number;
  readonly noeudsMax: number;
  private readonly gourmandise: number;
  private readonly repere: RepereCombe;
  private readonly noeuds: NoeudMarche[] = [];
  private readonly colonnes = new Map<string, number[]>();
  private readonly interdites = new Set<string>();
  private readonly zones: { p: Vec3; rayon: number }[] = [];
  private readonly cosPente = Math.cos(((JOUEUR.penteMarche_deg - 2) * Math.PI) / 180);
  private readonly tanPente = Math.tan((JOUEUR.penteMarche_deg * Math.PI) / 180);

  constructor(
    private readonly forme: Forme,
    /** Centre de la grille (repère du corps). */
    centre: Vec3,
    o: OptionsExplorateur = {},
  ) {
    this.pas = o.pas ?? 1;
    this.noeudsMax = o.noeudsMax ?? 60_000;
    this.gourmandise = o.gourmandise ?? 1.25;
    this.repere = new RepereCombe(centre, forme.rayon);
  }

  /** Interdit le voisinage d'un point : le scaphandre s'y est arrêté. */
  interdire(p: Vec3, rayon: number): void {
    this.zones.push({ p, rayon });
  }

  private interdit(p: Vec3): boolean {
    return this.zones.some((z) => length(sub(z.p, p)) < z.rayon);
  }

  position(n: number): Vec3 {
    const q = this.noeuds[n]!;
    return scale(this.repere.dir(q.i * this.pas, q.j * this.pas), this.forme.rayon + q.h);
  }

  /** Sol sous (dir, h + 0,9), cherché jusqu'à `bas` m plus bas ; null si rien ou si l'on est dans la roche. */
  private solSous(dir: Vec3, h: number, bas: number): number | null {
    const R = this.forme.rayon;
    let y = h + 0.9;
    for (let k = 0; k < 60; k++) {
      const s = this.forme.sdf(scale(dir, R + y), 0);
      if (s < 0.01) return k === 0 ? null : y;
      y -= s;
      if (y < h - bas) return null;
    }
    return y;
  }

  /**
   * Cosinus de la pente du sol. Au ras d'un mur ou d'un seuil, le champ lu au sol penche vers
   * l'obstacle : on garde alors la mesure la plus plate, prise un peu plus haut ou plus serré.
   */
  private pente(dir: Vec3, h: number): number {
    const R = this.forme.rayon;
    const f = (p: Vec3): number => this.forme.sdf(p, 0);
    const c = dot(gradient(f, scale(dir, R + h), 0.2), dir);
    return c >= this.cosPente
      ? c
      : Math.max(c, dot(gradient(f, scale(dir, R + h + 0.05), 0.04), dir));
  }

  /** Peut-on se tenir debout au point du sol (dir, h) ? */
  private debout(dir: Vec3, h: number): boolean {
    const R = this.forme.rayon;
    const f = (p: Vec3): number => this.forme.sdf(p, 0);
    if (f(scale(dir, R + h + JOUEUR.hauteur - JOUEUR.rayonCapsule)) < JOUEUR.rayonCapsule * 0.8)
      return false;
    if (f(scale(dir, R + h + HANCHE)) < JOUEUR.rayonCapsule * 0.6) return false;
    return this.pente(dir, h) >= this.cosPente;
  }

  /** Nœud de la colonne (i, j) dont le sol est joignable depuis l'altitude `h` ; −1 sinon. */
  private noeud(i: number, j: number, h: number, ecart: number): number {
    const cle = `${i},${j}`;
    const l = this.colonnes.get(cle);
    if (l) for (const n of l) if (Math.abs(this.noeuds[n]!.h - h) <= ecart) return n;
    const dir = this.repere.dir(i * this.pas, j * this.pas);
    const y = this.solSous(dir, h, ecart + 0.05);
    if (y === null || Math.abs(y - h) > ecart || !this.debout(dir, y)) return -1;
    const n = this.noeuds.length;
    this.noeuds.push({ i, j, h: y });
    if (l) l.push(n);
    else this.colonnes.set(cle, [n]);
    return n;
  }

  /** Passage de a à b : sol continu au milieu, sans marche ni mur. */
  private franchit(a: number, b: number): boolean {
    if (this.interdites.has(cleArete(a, b))) return false;
    const pa = this.position(a);
    const pb = this.position(b);
    const mil = scale(add(pa, pb), 0.5);
    const dir = normalize(mil);
    const h = length(mil) - this.forme.rayon;
    const y = this.solSous(dir, h, 0.5);
    if (y === null || Math.abs(y - h) > 0.24) return false;
    const R = this.forme.rayon;
    return (
      this.pente(dir, y) >= COS_PASSAGE &&
      this.forme.sdf(scale(dir, R + y + HANCHE), 0) >= JOUEUR.rayonCapsule * 0.6 &&
      this.forme.sdf(scale(dir, R + y + JOUEUR.hauteur - JOUEUR.rayonCapsule), 0) >=
        JOUEUR.rayonCapsule * 0.7
    );
  }

  /** Nœud praticable le plus proche d'un point au sol, à moins de `rayon` m ; −1 sinon. */
  proche(p: Vec3, rayon = 2.5): number {
    const r = length(p);
    const l = this.repere.local(scale(p, 1 / r));
    const h = r - this.forme.rayon;
    const ci = Math.round(l.x / this.pas);
    const cj = Math.round(l.z / this.pas);
    const k = Math.ceil(rayon / this.pas);
    let best = -1;
    let bd = Infinity;
    for (let j = cj - k; j <= cj + k; j++)
      for (let i = ci - k; i <= ci + k; i++) {
        const d = Math.hypot(i * this.pas - l.x, j * this.pas - l.z);
        if (d > rayon || d >= bd) continue;
        const n = this.noeud(i, j, h, 0.7 + d * this.tanPente);
        if (n >= 0) {
          best = n;
          bd = d;
        }
      }
    return best;
  }

  /**
   * Plus court chemin entre deux points au sol ; null s'il n'y en a pas. L'A* ne lit le sol qu'aux
   * nœuds et au milieu des arêtes : le tracé est ensuite relu tous les 50 cm, et l'arête où le sol
   * se dérobe est interdite avant de recommencer.
   */
  chemin(de: Vec3, vers: Vec3, essais = 60): Vec3[] | null {
    for (let k = 0; k < essais; k++) {
      const c = this.astar(de, vers);
      if (!c) return null;
      const pts = c.map((n) => this.position(n));
      const r = premiereRupture(this.forme, pts);
      if (r < 0) return pts;
      // Le dernier point n'a pas d'arête après lui : c'est celle d'avant qui est en cause.
      const i = Math.min(r, c.length - 2);
      if (i < 0) return null;
      this.interdites.add(cleArete(c[i]!, c[i + 1]!));
    }
    return null;
  }

  private astar(de: Vec3, vers: Vec3): number[] | null {
    const a = this.proche(de);
    const b = this.proche(vers);
    if (a < 0 || b < 0) return null;
    const pb = this.position(b);
    const reste = (p: Vec3): number => length(sub(p, pb));
    const g = new Map<number, number>([[a, 0]]);
    const pere = new Map<number, number>();
    const ferme = new Set<number>();
    const tas: [number, number][] = [[reste(this.position(a)), a]];
    while (tas.length && ferme.size < this.noeudsMax) {
      const [, u] = tas[0]!;
      const fin = tas.pop()!;
      if (tas.length) {
        tas[0] = fin;
        let k = 0;
        for (;;) {
          let m = k;
          for (const c of [2 * k + 1, 2 * k + 2])
            if (c < tas.length && tas[c]![0] < tas[m]![0]) m = c;
          if (m === k) break;
          [tas[k], tas[m]] = [tas[m]!, tas[k]!];
          k = m;
        }
      }
      if (u === b) {
        const out = [b];
        for (let c = b; pere.has(c);) out.push((c = pere.get(c)!));
        return out.reverse();
      }
      if (ferme.has(u)) continue;
      ferme.add(u);
      const n = this.noeuds[u]!;
      const pu = this.position(u);
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const dist = this.pas * Math.hypot(di, dj);
          const v = this.noeud(n.i + di, n.j + dj, n.h, dist * this.tanPente);
          if (v < 0 || ferme.has(v)) continue;
          const pv = this.position(v);
          if (this.zones.length && v !== b && this.interdit(pv)) continue;
          const dh = Math.abs(this.noeuds[v]!.h - n.h);
          // Les pentes coûtent un peu : le chemin préfère le sol plat.
          const ng = g.get(u)! + length(sub(pv, pu)) + dh * 0.6;
          if (ng >= (g.get(v) ?? Infinity) || !this.franchit(u, v)) continue;
          g.set(v, ng);
          pere.set(v, u);
          tas.push([ng + reste(pv) * this.gourmandise, v]);
          for (let k = tas.length - 1; k > 0;) {
            const par = (k - 1) >> 1;
            if (tas[par]![0] <= tas[k]![0]) break;
            [tas[k], tas[par]] = [tas[par]!, tas[k]!];
            k = par;
          }
        }
    }
    return null;
  }

  /** Nœuds créés (diagnostic). */
  get taille(): number {
    return this.noeuds.length;
  }
}

/**
 * Premier point du chemin où l'on ne tiendrait plus debout ou où le sol se dérobe entre deux
 * points ; −1 si tout le chemin est praticable. Sert au test de niveau 1 (et au générateur).
 */
export function premiereRupture(forme: Forme, points: readonly Vec3[]): number {
  const f = (p: Vec3): number => forme.sdf(p, 0);
  const cos = Math.cos((JOUEUR.penteGlisse_deg * Math.PI) / 180);
  for (let i = 0; i < points.length; i++) {
    const p = points[i]!;
    const q = points[i + 1] ?? p;
    const L = length(sub(q, p));
    const n = Math.max(1, Math.ceil(L / 0.5));
    for (let k = 0; k < n; k++) {
      const m = add(p, scale(sub(q, p), k / n));
      const up = normalize(m);
      // Sol à moins de 0,6 m de la ligne, tête libre.
      let y = 0.8;
      let s = 1;
      for (let it = 0; it < 40 && s > 0.01 && y > -0.7; it++) {
        s = f(add(m, scale(up, y)));
        if (it === 0 && s < 0.01) return i;
        y -= s;
      }
      if (y <= -0.7) return i;
      const sol = add(m, scale(up, y));
      if (f(add(sol, scale(up, JOUEUR.hauteur - JOUEUR.rayonCapsule))) < JOUEUR.rayonCapsule * 0.7)
        return i;
      if (
        dot(gradient(f, sol, 0.2), up) < cos &&
        dot(gradient(f, add(sol, scale(up, 0.05)), 0.04), up) < cos
      )
        return i;
    }
  }
  return -1;
}
