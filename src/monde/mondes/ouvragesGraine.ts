/**
 * Ce que l'on touche dans la Graine (EVO-14) : le cocon, le voile du Seuil, les trois passerelles, le
 * Métier et son tissu. Une seule liste de pièces pour le dessin (`src/rendu/graine.ts`) et le contact.
 * Axe +y : le Seuil. Tout est une formule de l'heure, sauf deux choses : l'heure où le voile s'est levé, et
 * le fil du joueur.
 */
import { GRAINE } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import type { Evenements } from '../evenements';
import { sdCapsule, smin } from '../forme/sdf';
import type { Forme } from '../forme/formes';
import type { Rails } from '../rails';
import {
  type Corde,
  type Sangle,
  cordesCocon,
  creneauCocon,
  graviteGraine,
  hauteurPeigne,
  lisse,
  sanglesCocon,
  sdSangle,
} from './graine';
import { type Chambres, chambresGraine } from './chambresGraine';
import type { Segment } from './structures';
import { Tissu } from './tissu';

/** Planche de fils tressés : centre, axes (long, vers le centre, travers), demi-tailles. */
export interface Planche {
  c: Vec3;
  x: Vec3;
  y: Vec3;
  z: Vec3;
  demi: Vec3;
}

/** Cercle d'axe +y. */
export interface Cercle {
  rayon_m: number;
  y: number;
  r: number;
}

const { paroi_m: PAROI, voile: V, metier: M, passerelle: P } = GRAINE;
const RAD = Math.PI / 180;
/** Au-delà, plus rien de la Graine, sauf le fil qui s'en va. */
const DEHORS = PAROI + GRAINE.epaisseurOuverte_m + GRAINE.lacheCorde_m + GRAINE.corde_m;
const DEMI_BALCON = 1.5;
const EP_BALCON = 0.15;
const EP_PASSERELLE = 0.12;
/** La trame affleure le bord des sangles (m). */
const FLECHE = 0.025;
/** Où les suspentes du voile et du Métier se rejoignent. */
const NOEUD_Y = 28;
/** Jusqu'où l'on voit le fil d'au-delà (m). */
const FIN_AUDELA = 400;

/** Point du repère du corps, à la distance `r`, `th` depuis le Seuil, azimut `az` (rad). */
export const place = (r: number, th: number, az: number): Vec3 =>
  v3(r * Math.sin(th) * Math.cos(az), r * Math.cos(th), r * Math.sin(th) * Math.sin(az));

export class OuvragesGraine {
  readonly tissu: Tissu;
  readonly passerelles: Planche[] = [];
  /** Ligne de marche de chaque passerelle, de la paroi au balcon. */
  readonly chemins: Vec3[][] = [];
  /** Fils tendus, garde-fils, montants : fixes. */
  readonly fils: Segment[] = [];
  readonly cercles: Cercle[];
  readonly balcon: Sangle;
  readonly lieux: ReadonlyMap<string, Vec3>;
  readonly chambres: Chambres;
  /** Boucles vécues : autant de rosaces éclairées dans la Chambre des témoins. */
  boucles = 0;
  /** Lueur des trois bandes du voile, réglée par ceux qui jouent. */
  readonly bandes = [0, 1, 2].map(() => ({ or: 0, tremble: 0 }));
  /** Heure où les trois accords ont levé le voile, ou null. */
  private leve: number | null = null;
  private readonly arc: { s: number; rho: number; y: number }[] = [];
  private memo: { t: number; sangles: Sangle[]; cordes: Corde[]; voile: Sangle[] } | null = null;
  private readonly groupes: { c: Vec3; r: number; segments: Segment[] }[] = [];

