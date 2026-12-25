/**
 * Lieux de Frimas (EVO-16) : Île de cristal (fr3), Station de glace (fr4 à fr6), Cimetière de graines
 * (fr8), Nœud d'aurores (fr9), Pôle chantant (fr10). Les mêmes listes servent au dessin
 * (`src/rendu/frimas.ts`) et au contact. Deux pièces bougent, d'un bloc et droit vers le ciel ou le
 * centre : l'Île, et la coupole de givre du Nœud.
 */
import { FRIMAS } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { alea, hachage } from '../forme/bruit';
import { dirLatLon } from '../forme/repereCorps';
import type { RepereCombe } from '../village/repere';
import type { Aurores } from './aurores';
import { type Ouvrage, type Segment, Structures } from './structures';

const F = FRIMAS;
const S = F.station;
const lisse = (a: number, b: number, x: number): number => {
  const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return c * c * (3 - 2 * c);
};

/** Terrains aplanis : rayon du plat, puis du fondu (m). La Station n'avait pas de place : elle en a une. */
export const SITES: Record<string, { plat: readonly [number, number]; dir?: Vec3 }> = {
  fr1: { plat: [10, 40] },
  fr2: { plat: [12, 40] },
  fr3: { plat: [42, 72] },
  fr4: { plat: [52, 86], dir: dirLatLon(-6, 63) },
  fr7: { plat: [10, 40] },
  fr8: { plat: [66, 92] },
  fr9: { plat: [38, 64] },
  fr10: { plat: [36, 62] },
};

/** Repère d'un lieu : (x, z) en mètres au sol, `y` au-dessus de son plat. */
export interface Cale {
  rep: RepereCombe;
  sol: number;
  pt(x: number, z: number, y: number): Vec3;
}

/** Cristal : prisme à six pans, terminé en pointe. */
export class Cristal {
  readonly e1: Vec3;
  readonly e2: Vec3;

  constructor(
    readonly base: Vec3,
    readonly axe: Vec3,
    readonly long: number,
    /** Du milieu d'un pan à l'axe (m). */
    readonly rayon: number,
    readonly pointe: number,
  ) {
    const ref = Math.abs(axe.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    this.e1 = normalize(cross(ref, axe));
    this.e2 = cross(axe, this.e1);
  }

  /** Normale du pan `i`. */
  pan(i: number): Vec3 {
    const a = (i * Math.PI) / 3;
    return add(scale(this.e1, Math.cos(a)), scale(this.e2, Math.sin(a)));
  }

  /** Arête `i` (entre deux pans), à la hauteur `y` et au rayon relatif `k`. */
  coin(i: number, y: number, k = 1): Vec3 {
    const a = ((i + 0.5) * Math.PI) / 3;
    const r = (k * this.rayon) / Math.cos(Math.PI / 6);
    const plan = add(scale(this.e1, r * Math.cos(a)), scale(this.e2, r * Math.sin(a)));
    return add(this.base, add(scale(this.axe, y), plan));
  }

  sdf(p: Vec3): number {
    const q = sub(p, this.base);
    const y = dot(q, this.axe);
    const [a, b] = [dot(q, this.e1), dot(q, this.e2)];
    // Le pan le plus proche commande : les six pans sont deux à deux opposés.
    let m = 0;
    for (let i = 0; i < 3; i++) {
      const t = (i * Math.PI) / 3;
      m = Math.max(m, Math.abs(a * Math.cos(t) + b * Math.sin(t)));
    }
    const { rayon: r, pointe: h, long: L } = this;
    return Math.max(m - r, (m * h + (y - L) * r) / Math.hypot(r, h), -y);
  }
}

/** Plancher rond ou passerelle : épaisseur de part et d'autre de `c`, le long de `n`. */
export type Plancher =
  | { forme: 'rond'; c: Vec3; n: Vec3; r: number }
  | { forme: 'planche'; a: Vec3; b: Vec3; n: Vec3; demi: number };
/** Demi-épaisseur d'un plancher (m). */
export const EPAIS_M = 0.3;

export function sdPlancher(p: Vec3, f: Plancher): number {
  if (f.forme === 'rond') {
    const q = sub(p, f.c);
    const y = dot(q, f.n);
    const a = length(sub(q, scale(f.n, y))) - f.r;
    const b = Math.abs(y) - EPAIS_M;
    return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
  }
  const m = scale(add(f.a, f.b), 0.5);
  const long = normalize(sub(f.b, f.a));
  const n = normalize(sub(f.n, scale(long, dot(f.n, long))));
  const q = sub(p, m);
  const x = Math.abs(dot(q, long)) - length(sub(f.b, f.a)) / 2;
  const y = Math.abs(dot(q, n)) - EPAIS_M;
  const z = Math.abs(dot(q, cross(long, n))) - f.demi;
  return (
    Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0)
  );
}

