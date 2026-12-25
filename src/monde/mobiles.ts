/**
 * Pièces mobiles à trajectoire connue (EVO-10) : chaque bloc sait où il est à tout instant, par une
 * formule. Rien n'est simulé, on peut donc sauter à n'importe quelle heure de la boucle. Un index par
 * tranches de temps évite de toutes les tester à chaque pas.
 */
import { REFLUX } from '../config/valeurs';
import { type Quat, qAxeAngle, qConj, qMul, qNorm, qRot, qSlerp } from '../physics/quat';
import { type Vec3, add, dot, length, scale, sub, v3 } from '../physics/vec3';
import { sdBoite } from './forme/sdf';

export interface Pose {
  p: Vec3;
  q: Quat;
}

/**
 * Comment une pièce va de `de` à `a`, de `t0` à `t1` :
 * - `chute` : une chute libre lue à l'envers. La pierre bondit, ralentit, puis glisse à sa place ;
 * - `tombe` : une chute libre à l'endroit ;
 * - `hisse` : montée droite à vitesse constante, mise en route et arrêt doux ;
 * - `porte` : levée, transportée, reposée ;
 * - `bascule` : tourne autour d'un pied fixe.
 */
export type Trajet = { t0: number; t1: number; de: Pose; a: Pose } & (
  | { genre: 'chute'; haut: Vec3; glisse: Vec3 }
  | { genre: 'tombe'; haut: Vec3 }
  | { genre: 'hisse' }
  | { genre: 'porte'; haut: Vec3; leve_m: number }
  | { genre: 'bascule'; pied: Vec3 }
);

export type MatierePiece = 'craie' | 'dalle' | 'sombre' | 'bois' | 'gravee' | 'rouleaux' | 'bol';

export interface Piece {
  /** Groupe de dessin (un par chantier). */
  site: string;
  matiere: MatierePiece;
  demi: Vec3;
  /** Pose avant le premier trajet. */
  depart: Pose;
  trajets: Trajet[];
  /** Aiguille : tours par seconde autour de `axe`, qui passe par `centre` ; elle s'arrête à `fin`. */
  tourne?: { centre: Vec3; axe: Vec3; hz: number; fin?: number };
  /** Micro-boucle (Remous) : tout recommence au bout de tant de secondes. */
  periode?: number;
}

const doux = (k: number): number => k * k * (3 - 2 * k);
const vers = (a: Vec3, b: Vec3, k: number): Vec3 => add(a, scale(sub(b, a), k));

/** Chute de `a` jusqu'à `de`, lue à l'envers : la pierre est en place à `t1`. */
export function chute(
  de: Pose,
  a: Pose,
  haut: Vec3,
  t1: number,
  glisse: Vec3 = v3(),
  g: number = REFLUX.chute_ms2,
): Trajet {
  // prettier-ignore
  const H = Math.max(0.01, dot(sub(a.p, de.p), haut));
  const vol = Math.sqrt((2 * H) / g);
  const pose = length(glisse) > 0 ? REFLUX.glisse_s : 0;
  return { genre: 'chute', t0: t1 - pose - vol, t1, de, a, haut, glisse };
}

/** Chute ordinaire de `de` jusqu'à `a`, à partir de `t0`. */
export function tombe(
  de: Pose,
  a: Pose,
  haut: Vec3,
  t0: number,
  g: number = REFLUX.chute_ms2,
): Trajet {
  // prettier-ignore
  const H = Math.max(0.01, dot(sub(de.p, a.p), haut));
  return { genre: 'tombe', t0, t1: t0 + Math.sqrt((2 * H) / g), de, a, haut };
}

/** Montée droite à la vitesse de levage, à partir de `t0`. */
export function hisse(de: Pose, a: Pose, t0: number): Trajet {
  const s = length(sub(a.p, de.p)) / REFLUX.levage_ms;
  // Trop courte pour prendre toute sa vitesse, la pièce accélère puis ralentit aussitôt.
  return { genre: 'hisse', t0, t1: t0 + s + Math.min(REFLUX.elan_s, s), de, a };
}

