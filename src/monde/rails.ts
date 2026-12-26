import { ETOILE, ORIENTATION_DEG, type Rail } from '../config/valeurs';
import type { BodyDef } from '../world/systemDef';
import {
  type Vec3,
  add,
  cross,
  length,
  normalize,
  rotateX,
  scale,
  sub,
  v3,
  dot,
} from '../physics/vec3';
import { culbute, tambour } from './mondes/bourre/horloge';
import { tourCarene } from './mondes/carene';
import { orientationOmbrelle } from './mondes/ombrelle';
import { type Quat, qAxeAngle, qIdentite } from '../physics/quat';
import { rotationBalise } from './mondes/balise';
import type { Amarres } from './mondes/amarres';

const DEG = Math.PI / 180;
const UP: Vec3 = { x: 0, y: 1, z: 0 };

const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Place un point du plan orbital (u, w) dans le monde : plan XZ, rotation ω, inclinaison autour de X. */
function versMonde(u: number, w: number, omega: number, incl: number, y = 0): Vec3 {
  const c = Math.cos(omega);
  const s = Math.sin(omega);
  return rotateX({ x: u * c - w * s, y, z: u * s + w * c }, incl);
}

/** Résout l'équation de Kepler E − e·sin E = M (Newton). */
export function anomalieExcentrique(M: number, e: number): number {
  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < 30; i++) {
    const f = E - e * Math.sin(E) - M;
    const d = 1 - e * Math.cos(E);
    const dE = f / d;
    E -= dE;
    if (Math.abs(dE) < 1e-12) break;
  }
  return E;
}

/** Rayon de la Veilleuse à l'instant t : constant puis gonflement (17:00, 20:00), flash à 22:00. */
export function rayonEtoile(R0: number, t: number, duree: number): number {
  const { gonflement17h: g1, gonflement20h: g2, gonflementFinal: g3, t17h, t20h } = ETOILE;
  let k: number;
  if (t <= t17h) k = g1 * (t / t17h) ** 2;
  else if (t <= t20h) k = g1 + (g2 - g1) * lisse((t - t17h) / (t20h - t17h));
  else k = g2 + (g3 - g2) * Math.min(1, ((t - t20h) / (duree - t20h)) ** 2);
  return R0 * (1 + k);
}

interface Kepler {
  a: number;
  e: number;
  n: number;
  tp: number;
  omega: number;
  incl: number;
}

/**
 * Rails analytiques (EVO-04 §3.4) : position de chaque corps à tout instant t de la boucle,
 * exacte et identique d'une boucle à l'autre. Les horaires viennent des mécaniques de
 * universe.json : le moteur ne peut pas dériver du lore.
 */
export class Rails {
  readonly defs: ReadonlyMap<string, BodyDef>;
  readonly ids: readonly string[];
  private readonly mu: (id: string) => number;
  private readonly kepler = new Map<string, Kepler>();
  private cendreTable: Float64Array | null = null;
  private baliseDir: Vec3 | null = null;
  private cache = new Map<number, Map<string, Vec3>>();
  readonly R0: number;
  /** Escales de la Navette (EVO-08), connues une fois le relief dressé. */
  amarres: Amarres | null = null;

  constructor(
    defs: readonly BodyDef[],
    readonly duree: number,
  ) {
    this.defs = new Map(defs.map((d) => [d.id, d]));
    this.ids = defs.map((d) => d.id);
    this.mu = (id) => this.def(id).mu;
    const etoile = defs.find((d) => d.type === 'etoile');
    if (!etoile) throw new Error('Pas d’étoile');
    this.R0 = etoile.rayon;
    for (const d of defs) {
      if (d.rail.type !== 'kepler') continue;
      const mu = this.mu(d.parents[0]!);
      const m = d.mecanique;
      let a: number;
      let tp: number;
      if (typeof m.perihelie_s === 'number') {
        tp = m.perihelie_s;
        const rp = rayonEtoile(this.R0, tp, duree) + (d.rail.altitudePeriastre ?? 1000);
        a = rp / (1 - d.rail.e);
      } else if (Array.isArray(m.cocon_ouvert_s)) {
        const [o, f] = m.cocon_ouvert_s as number[];
        tp = (o! + f!) / 2;
        // Départ à l'aphélie à t = 0 : demi-période = tp.
        a = Math.cbrt(mu * (tp / Math.PI) ** 2);
      } else {
        throw new Error(`Orbite képlérienne sans périastre daté : ${d.id}`);
      }
      this.kepler.set(d.id, {
        a,
        e: d.rail.e,
        n: Math.sqrt(mu / (a * a * a)),
        tp,
        omega: d.rail.omega_deg * DEG,
        incl: d.rail.incl_deg * DEG,
      });
    }
  }

  amarrer(a: Amarres): void {
    this.amarres = a;
    this.cache.clear();
  }

