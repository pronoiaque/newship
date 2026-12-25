import { CREUSEMENTS } from '../../config/valeurs';
import { type Vec3, dot, length, normalize, scale } from '../../physics/vec3';
import { RepereCombe } from '../village/repere';
import { lisserPolyligne } from '../village/combe';
import { Bruit, hachage } from './bruit';
import { sdEllipsoide, smin } from './sdf';

/**
 * Creusements et ajouts d'une écorce (EVO-06 S5) : sommets, corniches, canyons, puits, tunnels et
 * grottes, en coordonnées locales (x, z : mètres au sol autour du centre de la zone ; y : altitude
 * au-dessus du rayon nominal).
 *
 * Deux familles :
 * - **sans surplomb** (sommet, levée, tranchée) : elles changent la hauteur du sol. Les tuiles les
 *   maillent comme le reste du relief. Leur champ est écrit à part, avec la bonne pente, pour que
 *   la distance reste sûre sur des parois à 70° ;
 * - **cavités** (tubes, salles, puits) : elles creusent sous le sol sans changer sa hauteur. Les
 *   tuiles sont découpées à leurs bouches, et un maillage propre (`mailleCavite`) les habille.
 */

const sat = (x: number): number => Math.min(1, Math.max(0, x));
const lisse = (x: number): number => {
  const c = sat(x);
  return c * c * (3 - 2 * c);
};

export type P2 = readonly [number, number];
/** Point local (x, altitude du sol, z). */
export type P3 = readonly [number, number, number];

/** Montagne ou butte : cône à arêtes, irrégulier, qui s'enfonce sous le relief à son pied. */
export interface Sommet {
  type: 'sommet';
  nom: string;
  centre: Vec3;
  /** Rayon du pied et élévation au-dessus du pied (m). */
  rayon: number;
  hauteur: number;
  /** Exposant du profil : 1 = cône, au-delà = flancs creusés. */
  exposant: number;
  /** Irrégularité du contour (0..0,4) et relief de détail (m). */
  aretes: number;
  detail: number;
}

/** Passage à ciel ouvert : canyon, corniche (avec sa levée) ou rampe d'accès d'un tunnel. */
export interface Tranchee {
  type: 'tranchee';
  nom: string;
  genre: 'canyon' | 'corniche' | 'rampe' | 'falaise';
  centre: Vec3;
  /** Axe : points locaux (x, altitude du fond, z). */
  axe: P3[];
  /** Demi-largeur du fond (m), pente des parois (hauteur / largeur). */
  demiLargeur: number;
  pente: number;
  /** Irrégularité des parois (m). */
  relief: number;
  /** Remblai sous le fond, là où le terrain est plus bas : pente du talus (0 : aucun). */
  remblai: number;
}

export type Vide =
  | { forme: 'tube'; a: P3; b: P3; ra: number; rb: number }
  | { forme: 'salle'; c: P3; r: P3 }
  | { forme: 'puits'; x: number; z: number; bas: number; haut: number; r: number };

/** Grotte : union adoucie de tubes, de salles et de puits, à fond plat, moins ses piliers. */
export interface Cavite {
  type: 'cavite';
  nom: string;
  centre: Vec3;
  vides: Vide[];
  piliers: { x: number; z: number; r: number }[];
}

export type Creusement = Sommet | Tranchee | Cavite;

/** Lieu du contenu rattaché à un creusement (point au sol, repère du corps). */
export interface SiteCreuse {
  lieu: string;
  p: Vec3;
}

export interface PlanCreusements {
  elements: Creusement[];
  sites: SiteCreuse[];
  /** Repères nommés pour les itinéraires (points au sol, repère du corps). */
  etapes: Record<string, Vec3>;
  /** Couleurs sombre et claire des strates (par défaut : l'argile d'Osier). */
  strates?: [readonly number[], readonly number[]];
}

abstract class Zone {
  readonly repere: RepereCombe;
  protected cosMax = 1;
  /** Demi-angle de la zone (rad). */
  angle = 0;

  constructor(
    readonly nom: string,
    centre: Vec3,
    protected readonly R: number,
  ) {
    this.repere = new RepereCombe(centre, R);
  }

  protected etendre(m: number): void {
    this.angle = Math.min(Math.PI, m / this.R);
    this.cosMax = Math.cos(this.angle);
  }

