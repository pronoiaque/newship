/**
 * Cendre, courir avec la nuit (EVO-15). L'astre ne pivote pas : un tour d'orbite est un jour, et chaque
 * tour est plus court. Tout se lit sur le rail (`Rails.position`) : l'angle de la Veilleuse, l'heure de
 * l'aube, les couches qu'elle arrache. La même formule est écrite dans le shader
 * (`src/rendu/materiaux/cendre.ts`) : l'image et le contact ne peuvent pas se contredire.
 */
import { CENDRE } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale } from '../../physics/vec3';
import type { Bruit } from '../forme/bruit';
import type { Rails } from '../rails';

const TOUR = 2 * Math.PI;
const DEG = Math.PI / 180;
const sat = (x: number): number => Math.min(1, Math.max(0, x));
const lisse = (x: number): number => {
  const c = sat(x);
  return c * c * (3 - 2 * c);
};

/** Relief sec : de grandes ondulations débitées en feuillets, au bord retroussé. */
export function reliefFeuillets(b: Bruit, d: Vec3): number {
  const { feuillet_m: e, marche: m, levre_m } = CENDRE;
  const large = b.fbm(d.x * 2.2 + 3.7, d.y * 2.2, d.z * 2.2, 2) * 13;
  const u = (large + b.n3(d.x * 6, d.y * 6 + 5.1, d.z * 6) * 2.4) / e;
  const q = Math.floor(u);
  const f = u - q;
  const monte = lisse((f - 1 + m) / m);
  return (q + monte) * e + levre_m * (f > 1 - m ? monte * monte : Math.exp(-f / 0.12));
}

/** Où est la Veilleuse : deux nombres, envoyés tels quels au shader. */
export interface Ciel {
  /** Longitude (rad) où elle est au zénith, comptée sans retour depuis t = 0. */
  theta: number;
  /** Sinus du demi-angle de son disque. */
  sinus: number;
}

export interface Couches {
  /** Couche du dessus (première aube) et couche du dessous (troisième aube), entières (m). */
  haut: number;
  bas: number;
}

export class SolCendre {
  private readonly nus: { dir: Vec3; cos: number; rayon: number }[] = [];
  private table: Float64Array | null = null;
  private memo: { t: number; ciel: Ciel } | null = null;
  /** Pilier de feu : axe du Puits, rayon, altitudes extrêmes. */
  puits: { axe: Vec3; rayon: number; bas: number; haut: number } | null = null;

  constructor(
    private readonly rails: Rails,
    private readonly bruit: Bruit,
    readonly rayon: number,
  ) {}

  /** Longitude brute de la Veilleuse, lue sur le rail. */
  private lon(t: number): number {
    const p = this.rails.position('cendre', t);
    const e = this.rails.position('veilleuse', t);
    return Math.atan2(e.z - p.z, e.x - p.x);
  }

  ciel(t: number): Ciel {
    if (this.memo?.t === t) return this.memo.ciel;
    const fin = Math.floor(this.rails.tCendre()) - 1;
    if (!this.table) {
      // Un point par seconde, déroulé : bien moins d'un demi-tour entre deux points.
      const tab = new Float64Array(fin + 2);
      tab[0] = this.lon(0);
      for (let i = 1; i < tab.length; i++) {
        const a = this.lon(Math.min(i, fin));
        tab[i] = a + TOUR * Math.round((tab[i - 1]! - a) / TOUR);
      }
      this.table = tab;
    }
    const s = Math.min(fin, Math.max(0, t));
    const brut = this.lon(s);
    const theta = brut + TOUR * Math.round((this.table[Math.floor(s)]! - brut) / TOUR);
    const sinus = this.rails.rayon('veilleuse', s) / length(this.rails.position('cendre', s));
    const ciel = { theta, sinus };
    this.memo = { t, ciel };
    return ciel;
  }

  /** Demi-largeur (rad de longitude) du côté éclairé, disque entier compris ; `c` : cos(latitude). */
  demiJour(c: number, sinus: number): number {
    return Math.acos(Math.max(-1, -sinus / Math.max(c, 1e-4)));
  }

  /**
   * Heure du lieu, en angle (rad) : positif depuis l'aube, négatif depuis le coucher. Au sol nu, sans
   * l'ombre du relief.
   */
  heure(d: Vec3, t: number): number {
    const { theta, sinus } = this.ciel(t);
    const ha = this.demiJour(Math.hypot(d.x, d.z), sinus);
    let h = Math.atan2(d.z, d.x) - theta;
    h -= TOUR * Math.floor((h + Math.PI) / TOUR);
    if (Math.abs(h) <= ha) return ha - h;
    return -(h < 0 ? -ha - h : TOUR - ha - h) - 1e-6;
  }