  def(id: string): BodyDef {
    const d = this.defs.get(id);
    if (!d) throw new Error(`Corps inconnu : ${id}`);
    return d;
  }

  elementsKepler(id: string): Kepler | undefined {
    return this.kepler.get(id);
  }

  /** Rayon effectif (la Veilleuse gonfle). */
  rayon(id: string, t: number): number {
    const d = this.def(id);
    return d.type === 'etoile' ? rayonEtoile(d.rayon, t, this.duree) : d.rayon;
  }

  /** Cendre est avalée ; tous les autres corps sont toujours là. */
  visible(id: string, t: number): boolean {
    if (id === 'cendre') return t < this.tCendre();
    return true;
  }

  /** Position monde (double précision, origine = la Veilleuse). */
  position(id: string, t: number): Vec3 {
    let c = this.cache.get(t);
    if (!c) {
      if (this.cache.size > 16) this.cache.clear();
      c = new Map();
      this.cache.set(t, c);
    }
    const hit = c.get(id);
    if (hit) return hit;
    const p = this.calcule(id, t);
    c.set(id, p);
    return p;
  }

  /** Vitesse monde par différence centrée (rails exacts : erreur négligeable). */
  vitesse(id: string, t: number, h = 0.05): Vec3 {
    return scale(sub(this.position(id, t + h), this.position(id, t - h)), 1 / (2 * h));
  }

  /** Accélération du repère du corps (sert à intégrer les mobiles dans ce repère). */
  acceleration(id: string, t: number, h = 0.05): Vec3 {
    const a = this.position(id, t + h);
    const b = this.position(id, t);
    const c = this.position(id, t - h);
    return scale(add(sub(a, scale(b, 2)), c), 1 / (h * h));
  }

  /** Orientation du repère de surface (rotation propre). */
  rotation(id: string, t: number): Quat {
    const d = this.def(id);
    if (id === 'fuseau') return culbute(t, d.rotation_s!);
    if (id === 'devidoir') return tambour(this, t);
    if (d.rotation_s) return qAxeAngle(UP, (2 * Math.PI * t) / d.rotation_s);
    if (id === 'lisiere') {
      // Verrouillée sur l'étoile, avec une dérive : l'aube avance de 7°/min vers l'ouest (EVO-07).
      const dir = normalize(sub(this.position('veilleuse', t), this.position(id, t)));
      const vit = typeof d.mecanique.vitesse_deg_min === 'number' ? d.mecanique.vitesse_deg_min : 1;
      const ph = typeof d.mecanique.phase_deg === 'number' ? d.mecanique.phase_deg : 0;
      return qAxeAngle(UP, Math.atan2(-dir.z, dir.x) + (ph + (vit * t) / 60) * DEG);
    }
    if (id === 'carene') {
      // Roulis continu autour de sa longueur (EVO-13) : au bout de la période du lore, le plafond est
      // devenu le sol.
      return qAxeAngle({ x: 0, y: 0, z: 1 }, (-2 * Math.PI * t) / tourCarene(d.mecanique));
    }
    if (id === 'balise')
      return rotationBalise(this.position(id, t), t, Number(d.mecanique.alignement_s));
    if (id === 'ombrelle') return orientationOmbrelle(this.position(id, t));
    if (id === 'navette' && this.amarres)
      return this.amarres.rotation(t, (x) => this.rotation(x, t));
    const o = ORIENTATION_DEG[id];
    return o === undefined ? qIdentite() : qAxeAngle(UP, o * DEG);
  }

  /** Période (s) d'une orbite circulaire de rayon a autour de `parent`. */
  periodeCercle(parent: string, a: number): number {
    const p = this.def(parent);
    return p.loi === '1/r2'
      ? 2 * Math.PI * Math.sqrt((a * a * a) / p.mu)
      : (2 * Math.PI * a) / Math.sqrt(p.mu);
  }

  tCendre(): number {
    const m = this.def('cendre').mecanique;
    return typeof m.avalee_s === 'number' ? m.avalee_s : 900;
  }