export interface Graine {
  c: Vec3;
  r: number;
}

/** Boule qui contient un groupe : au-dehors, la distance à la boule suffit. */
interface Boule {
  c: Vec3;
  r: number;
}

/** Centre de l'ascenseur de givre, dans le repère de la Station (m). */
export const ASCENSEUR_X = -(S.rayon_m + S.plat_m - 1);
/** Coupoles de la Station : place (m), rayon, lieu porté. */
const COUPOLES = [
  { x: 0, z: 0, r: S.rayon_m, lieu: 'fr4' },
  { x: 19, z: 13, r: S.petit_m, lieu: 'fr5' },
  { x: 19, z: -13, r: S.petit_m, lieu: 'fr6' },
] as const;
/** Blocs échoués, en plus de l'Île : latitude, longitude, longueur (m), penchant (°), rayon (m). */
const BLOCS = [
  [14, 62, 62, 32, 7.5],
  [-9, 31, 48, 24, 6],
  [38, 95, 55, 38, 7],
  [-48, -110, 40, 28, 5.5],
] as const;

export class OuvragesFrimas {
  readonly fixes: Structures;
  readonly ancres = new Map<string, Vec3>();
  readonly planchers: Plancher[] = [];
  readonly graines: Graine[] = [];
  /** Cristaux portés par l'Île, puis ceux qui ne bougent pas. */
  readonly ile: Cristal[] = [];
  readonly blocs: Cristal[] = [];
  /** Coupole tressée du Nœud d'aurores, dressée. */
  readonly noeud: Structures;
  readonly altitudeMax: number;
  private readonly boules: Record<'station' | 'graines' | 'ile' | 'noeud', Boule>;

  constructor(
    private readonly R: number,
    readonly cale: (id: string) => Cale,
    readonly aurores: Aurores,
  ) {
    this.batirIle();
    this.fixes = new Structures([this.batirStation(), this.batirPole()], R);
    this.semer();
    const noeud = this.tresser();
    this.noeud = new Structures([noeud], R);
    const st = cale('fr4');
    this.boules = {
      station: { c: st.pt(9, 0, S.haut_m), r: 32 },
      graines: { c: cale('fr8').pt(0, 0, 0), r: 32 },
      ile: { c: cale('fr3').pt(0, 0, 20), r: 66 },
      noeud: { c: noeud.centre, r: noeud.rayon + F.noeud.haut_m + 3 },
    };
    this.altitudeMax = Math.max(this.fixes.altitudeMax, 75, this.noeud.altitudeMax);
  }

  // --- Île de cristal ------------------------------------------------------------------------------

