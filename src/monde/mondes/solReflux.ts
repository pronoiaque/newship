/**
 * Sol de Reflux (EVO-10) : des terrasses à bord net, coupées de rampes ; la gorge du Pont, dont une
 * rive domine l'autre ; les plateaux de la Cité, du Champ de débris et de l'Horloge ; les empreintes
 * que laissent les pierres parties.
 */
import { REFLUX } from '../../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale } from '../../physics/vec3';
import { type Quat, qRegard } from '../../physics/quat';
import type { Bruit } from '../forme/bruit';
import { RepereCombe } from '../village/repere';
import { Torrent } from './refluxTorrent';

const G = REFLUX.gorge;
const DEG = Math.PI / 180;
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const entre = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Terrasses : des plats séparés par des marches raides, adoucies en rampes par endroits. */
export function terrasses(B: Bruit, d: Vec3, relief: number): number {
  const P = REFLUX.terrasse_m;
  const x = relief / P + 0.5;
  const etage = Math.floor(x);
  const rampe = lisse((B.n3(d.x * 7 + 3, d.y * 7, d.z * 7) - 0.02) / 0.22);
  const large = entre(REFLUX.bord, 1, rampe);
  const u = (x - etage - (1 - large)) / large;
  return P * (etage + lisse(u) - 0.5) + 0.35 * B.n3(d.x * 40, d.y * 40, d.z * 40);
}

/** Chantier plat : (x, z) en mètres au sol autour d'un lieu, tourné de `angle`. */
export class Site {
  private readonly rep: RepereCombe;
  private readonly c: number;
  private readonly s: number;
  readonly n: Vec3;

  constructor(
    centre: Vec3,
    readonly R: number,
    /** Hauteur du plateau. */
    readonly h: number,
    angle = 0,
  ) {
    this.rep = new RepereCombe(centre, R);
    this.n = this.rep.n;
    this.c = Math.cos(angle);
    this.s = Math.sin(angle);
  }

  dir(x: number, z: number): Vec3 {
    return this.rep.dir(x * this.c - z * this.s, x * this.s + z * this.c);
  }

  /** Point à (x, z), à `h` au-dessus du plateau. */
  pt(x: number, z: number, h = 0): Vec3 {
    return scale(this.dir(x, z), this.R + this.h + h);
  }

  local(d: Vec3): { x: number; z: number; s: number } {
    const l = this.rep.local(d);
    return { x: l.x * this.c + l.z * this.s, z: l.z * this.c - l.x * this.s, s: l.s };
  }

  /** Orientation d'aplomb en (x, z) : l'axe z de la pièce suit le z du chantier. */
  aplomb(x: number, z: number): Quat {
    const a = this.dir(x, z);
    const b = this.dir(x, z + 0.5);
    return qRegard(add(b, scale(a, -dot(a, b))), a);
  }

  angle(d: Vec3): number {
    return Math.acos(Math.min(1, dot(d, this.n)));
  }
}

export interface Empreinte {
  p: Vec3;
  r: number;
}

/** Côté d'une case de l'index des empreintes (m). */
const CASE = 6;
const caseDe = (x: number, y: number, z: number): number =>
  (Math.floor(x / CASE) + 512) * 1048576 +
  (Math.floor(y / CASE) + 512) * 1024 +
  Math.floor(z / CASE) +
  512;

export class SolReflux {
  readonly cite: Site;
  readonly pont: Site;
  readonly cirque: Site;
  readonly horloge: Site;
  /** L'eau qui remonte la paroi, en face de la Cité. */
  readonly torrent: Torrent;
  private readonly cosPont: number;
  private readonly empreintes = new Map<number, Empreinte[]>();