  private calcule(id: string, t: number): Vec3 {
    const d = this.def(id);
    const r: Rail = d.rail;
    const parent = d.parents[0];
    const P = (pid: string): Vec3 => this.position(pid, t);
    switch (r.type) {
      case 'centre':
        return v3();
      case 'cercle': {
        const n = (2 * Math.PI) / this.periodeCercle(parent!, r.a);
        const th = r.phase_deg * DEG + n * t;
        return add(
          P(parent!),
          versMonde(r.a * Math.cos(th), r.a * Math.sin(th), 0, (r.incl_deg ?? 0) * DEG),
        );
      }
      case 'lune': {
        const a = r.aR * this.def(parent!).rayon;
        const n = (2 * Math.PI) / this.periodeCercle(parent!, a);
        const th = r.phase_deg * DEG + n * t;
        // L'orbite est inclinée, puis tournée pour que son axe penche vers `axe_deg`.
        const tour = ((r.axe_deg ?? 90) - 90) * DEG;
        const q = versMonde(a * Math.cos(th - tour), a * Math.sin(th - tour), 0, (r.incl_deg ?? 0) * DEG); // prettier-ignore
        return add(P(parent!), tour ? versMonde(q.x, q.z, tour, 0, q.y) : q);
      }
      case 'kepler': {
        const k = this.kepler.get(id)!;
        const E = anomalieExcentrique(k.n * (t - k.tp), k.e);
        const u = k.a * (Math.cos(E) - k.e);
        const w = k.a * Math.sqrt(1 - k.e * k.e) * Math.sin(E);
        return add(P(parent!), versMonde(u, w, k.omega, k.incl));
      }
      case 'fixe':
        return add(P(parent!), {
          x: r.r * Math.cos(r.angle_deg * DEG),
          y: r.y ?? 0,
          z: r.r * Math.sin(r.angle_deg * DEG),
        });
      case 'cercle_cine': {
        const th = r.phase_deg * DEG + (2 * Math.PI * t) / r.periode_s;
        return add(
          P(parent!),
          rotateX({ x: r.r * Math.cos(th), y: 0, z: r.r * Math.sin(th) }, (r.incl_deg ?? 0) * DEG),
        );
      }
      case 'navette': {
        const [ida, idb] = d.parents as [string, string];
        const m = d.mecanique;
        const tA = typeof m.passage_diapason_s === 'number' ? m.passage_diapason_s : 300;
        const tB = typeof m.passage_soufflet_s === 'number' ? m.passage_soufflet_s : 960;
        const periode = 2 * (tB - tA);
        const pa = P(ida);
        const pb = P(idb);
        const ab = sub(pb, pa);
        const dist = length(ab);
        const axe = normalize(ab);
        const perp = normalize(cross(axe, UP));
        const mid = scale(add(pa, pb), 0.5);
        const th = Math.PI + (2 * Math.PI * (t - tA)) / periode;
        const demi = dist / 2 + r.marge;
        // Largeur adaptée : le passage au plus près reste à l'extrémité du huit (cf. tests lore).
        const larg = 0.6 * Math.sqrt(r.marge * demi);
        let p = add(
          add(mid, scale(axe, demi * Math.cos(th))),
          scale(perp, larg * Math.sin(2 * th)),
        );
        // Garde-fou : la distance à chaque planète ne descend à `marge` qu'au rendez-vous ;
        // ailleurs elle reste au-dessus de marge·(1 + ½·sin²(écart/2)) (planètes qui se rapprochent).
        for (const [pc, th0] of [
          [pa, Math.PI],
          [pb, 0],
        ] as const) {
          const rel = sub(p, pc);
          const lr = length(rel);
          const mini = r.marge * (1 + 0.5 * Math.sin((th - th0) / 2) ** 2);
          if (lr < mini) p = add(pc, scale(lr > 1e-6 ? scale(rel, 1 / lr) : perp, mini));
        }
        return this.amarres?.position(t, p, P, (x) => this.rotation(x, t)) ?? p;
      }
      case 'maille': {
        // Éclipse synodique : une par période du lore (300 s), centrée à mi-période.
        const m = d.mecanique;
        const Pe = typeof m.periode_eclipse_s === 'number' ? m.periode_eclipse_s : 300;
        const po = P(parent!);
        const antiEtoile = normalize(sub(po, P('veilleuse')));
        const base = Math.atan2(antiEtoile.z, antiEtoile.x);
        const th = base + (2 * Math.PI * (t - Pe / 2)) / Pe;
        const a = r.aR * this.def(parent!).rayon;
        return add(po, { x: a * Math.cos(th), y: 0, z: a * Math.sin(th) });
      }
      case 'gresil': {
        const pf = P(parent!);
        const a = r.aR * this.def(parent!).rayon;
        const antiEtoile = normalize(sub(pf, P('veilleuse')));
        const phi = this.angleGresil(t, a, r);
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        // Rotation autour de +Y de l'axe anti-étoile.
        const dir = {
          x: antiEtoile.x * c + antiEtoile.z * s,
          y: antiEtoile.y,
          z: -antiEtoile.x * s + antiEtoile.z * c,
        };
        return add(pf, scale(normalize(dir), a));
      }
      case 'cendre': {
        const tA = this.tCendre();
        const Rfin = rayonEtoile(this.R0, tA, this.duree);
        if (t >= tA) return scale(normalize({ x: 1, y: 0, z: 0 }), Rfin * 0.5);
        const rr = Rfin + (r.a0 - Rfin) * (1 - t / tA) ** 1.5;
        const th = r.phase_deg * DEG + this.angleCendre(t);
        return add(P(parent!), { x: rr * Math.cos(th), y: 0, z: rr * Math.sin(th) });
      }
      case 'bulle': {
        const ps = P(parent!);
        const R = this.def(parent!).rayon;
        const souffle = Math.sin((Math.PI * (((t % 240) + 240) % 240)) / 240);
        const alt = R * (r.altitudeR + r.amplitudeR * souffle);
        const th = (2 * Math.PI * t) / r.periode_s;
        return add(ps, {
          x: alt * Math.cos(th),
          y: alt * 0.15 * Math.sin(th * 0.5),
          z: alt * Math.sin(th),
        });
      }
      case 'balise': {
        if (!this.baliseDir) {
          const m = d.mecanique;
          const tal = typeof m.alignement_s === 'number' ? m.alignement_s : 1230;
          const g = this.position('graine', tal);
          this.baliseDir = normalize({ x: g.x, y: 0, z: g.z });
        }
        const dir = this.baliseDir;
        // Décalage vertical compensé : la direction 3D vers la Balise suit celle de la Graine.
        const tal = typeof d.mecanique.alignement_s === 'number' ? d.mecanique.alignement_s : 1230;
        const g = this.position('graine', tal);
        const pente = g.y / Math.hypot(g.x, g.z);
        return { x: dir.x * r.r, y: pente * r.r, z: dir.z * r.r };
      }
      case 'coorbital': {
        const ref = this.def(r.de).rail;
        if (ref.type !== 'cercle') throw new Error('coorbital : la référence doit être un cercle');
        const n = (2 * Math.PI) / this.periodeCercle(parent!, ref.a);
        const th = ref.phase_deg * DEG + n * t + r.ecart / ref.a;
        return add(
          P(parent!),
          versMonde(ref.a * Math.cos(th), ref.a * Math.sin(th), 0, (ref.incl_deg ?? 0) * DEG),
        );
      }
    }
  }