function enRoute(j: Trajet, t: number): Pose {
  const D = j.t1 - j.t0;
  const s = t - j.t0;
  switch (j.genre) {
    case 'chute': {
      const pose = length(j.glisse) > 0 ? REFLUX.glisse_s : 0;
      const vol = D - pose;
      if (s >= vol) {
        const r = pose ? 1 - (s - vol) / pose : 0;
        return { p: add(j.a.p, scale(j.glisse, r * r)), q: j.a.q };
      }
      // Temps qu'il reste avant d'atteindre le sommet : celui d'une vraie chute, compté à rebours.
      const reste = vol - s;
      const haut = add(j.a.p, j.glisse);
      const ecart = sub(j.de.p, haut);
      const cote = sub(ecart, scale(j.haut, dot(ecart, j.haut)));
      const baisse = (dot(ecart, j.haut) * reste * reste) / (vol * vol);
      return {
        p: add(haut, add(scale(cote, reste / vol), scale(j.haut, baisse))),
        q: qSlerp(j.a.q, j.de.q, reste / vol),
      };
    }
    case 'tombe': {
      const k = s / D;
      const v = sub(j.a.p, j.de.p);
      const bas = dot(v, j.haut);
      const cote = sub(v, scale(j.haut, bas));
      return {
        p: add(j.de.p, add(scale(cote, k), scale(j.haut, bas * k * k))),
        q: qSlerp(j.de.q, j.a.q, k),
      };
    }
    case 'hisse': {
      const e = Math.min(REFLUX.elan_s, D / 2);
      const L = D - e;
      const x = s < e ? (s * s) / (2 * e) : s > D - e ? L - (D - s) ** 2 / (2 * e) : s - e / 2;
      return { p: vers(j.de.p, j.a.p, x / L), q: j.a.q };
    }
    case 'porte': {
      const k = s / D;
      const [k1, k2, k3] = [k / 0.2, (k - 0.2) / 0.6, (k - 0.8) / 0.2].map((x) => doux(Math.min(1, Math.max(0, x)))) as [number, number, number]; // prettier-ignore
      const [bas, fin] = [add(j.de.p, scale(j.haut, j.leve_m)), add(j.a.p, scale(j.haut, j.leve_m))]; // prettier-ignore
      return {
        p: k2 <= 0 ? vers(j.de.p, bas, k1) : k3 <= 0 ? vers(bas, fin, k2) : vers(fin, j.a.p, k3),
        q: qSlerp(j.de.q, j.a.q, k2),
      };
    }
    case 'bascule': {
      const q = qSlerp(j.de.q, j.a.q, doux(s / D));
      const bras = qRot(qConj(j.a.q), sub(j.a.p, j.pied));
      return { p: add(j.pied, qRot(q, bras)), q };
    }
  }
}

/** Pose d'une pièce à l'instant `t` : formule fermée. */
export function poseEn(x: Piece, heure: number): Pose {
  const t = x.periode ? heure % x.periode : heure;
  if (x.tourne) {
    const { centre, axe, hz, fin = Infinity } = x.tourne;
    const r = qAxeAngle(axe, 2 * Math.PI * ((hz * Math.min(t, fin)) % 1));
    return { p: add(centre, qRot(r, sub(x.depart.p, centre))), q: qMul(r, x.depart.q) };
  }
  let ici = x.depart;
  for (const j of x.trajets) {
    if (t <= j.t0) return ici;
    if (t < j.t1) return enRoute(j, t);
    ici = j.a;
  }
  return ici;
}

/** La pièce bouge-t-elle entre `a` et `b` ? */
export const bouge = (x: Piece, a: number, b: number): boolean =>
  !!x.tourne || !!x.periode || x.trajets.some((j) => j.t0 < b && j.t1 > a);

/** Nœud de l'index : boîte alignée sur les axes, deux enfants ou une poignée de pièces. */
interface Noeud {
  bas: Vec3;
  haut: Vec3;
  enfants: [Noeud, Noeud] | null;
  pieces: number[];
}

