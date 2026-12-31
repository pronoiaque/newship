/**
 * Gorge à gradins de Soufflet (EVO-09) : un axe, et un profil à paliers posés aux mêmes altitudes
 * partout. Leurs lignes de dépôt sont l'échelle de marée de la brume. Le champ est la distance au
 * profil lui-même, pas une hauteur divisée : exact sur les paliers, sûr sur des parois à 80°.
 */
import { SOUFFLET } from '../../config/valeurs';
import type { Vec3 } from '../../physics/vec3';
import type { P2, P3 } from '../forme/creusements';
import { lisserPolyligne } from '../village/combe';
import { RepereCombe } from '../village/repere';

const G = SOUFFLET.gorge;
/** Le profil monte jusque-là ; au-delà de son dernier point, la gorge n'existe plus. */
const HAUT = 70;
/** Les colonnes et le raccord des bouts raidissent le champ d'autant. */
const RAIDE = 0.86;

/** Le profil d'un côté : distance à l'axe et altitude de chaque arête, du fond vers le ciel. */
function profil(cote: 0 | 1): { q: number[]; y: number[] } {
  const q = [0, G.demiFond_m];
  const y: number[] = [G.fond_m, G.fond_m];
  let [a, h]: [number, number] = [G.demiFond_m, G.fond_m];
  for (const p of G.paliers_m) {
    a += (p - h) / G.pente[cote];
    q.push(a, a + G.palier_m[cote]);
    y.push(p, p);
    a += G.palier_m[cote];
    h = p;
  }
  q.push(a + (HAUT - h) / G.pente[cote]);
  y.push(HAUT);
  return { q, y };
}
const VOIE = profil(0);
const FACE = profil(1);
const PORTEE = VOIE.q[VOIE.q.length - 1]! + 1;
/** Écart des deux parois : plus loin de l'axe que sa moitié, celle d'en face n'est jamais la plus proche. */
const ENTRE = (VOIE.q[VOIE.q.length - 1]! - FACE.q[FACE.q.length - 1]!) / 2 + 1;

/** Distance à l'axe où la paroi du chemin atteint l'altitude `y`. */
export function ecartVoie(y: number): number {
  const { q, y: h } = VOIE;
  for (let i = 2; i < h.length; i++)
    if (y < h[i]! && h[i]! > h[i - 1]!)
      return q[i - 1]! + ((y - h[i - 1]!) / (h[i]! - h[i - 1]!)) * (q[i]! - q[i - 1]!);
  return q[q.length - 1]!;
}

interface Passage {
  /** Distance à l'axe (m) et abscisse le long de lui. */
  q: number;
  s: number;
  /** 1 du côté du chemin, 0 en face, entre les deux au bout de la gorge. */
  k: number;
}

export class Gorge {
  readonly repere: RepereCombe;
  readonly longueur: number;
  private readonly pts: P2[];
  private readonly cumul: number[] = [0];
  private readonly cote: 1 | -1;
  private readonly portee: number;