  private batirIle(): void {
    const c = this.cale('fr3');
    const incline = (x: number, z: number, vers: number, penche: number): Vec3 => {
      const pied = c.pt(x, z, 0);
      const n = normalize(pied);
      const cote = sub(c.pt(x + Math.cos(vers), z + Math.sin(vers), 0), pied);
      const u = normalize(sub(cote, scale(n, dot(cote, n))));
      return normalize(add(scale(n, Math.cos(penche)), scale(u, Math.sin(penche))));
    };
    // Le grand bloc penche au-dessus du lieu ; deux éclats l'épaulent.
    this.ile.push(
      new Cristal(c.pt(-13, 0, -3), incline(-13, 0, 0, 0.33), 73, 8.5, 15),
      new Cristal(c.pt(-9, 13, -2), incline(-9, 13, 1.9, 0.55), 26, 4, 7),
      new Cristal(c.pt(-14, -14, -2), incline(-14, -14, -2.2, 0.7), 19, 3.2, 6),
    );
    this.ancres.set('fr3', c.pt(3, 0, 0));
    const r = alea(hachage('blocs-frimas'));
    for (const [lat, lon, long, penche, rayon] of BLOCS) {
      const n = dirLatLon(lat, lon);
      const cote = normalize(cross(n, normalize({ x: r() - 0.5, y: r() - 0.5, z: r() - 0.5 })));
      const a = (penche * Math.PI) / 180;
      const axe = normalize(add(scale(n, Math.cos(a)), scale(cote, Math.sin(a))));
      this.blocs.push(new Cristal(scale(n, this.R - 10), axe, long, rayon, rayon * 1.8));
    }
  }

  /** Déplacement (m) de l'Île vers le ciel : négatif quand elle sombre. */
  enfoncement(t: number): number {
    return -F.ile.enfonce_m * this.aurores.enfonce(t);
  }

  /** Haut de l'Île, au centre. */
  get axeIle(): Vec3 {
    return this.cale('fr3').rep.n;
  }

  private sdfIle(p: Vec3, dy: number): number {
    const { rep, sol } = this.cale('fr3');
    const q = sub(p, scale(rep.n, dy));
    const loin = this.dehors(q, this.boules.ile);
    if (loin > 2) return loin;
    const r = length(q);
    const y = r - this.R - sol;
    const morceau = Math.max(y, rep.local(scale(q, 1 / r)).s - F.ile.rayon_m, -y - EPAIS_ILE_M);
    return Math.min(morceau, ...this.ile.map((x) => x.sdf(q)));
  }

  // --- Station de glace ----------------------------------------------------------------------------

  private batirStation(): Ouvrage {
    const c = this.cale('fr4');
    const segs: Segment[] = [];
    const fil = (a: Vec3, b: Vec3, r: number, matiere: Segment['matiere'] = 'mat'): void => {
      segs.push({ a, b, ra: r, rb: r, matiere });
    };
    const H = S.haut_m;
    const n0 = c.rep.n;
    // Un seul plan pour les trois planchers : on passe de l'un à l'autre sans marche.
    const e = (x: number, z: number, y: number): Vec3 =>
      add(c.pt(0, 0, H + y), add(scale(c.rep.e1, x), scale(c.rep.e2, z)));
    const cime = e(6, 0, 30);
    for (const q of COUPOLES) {
      this.planchers.push({ forme: 'rond', c: e(q.x, q.z, -EPAIS_M), n: n0, r: q.r });
      this.ancres.set(q.lieu, e(q.x, q.z, 0));
      // Côtes : l'arrivée du givre et les passerelles tombent toujours entre deux.
      const vers = q.x === 0 ? Math.PI : Math.atan2(-q.z, -q.x);
      const haut = q.r * 0.8;
      const cote = (a: number, k: number): Vec3 => {
        const b = (k * Math.PI) / 2;
        const r = (q.r - 0.25) * Math.cos(b);
        return e(q.x + r * Math.cos(a), q.z + r * Math.sin(a), haut * Math.sin(b));
      };
      for (let i = 0; i < 8; i++) {
        const a = vers + Math.PI / 8 + (i * Math.PI) / 4;
        for (let k = 0; k < 5; k++) fil(cote(a, k / 5), cote(a, (k + 1) / 5), 0.16);
        for (const k of [0.42, 0.72]) fil(cote(a, k), cote(a + Math.PI / 4, k), 0.09, 'fil');
      }
      fil(e(q.x, q.z, haut), cime, 0.14, 'fil');
      fil(e(q.x, q.z, haut - 1.3), e(q.x, q.z, haut - 0.5), 0.35, 'lueur');
    }
    for (const q of COUPOLES.slice(1))
      this.planchers.push({ forme: 'planche', a: e(0, 0, -EPAIS_M), b: e(q.x, q.z, -EPAIS_M), n: n0, demi: 1.3 }); // prettier-ignore
    // Trois mâts et leur cime : la Station pend.
    for (const [x, z] of [[40, 0], [-6, 32], [-6, -32]] as const) fil(c.pt(x, z, -2), cime, 0.75); // prettier-ignore
    // Le Récepteur : une antenne tournée vers le large.
    const pied = e(23, 13, 0);
    const bout = e(23, 13, 12);
    fil(pied, bout, 0.18);
    for (let i = 0; i < 12; i++) {
      const q = (k: number): Vec3 =>
        e(24.4, 13 + 3.6 * Math.cos((k * Math.PI) / 6), 12 + 3.6 * Math.sin((k * Math.PI) / 6));
      fil(q(i), q(i + 1), 0.12);
      if (i % 2 === 0) fil(bout, q(i), 0.06, 'fil');
    }
    return boule('station', segs);
  }