/** Au-delà, la distance à la boîte suffit (m). */
const LOIN = 6;
const PAS = 0.25;

export class Mobiles {
  private readonly tranches = new Map<number, Noeud | null>();
  /** Dernière pose calculée : le même instant est lu des dizaines de fois par pas. */
  private readonly memo: { t: number; pose: Pose; inv: Quat }[];
  private readonly rayons: number[];
  readonly altitudeMax: number;
  /** Boîtes lues depuis le début (mesure de l'index). */
  lues = 0;

  constructor(
    readonly pieces: readonly Piece[],
    R: number,
  ) {
    this.memo = pieces.map((x) => ({ t: NaN, pose: x.depart, inv: qConj(x.depart.q) }));
    this.rayons = pieces.map((x) => length(x.demi));
    this.altitudeMax = Math.max(0, ...pieces.flatMap((x, i) => [x.depart, ...x.trajets.map((j) => j.a)].map((q) => length(q.p) + this.rayons[i]! - R))); // prettier-ignore
  }

  private pose(i: number, t: number): { pose: Pose; inv: Quat } {
    const m = this.memo[i]!;
    if (m.t !== t) {
      m.t = t;
      m.pose = poseEn(this.pieces[i]!, t);
      m.inv = qConj(m.pose.q);
    }
    return m;
  }

  private distance(i: number, p: Vec3, t: number): number {
    this.lues++;
    const m = this.pose(i, t);
    return sdBoite(qRot(m.inv, sub(p, m.pose.p)), this.pieces[i]!.demi);
  }

  /** Index des pièces pendant la tranche de `t`, construit à la première demande. */
  private racine(t: number): Noeud | null {
    const k = Math.floor(t / REFLUX.tranche_s);
    let n = this.tranches.get(k);
    if (n === undefined) {
      if (this.tranches.size > 3) this.tranches.delete(this.tranches.keys().next().value!);
      n = this.batir(k * REFLUX.tranche_s, (k + 1) * REFLUX.tranche_s);
      this.tranches.set(k, n);
    }
    return n;
  }

  private batir(a: number, b: number): Noeud | null {
    const boites = this.pieces.map((x, i) => {
      const r = this.rayons[i]!;
      const bas = v3(Infinity, Infinity, Infinity);
      const haut = v3(-Infinity, -Infinity, -Infinity);
      const inclure = (q: Vec3, m: number): void => {
        bas.x = Math.min(bas.x, q.x - m);
        bas.y = Math.min(bas.y, q.y - m);
        bas.z = Math.min(bas.z, q.z - m);
        haut.x = Math.max(haut.x, q.x + m);
        haut.y = Math.max(haut.y, q.y + m);
        haut.z = Math.max(haut.z, q.z + m);
      };
      if (x.tourne) inclure(x.tourne.centre, length(sub(x.depart.p, x.tourne.centre)) + r);
      else {
        inclure(poseEn(x, a).p, r);
        inclure(poseEn(x, b).p, r);
        // En route : des points assez serrés, et de quoi couvrir l'écart entre deux.
        for (const j of x.trajets) {
          // Une micro-boucle passe par tous ses trajets.
          const [t0, t1] = x.periode ? [j.t0, j.t1] : [Math.max(a, j.t0), Math.min(b, j.t1)];
          if (t0 >= t1) continue;
          const n = Math.ceil((t1 - t0) / PAS);
          let avant = poseEn(x, t0).p;
          for (let k = 1; k <= n; k++) {
            const q = poseEn(x, t0 + ((t1 - t0) * k) / n).p;
            inclure(q, r + length(sub(q, avant)));
            avant = q;
          }
        }
      }
      return { i, bas, haut };
    });
    const monter = (l: typeof boites): Noeud => {
      const bas = v3(Math.min(...l.map((q) => q.bas.x)), Math.min(...l.map((q) => q.bas.y)), Math.min(...l.map((q) => q.bas.z))); // prettier-ignore
      const haut = v3(Math.max(...l.map((q) => q.haut.x)), Math.max(...l.map((q) => q.haut.y)), Math.max(...l.map((q) => q.haut.z))); // prettier-ignore
      if (l.length <= 4) return { bas, haut, enfants: null, pieces: l.map((q) => q.i) };
      const d = sub(haut, bas);
      const axe = d.x > d.y && d.x > d.z ? 'x' : d.y > d.z ? 'y' : 'z';
      l.sort((u, w) => u.bas[axe] + u.haut[axe] - w.bas[axe] - w.haut[axe]);
      const m = l.length >> 1;
      return { bas, haut, enfants: [monter(l.slice(0, m)), monter(l.slice(m))], pieces: [] };
    };
    return boites.length ? monter(boites) : null;
  }

