/**
 * L'anneau d'Ourlet (EVO-11) : un ruban de douze pans, suspendu à Ganse et qui tourne avec elle. Trois
 * pans se décrochent. Sa place, ses trous, son ombre et la chute des lests tiennent dans ce fichier : le
 * dessin, le shader du sol et le jeu lisent les mêmes nombres.
 */
import { OURLET, RAILS } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import { dirLatLon } from '../forme/repereCorps';
import type { Occulteur } from '../ombres';
import type { Rails } from '../rails';

const A = OURLET.anneau;
const DEG = Math.PI / 180;
const TOUR = 2 * Math.PI;
const DEMI_PAN = (A.pan_deg / 2) * DEG;
const PAS_S = 0.02;
const sat = (x: number): number => Math.min(1, Math.max(0, x));
const lisse = (x: number): number => {
  const c = sat(x);
  return c * c * (3 - 2 * c);
};
/** Ramène un angle entre −π et π. */
const court = (a: number): number => a - TOUR * Math.round(a / TOUR);

/** Chute depuis le rayon `r0`, lâchée à la vitesse de l'anneau : rayon et angle parcouru, pas à pas. */
interface Chute {
  duree: number;
  r: Float64Array;
  angle: Float64Array;
  /** Vitesse à l'arrivée (m/s). */
  impact: number;
}

export type IdPuits = 'ou4' | 'ou2' | 'ou6';

export interface PanLache {
  id: IdPuits;
  /** Rang du pan (0 à 11) dans l'anneau. */
  pan: number;
  tLacher: number;
  tImpact: number;
  /** Où le lest perce le sol. */
  dir: Vec3;
  /** Angle du lest dans l'anneau (rad, depuis Ganse), et écart qu'il prend hors du plan en tombant. */
  psi: number;
  ecart: number;
}

/** Ce que le shader du sol reçoit : le soleil (direction, demi-angle), et l'ouverture de chaque trou. */
export interface EtatOmbre {
  soleil: Vec3;
  sinus: number;
  phase: number;
  /** Milieu (rad, depuis Ganse) et demi-largeur (rad) des trois trous. */
  trous: readonly { milieu: number; demi: number }[];
}

export class AnneauOurlet {
  /** Base du plan : azimut 0, azimut 90°, et la normale vers le nord. */
  readonly e1: Vec3;
  readonly e2: Vec3;
  readonly normale: Vec3;
  readonly lachers: readonly PanLache[];
  readonly periode: number;
  private readonly phase0: number;
  private readonly tables = new Map<number, Chute>();
  private readonly mu: number;
  private memo: { t: number; etat: EtatOmbre } | null = null;

  constructor(
    private readonly rails: Rails,
    readonly rayon: number,
  ) {
    const g = RAILS.ganse!;
    if (g.type !== 'lune') throw new Error('Ganse : une lune attendue');
    this.periode = rails.periodeCercle('ourlet', g.aR * rayon);
    this.phase0 = g.phase_deg * DEG;
    this.mu = rails.def('ourlet').mu;
    const i = A.inclinaison_deg * DEG;
    const h = A.axe_deg * DEG;
    this.normale = v3(Math.sin(i) * Math.cos(h), Math.cos(i), Math.sin(i) * Math.sin(h));
    // Même origine des angles que l'orbite de Ganse (`Rails`).
    const noeud = v3(Math.sin(h), 0, -Math.cos(h));
    const monte = cross(noeud, this.normale);
    const u = (phi: number): Vec3 => {
      const a = phi - h + Math.PI / 2;
      return add(scale(noeud, Math.cos(a)), scale(monte, Math.sin(a)));
    };
    this.e1 = u(0);
    this.e2 = u(Math.PI / 2);
    const m = rails.def('ourlet').mecanique.chutes_s;
    const heures = Array.isArray(m) ? m.map(Number) : [390, 720, 1050];
    this.lachers = (['ou4', 'ou2', 'ou6'] as const).map((id, k) => this.lacher(id, heures[k]!));
  }

  private lacher(id: IdPuits, tImpact: number): PanLache {
    const p = PLACES[id];
    const dir = dirLatLon(p.lat, p.lon);
    const c = this.chute(A.lest_m);
    const tLacher = tImpact - c.duree;
    const ecart = Math.asin(dot(dir, this.normale));
    const psi = court(this.azimut(dir) - c.angle.at(-1)! - this.phase(tLacher));
    const pan = Math.round((psi / DEG - A.calage_deg) / A.pan_deg);
    return { id, pan: ((pan % 12) + 12) % 12, tLacher, tImpact, dir, psi, ecart };
  }

  /** Angle de Ganse, et de l'anneau avec elle (rad). */
  phase(t: number): number {
    return this.phase0 + (TOUR * t) / this.periode;
  }

  /** Direction à l'angle `phi` (rad) dans le plan de l'anneau. */
  dir(phi: number): Vec3 {
    return add(scale(this.e1, Math.cos(phi)), scale(this.e2, Math.sin(phi)));
  }

  azimut(d: Vec3): number {
    return Math.atan2(dot(d, this.e2), dot(d, this.e1));
  }

  /** Milieu d'un pan (rad, depuis Ganse). */
  static milieu(pan: number): number {
    return (A.calage_deg + pan * A.pan_deg) * DEG;
  }