  /** Hauteur (m) de l'ascenseur de givre au point (x, z) de la Station, quand il est debout. */
  ascenseur(x: number, z: number): number {
    const s = Math.hypot(x - ASCENSEUR_X, z);
    return (S.haut_m - 0.08) * (1 - lisse(S.plat_m, S.plat_m + S.talus_m, s));
  }

  // --- Cimetière de graines, Pôle chantant, Nœud d'aurores ------------------------------------------

  private semer(): void {
    const c = this.cale('fr8');
    const r = alea(hachage('graines-froides'));
    const n = F.cimetiere.graines;
    for (let i = 0; i < n; i++) {
      // Trois arcs de cercle, du plus petit au plus grand.
      const rang = i < 6 ? 0 : i < 16 ? 1 : 2;
      const [k, nb] = [i - [0, 6, 16][rang]!, [6, 10, 14][rang]!];
      const a = ((k + 0.5 + (r() - 0.5) * 0.35) / nb) * 2 * Math.PI;
      const s = [11, 18, 25.5][rang]! + (r() - 0.5) * 1.5;
      const rayon = 1 + 1.1 * r();
      this.graines.push({ c: c.pt(s * Math.cos(a), s * Math.sin(a), rayon * 0.6), r: rayon });
    }
  }

  private batirPole(): Ouvrage {
    const c = this.cale('fr10');
    const r = alea(hachage('pole-chantant'));
    const segs: Segment[] = [];
    for (let i = 0; i < F.aiguilles; i++) {
      const a = i * 2.399963;
      const s = 5.5 + 27 * Math.sqrt((i + 0.5) / F.aiguilles);
      const [x, z] = [s * Math.cos(a), s * Math.sin(a)];
      const h = F.aiguilleMin_m + (F.aiguilleMax_m - F.aiguilleMin_m) * r() ** 1.4;
      const p = [(r() - 0.5) * 0.16 * h, (r() - 0.5) * 0.16 * h] as const;
      const ra = 0.32 + 0.032 * h;
      segs.push({ a: c.pt(x, z, -1), b: c.pt(x + p[0], z + p[1], h), ra, rb: 0.12, matiere: 'quartz' }); // prettier-ignore
    }
    return boule('pole-chantant', segs);
  }

  private tresser(): Ouvrage {
    const c = this.cale('fr9');
    const segs: Segment[] = [];
    const { rayon_m: Rn, haut_m: H } = F.noeud;
    // Deux nappes de fils en spirale, qui se croisent : trois rideaux, trois fois six brins.
    const q = (a: number, k: number): Vec3 => {
      const b = (k * Math.PI) / 2;
      const s = Rn * Math.cos(b);
      return c.pt(s * Math.cos(a), s * Math.sin(a), H * Math.sin(b));
    };
    for (let i = 0; i < 18; i++)
      for (const sens of [-1, 1])
        for (let k = 0; k < 8; k++) {
          const p = (j: number): Vec3 =>
            q((i / 18) * 2 * Math.PI + sens * 0.16 * j, (j / 8) * 0.92);
          segs.push({ a: p(k), b: p(k + 1), ra: 0.24, rb: 0.24, matiere: 'quartz' });
        }
    // Un fil part du sommet, droit vers le ciel de Grésil.
    segs.push({ a: c.pt(0, 0, H - 0.2), b: c.pt(0, 0, H + 34), ra: 0.09, rb: 0.03, matiere: 'lueur' }); // prettier-ignore
    return boule('noeud', segs);
  }