  /** `axe` et `chemin` (un point de la rive où passe la voie) : coordonnées locales de `centre`. */
  constructor(
    readonly nom: string,
    centre: Vec3,
    private readonly R: number,
    axe: P2[],
    chemin: P2,
  ) {
    this.repere = new RepereCombe(centre, R);
    this.pts = lisserPolyligne(axe, 8);
    for (let i = 1; i < this.pts.length; i++) {
      const [a, b] = [this.pts[i - 1]!, this.pts[i]!];
      this.cumul.push(this.cumul[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.longueur = this.cumul[this.cumul.length - 1]!;
    this.portee = Math.max(...this.pts.map((p) => Math.hypot(p[0], p[1]))) + PORTEE;
    this.cote = 1;
    this.cote = this.passage(chemin[0], chemin[1]).k > 0.5 ? 1 : -1;
  }

  passage(x: number, z: number): Passage {
    let mieux = { d2: Infinity, croix: 0, s: 0 };
    for (let i = 0; i + 1 < this.pts.length; i++) {
      const [a, b] = [this.pts[i]!, this.pts[i + 1]!];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const l = this.cumul[i + 1]! - this.cumul[i]!;
      const [px, pz] = [x - a[0], z - a[1]];
      const u = Math.min(1, Math.max(0, (px * dx + pz * dz) / (l * l)));
      const d2 = (px - dx * u) ** 2 + (pz - dz * u) ** 2;
      if (d2 < mieux.d2) mieux = { d2, croix: (px * dz - pz * dx) / l, s: this.cumul[i]! + l * u };
    }
    const q = Math.sqrt(mieux.d2);
    const sinus = Math.min(1, Math.max(-1, mieux.croix / Math.max(q, 1e-6)));
    return { q, s: mieux.s, k: 0.5 + 0.5 * sinus * this.cote };
  }

  /** Point local à l'abscisse `s`, à `q` mètres de l'axe du côté du chemin. */
  point(s: number, q: number): P2 {
    let i = 1;
    while (i < this.pts.length - 1 && this.cumul[i]! < s) i++;
    const [a, b] = [this.pts[i - 1]!, this.pts[i]!];
    const l = this.cumul[i]! - this.cumul[i - 1]!;
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const u = s - this.cumul[i - 1]!;
    return [a[0] + ux * u + uz * q * this.cote, a[1] + uz * u - ux * q * this.cote];
  }

  /** Place libre (m) de part et d'autre de l'axe à l'altitude `y`, du côté le plus étroit. */
  demiLargeur(y: number): number {
    const { q, y: h } = FACE;
    if (y <= h[1]!) return 0;
    for (let i = 2; i < h.length; i++)
      if (y < h[i]!)
        return h[i]! > h[i - 1]!
          ? q[i - 1]! + ((y - h[i - 1]!) / (h[i]! - h[i - 1]!)) * (q[i]! - q[i - 1]!)
          : q[i - 1]!;
    return q[q.length - 1]!;
  }

  /** Passage dans la gorge vue de `d`, ou null hors de portée. */
  private proche(d: Vec3): Passage | null {
    const l = this.repere.local(d);
    if (l.s > this.portee) return null;
    const p = this.passage(l.x, l.z);
    // Tuyaux d'orgue : des colonnes côte à côte, séparées par des sillons.
    p.q += G.tuyau_m * Math.abs(Math.sin((Math.PI * p.s) / G.tuyauLarge_m));
    return p.q < PORTEE ? p : null;
  }

  hauteur(d: Vec3, h: number): number {
    const p = this.proche(d);
    return p ? Math.min(h, altitudeProfil(p.q, p.k)) : h;
  }

  /** Champ du terrain `s` une fois la gorge ouverte ; `y` : altitude du point. */
  sdf(s: number, y: number, d: Vec3): number {
    const p = this.proche(d);
    if (!p) return s;
    // En profondeur, les distances au sol se resserrent avec le rayon.
    const ro = Math.min(1, (this.R + y) / this.R);
    let v = distanceProfil(p.q, y, p.k, ro);
    if (y <= HAUT && altitudeProfil(p.q, p.k) >= y) return Math.max(s, -v);
    // Dans le vide, la paroi d'en face est parfois la plus proche.
    if (p.q < ENTRE) v = Math.min(v, distanceProfil(G.tuyau_m - p.q, y, 1 - p.k, ro));
    return Math.max(s, v);
  }

  /** Distance (m, au sol) au bord de la gorge à l'altitude `h` : négative dedans. */
  auBord(d: Vec3, h: number): number {
    const p = this.proche(d);
    if (!p) return Infinity;
    let i = 1;
    while (i < VOIE.y.length - 1 && VOIE.y[i]! < h) i++;
    return p.q - arete(i, p.k);
  }

  /**
   * Voie taillée dans la paroi, du bas vers le haut : elle part de l'abscisse `s` à l'altitude `y`,
   * à `q` de l'axe, longe la paroi dans le sens `sens` et s'arrête là où elle débouche au jour.
   */
  voie(s: number, q: number, y: number, sens: 1 | -1, sol: (d: Vec3) => number): P3[] {
    const { pente } = SOUFFLET.voie;
    const pas = 2.5;
    const out: P3[] = [];
    for (let i = 0; i < 400; i++) {
      const [x, z] = this.point(s, q);
      const h = sol(this.repere.dir(x, z));
      if (y >= h) {
        // Au jour : encore douze mètres à fleur de terrain, et un peu dessous au bout : aucune marche.
        out.push([x, h, z]);
        for (const [e, sous] of [
          [4, 0],
          [8, 0.4],
          [12, 1.2],
        ] as const) {
          const [a, b] = this.point(s + sens * e, q);
          out.push([a, sol(this.repere.dir(a, b)) - sous, b]);
        }
        return out;
      }
      out.push([x, y, z]);
      const but = ecartVoie(y + 0.6) + 1.6;
      const dq = Math.min(1, Math.max(-0.5, (but - q) / pas)) * pas * 0.7;
      const [a, b] = this.point(s + sens * pas, q + dq);
      s += sens * pas;
      if (s < 0 || s > this.longueur) break;
      // À plat devant le lieu, puis tant qu'elle n'a pas rejoint la paroi.
      if (i > 2 && Math.abs(but - q) < 5) y += pente * Math.hypot(a - x, b - z) * (1 + y / this.R);
      q += dq;
    }
    throw new Error(`voie trop longue : ${this.nom}`);
  }
}

/** Distance (m) au profil d'un côté ; `q` négatif : vue de l'autre côté de l'axe. */
function distanceProfil(q: number, y: number, k: number, ro: number): number {
  let mieux = Infinity;
  let raide = false;
  for (let i = 0; i + 1 < VOIE.q.length; i++) {
    const a = arete(i, k);
    const ya = VOIE.y[i]!;
    const [dx, dy] = [(arete(i + 1, k) - a) * ro, VOIE.y[i + 1]! - ya];
    const [px, py] = [(q - a) * ro, y - ya];
    const u = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy)));
    const m = Math.hypot(px - dx * u, py - dy * u);
    if (m < mieux) {
      mieux = m;
      raide = dy > 0;
    }
  }
  return mieux * (raide ? RAIDE : 1);
}

const arete = (i: number, k: number): number => FACE.q[i]! + (VOIE.q[i]! - FACE.q[i]!) * k;

/** Altitude du profil à la distance `q` de l'axe. */
function altitudeProfil(q: number, k: number): number {
  let i = 0;
  while (i < VOIE.q.length - 2 && arete(i + 1, k) < q) i++;
  const [a, b] = [arete(i, k), arete(i + 1, k)];
  const u = Math.min(1, Math.max(0, (q - a) / (b - a)));
  return VOIE.y[i]! + (VOIE.y[i + 1]! - VOIE.y[i]!) * u;
}
