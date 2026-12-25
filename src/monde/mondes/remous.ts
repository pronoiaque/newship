/**
 * Remous (EVO-10) : la lune des boucles courtes. Quatre zones rejouent leurs 30 secondes, toujours les
 * mêmes : la poussière qui tourne (rm1), le rocher qui tombe (rm2), les instruments (rm3) et les
 * silhouettes (rm5). Chaque pièce a une période : son état ne dépend que du reste de l'heure par 30.
 */
import { REMOUS } from '../../config/valeurs';
import { type Vec3, add, normalize, scale, v3 } from '../../physics/vec3';
import { type Quat, qAxeAngle, qMul, qRot } from '../../physics/quat';
import { alea, hachage } from '../forme/bruit';
import type { Ecorce } from '../forme/formes';
import { type Piece, type Pose, type Trajet, Mobiles, chute, hisse, tombe } from '../mobiles';
import { Site } from './solReflux';
import { Chantier, Structures } from './structures';

const TOUR = 2 * Math.PI;
export const ZONES = ['rm1', 'rm2', 'rm3', 'rm5'] as const;
export type Zone = (typeof ZONES)[number];

export class OuvragesRemous {
  readonly sites: Record<Zone, Site>;
  readonly mobiles: Mobiles;
  readonly fixes: Structures;
  /** Le rocher de rm2. */
  readonly rocher: Piece;
  private readonly pieces: Piece[] = [];

  constructor(
    readonly R: number,
    private readonly hauteur: (d: Vec3) => number,
    lieux: ReadonlyMap<string, Vec3>,
    readonly periode: number,
    /** Pesanteur au sol (m/s²) : le rocher tombe comme tout le reste. */
    private readonly g: number,
  ) {
    const site = (id: Zone): Site => {
      const d = normalize(lieux.get(id)!);
      return new Site(d, R, hauteur(d));
    };
    this.sites = { rm1: site('rm1'), rm2: site('rm2'), rm3: site('rm3'), rm5: site('rm5') };
    this.tourbillon();
    this.rocher = this.chuteSansFin();
    this.prisonniers();
    const banc = this.banc();
    this.mobiles = new Mobiles(this.pieces, R);
    this.fixes = new Structures([banc, ...ZONES.map((z) => this.bornes(z))].map((c) => c.finir()), R); // prettier-ignore
  }

  /** Emprise des zones : ni plante, ni objet. */
  occupe(p: Vec3): boolean {
    const d = normalize(p);
    return ZONES.some((z) => this.sites[z].angle(d) * this.R < REMOUS.zone_m + 2);
  }

  /** Point à `h` au-dessus du terrain. */
  private sol(s: Site, x: number, z: number, h = 0): Vec3 {
    const d = s.dir(x, z);
    return scale(d, this.R + this.hauteur(d) + h);
  }

  /** rm1 : galets et poussière tournent autour du lieu. Un nombre entier de tours par boucle. */
  private tourbillon(): void {
    const s = this.sites.rm1;
    const r = alea(hachage('remous-tourbillon'));
    for (let k = 0; k < REMOUS.galets; k++) {
      const rayon = 4.6 + 4.2 * r();
      const a = TOUR * r();
      const t = 0.05 + 0.16 * r() ** 2;
      const p = add(s.pt(rayon * Math.cos(a), rayon * Math.sin(a)), scale(s.n, 0.5 + 3.4 * r() ** 1.6)); // prettier-ignore
      const q = qMul(s.aplomb(0, 0), qAxeAngle(normalize(v3(r(), r(), r())), TOUR * r()));
      this.pieces.push({
        site: 'rm1',
        matiere: k % 4 ? 'craie' : 'sombre',
        demi: v3(t, t * 0.8, t * 1.2),
        depart: { p, q },
        trajets: [],
        tourne: { centre: s.pt(0, 0), axe: s.n, hz: (1 + Math.floor(3 * r())) / this.periode },
      });
    }
  }