  constructor(
    private readonly rails: Rails,
    ev: Evenements,
  ) {
    this.tissu = new Tissu(rails, ev);
    this.balcon = {
      rho: M.balcon_m + EP_BALCON,
      y: 0,
      ux: 0,
      uy: 1,
      w: DEMI_BALCON,
      e: EP_BALCON,
    };
    this.cercles = [
      { rayon_m: M.rayon_m + 0.6, y: M.demi_m, r: 0.25 },
      { rayon_m: M.rayon_m + 0.6, y: -M.demi_m, r: 0.25 },
      { rayon_m: M.balcon_m - P.garde_m, y: 0.06 - DEMI_BALCON, r: 0.05 },
    ];
    // Coupole du voile : un quart d'ellipse, mesuré pour y faire glisser les anneaux.
    let s = 0;
    for (let i = 0; i <= 200; i++) {
      const a = (i / 200) * (Math.PI / 2);
      const [rho, y] = [V.rayon_m * Math.cos(a), 55.9 - V.haut_m * Math.sin(a)];
      const av = this.arc[i - 1];
      if (av) s += Math.hypot(rho - av.rho, y - av.y);
      this.arc.push({ s, rho, y });
    }
    const arrivees = [0, 1, 2].map((i) => this.passerelle((i * 2 * Math.PI) / 3));
    this.cadre(arrivees[0]!);
    this.lieux = this.poserLieux(arrivees);
    this.chambres = chambresGraine(this.lieux);
    const { fils, motifs, brins } = this.chambres;
    this.regrouper([...this.fils, ...fils, ...motifs.flat(), ...brins.flat()]);
  }

  /** Une boule autour de quelques fils voisins : loin d'elle, on ne les mesure pas. */
  private regrouper(tous: readonly Segment[]): void {
    let segments: Segment[] = [];
    const fermer = (): void => {
      if (!segments.length) return;
      const pts = segments.flatMap((g) => [g.a, g.b]);
      const c = scale(pts.reduce(add, v3()), 1 / pts.length);
      this.groupes.push({ c, r: Math.max(...pts.map((q) => length(sub(q, c)))) + 0.7, segments });
      segments = [];
    };
    for (const g of tous) {
      const premier = segments[0];
      if (premier && (segments.length > 7 || length(sub(g.b, premier.a)) > 4)) fermer();
      segments.push(g);
    }
    fermer();
  }

