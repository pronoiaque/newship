/**
 * Les sansonnets (EVO-19). Une nuée est une seule formule de l'horloge : chaque oiseau tourne dans une
 * forme qui s'étire et se tord, posée sur un trajet. Sur Soufflet, elle descend et remonte avec la
 * brume, jusque dans la gorge. Sur Reflux, c'est la même, lue à l'envers : elle vole à reculons.
 */
import { FAUNE } from '../../config/valeurs';
import { type Vec3, add, cross, normalize, scale, sub } from '../../physics/vec3';
import type { Forme } from '../forme/formes';
import { dirLatLon } from '../forme/repereCorps';
import type { GorgesSoufflet } from '../mondes/soufflet';
import { hacher } from '../vegetation';
import { RepereCombe } from '../village/repere';
import { type Pose, lisse } from './pose';

const N = FAUNE.nuee;
const TOUR = 2 * Math.PI;

export interface Sansonnet extends Pose {
  /** Battement : -1 ailes basses, 1 ailes hautes. */
  aile: number;
  /** 0 en vol, 1 posé, ailes fermées. */
  pose: number;
}

/** Le trajet : place d'un oiseau (de côté, le long, au-dessus ; m) à l'instant `t`. */
type Trajet = (cote: number, long: number, dessus: number, t: number) => Vec3;

export class Nuee {
  constructor(
    private readonly trajet: Trajet,
    /** Où l'oiseau `i` se pose le dernier soir. */
    private readonly posoirs: readonly Vec3[],
    /** Durée de la boucle si la nuée la vit à rebours, sinon null. */
    private readonly rebours: number | null = null,
  ) {}

  get aRebours(): boolean {
    return this.rebours !== null;
  }

  /** Milieu de la nuée. */
  centre(t: number): Vec3 {
    return this.trajet(0, 0, 0, this.heure(t));
  }

  private heure(t: number): number {
    return this.rebours === null ? t : this.rebours - t;
  }

  private vol(i: number, t: number): Vec3 {
    const [A, B, H] = N.demi_m;
    const r = Math.sqrt(0.06 + 0.94 * hacher(i, 1));
    const a = TOUR * hacher(i, 2) + (0.34 + 0.16 * hacher(i, 3)) * t;
    // La forme respire en longueur et se vrille : la vague court d'un bout à l'autre.
    const long = B * r * Math.sin(a) * (1 + 0.35 * Math.sin(t * 0.23));
    const plat = A * r * Math.cos(a) * (1 - 0.3 * Math.sin(t * 0.23 + 0.6));
    const haut = H * (2 * hacher(i, 4) - 1) * (0.55 + 0.45 * Math.sin(t * 0.31 + long * 0.07));
    const v = 0.75 * Math.sin(t * 0.4 - long * 0.06);
    const [c, s] = [Math.cos(v), Math.sin(v)];
    return this.trajet(plat * c - haut * s, long, plat * s * 0.6 + haut * c, t);
  }

  oiseau(i: number, tBoucle: number): Sansonnet {
    const t = this.heure(tBoucle);
    const depart = FAUNE.soir_s + N.ecartPose_s * hacher(i, 6);
    // Sans posoir, elle ne fait que passer.
    const but = this.posoirs[i % this.posoirs.length] ?? null;
    const k = but ? lisse((t - depart) / N.pose_s) : 0;
    if (but && k >= 1) {
      const haut = normalize(but);
      const a = TOUR * hacher(i, 8);
      const e = normalize(cross({ x: 0, y: 1, z: 0 }, haut));
      const avant = add(scale(e, Math.cos(a)), scale(cross(haut, e), Math.sin(a)));
      return { p: but, haut, avant, aile: 0.1, pose: 1 };
    }
    const place = (x: number): Vec3 => {
      const p = this.vol(i, x);
      const q = lisse((x - depart) / N.pose_s);
      return !but || q <= 0 ? p : add(add(p, scale(sub(but, p), q)), scale(normalize(p), 9 * Math.sin(Math.PI * q))); // prettier-ignore
    };
    const p = place(t);
    // À rebours, l'oiseau garde le cap de son vol d'origine : il recule.
    return {
      p,
      haut: normalize(p),
      avant: sub(place(t + 0.12), p),
      // Des battements, puis un temps plané.
      aile: Math.sin(t * 17 + 9 * hacher(i, 5)) * (0.35 + 0.65 * lisse(0.5 + 1.5 * Math.sin(t * 1.3 + 7 * hacher(i, 7)))), // prettier-ignore
      pose: k,
    };
  }
}