  constructor(
    readonly R: number,
    brut: (d: Vec3) => number,
    lieux: ReadonlyMap<string, Vec3>,
  ) {
    const [re1, re2, re4, re6] = ['re1', 're2', 're4', 're6'].map((id) => normalize(lieux.get(id)!)) as [Vec3, Vec3, Vec3, Vec3]; // prettier-ignore
    // La Cité et la rive du Pont sont de plain-pied.
    const h0 = brut(re4);
    this.cite = new Site(re4, R, h0);
    const l = new RepereCombe(re2, R).local(re4);
    this.pont = new Site(re2, R, h0, Math.atan2(l.z, l.x) + G.tour_deg * DEG);
    this.torrent = new Torrent(this.pont);
    this.cirque = new Site(re1, R, brut(re1));
    const c = new RepereCombe(re6, R).dir(0, -REFLUX.horloge.ecart_m);
    this.horloge = new Site(c, R, brut(re6));
    this.cosPont = Math.cos((Math.hypot(G.plateauX_m, G.plateauZ_m) + G.fondu_m + 5) / R);
  }

  /** Sous un plateau plein : le relief d'origine n'y laisse rien. */
  aplani(d: Vec3): boolean {
    const R = this.R;
    if (this.cite.angle(d) * R < REFLUX.cite.plateau_m) return true;
    if (this.cirque.angle(d) * R < 60) return true;
    if (this.horloge.angle(d) * R < REFLUX.horloge.plateau_m) return true;
    if (dot(d, this.pont.n) < this.cosPont) return false;
    const { x, z } = this.pont.local(d);
    return Math.abs(x) < G.plateauX_m && Math.abs(z) < G.plateauZ_m;
  }

  /** Relief `h` modelé : plateaux des lieux, puis la gorge, puis les empreintes. */
  modeler(d: Vec3, h0: number): number {
    let h = h0;
    const pres = (s: Site, plat: number, fondu: number): number => {
      const m = s.angle(d) * this.R;
      return m < plat + fondu ? lisse((plat + fondu - m) / fondu) : 0;
    };
    let w = pres(this.cite, REFLUX.cite.plateau_m, 30);
    if (w) h = entre(h, this.cite.h, w);
    w = pres(this.horloge, REFLUX.horloge.plateau_m, 24);
    if (w) h = entre(h, this.horloge.h, w);
    w = pres(this.cirque, 60, 40);
    if (w) {
      const { x, z, s } = this.cirque.local(d);
      // Le bourrelet s'ouvre en quatre brèches : on entre et on sort à pied.
      const breche = lisse((Math.cos(4 * Math.atan2(z, x)) + 0.1) / 0.6);
      const talus = lisse((s - 45) / 12) * lisse((74 - s) / 14);
      h = entre(h, this.cirque.h, w) + REFLUX.cirque.talus_m * talus * (1 - breche);
    }
    if (dot(d, this.pont.n) > this.cosPont) {
      const { x, z } = this.pont.local(d);
      const plat =
        lisse((G.plateauX_m + G.fondu_m - Math.abs(x)) / G.fondu_m) *
        lisse((G.plateauZ_m + G.fondu_m - Math.abs(z)) / G.fondu_m);
      if (plat) h = entre(h, this.rive(x), plat);
      h = this.gorge(x, z, h);
    }
    return this.empreintes.size ? h - this.creux(d, h) : h;
  }

  /** Les deux rives : l'autre domine. */
  private rive(x: number): number {
    return this.pont.h + G.marche_m * lisse((x - 2) / 26);
  }

  /** La gorge, puis le torrent, creusés dans `h`. */
  private gorge(x: number, z: number, h: number): number {
    const v = entre(h, this.pont.h - G.profond_m, this.vide(x, z));
    return this.pont.h + this.torrent.creuser(x, z, v - this.pont.h);
  }