  contient(d: Vec3): boolean {
    return dot(d, this.repere.n) >= this.cosMax;
  }
}

class ZoneSommet extends Zone {
  private readonly bruit: Bruit;
  private readonly invK: number;
  readonly pied: number;

  constructor(
    readonly def: Sommet,
    R: number,
    base: (d: Vec3) => number,
  ) {
    super(def.nom, def.centre, R);
    this.bruit = new Bruit(hachage(def.nom));
    this.pied = base(this.repere.n) - 3;
    this.etendre(def.rayon * (1 + def.aretes) + 60);
    this.invK = CREUSEMENTS.facteurSommet;
  }

  /** Altitude du sommet au point local, sans le détail si `lisseSeul`. */
  altitude(x: number, z: number, lisseSeul = false): number {
    const f = this.def;
    const s = Math.hypot(x, z);
    const n =
      this.bruit.n3(x / 52, 3.1, z / 52) +
      0.45 * this.bruit.n3(x / 23, 9.7, z / 23) * lisse(s / 40);
    // Le contour ondule, sauf près de la cime (petit replat de 8 m).
    const sm = (Math.sqrt(s * s + 64) - 8) * (1 + f.aretes * n * lisse(s / 30));
    const t = sm / f.rayon;
    let h = this.pied;
    h += t < 1 ? f.hauteur * (1 - t) ** f.exposant : -0.6 * (sm - f.rayon);
    if (!lisseSeul && f.detail > 0) {
      const w = lisse((s - 5) / 12) * lisse((1.1 - t) / 0.3);
      if (w > 0) h += (this.bruit.cretes(x / 30, 1.3, z / 30, 3) - 0.45) * f.detail * w;
    }
    return h;
  }

  hauteur(d: Vec3): number {
    const l = this.repere.local(d);
    return this.altitude(l.x, l.z);
  }

  /**
   * Loin du sol, facteur constant (sûr pour toutes les pentes). Près du sol, facteur de la pente
   * locale : sinon le scaphandre flotterait de 25 cm sur les replats.
   */
  sdf(y: number, d: Vec3): number {
    const { x, z } = this.repere.local(d);
    const dy = y - this.altitude(x, z);
    const w = lisse((3 - Math.abs(dy)) / 2);
    if (w <= 0) return dy * this.invK;
    const e = 0.7;
    const gx = (this.altitude(x + e, z) - this.altitude(x - e, z)) / (2 * e);
    const gz = (this.altitude(x, z + e) - this.altitude(x, z - e)) / (2 * e);
    const k = Math.max(this.invK, 1 / Math.hypot(1.06, 1.2 * Math.hypot(gx, gz)));
    return dy * (this.invK + (k - this.invK) * w);
  }
}

interface Segment {
  ax: number;
  az: number;
  dx: number;
  dz: number;
  L2: number;
  ya: number;
  dy: number;
}

class ZoneTranchee extends Zone {
  private readonly segs: Segment[] = [];
  private readonly bruit: Bruit;
  /** Au-dessus de cette altitude, la tranchée n'existe plus (le terrain est plus bas partout). */
  private readonly plafond: number;
  /** Champs des parois, du fond et du talus, ramenés chacun à une pente de 1 au plus. */
  private readonly normeP: number;
  private readonly normeF: number;
  private readonly normeR: number;
  /** Au-delà de cette distance à l'axe (au carré), un segment n'a plus d'effet. */
  private readonly portee2: number;