  /** rm2 : un rocher glisse d'une tour, tombe, puis remonte à reculons. Et recommence. */
  private chuteSansFin(): Piece {
    const s = this.sites.rm2;
    const [tx, tz] = REMOUS.tour;
    const q = s.aplomb(tx, tz);
    const pied = this.sol(s, tx, tz, -0.4);
    const h = 1.5;
    let y = 0;
    for (let k = 0; k < REMOUS.assises; k++) {
      // La dernière déborde du côté où le rocher part.
      const haute = k === REMOUS.assises - 1;
      const c = 1.5 - 0.05 * k;
      const demi = haute ? v3(1.9, 0.3, 1.45) : v3(c, h / 2, c);
      const p = add(pied, qRot(q, v3(haute ? 0.4 : 0, y + demi.y, 0)));
      y += 2 * demi.y;
      this.pieces.push({ site: 'rm2', matiere: 'craie', demi, depart: { p, q: haute ? q : qMul(q, qAxeAngle(v3(0, 1, 0), 0.05 * (k % 2 ? 1 : -1))) }, trajets: [] }); // prettier-ignore
    }
    const demi = v3(0.85, 0.8, 0.95);
    const haut: Pose = { p: add(pied, qRot(q, v3(0, y + demi.y, 0))), q };
    const pas = qRot(q, v3(3.3, 0, 0));
    const bord: Pose = { p: add(haut.p, pas), q };
    const n = normalize(bord.p);
    // Il vrille en tombant, sans basculer : qui se tient dessus remonte avec lui.
    const bas: Pose = {
      p: scale(n, this.R + this.hauteur(n) + demi.y - 0.12),
      q: qMul(q, qAxeAngle(v3(0, 1, 0), 0.7)),
    };
    const glisse = hisse(haut, bord, REMOUS.depart_s);
    const trajets: Trajet[] = [
      glisse,
      tombe(bord, bas, n, glisse.t1, this.g),
      chute(bas, haut, normalize(haut.p), REMOUS.retour_s, pas, this.g),
    ];
    const x: Piece = { site: 'rm2', matiere: 'dalle', demi, depart: haut, trajets, periode: this.periode }; // prettier-ignore
    this.pieces.push(x);
    return x;
  }