  /** Angle de Grésil hors de l'axe d'ombre : nul (captive) sauf autour de sa fenêtre de jour. */
  angleGresil(t: number, a: number, r: Extract<Rail, { type: 'gresil' }>): number {
    const m = this.def('gresil').mecanique;
    const [t0, t1] = (Array.isArray(m.jour_s) ? m.jour_s : [600, 720]) as [number, number];
    const R = this.def('frimas').rayon;
    const seuil = Math.asin(R / a);
    const ecart = r.ecart_deg * DEG;
    if (t <= t0 - r.rampe_s || t >= t1 + r.rampe_s) return 0;
    if (t < t0) return seuil * lisse((t - (t0 - r.rampe_s)) / r.rampe_s);
    if (t > t1) return seuil * (1 - lisse((t - t1) / r.rampe_s));
    return seuil + ecart * Math.sin((Math.PI * (t - t0)) / (t1 - t0));
  }

  /**
   * Angle parcouru par Cendre sur sa spirale (intégré une fois, au pas de 0,5 s). Entre deux points, la
   * vitesse angulaire varie sans saut : sinon le sol donnerait un à-coup deux fois par seconde.
   */
  private angleCendre(t: number): number {
    const tA = this.tCendre();
    const pas = 0.5;
    const r = this.def('cendre').rail;
    if (r.type !== 'cendre') throw new Error('rail de Cendre');
    const Rfin = rayonEtoile(this.R0, tA, this.duree);
    const mu = this.mu('veilleuse');
    const omega = (i: number): number => {
      const rr = Rfin + (r.a0 - Rfin) * Math.max(0, 1 - (i * pas) / tA) ** 1.5;
      return Math.sqrt(mu / (rr * rr * rr));
    };
    if (!this.cendreTable) {
      const tab = new Float64Array(Math.ceil(tA / pas) + 2);
      for (let i = 1; i < tab.length; i++)
        tab[i] = tab[i - 1]! + ((omega(i - 1) + omega(i)) / 2) * pas;
      this.cendreTable = tab;
    }
    // Avant t = 0, on prolonge : la vitesse au départ de la boucle est juste.
    const i = Math.max(0, Math.min(Math.floor(t / pas), this.cendreTable.length - 2));
    const u = t - i * pas;
    const [a, b] = [omega(i), omega(i + 1)];
    return this.cendreTable[i]! + a * u + ((b - a) * u * u) / (2 * pas);
  }

  /** Corps dont la position dépend de l'étoile seulement (pour la carte, la trajectoire). */
  directionEtoile(id: string, t: number): Vec3 {
    return normalize(sub(this.position('veilleuse', t), this.position(id, t)));
  }

  /** Angle (rad) entre deux directions. */
  static angle(a: Vec3, b: Vec3): number {
    return Math.acos(Math.min(1, Math.max(-1, dot(normalize(a), normalize(b)))));
  }
}