  constructor(
    readonly def: Tranchee,
    R: number,
    terrain: (d: Vec3) => number,
  ) {
    super(def.nom, def.centre, R);
    this.bruit = new Bruit(hachage(def.nom));
    let smax = 0;
    let fond = Infinity;
    let penteFond = 0;
    for (let i = 0; i + 1 < def.axe.length; i++) {
      const a = def.axe[i]!;
      const b = def.axe[i + 1]!;
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const L2 = Math.max(dx * dx + dz * dz, 1e-6);
      penteFond = Math.max(penteFond, Math.abs(b[1] - a[1]) / Math.sqrt(L2));
      this.segs.push({ ax: a[0], az: a[2], dx, dz, L2, ya: a[1], dy: b[1] - a[1] });
    }
    for (const p of def.axe) {
      smax = Math.max(smax, Math.hypot(p[0], p[2]));
      fond = Math.min(fond, p[1]);
    }
    // Terrain le plus haut dans l'emprise : au-dessus, plus rien à creuser.
    let haut = -Infinity;
    for (const p of def.axe)
      for (let k = 0; k < 9; k++) {
        const r = k === 0 ? 0 : def.demiLargeur + (k > 4 ? 14 : 5);
        const a = (k * Math.PI) / 2;
        haut = Math.max(
          haut,
          p[1],
          terrain(this.repere.dir(p[0] + Math.cos(a) * r, p[2] + Math.sin(a) * r)),
        );
      }
    this.plafond = haut + 4;
    const irregulier = 1 + def.relief * CREUSEMENTS.frequenceParoi * 1.8;
    const metrique = Math.max(1, R / (R + fond));
    this.normeF = 1 / (Math.hypot(1, penteFond) * metrique);
    this.normeP = 1 / (Math.hypot(1, def.pente * irregulier + penteFond) * metrique);
    this.normeR = 1 / (Math.hypot(1, Math.max(def.remblai, 0.01) + penteFond) * metrique);
    const talus = def.remblai > 0 ? CREUSEMENTS.talusMax_m : 0;
    const portee =
      def.demiLargeur + def.relief + Math.max((this.plafond - fond) / def.pente, talus) + 8;
    this.portee2 = portee * portee;
    this.etendre(smax + portee + 2);
  }

  private irregularite(x: number, z: number): number {
    if (this.def.relief <= 0) return 0;
    const f = CREUSEMENTS.frequenceParoi;
    return this.def.relief * this.bruit.n3(x * f, 0.7, z * f);
  }

  /**
   * Passages de l'axe près du point : distance horizontale et altitude du fond, rangées dans des
   * tampons (appelé pour chaque sommet de tuile et chaque lecture du champ). On ne garde que les
   * **minimums locaux** de la distance le long de l'axe : un seul le plus souvent (le fond suit
   * l'axe sans marche), plusieurs quand l'axe repasse à côté de lui-même (corniche en spirale).
   */
  private readonly ds: number[] = [];
  private readonly ys: number[] = [];
  private proches(x: number, z: number): number {
    let n = 0;
    let avant = Infinity;
    let montait = false;
    for (const s of this.segs) {
      const px = x - s.ax;
      const pz = z - s.az;
      const t = sat((px * s.dx + pz * s.dz) / s.L2);
      const ex = px - s.dx * t;
      const ez = pz - s.dz * t;
      const d2 = ex * ex + ez * ez;
      // La distance remonte : le segment précédent était un minimum local (déjà rangé en n).
      if (d2 > avant && !montait && avant <= this.portee2) n++;
      montait = d2 > avant;
      if (!montait) {
        this.ds[n] = Math.sqrt(d2);
        this.ys[n] = s.ya + s.dy * t;
      }
      avant = d2;
    }
    if (!montait && avant <= this.portee2) n++;
    return n;
  }

  /** Altitude du sol une fois la tranchée (et son remblai) faite, sur un terrain `h`. */
  hauteur(d: Vec3, h: number): number {
    const { x, z } = this.repere.local(d);
    const n = this.proches(x, z);
    if (!n) return h;
    const g = this.def;
    const irr = this.irregularite(x, z);
    let coupe = Infinity;
    let rempli = -Infinity;
    for (let i = 0; i < n; i++) {
      const q = this.ds[i]!;
      const y = this.ys[i]!;
      coupe = Math.min(coupe, y + Math.max(0, q + irr - g.demiLargeur) * g.pente);
      if (g.remblai > 0 && q < g.demiLargeur + CREUSEMENTS.talusMax_m)
        rempli = Math.max(rempli, this.ys[i]! - Math.max(0, q - g.demiLargeur) * g.remblai);
    }
    if (coupe >= this.plafond) coupe = Infinity;
    return Math.min(Math.max(h, rempli), coupe);
  }

  /** Champ du terrain `s` (négatif dans la roche) une fois remblayé puis creusé. */
  sdf(s: number, y: number, d: Vec3): number {
    const { x, z } = this.repere.local(d);
    const n = this.proches(x, z);
    if (!n) return s;
    const g = this.def;
    const irr = this.irregularite(x, z);
    let vide = Infinity;
    let plein = Infinity;
    for (let i = 0; i < n; i++) {
      const q = this.ds[i]!;
      const dy = y - this.ys[i]!;
      vide = Math.min(
        vide,
        Math.max(((q + irr - g.demiLargeur) * g.pente - dy) * this.normeP, -dy * this.normeF),
      );
      if (g.remblai > 0 && q < g.demiLargeur + CREUSEMENTS.talusMax_m) {
        const dr = y - this.ys[i]!;
        plein = Math.min(
          plein,
          Math.max(((q - g.demiLargeur) * g.remblai + dr) * this.normeR, dr * this.normeF),
        );
      }
    }
    vide = Math.max(vide, y - this.plafond);
    return Math.max(Math.min(s, plein), -vide);
  }