  /** Chute libre depuis `r0`, au centimètre près ; gardée en mémoire. */
  chute(r0: number): Chute {
    const cle = Math.round(r0);
    const deja = this.tables.get(cle);
    if (deja) return deja;
    const h = (TOUR / this.periode) * cle * cle;
    const [r, angle] = [[cle], [0]];
    let [x, v, a, t] = [cle, 0, 0, 0];
    const dt = PAS_S / 4;
    for (let k = 1; x > this.rayon; k++) {
      v += (h * h * x ** -3 - this.mu / x) * dt;
      x += v * dt;
      a += (h / (x * x)) * dt;
      t += dt;
      if (k % 4 === 0) {
        r.push(x);
        angle.push(a);
      }
    }
    r.push(this.rayon);
    angle.push(a);
    const c = { duree: t, r: new Float64Array(r), angle: new Float64Array(angle), impact: Math.hypot(v, h / x) }; // prettier-ignore
    this.tables.set(cle, c);
    return c;
  }

  /** Rayon et part de l'angle parcourus `s` secondes après le lâcher depuis `r0`. */
  enChute(r0: number, s: number): { r: number; angle: number } {
    const c = this.chute(r0);
    const x = Math.min(c.r.length - 1.001, Math.max(0, s) / PAS_S);
    const i = Math.floor(x);
    const f = x - i;
    const lire = (q: Float64Array): number => q[i]! + (q[i + 1]! - q[i]!) * f;
    return { r: lire(c.r), angle: lire(c.angle) };
  }

  /** Centre du lest : accroché, en chute, puis au fond de son puits (repère d'Ourlet). */
  lest(l: PanLache, t: number, sol: number, fond: number): Vec3 {
    if (t <= l.tLacher) return scale(this.dir(l.psi + this.phase(t)), A.lest_m);
    if (t >= l.tImpact) {
      // Il traverse l'étoffe sur sa lancée, et s'enfouit dans le fond.
      const bas = fond - OURLET.lest.enfoui_m;
      return scale(l.dir, bas + (sol - bas) * Math.exp(-(t - l.tImpact) * 1.05));
    }
    const q = this.enChute(A.lest_m, t - l.tLacher);
    const phi = l.psi + this.phase(l.tLacher) + q.angle;
    const part = q.angle / this.chute(A.lest_m).angle.at(-1)!;
    // Le câble, en claquant, l'a poussé de côté : ou2 n'est pas tout à fait dans le plan.
    const d = normalize(add(this.dir(phi), scale(this.normale, Math.tan(l.ecart * part))));
    const r = q.r + (sol - this.rayon) * part;
    return scale(d, r);
  }

  /** Le lest de ce pan est-il en l'air ? */
  static tombe(l: PanLache, t: number): boolean {
    return t > l.tLacher && t < l.tImpact;
  }

  /** L'état de l'ombre à l'heure `t` : tout ce que le shader doit savoir. */
  etat(t: number): EtatOmbre {
    if (this.memo?.t === t) return this.memo.etat;
    const vers = sub(this.rails.position('veilleuse', t), this.rails.position('ourlet', t));
    const loin = length(vers);
    const etat: EtatOmbre = {
      soleil: scale(vers, 1 / loin),
      sinus: this.rails.rayon('veilleuse', t) / loin,
      phase: this.phase(t),
      trous: this.lachers.map((l) => ({
        milieu: AnneauOurlet.milieu(l.pan),
        demi: DEMI_PAN * lisse((t - l.tLacher) / A.dechire_s),
      })),
    };
    this.memo = { t, etat };
    return etat;
  }

  /**
   * Part du soleil que l'anneau cache en `p` (repère d'Ourlet), de 0 à 1. Le même calcul est écrit dans
   * `src/rendu/materiaux/ourlet.ts` : toute retouche se fait aux deux endroits.
   */
  ombre(p: Vec3, t: number): number {
    const e = this.etat(t);
    const n = this.normale;
    const den = dot(e.soleil, n);
    const s = -dot(p, n) / den;
    if (!(s > 0) || Math.abs(den) < 1e-4) return 0;
    const q = add(p, scale(e.soleil, s));
    const rho = Math.max(length(q), 1);
    // Demi-disque du soleil vu à cette distance, étiré le long du rayon rasant.
    const flou = e.sinus * s;
    const biais = scale(sub(e.soleil, scale(n, den)), 1 / Math.sqrt(1 - den * den));
    const rase = 1 / (den * den) - 1;
    const long = dot(biais, q) / rho;
    const large = flou * Math.sqrt(1 + rase * long * long);
    const travers = flou * Math.sqrt(1 + rase * (1 - long * long));
    const bord = (x: number, l: number): number => lisse(0.5 + x / (1.8 * l));
    let k = bord(rho - A.dedans_m, large) * bord(A.dehors_m - rho, large);
    if (k <= 0) return 0;
    const psi = this.azimut(q) - e.phase;
    for (const h of e.trous)
      if (h.demi > 0) k *= 1 - bord((h.demi - Math.abs(court(psi - h.milieu))) * rho, travers);
    return k;
  }

  /** L'anneau percé, pour le calcul exact des ombres (`src/monde/ombres.ts`). */
  occulteur(centre: Vec3, t: number): Extract<Occulteur, { type: 'anneau' }> {
    const e = this.etat(t);
    return {
      type: 'anneau',
      centre,
      normale: scale(this.normale, -1),
      rayonInterne: A.dedans_m,
      rayonExterne: A.dehors_m,
      axeZero: this.dir(e.phase),
      trous: e.trous
        .filter((h) => h.demi > 0)
        .map((h) => ({ debut_rad: h.milieu - h.demi, largeur_rad: 2 * h.demi })),
    };
  }
}

/** Les trois puits, dans l'ordre des chutes : les positions d'`universe.json`. */
export const PLACES: Readonly<Record<IdPuits, { lat: number; lon: number }>> = {
  ou4: { lat: 3.6, lon: -76.6 },
  ou2: { lat: -5, lon: 88.2 },
  ou6: { lat: -6.9, lon: -39 },
};