/** Places au sol, en couronne autour d'un point, toutes au-dessus de `min` (altitude, m). */
function posoirs(f: Forme, rep: RepereCombe, r0: number, r1: number, min: number): Vec3[] {
  const out: Vec3[] = [];
  for (let k = 0; out.length < N.nombre && k < 12 * N.nombre; k++) {
    const r = r0 + (r1 - r0) * Math.sqrt(hacher(k, 21));
    const a = TOUR * hacher(k, 22);
    const d = rep.dir(r * Math.cos(a), r * Math.sin(a));
    const h = f.hauteur!(d, 0);
    if (h < min || f.exclureVegetation?.(scale(d, f.rayon + h))) continue;
    out.push(scale(d, f.rayon + h));
  }
  if (!out.length) throw new Error(`aucun posoir sur ${f.id}`);
  return out;
}

/** La nuée du Canyon des souffles : elle va et vient dans la gorge, dix-huit mètres au-dessus de la brume. */
export function nueeSoufflet(f: Forme, so1: Vec3): Nuee {
  const gorge = (f.creusements as GorgesSoufflet).gorges[0]!;
  const resp = f.respirant!.respiration;
  // Devant la Corniche-abri (so1), d'où l'on apprend la marée.
  const l = gorge.repere.local(so1);
  const mi = gorge.passage(l.x, l.z).s;
  // Deux instants par image : maintenant, et l'instant d'après qui donne le cap.
  type Guide = { t: number; s: number; y: number };
  let [memo, autre]: [Guide, Guide] = [
    { t: NaN, s: 0, y: 0 },
    { t: NaN, s: 0, y: 0 },
  ];
  const guide = (t: number): Guide => {
    if (memo.t === t) return memo;
    [memo, autre] = [autre, memo];
    if (memo.t === t) return memo;
    const s = mi + N.course_m * Math.sin((TOUR * t) / N.trajet_s);
    const y = Math.max(N.plancher_m, resp.nappe(gorge.repere.dir(...gorge.point(s, 0)), t) + N.brume_m); // prettier-ignore
    return (memo = { t, s, y });
  };
  const trajet: Trajet = (cote, long, dessus, t) => {
    const g = guide(t);
    const y = g.y + dessus;
    const [A, , H] = N.demi_m;
    // Entre les parois, la nuée se resserre en ruban ; les plus basses décident pour toutes.
    const libre = gorge.demiLargeur(g.y - 1.2 * H) - N.paroi_m;
    const [x, z] = gorge.point(g.s + long, cote * Math.min(1, Math.max(0.12, libre / (1.2 * A))));
    return scale(gorge.repere.dir(x, z), f.rayon + y);
  };
  return new Nuee(trajet, posoirs(f, new RepereCombe(so1, f.rayon), 5, 26, 26));
}

/** Près du champ de débris de Reflux. */
export const NID_REFLUX = dirLatLon(-48.38, -22.7);

export function nueeReflux(f: Forme, duree: number): Nuee {
  const rep = new RepereCombe(NID_REFLUX, f.rayon);
  const sol = f.hauteur!(rep.n, 0);
  const trajet: Trajet = (cote, long, dessus, t) => {
    // Un huit lent, et la nuée couchée le long de lui.
    const w = (TOUR * t) / N.trajet_s;
    const [x, z] = [N.tour_m * Math.sin(w), 0.6 * N.tour_m * Math.sin(2 * w)];
    const [dx, dz] = [Math.cos(w), 1.2 * Math.cos(2 * w)];
    const l = Math.hypot(dx, dz) || 1;
    const [ux, uz] = [dx / l, dz / l];
    const y = sol + N.haut_m + 5 * Math.sin(t * 0.17) + dessus;
    return scale(rep.dir(x + ux * long - uz * cote, z + uz * long + ux * cote), f.rayon + y);
  };
  return new Nuee(trajet, posoirs(f, rep, 3, 24, -Infinity), duree);
}