  /** Part restante (1 → 0) d'une couche dont la première aube passe au méridien `couture`. */
  private reste(d: Vec3, ciel: Ciel, couture: number): number {
    const aube = ciel.theta + this.demiJour(Math.hypot(d.x, d.z), ciel.sinus);
    let l = Math.atan2(d.z, d.x) - couture;
    l -= TOUR * Math.floor(l / TOUR);
    return 1 - lisse((aube - couture - l) / (CENDRE.chute_deg * DEG));
  }

  /** Autour de ce point, rien ne s'épluche : les fils tisserands retiennent les feuillets. */
  proteger(dir: Vec3, rayon_m: number): void {
    const r = rayon_m + CENDRE.fondu_m;
    this.nus.push({ dir: normalize(dir), cos: Math.cos(r / this.rayon), rayon: rayon_m });
  }

  /** Épaisseur des deux couches, avant toute aube. */
  couches(d: Vec3): Couches {
    const c = Math.hypot(d.x, d.z);
    // Près des pôles, la Veilleuse ne se couche jamais : tout est déjà parti.
    let k = lisse((c - 0.4) / 0.15);
    for (const s of this.nus) {
      if (k === 0) break;
      const x = dot(d, s.dir);
      if (x <= s.cos) continue;
      const arc = Math.acos(Math.min(1, x)) * this.rayon;
      k *= lisse((arc - s.rayon) / CENDRE.fondu_m);
    }
    if (k === 0) return { haut: 0, bas: 0 };
    const b = this.bruit;
    const n =
      b.n3(d.x * 5.2, d.y * 5.2, d.z * 5.2 + 9) + 0.4 * b.n3(d.x * 13, d.y * 13 + 4, d.z * 13);
    const lon = Math.atan2(d.z, d.x);
    // Au méridien où l'aube d'une couche commence, elle s'amincit : sinon, une falaise d'un pôle à l'autre.
    const bord = (couture_deg: number): number => {
      const a = lon - couture_deg * DEG;
      return lisse(Math.abs(a - TOUR * Math.round(a / TOUR)) / (CENDRE.couture_deg * DEG));
    };
    return {
      haut: k * CENDRE.haut_m * lisse((n - 0.08) / 0.24) * bord(CENDRE.coutureHaut_deg),
      bas: k * CENDRE.bas_m * lisse((n + 0.14) / 0.24) * bord(CENDRE.coutureBas_deg),
    };
  }

  /** Parts restantes des deux couches. */
  restes(d: Vec3, t: number): { haut: number; bas: number } {
    const ciel = this.ciel(t);
    return {
      haut: this.reste(d, ciel, CENDRE.coutureHaut_deg * DEG),
      bas: this.reste(d, ciel, CENDRE.coutureBas_deg * DEG),
    };
  }

  /** Ce qu'il reste des couches à l'instant t (m) : ne fait que baisser. */
  epaisseur(d: Vec3, t: number): number {
    const c = this.couches(d);
    if (c.haut === 0 && c.bas === 0) return 0;
    const r = this.restes(d, t);
    return c.haut * r.haut + c.bas * r.bas;
  }

  /** Force du pilier de feu (0 à 1) : la Veilleuse passe dans l'axe du Puits. */
  pilier(t: number): number {
    if (!this.puits) return 0;
    const { theta, sinus } = this.ciel(t);
    const a = this.puits.axe;
    const ecart = Math.acos(
      Math.min(1, Math.max(-1, a.x * Math.cos(theta) + a.z * Math.sin(theta))),
    );
    return lisse((Math.asin(Math.min(1, sinus)) - ecart) / (3 * DEG));
  }

  /** Le point est dans le pilier de feu. */
  dansPilier(p: Vec3): boolean {
    const q = this.puits;
    if (!q) return false;
    const h = dot(p, q.axe);
    if (h < q.bas - 1 || h > q.haut) return false;
    return length(add(p, scale(q.axe, -h))) < q.rayon;
  }

  /** État de la fin de Cendre : approche, contact à 12:20–12:21, engloutissement à 15:00. */
  etatFin(t: number): {
    phase: 'approche' | 'contact' | 'engloutie';
    distEtoile: number;
    rEtoile: number;
    profondeur_m: number;
    fraction: number;
  } {
    const tA = this.rails.tCendre();
    const rEtoile = this.rails.rayon('veilleuse', Math.min(t, tA));
    if (t >= tA) {
      return {
        phase: 'engloutie',
        distEtoile: rEtoile * 0.5,
        rEtoile,
        profondeur_m: this.rayon * 2,
        fraction: 1,
      };
    }
    const distEtoile = length(this.rails.position('cendre', t));
    const profondeur_m = Math.max(0, rEtoile + this.rayon - distEtoile);
    return {
      phase: profondeur_m > 0 ? 'contact' : 'approche',
      distEtoile,
      rEtoile,
      profondeur_m,
      fraction: sat(profondeur_m / this.rayon),
    };
  }