  private chercher(p: Vec3, t: number, max: number): { s: number; i: number } {
    const out = { s: max, i: -1 };
    const descendre = (n: Noeud, d: number): void => {
      if (d >= out.s) return;
      if (d > LOIN) {
        out.s = d;
        out.i = -1;
        return;
      }
      if (n.enfants) {
        const [a, b] = n.enfants;
        const [da, db] = [ecart(a, p), ecart(b, p)];
        if (da < db) {
          descendre(a, da);
          descendre(b, db);
        } else {
          descendre(b, db);
          descendre(a, da);
        }
        return;
      }
      for (const i of n.pieces) {
        const s = this.distance(i, p, t);
        if (s < out.s) {
          out.s = s;
          out.i = i;
        }
      }
    };
    const r = this.racine(t);
    if (r) descendre(r, ecart(r, p));
    return out;
  }

  /** Distance à la pièce la plus proche ; loin d'elles, une borne sûre. */
  sdf(p: Vec3, t: number): number {
    return this.chercher(p, t, Infinity).s;
  }

  /** Pièce que touche `p` (ou une boule de rayon `r` autour de lui), ou null. */
  touche(p: Vec3, t: number, r = 0): Piece | null {
    const { i } = this.chercher(p, t, r + CONTACT);
    return i < 0 ? null : this.pieces[i]!;
  }
}

/** Écart (m) sous lequel un point appartient à la pièce. */
const CONTACT = 0.06;

/**
 * Vitesse (m/s) d'un point de la pièce sur le pas qui s'achève à `t` : son déplacement exact pendant
 * `dt`. `p` est la place du point au début du pas (`debut`), ou à la fin.
 */
export function vitesseSol(x: Piece, p: Vec3, t: number, dt: number, debut: boolean): Vec3 {
  const avant = Math.max(0, t - dt);
  if (dt <= 0 || !bouge(x, avant, t)) return v3();
  const [a, b] = debut ? [poseEn(x, avant), poseEn(x, t)] : [poseEn(x, t), poseEn(x, avant)];
  const autre = add(b.p, qRot(b.q, qRot(qConj(a.q), sub(p, a.p))));
  return scale(sub(autre, p), (debut ? 1 : -1) / dt);
}

/**
 * Emporte un corps posé sur la pièce (la Nasse) : place et orientation à `t`, d'après celles de
 * `t - dt`. La pièce et lui ne font qu'un bloc ; null si elle ne bouge pas.
 */
export function emporter(x: Piece, corps: Pose, t: number, dt: number): Pose | null {
  const avant = Math.max(0, t - dt);
  if (dt <= 0 || !bouge(x, avant, t)) return null;
  const [a, b] = [poseEn(x, avant), poseEn(x, t)];
  const tour = qMul(b.q, qConj(a.q));
  return { p: add(b.p, qRot(tour, sub(corps.p, a.p))), q: qNorm(qMul(tour, corps.q)) };
}

/** Distance d'un point à la boîte d'un nœud. */
function ecart(n: Noeud, p: Vec3): number {
  return Math.hypot(
    Math.max(n.bas.x - p.x, 0, p.x - n.haut.x),
    Math.max(n.bas.y - p.y, 0, p.y - n.haut.y),
    Math.max(n.bas.z - p.z, 0, p.z - n.haut.z),
  );
}