  /** Distance horizontale au bord du fond (m, négative sur le passage ; Infinity loin de lui). */
  auBord(d: Vec3): number {
    const { x, z } = this.repere.local(d);
    const n = this.proches(x, z);
    let m = Infinity;
    for (let i = 0; i < n; i++) m = Math.min(m, this.ds[i]!);
    return m - this.def.demiLargeur;
  }
}

/** Part du rayon d'un tube au-dessus du sol : l'axe passe à 0,5 r du fond plat. */
const AXE_TUBE = 0.5;

export class ZoneCavite extends Zone {
  private readonly bruit: Bruit;
  /** Altitudes extrêmes et rayon au sol (boîte à mailler). */
  readonly bas: number;
  readonly haut: number;
  readonly emprise: { x0: number; x1: number; z0: number; z1: number };
  /** Côté d'une cellule du maillage (m) : plus grand pour une vaste salle. */
  cellule: number = CREUSEMENTS.cellule_m;

  constructor(
    readonly def: Cavite,
    R: number,
  ) {
    super(def.nom, def.centre, R);
    this.bruit = new Bruit(hachage(def.nom));
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity,
      bas = Infinity,
      haut = -Infinity;
    const m = (x: number, z: number, r: number, b: number, h: number): void => {
      x0 = Math.min(x0, x - r);
      x1 = Math.max(x1, x + r);
      z0 = Math.min(z0, z - r);
      z1 = Math.max(z1, z + r);
      bas = Math.min(bas, b);
      haut = Math.max(haut, h);
    };
    for (const v of def.vides) {
      if (v.forme === 'tube') {
        m(v.a[0], v.a[2], v.ra, v.a[1], v.a[1] + 2 * v.ra);
        m(v.b[0], v.b[2], v.rb, v.b[1], v.b[1] + 2 * v.rb);
      } else if (v.forme === 'salle')
        m(v.c[0], v.c[2], Math.max(v.r[0], v.r[2]), v.c[1], v.c[1] + v.r[1] * 1.4);
      else m(v.x, v.z, v.r, v.bas, v.haut);
    }
    this.bas = bas;
    this.haut = haut;
    this.emprise = { x0, x1, z0, z1 };
    this.etendre(
      Math.max(Math.hypot(x0, z0), Math.hypot(x0, z1), Math.hypot(x1, z0), Math.hypot(x1, z1)) + 10,
    );
  }