  /** rm3 : six instruments en cercle, un bras sur chacun ; tous reviennent ensemble au départ. */
  private banc(): Chantier {
    const s = this.sites.rm3;
    const c = new Chantier('rm3', s.n, this.R, this.hauteur);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TOUR + 0.3;
      const [x, z] = [7 * Math.cos(a), 7 * Math.sin(a)];
      const haut = this.sol(s, x, z, 3);
      c.fil(this.sol(s, x, z, -0.4), haut, 0.26, 'craie', 0.16);
      c.fil(add(haut, scale(s.n, 0.28)), add(haut, scale(s.n, 0.5)), 0.13, 'lueur');
      const q = qMul(s.aplomb(x, z), qAxeAngle(v3(0, 1, 0), a));
      const centre = add(haut, scale(s.n, 0.08));
      this.pieces.push({
        site: 'rm3',
        matiere: 'sombre',
        demi: v3(1.5, 0.05, 0.09),
        depart: { p: centre, q },
        trajets: [],
        tourne: { centre, axe: normalize(haut), hz: ((k % 3) + 1) * (k % 2 ? 1 : -1) / this.periode }, // prettier-ignore
      });
    }
    return c;
  }

  /** rm5 : cinq silhouettes de pierre autour du lieu. Un bras se lève, retombe : le même geste. */
  private prisonniers(): void {
    const s = this.sites.rm5;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TOUR + 0.6;
      const [x, z] = [6.4 * Math.cos(a), 6.4 * Math.sin(a)];
      const base = this.sol(s, x, z, -0.05);
      // z regarde le lieu.
      const q = qMul(
        s.aplomb(x, z),
        qAxeAngle(v3(0, 1, 0), Math.atan2(-Math.cos(a), -Math.sin(a))),
      );
      const place = (p: Vec3): Vec3 => add(base, qRot(q, p));
      const fixe = (demi: Vec3, p: Vec3): void => {
        this.pieces.push({ site: 'rm5', matiere: 'craie', demi, depart: { p: place(p), q }, trajets: [] }); // prettier-ignore
      };
      fixe(v3(0.34, 0.5, 0.27), v3(0, 0.5, 0));
      fixe(v3(0.27, 0.27, 0.2), v3(0, 1.27, 0));
      fixe(v3(0.14, 0.18, 0.16), v3(0, 1.73, 0.03));
      for (const c of [-1, 1]) {
        const epaule = place(v3(c * 0.35, 1.45, 0));
        const bras = (angle: number): Pose => {
          const o: Quat = qMul(q, qAxeAngle(v3(1, 0, 0), angle));
          return { p: add(epaule, qRot(o, v3(0, -0.36, 0))), q: o };
        };
        const [bas, leve, tendu] = [bras(-0.15), bras(-2.3), bras(-1.35)];
        const vers = (de: Pose, a: Pose, t0: number, d: number): Trajet => ({ genre: 'bascule', t0, t1: t0 + d, de, a, pied: epaule }); // prettier-ignore
        // Une seconde d'écart de l'un à l'autre : le geste fait le tour du cercle.
        const t = 2 + k + (c > 0 ? 0 : 0.8);
        this.pieces.push({
          site: 'rm5',
          matiere: 'craie',
          demi: v3(0.075, 0.36, 0.085),
          depart: bas,
          periode: this.periode,
          trajets: [vers(bas, leve, t, 2.5), vers(leve, tendu, t + 5, 1.2), vers(tendu, leve, t + 9, 1.2), vers(leve, bas, t + 15, 4)], // prettier-ignore
        });
      }
    }
  }

  /** Bord d'une zone : des bornes basses, une lueur au bout. */
  private bornes(z: Zone): Chantier {
    const s = this.sites[z];
    const c = new Chantier(z, s.n, this.R, this.hauteur);
    for (let k = 0; k < 12; k++) {
      const a = ((k + 0.5) / 12) * TOUR;
      const [x, y] = [REMOUS.zone_m * Math.cos(a), REMOUS.zone_m * Math.sin(a)];
      c.fil(this.sol(s, x, y, -0.4), this.sol(s, x, y, 0.55), 0.17, 'craie', 0.11);
      c.fil(this.sol(s, x, y, 0.68), this.sol(s, x, y, 0.78), 0.09, 'lueur');
    }
    return c;
  }
}

/** Pose sur l'écorce de Remous ses quatre zones. */
export function batirRemous(
  e: Ecorce,
  mecanique: Record<string, unknown>,
  lieux: ReadonlyMap<string, Vec3>,
  g: number,
): void {
  // prettier-ignore
  const p = mecanique.duree_micro_boucle_s;
  const o = new OuvragesRemous(e.rayon, (d) => e.hauteur(d, 0), lieux, typeof p === 'number' ? p : 30, g); // prettier-ignore
  e.remous = o;
  e.mobiles = o.mobiles;
  e.structures = o.fixes;
  // Le même sol sans rien qui bouge : on y pose les objets à lire et le décor.
  e.sec = Object.create(e) as Ecorce;
  Object.defineProperty(e.sec, 'extraSdf', { value: (q: Vec3) => o.fixes.sdf(q) });
  e.ajouter((q, t) => Math.min(o.fixes.sdf(q), o.mobiles.sdf(q, t)), Math.max(e.rayonEnglobant, e.rayon + o.mobiles.altitudeMax + 1)); // prettier-ignore
  e.exclureVegetation = (q) => o.occupe(q);
}