  /** Distance signée (m) d'un point local au mur de feu de la Veilleuse (≤ 0 : englouti). */
  distanceMur(pLocal: Vec3, t: number): number {
    if (t >= this.rails.tCendre()) return -Infinity;
    const eLocal = add(
      this.rails.position('veilleuse', t),
      scale(this.rails.position('cendre', t), -1),
    );
    return length(add(pLocal, scale(eLocal, -1))) - this.rails.rayon('veilleuse', t);
  }

  /** Nombre d'aubes passées sur la direction `d` depuis t = 0. */
  aubesPassees(d: Vec3, t: number): number {
    const c0 = this.ciel(0);
    const ct = this.ciel(t);
    const cLat = Math.hypot(d.x, d.z);
    const aube0 = c0.theta + this.demiJour(cLat, c0.sinus);
    const aubet = ct.theta + this.demiJour(cLat, ct.sinus);
    let l = Math.atan2(d.z, d.x) - aube0;
    l -= TOUR * Math.floor(l / TOUR);
    if (l < 1e-6) l += TOUR;
    const avance = aubet - aube0;
    return avance < l ? 0 : 1 + Math.floor((avance - l) / TOUR);
  }
}

/** Longueur (m) de l'ombre du joueur au sol : courte à midi, longue jusqu'à 18 m au soleil rasant. */
export function longueurOmbreJoueur(sinEl: number, sinus: number, hauteur: number): number {
  if (sinEl <= -sinus) return 0;
  return Math.min(18, Math.max(0.7, hauteur / Math.max(0.065, sinEl)));
}

/**
 * La peau au soleil : quelle part du disque de la Veilleuse voit-on d'ici, relief, voûtes et coques
 * compris ? Un rayon par pas de physique, sept points du disque à tour de rôle.
 */
export class PeauAuSoleil {
  private readonly vus = new Uint8Array(7);
  private k = 0;
  /** Part du disque visible, au dernier relevé. */
  part = 0;

  /** Dose ajoutée (ou retirée à l'ombre) pendant `dt` ; 1 : mort. */
  pas(
    dt: number,
    t: number,
    sol: SolCendre,
    solide: (p: Vec3) => number,
    p: Vec3,
    dose: number,
  ): number {
    this.vus[this.k] = voitDisque(sol, solide, p, t, this.k) ? 1 : 0;
    this.k = (this.k + 1) % 7;
    this.part = this.vus.reduce((s, x) => s + x, 0) / 7;
    if (sol.dansPilier(p)) this.part = Math.max(this.part, sol.pilier(t));
    const s = CENDRE.seuil;
    if (this.part <= s) return Math.max(0, dose - dt / CENDRE.apaisement_s);
    return Math.min(1, dose + (dt * sat((this.part - s) / (CENDRE.plein - s))) / CENDRE.mortel_s);
  }

  reinitialiser(): void {
    this.vus.fill(0);
    this.part = 0;
  }
}

/** Le point `k` du disque (0 : le centre, 1 à 6 : près du bord) est-il visible depuis `p` ? */
export function voitDisque(
  sol: SolCendre,
  solide: (p: Vec3) => number,
  p: Vec3,
  t: number,
  k: number,
  bord = 0.8,
): boolean {
  const { theta, sinus } = sol.ciel(t);
  const axe = { x: Math.cos(theta), y: 0, z: Math.sin(theta) };
  let dir = axe;
  if (k > 0) {
    const a = ((k - 1) / 6) * TOUR;
    const u = { x: 0, y: 1, z: 0 };
    const r = Math.asin(Math.min(1, sinus)) * bord;
    const cote = add(scale(u, Math.cos(a)), scale(cross(axe, u), Math.sin(a)));
    dir = add(scale(axe, Math.cos(r)), scale(cote, Math.sin(r)));
  }
  // Sous l'horizon de la boule elle-même : inutile de lancer le rayon.
  const h = dot(p, dir);
  const creux = sol.rayon - CENDRE.creuxMax_m;
  if (h < 0 && dot(p, p) - h * h < creux * creux) return false;
  const dehors = sol.rayon + CENDRE.sommetMax_m;
  let u = 0;
  for (let i = 0; i < 90; i++) {
    const q = add(p, scale(dir, u));
    if (length(q) > dehors && dot(q, dir) > 0) return true;
    const s = solide(q);
    if (s < 0.03) return false;
    u += Math.max(s, 0.12);
  }
  // Rayon rasant qui n'en finit pas : il est dans l'ombre du bord.
  return false;
}