  /** Distance signée au vide (négative dans l'air de la grotte), en coordonnées locales. */
  vide(x: number, y: number, z: number): number {
    const B = this.bruit;
    const f = CREUSEMENTS.frequenceRoche;
    const roche = CREUSEMENTS.reliefRoche_m * B.n3(x * f, y * f, z * f);
    const sol = 0.06 * B.n3(x * 0.6, 5.5, z * 0.6);
    let s = Infinity;
    for (const v of this.def.vides) {
      let e: number;
      if (v.forme === 'tube') {
        const dx = v.b[0] - v.a[0];
        const dz = v.b[2] - v.a[2];
        const ya = v.a[1] + v.ra * AXE_TUBE;
        const dy = v.b[1] + v.rb * AXE_TUBE - ya;
        const px = x - v.a[0];
        const py = y - ya;
        const pz = z - v.a[2];
        const t = sat((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
        const r = v.ra + (v.rb - v.ra) * t;
        const cap = Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - r + roche;
        // Fond plat : plan incliné de a vers b, prolongé vers le haut, à plat vers le bas.
        const L2 = dx * dx + dz * dz;
        const tl = L2 > 1e-6 ? (px * dx + pz * dz) / L2 : 0;
        const th = sat(tl);
        const mb = L2 > 1e-6 ? r / Math.sqrt(L2) : 0;
        const pdy = v.b[1] - v.a[1];
        const debord = Math.max(0, pdy * Math.max(-mb, Math.min(mb, tl - th)));
        const yf = v.a[1] + pdy * th + debord + sol;
        const pf = L2 > 1e-6 ? (v.b[1] - v.a[1]) / Math.sqrt(L2) : 0;
        e = Math.max(cap, (yf - y) / Math.hypot(1, pf));
      } else if (v.forme === 'salle') {
        const q = { x: x - v.c[0], y: y - v.c[1] - 0.3 * v.r[1], z: z - v.c[2] };
        e = Math.max(
          sdEllipsoide(q, { x: v.r[0], y: v.r[1], z: v.r[2] }) + roche * 1.5,
          v.c[1] + sol - y,
        );
      } else {
        const dh = Math.hypot(x - v.x, z - v.z) - v.r + roche * 0.7;
        e = Math.max(dh, v.bas + sol - y, y - v.haut);
      }
      s = s === Infinity ? e : smin(s, e, CREUSEMENTS.raccord_m);
    }
    for (const p of this.def.piliers) {
      // Pilier de roche : plus large au sol et au plafond.
      const milieu = (this.bas + this.haut) / 2;
      const r = p.r + 0.05 * Math.min(6, Math.abs(y - milieu));
      s = Math.max(s, r - Math.hypot(x - p.x, z - p.z) - roche);
    }
    return s * CREUSEMENTS.facteurCavite;
  }

  videEn(y: number, d: Vec3): number {
    const l = this.repere.local(d);
    return this.vide(l.x, y, l.z);
  }
}

export class Creusements {
  readonly sommets: ZoneSommet[] = [];
  readonly tranchees: ZoneTranchee[] = [];
  readonly cavites: ZoneCavite[] = [];
  readonly sites = new Map<string, Vec3>();
  readonly etapes: Record<string, Vec3>;
  /** Plus haute altitude créée (m au-dessus du rayon nominal). */
  readonly altitudeMax: number;
  private readonly strates: [readonly number[], readonly number[]];

  constructor(
    readonly R: number,
    /** Hauteur du relief avant les creusements. */
    private readonly base: (d: Vec3) => number,
    planifier: (c: ContexteCreusements) => PlanCreusements,
  ) {
    const ctx = new ContexteCreusements(R, base, this);
    const plan = planifier(ctx);
    for (const e of plan.elements) this.ajouter(e);
    for (const s of plan.sites) this.sites.set(s.lieu, s.p);
    this.etapes = plan.etapes;
    this.strates = plan.strates ?? [
      [0.42, 0.27, 0.19],
      [0.72, 0.54, 0.4],
    ];
    this.altitudeMax = Math.max(0, ...this.sommets.map((s) => s.pied + s.def.hauteur + 4));
  }

  /** Ajoute un élément (utilisé aussi par le contexte, dans l'ordre du plan). */
  ajouter(e: Creusement): void {
    const deja = [...this.sommets, ...this.tranchees, ...this.cavites].some((z) => z.nom === e.nom);
    if (deja) return;
    if (e.type === 'sommet') this.sommets.push(new ZoneSommet(e, this.R, this.base));
    else if (e.type === 'tranchee')
      this.tranchees.push(new ZoneTranchee(e, this.R, (d) => this.hauteur(d, this.base(d))));
    else this.cavites.push(new ZoneCavite(e, this.R));
  }

  /** Hauteur du sol (à ciel ouvert) une fois les creusements faits, sur un relief `h`. */
  hauteur(d: Vec3, h: number): number {
    let out = h;
    for (const s of this.sommets) if (s.contient(d)) out = Math.max(out, s.hauteur(d));
    for (const t of this.tranchees) if (t.contient(d)) out = t.hauteur(d, out);
    return out;
  }

  /** Champ complet : `s` est le champ du relief d'avant, `y` l'altitude du point. */
  sdf(s: number, y: number, d: Vec3): number {
    let out = s;
    for (const z of this.sommets) if (z.contient(d)) out = Math.min(out, z.sdf(y, d));
    for (const z of this.tranchees) if (z.contient(d)) out = z.sdf(out, y, d);
    for (const z of this.cavites)
      if (z.contient(d) && y < z.haut + 10 && y > z.bas - 10) out = Math.max(out, -z.videEn(y, d));
    return out;
  }

  /** Distance signée au vide des grottes (Infinity loin d'elles) : découpe des tuiles. */
  percee(p: Vec3): number {
    const r = length(p);
    const d = scale(p, 1 / r);
    const y = r - this.R;
    let s = Infinity;
    for (const z of this.cavites)
      if (z.contient(d) && y < z.haut + 10 && y > z.bas - 10) s = Math.min(s, z.videEn(y, d));
    return s;
  }

  /** Une tuile (direction du centre, demi-angle) touche-t-elle une grotte ? */
  toucheCavite(d: Vec3, demiAngle: number): boolean {
    return this.cavites.some(
      (z) => dot(d, z.repere.n) >= Math.cos(Math.min(Math.PI, z.angle + demiAngle)),
    );
  }

  /** Marge d'horizon (rad) : un sommet dépasse de derrière la courbure. */
  margeHorizon(d: Vec3, demiAngle: number): number {
    let m = 0;
    for (const z of this.sommets)
      if (dot(d, z.repere.n) >= Math.cos(Math.min(Math.PI, z.angle + demiAngle)))
        m = Math.max(m, Math.acos(this.R / (this.R + Math.max(0, z.pied + z.def.hauteur))));
    return m;
  }

  /** Pas de végétation : bouches des grottes, chemins taillés, haute montagne. */
  sansVegetation(p: Vec3): boolean {
    if (this.percee(p) < CREUSEMENTS.degagement_m) return true;
    const d = normalize(p);
    for (const t of this.tranchees)
      if (t.def.genre !== 'canyon' && t.contient(d) && t.auBord(d) < 0.4) return true;
    for (const s of this.sommets)
      if (s.contient(d) && length(p) - this.R > CREUSEMENTS.limiteHerbe_m) return true;
    return false;
  }

  /**
   * Couleur du sol : strates d'argile sur les parois des canyons, roche des sommets et des grottes.
   * `c` est la couleur du relief d'avant, `pente` = 1 − n·haut.
   */
  teinte(p: Vec3, pente: number, c: [number, number, number]): [number, number, number] {
    const r = length(p);
    const d = scale(p, 1 / r);
    const y = r - this.R;
    let out = c;
    const vers = (q: readonly number[], k: number): void => {
      out = [
        out[0] + (q[0]! - out[0]) * k,
        out[1] + (q[1]! - out[1]) * k,
        out[2] + (q[2]! - out[2]) * k,
      ];
    };
    for (const s of this.sommets)
      if (s.contient(d) && s.def.hauteur > 40) {
        const k = lisse((y - 14) / 30);
        const clair = lisse((y - 48) / 22);
        vers(
          [0.4 + 0.3 * clair, 0.37 + 0.31 * clair, 0.34 + 0.32 * clair],
          Math.max(k, lisse((pente - 0.18) / 0.2) * lisse((y - 6) / 6)) * 0.85,
        );
      }
    let souterrain = false;
    for (const z of this.cavites)
      if (z.contient(d) && y < z.haut + 3 && y > z.bas - 3 && z.videEn(y, d) < 0.5) {
        const sol = this.hauteur(d, this.base(d));
        if (y < sol - 0.4) souterrain = true;
      }
    let paroi = false;
    if (!souterrain)
      for (const t of this.tranchees)
        if (t.contient(d) && t.def.genre !== 'corniche' && t.auBord(d) < 14) paroi = true;
    if (souterrain || (paroi && pente > 0.12)) {
      const onde = y + 0.8 * Math.sin(p.x * 0.11) + 0.6 * Math.sin(p.z * 0.13 + 1);
      const b = 0.5 + 0.5 * Math.sin(onde * 1.9) * Math.sin(onde * 0.83 + 0.6);
      const [q0, q1] = this.strates;
      const q = q0.map((x, i) => x + (q1[i]! - x) * b);
      vers(q, souterrain ? 0.92 : 0.9 * lisse((pente - 0.12) / 0.2));
    }
    return out;
  }
}

/** Outils offerts au plan : lire le terrain, placer dans le repère de Claie, tracer des chemins. */
export class ContexteCreusements {
  constructor(
    readonly R: number,
    private readonly base: (d: Vec3) => number,
    private readonly c: Creusements,
  ) {}

  /** Altitude du sol avec les éléments déjà ajoutés. */
  sol(d: Vec3): number {
    return this.c.hauteur(d, this.base(d));
  }

  repere(centre: Vec3): RepereCombe {
    return new RepereCombe(centre, this.R);
  }

  /** Ajoute l'élément tout de suite (les suivants lisent le terrain qu'il laisse). */
  poser<T extends Creusement>(e: T): T {
    this.c.ajouter(e);
    return e;
  }

  /** Point du corps au sol, ou à l'altitude `y`. */
  point(rep: RepereCombe, x: number, z: number, y?: number): Vec3 {
    const d = rep.dir(x, z);
    return scale(d, this.R + (y ?? this.sol(d)));
  }

  /**
   * Axe d'un canyon : la profondeur s'installe et se referme sur `rampe` mètres, le fond suit le
   * terrain lissé, sa pente reste marchable.
   */
  axeCanyon(rep: RepereCombe, pts: P2[], profondeur: number, rampe: number): P3[] {
    const fin = lisserPolyligne(pts, 6);
    // Courbes larges : les parois intérieures d'un virage serré se recouperaient.
    for (let passe = 0; passe < 14; passe++)
      for (let i = 1; i + 1 < fin.length; i++) {
        const a = fin[i - 1]!;
        const b = fin[i + 1]!;
        fin[i] = [(a[0] + 2 * fin[i]![0] + b[0]) / 4, (a[1] + 2 * fin[i]![1] + b[1]) / 4];
      }
    const cumul = [0];
    for (let i = 1; i < fin.length; i++)
      cumul.push(
        cumul[i - 1]! + Math.hypot(fin[i]![0] - fin[i - 1]![0], fin[i]![1] - fin[i - 1]![1]),
      );
    const L = cumul[cumul.length - 1]!;
    const brut = fin.map(([x, z]) => this.sol(rep.dir(x, z)));
    const ys = fin.map((_, i) => {
      let s = 0;
      let w = 0;
      for (let j = 0; j < fin.length; j++) {
        const k = Math.max(0, 1 - Math.abs(cumul[j]! - cumul[i]!) / 22);
        s += brut[j]! * k;
        w += k;
      }
      const u = cumul[i]!;
      const bout = lisse(Math.min(u, L - u) / rampe);
      return Math.min(brut[i]!, s / w) - profondeur * bout;
    });
    return adoucir(
      fin.map(([x, z], i) => [x, ys[i]!, z] as const),
      0.42,
    );
  }

  /** Corniche : monte du pied au sommet à pente constante, en tournant autour de la montagne. */
  axeCorniche(nom: string, depart: P2, pente: number, sens: 1 | -1): P3[] {
    const s = this.c.sommets.find((q) => q.nom === nom);
    if (!s) throw new Error(`sommet inconnu : ${nom}`);
    const out: P3[] = [];
    let [x, z] = depart;
    const pas = 2;
    const h = (a: number, b: number): number => s.altitude(a, b, true);
    for (let i = 0; i < 600; i++) {
      // Au pied, le terrain d'origine dépasse encore du flanc : la corniche part de là.
      if (i % 2 === 0) out.push([x, Math.max(h(x, z), this.base(s.repere.dir(x, z))), z]);
      if (Math.hypot(x, z) < 8) break;
      const gx = (h(x + 1, z) - h(x - 1, z)) / 2;
      const gz = (h(x, z + 1) - h(x, z - 1)) / 2;
      const g = Math.hypot(gx, gz) || 1e-6;
      const sb = Math.min(1, pente / g);
      const cb = Math.sqrt(1 - sb * sb) * sens;
      x += ((gx / g) * sb - (gz / g) * cb) * pas;
      z += ((gz / g) * sb + (gx / g) * cb) * pas;
    }
    out.push([0, h(0, 0), 0]);
    return adoucir(out, pente + 0.12);
  }
}

/** Borne la pente d'un axe (deux passes, en ne faisant que creuser). */
function adoucir(axe: P3[], pente: number): P3[] {
  const y = axe.map((p) => p[1]);
  const L = (i: number): number =>
    Math.hypot(axe[i]![0] - axe[i - 1]![0], axe[i]![2] - axe[i - 1]![2]);
  for (let i = 1; i < axe.length; i++) y[i] = Math.min(y[i]!, y[i - 1]! + pente * L(i));
  for (let i = axe.length - 1; i > 0; i--) y[i - 1] = Math.min(y[i - 1]!, y[i]! + pente * L(i));
  return axe.map((p, i) => [p[0], y[i]!, p[2]] as const);
}