  /** Déplacement (m) de la coupole vers le ciel : 0 dressée, sous la glace quand le givre est tombé. */
  descenteNoeud(t: number): number {
    const k = this.aurores.pouls(this.axeNoeud, t);
    return -(F.noeud.haut_m + 36) * (1 - k);
  }

  get axeNoeud(): Vec3 {
    return this.cale('fr9').rep.n;
  }

  // --- Contact -------------------------------------------------------------------------------------

  private dehors(p: Vec3, b: Boule): number {
    return length(sub(p, b.c)) - b.r;
  }

  /** `t` nul : ce qui ne bouge pas, l'Île à sa place et la coupole absente. */
  sdf(p: Vec3, t: number | null): number {
    let s = this.fixes.sdf(p);
    const st = this.dehors(p, this.boules.station);
    if (st > 2) s = Math.min(s, st);
    else for (const f of this.planchers) s = Math.min(s, sdPlancher(p, f));
    const g = this.dehors(p, this.boules.graines);
    if (g > 2) s = Math.min(s, g);
    else for (const x of this.graines) s = Math.min(s, length(sub(p, x.c)) - x.r);
    for (const b of this.blocs) s = Math.min(s, b.sdf(p));
    s = Math.min(s, this.sdfIle(p, t === null ? 0 : this.enfoncement(t)));
    if (t !== null && this.dehors(p, this.boules.noeud) < s) {
      const dy = this.descenteNoeud(t);
      if (dy > -F.noeud.haut_m - 35.9) s = Math.min(s, this.noeud.sdf(sub(p, scale(this.axeNoeud, dy)))); // prettier-ignore
    }
    return s;
  }

  /** Sous une coupole, le froid lâche. */
  abrite(p: Vec3, t: number): boolean {
    const c = this.cale('fr4');
    const q = sub(p, c.pt(0, 0, S.haut_m));
    const y = dot(q, c.rep.n);
    if (y > -0.5 && y < 9)
      for (const k of COUPOLES)
        if (Math.hypot(dot(q, c.rep.e1) - k.x, dot(q, c.rep.e2) - k.z) < k.r) return true;
    const n = this.cale('fr9');
    return length(sub(p, n.pt(0, 0, 0))) < F.noeud.rayon_m - 1 && this.descenteNoeud(t) > -12;
  }

  /** Emprise au sol des ouvrages : aucun objet posé là. */
  occupe(p: Vec3): boolean {
    const d = normalize(p);
    for (const [id, s] of [
      ['fr3', 44],
      ['fr4', 54],
      ['fr8', 66],
      ['fr9', 36],
      ['fr10', 38],
    ] as const)
      // prettier-ignore
      if (this.cale(id).rep.local(d).s < s) return true;
    return this.blocs.some((b) => b.sdf(p) < 3);
  }

  /** Ce qui est posé sur l'Île sombre avec elle : son déplacement (m) à l'heure `t`. */
  portage(lieu: string): ((t: number) => Vec3) | undefined {
    return lieu === 'fr3' ? (t) => scale(this.axeIle, this.enfoncement(t)) : undefined;
  }
}

/** Épaisseur du morceau de banquise qui porte l'Île (m). */
export const EPAIS_ILE_M = 5;

function boule(nom: string, segments: Segment[]): Ouvrage {
  const pts = segments.flatMap((s) => [s.a, s.b]);
  const centre = scale(pts.reduce((s, p) => add(s, p), { x: 0, y: 0, z: 0 }), 1 / pts.length); // prettier-ignore
  const rayon = Math.max(...segments.flatMap((s) => [length(sub(s.a, centre)) + s.ra, length(sub(s.b, centre)) + s.rb])); // prettier-ignore
  return { nom, centre, rayon, segments };
}