  /**
   * Spirale qui monte de la paroi au balcon : pente régulière, puis un sommet arrondi, sans quoi l'on
   * s'envolerait en y arrivant en courant (la pesanteur n'y est que de 0,8 m/s²). Rend l'azimut d'arrivée.
   */
  private passerelle(az0: number): number {
    const th0 = P.depart_deg * RAD;
    const th1 = Math.PI / 2 - (DEMI_BALCON - 0.15) / M.balcon_m;
    const pente = P.pente_deg * RAD;
    const h = PAROI + 0.2 - M.balcon_m;
    // Depuis le balcon, à la distance `s` le long de la passerelle : pente, puis hauteur rendue.
    const arrondi = P.sommet_m * pente;
    const creux = P.sommet_m * (1 - Math.cos(pente));
    const L = arrondi + (h - creux) / Math.sin(pente);
    const alpha = (s: number): number => Math.min(pente, s / P.sommet_m);
    const rayon = (s: number): number =>
      M.balcon_m +
      (s < arrondi
        ? P.sommet_m * (1 - Math.cos(alpha(s)))
        : creux + (s - arrondi) * Math.sin(pente));
    // Angle parcouru autour du centre, du balcon à la paroi.
    const fin = 720;
    const tour = [0];
    for (let i = 0; i < fin; i++) {
      const s = ((i + 0.5) * L) / fin;
      tour.push(tour[i]! + ((L / fin) * Math.cos(alpha(s))) / rayon(s));
    }
    // Cap constant : juste ce qu'il faut pour arriver au bord du balcon.
    const cb = (th1 - th0) / tour[fin]!;
    const tb = Math.sqrt(1 - cb * cb) / cb;
    const lt = (x: number): number => Math.log(Math.tan(x / 2));
    const az = (th: number): number => az0 + tb * (lt(th) - lt(th0));
    const n = 40;
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const k = ((n - i) * fin) / n;
      const th = th1 - tour[k]! * cb;
      return place(rayon((k * L) / fin), th, az(th));
    });
    this.chemins.push(pts);
    const bords: Vec3[][] = [[], []];
    for (let i = 0; i < n; i++) {
      const [a, b] = [pts[i]!, pts[i + 1]!];
      const x = normalize(sub(b, a));
      const milieu = scale(add(a, b), 0.5);
      const haut = scale(normalize(milieu), -1);
      const z = normalize(cross(x, haut));
      const y = cross(z, x);
      this.passerelles.push({
        c: sub(milieu, scale(y, EP_PASSERELLE)),
        x,
        y,
        z,
        demi: v3(length(sub(b, a)) / 2 + 0.06, EP_PASSERELLE, P.large_m),
      });
      if (i > 2 && i < n - 2 && i % 3 === 0)
        [-1, 1].forEach((c, k) => {
          const pied = add(milieu, scale(z, c * (P.large_m - 0.05)));
          const main = add(pied, scale(y, P.garde_m));
          this.fils.push({ a: pied, b: main, ra: 0.04, rb: 0.04, matiere: 'fil' });
          bords[k]!.push(main);
        });
    }
    for (const b of bords)
      for (let i = 1; i < b.length; i++)
        this.fils.push({ a: b[i - 1]!, b: b[i]!, ra: 0.05, rb: 0.05, matiere: 'fil' });
    return az(th1);
  }

  /** Montants, haubans et suspentes du Métier, à l'écart des arrivées. */
  private cadre(arrivee: number): void {
    const fil = (a: Vec3, b: Vec3, r: number): void => {
      this.fils.push({ a, b, ra: r, rb: r, matiere: 'fil' });
    };
    const R = M.rayon_m + 0.6;
    const pt = (rho: number, y: number, a: number): Vec3 => v3(rho * Math.cos(a), y, rho * Math.sin(a)); // prettier-ignore
    for (let i = 0; i < 12; i++) {
      const a = arrivee + ((i + 0.5) / 12) * 2 * Math.PI;
      fil(pt(R, -M.demi_m, a), pt(R, M.demi_m, a), 0.08);
    }
    for (let i = 0; i < 3; i++) {
      const a = arrivee + Math.PI / 3 + (i * 2 * Math.PI) / 3;
      for (const c of [-1, 1]) {
        fil(pt(R, c * M.demi_m, a), pt(M.balcon_m + 0.2, c * (DEMI_BALCON - 0.1), a), 0.12);
        fil(pt(R, c * M.demi_m, a), v3(0, c * NOEUD_Y, 0), 0.12);
      }
    }
    // Le voile du Seuil pend au Métier ; de l'autre côté, un fil s'en va vers une autre Graine.
    fil(v3(0, NOEUD_Y, 0), v3(0, 55.9 - V.haut_m, 0), 0.12);
    fil(v3(0, -NOEUD_Y, 0), v3(0, -FIN_AUDELA, 0), 0.12);
  }

  private poserLieux(arrivees: number[]): ReadonlyMap<string, Vec3> {
    const [a, b, c] = arrivees as [number, number, number];
    return new Map([
      // Derrière le voile, hors de portée de main tant qu'il est baissé.
      ['gr1', place(PAROI, 21 / PAROI, 0.6)],
      // Au bord : le nœud, posé à 1,4 m de là, tombe au milieu du balcon.
      ['gr2', place(M.balcon_m, Math.PI / 2 + 1.2 / M.balcon_m, a + 0.3)],
      ['gr3', place(PAROI, 100 * RAD, b)],
      ['gr4', place(PAROI, 172 * RAD, c)],
      ['gr5', place(PAROI, 60 * RAD, a + 0.9)],
      ['gr6', place(PAROI, 122 * RAD, a)],
    ]);
  }

  // ---------------------------------------------------------------- Voile du Seuil

  /** Les trois accords sont joués : le voile se lève. */
  leverVoile(t: number): void {
    this.leve ??= t;
    this.memo = null;
  }

  /** Nouvelle boucle : le voile retombe, le fil du joueur s'efface. */
  reinitialiser(): void {
    this.leve = null;
    this.memo = null;
    for (const b of this.bandes) b.or = b.tremble = 0;
    this.tissu.effacer();
  }

  get voileLeve(): boolean {
    return this.leve !== null;
  }

  /** La Graine n'écoute qu'ouverte. */
  ecoute(p: Vec3, t: number): boolean {
    const [o, f] = creneauCocon(this.rails);
    return t > o && t < f && length(sub(p, v3(0, PAROI, 0))) < GRAINE.ouie_m;
  }

  private surArc(s: number): { rho: number; y: number; ux: number; uy: number } {
    const a = this.arc;
    let [i, j] = [0, a.length - 1];
    while (j - i > 1) {
      const m = (i + j) >> 1;
      if (a[m]!.s <= s) i = m;
      else j = m;
    }
    const [p, q] = [a[i]!, a[j]!];
    const L = q.s - p.s;
    const k = (s - p.s) / L;
    const [ux, uy] = [(q.rho - p.rho) / L, (q.y - p.y) / L];
    return { rho: p.rho + (q.rho - p.rho) * k, y: p.y + (q.y - p.y) * k, ux, uy };
  }

  /** Anneaux du voile, du bas vers le haut : le premier pousse les autres, aucun jour entre eux. */
  private anneauxVoile(t: number): Sangle[] {
    const n = V.anneaux;
    const L = this.arc[this.arc.length - 1]!.s;
    const u = this.leve === null ? 0 : Math.max(0, t - this.leve) / V.leve_s;
    return Array.from({ length: n }, (_, i) => {
      const k = lisse((u - (0.5 * i) / n) / 0.5);
      const s = ((i + 0.5) * L) / n + V.leve_m * k * (1 - (i + 0.5) / n);
      const w = (L - V.leve_m * k) / n / 2 + 0.03;
      return { ...this.surArc(s), w, e: V.epaisseur_m / 2 };
    });
  }

  // ---------------------------------------------------------------- Pièces et contact

  /** Pièces mobiles à l'heure `t` : le même calcul pour l'œil et pour la main. */
  pieces(t: number): { sangles: Sangle[]; cordes: Corde[]; voile: Sangle[] } {
    if (this.memo?.t !== t)
      this.memo = {
        t,
        sangles: sanglesCocon(this.rails, t),
        cordes: cordesCocon(this.rails, t),
        voile: this.anneauxVoile(t),
      };
    return this.memo!;
  }

  /** Un grand geste est en cours : le cocon s'ouvre ou se ferme, ou le voile se lève. */
  geste(t: number): boolean {
    const [o, f] = creneauCocon(this.rails);
    const { detente_s, serrage_s } = GRAINE;
    const cocon = (t > o && t < o + detente_s) || (t > f - serrage_s && t < f + 0.5);
    return cocon || (this.leve !== null && t < this.leve + V.leve_s + 0.5);
  }

  /** Ce que montre l'anneau `k` du voile : la part d'or des accords, et l'écho qui tremble. */
  lueurVoile(k: number): { or: number; tremble: number } {
    // Trois bandes, du bas vers le haut : une par accord.
    const bande = Math.min(2, Math.floor((k * 3) / V.anneaux));
    return this.bandes[bande]!;
  }

  peigne(t: number): Cercle {
    return { rayon_m: M.rayon_m + 0.55, y: hauteurPeigne(t, this.rails.duree), r: 0.2 };
  }

  gravite(p: Vec3, mu: number): Vec3 {
    return graviteGraine(p, mu);
  }

  sdf(p: Vec3, t: number): number {
    const r = length(p);
    const rho = Math.sqrt(p.x * p.x + p.z * p.z);
    let s = Infinity;
    if (r > DEHORS + 1.5) {
      // Dehors, de loin : la boule, et le fil qui s'en va.
      s = r - DEHORS;
      if (p.y < 0) s = Math.min(s, Math.hypot(rho, Math.max(0, -FIN_AUDELA - p.y)) - 0.12);
      return s;
    }
    const x = this.pieces(t);
    if (r < PAROI - 7) s = PAROI - r;
    else {
      // Quelques sangles voisines suffisent : elles restent dans l'ordre.
      const n = x.sangles.length;
      const th = Math.acos(Math.max(-1, Math.min(1, p.y / r)));
      const i = Math.max(0, Math.min(n - 1, Math.round((th / Math.PI) * n - 0.5)));
      for (let j = Math.max(0, i - 4); j <= Math.min(n - 1, i + 3); j++)
        s = Math.min(s, sdSangle(rho, p.y, x.sangles[j]!));
      // La trame tendue en travers des fentes : on y marche sans buter. Rien au-dessus du Seuil.
      const bord = Math.atan2(x.sangles[0]!.rho, x.sangles[0]!.y);
      // Une sangle est plate : à ses bords, elle est de `FLECHE` plus loin du centre qu'en son milieu.
      const { e } = x.sangles[i]!;
      const trame = Math.abs(r - PAROI - FLECHE - e) - e;
      const hors = th < bord ? r * Math.sin(bord - th) : 0;
      s = Math.min(s, hors > 0 ? Math.sqrt(Math.max(trame, 0) ** 2 + hors * hors) : trame);
      if (r > PAROI)
        for (const c of x.cordes) {
          const h = dot(p, c.n);
          const q = Math.sqrt(Math.max(0, r * r - h * h)) - c.rayon_m;
          const c1 = Math.sqrt(q * q + h * h) - GRAINE.corde_m;
          // Un bourrelet au pied de la corde : on l'enjambe, on ne s'y coince pas.
          if (c1 < 1.5) s = smin(s, c1, GRAINE.bourrelet_m);
        }
    }
    const pres = Math.hypot(Math.max(0, rho - V.rayon_m), Math.max(0, 47 - p.y)) - 1;
    if (pres > 2) s = Math.min(s, pres);
    else for (const g of x.voile) s = Math.min(s, sdSangle(rho, p.y, g));
    s = Math.min(s, sdSangle(rho, p.y, this.balcon));
    for (const c of this.cercles) s = Math.min(s, sdCercle(rho, p.y, c));
    s = Math.min(s, sdCercle(rho, p.y, this.peigne(t)));
    // Boule englobante d'abord : une pièce trop loin ne change rien.
    const loin = (c: Vec3, rayon: number): boolean => {
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const dz = p.z - c.z;
      const m = s + rayon;
      return m <= 0 || dx * dx + dy * dy + dz * dz >= m * m;
    };
    for (const b of this.passerelles)
      if (!loin(b.c, b.demi.x + P.large_m)) s = Math.min(s, sdPlanche(sub(p, b.c), b));
    for (const g of this.groupes)
      if (!loin(g.c, g.r))
        for (const f of g.segments) s = Math.min(s, sdCapsule(p, f.a, f.b, f.ra));
    return Math.min(s, this.tissu.sdf(p, t));
  }
}