  /**
   * Champ `s` d'un point au ras d'une paroi du torrent. La pente sous les pieds n'y dit rien du mur
   * d'à côté : on le cherche dans huit directions. `y` : altitude du point.
   */
  serrer(s: number, d: Vec3, y: number): number {
    if (s <= 0 || s > 2 || dot(d, this.pont.n) < this.cosPont) return s;
    const { x, z } = this.pont.local(d);
    if (!this.torrent.pres(x, z)) return s;
    let min = s;
    for (let i = 0; i < 8; i++) {
      const [c, q] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
      let avant = 0;
      let bas = y - this.gorge(x, z, this.rive(x));
      for (const r of [0.35, 0.8, 1.5, 2.3]) {
        if (avant >= min) break;
        const e = y - this.gorge(x + c * r, z + q * r, this.rive(x + c * r));
        // Le mur coupe l'horizontale entre ces deux points ; penché, il est un peu plus près.
        if (e < 0 && bas > 0) {
          min = Math.min(min, 0.86 * (avant + ((r - avant) * bas) / (bas - e)));
          break;
        }
        [avant, bas] = [r, e];
      }
    }
    return min;
  }

  /** Part creusée de la gorge, de 0 à 1. */
  private vide(x: number, z: number): number {
    return (
      lisse((G.large_m / 2 - Math.abs(x)) / G.paroi_m) * lisse((G.long_m - Math.abs(z)) / G.rampe_m)
    );
  }

  /** Pente la plus forte des alentours : le champ de distance y est divisé d'autant. */
  facteur(d: Vec3): number {
    if (dot(d, this.pont.n) > this.cosPont) {
      const { x, z } = this.pont.local(d);
      if (Math.abs(x) < G.large_m / 2 + 5 && Math.abs(z) < G.long_m + 5) return G.facteur;
      if (this.torrent.pres(x, z)) return G.facteur;
    }
    return REFLUX.facteur;
  }

  /** Dans l'emprise de la gorge (bords compris). */
  dansGorge(d: Vec3): boolean {
    if (dot(d, this.pont.n) < this.cosPont) return false;
    const { x, z } = this.pont.local(d);
    return Math.abs(x) < G.large_m / 2 + 3 && Math.abs(z) < G.long_m;
  }

  /** Craie blanche en lits, joints gris-bleu sur les marches, poussière au fond des creux. */
  couleur(p: Vec3, pente: number): [number, number, number] {
    const h = length(p) - this.R;
    const lit =
      0.5 + 0.5 * Math.sin(h * 2.6 + 0.7 * Math.sin(p.x * 0.05) + 0.6 * Math.sin(p.z * 0.07));
    const tache = 0.5 + 0.5 * Math.sin(p.x * 0.031 + 2 * Math.sin(p.y * 0.023)) * Math.sin(p.z * 0.027 + p.y * 0.019); // prettier-ignore
    const plat = 0.56 + 0.1 * tache;
    const mur = lisse((pente - 0.06) / 0.25);
    // Au fond de la gorge, aucune étoile : la craie de ses parois y est plus claire.
    const m = (0.42 + 0.26 * lit) * (this.dansGorge(normalize(p)) ? G.clarte : 1);
    return [
      entre(plat * 1.0, m * 0.86, mur),
      entre(plat * 0.985, m * 0.93, mur),
      entre(plat * 0.94, m * 1.03, mur),
    ];
  }

  /** Marque la place d'une pierre : on l'y verra quand elle sera partie. */
  marquer(e: Empreinte): void {
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1])
        for (const k of [-1, 0, 1]) {
          const c = caseDe(e.p.x + i * CASE, e.p.y + j * CASE, e.p.z + k * CASE);
          const t = this.empreintes.get(c);
          if (t) t.push(e);
          else this.empreintes.set(c, [e]);
        }
  }

  private creux(d: Vec3, h: number): number {
    const p = scale(d, this.R + h);
    const l = this.empreintes.get(caseDe(p.x, p.y, p.z));
    if (!l) return 0;
    let m = 0;
    for (const e of l) {
      const s = length({ x: p.x - e.p.x, y: p.y - e.p.y, z: p.z - e.p.z });
      if (s < e.r) m = Math.max(m, lisse((e.r - s) / 0.8));
    }
    return m * REFLUX.empreinte_m;
  }
}