const sdCercle = (rho: number, y: number, c: Cercle): number =>
  Math.sqrt((rho - c.rayon_m) ** 2 + (y - c.y) ** 2) - c.r;

function sdPlanche(d: Vec3, b: Planche): number {
  const x = Math.abs(dot(d, b.x)) - b.demi.x;
  const y = Math.abs(dot(d, b.y)) - b.demi.y;
  const z = Math.abs(dot(d, b.z)) - b.demi.z;
  const a = Math.max(x, 0);
  const c = Math.max(y, 0);
  const e = Math.max(z, 0);
  return Math.sqrt(a * a + c * c + e * e) + Math.min(Math.max(x, y, z), 0);
}

/** Donne à la Graine son cocon et ce qu'il contient. */
export function habillerGraine(v: Forme, rails: Rails, ev: Evenements): void {
  const o = new OuvragesGraine(rails, ev);
  v.graine = o;
  v.sdf = (p, t) => o.sdf(p, t);
  v.graviteLocale = (p, _t, mu) => o.gravite(p, mu);
  v.ancres = o.lieux;
  // Ce que l'on pose sur la paroi s'y pose cocon ouvert : la paroi, elle, ne bouge pas.
  const [ouvre, ferme] = creneauCocon(rails);
  v.sec = Object.create(v) as Forme;
  Object.defineProperty(v.sec, 'sdf', { value: (p: Vec3) => o.sdf(p, (ouvre + ferme) / 2) });
  // Rien de posé au hasard sous le voile, dans les lieux, ni au départ des passerelles.
  const lieux = [...o.lieux.values()];
  v.exclureVegetation = (p) =>
    p.y > 40 ||
    lieux.some((l) => length(sub(p, l)) < 9) ||
    o.passerelles.some((b) => length(sub(p, b.c)) < 4);
}
