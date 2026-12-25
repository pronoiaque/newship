/**
 * Les cinq formes auxquelles se réduit tout bâtiment (EVO-17), avec leur distance signée. Aucune ne
 * surestime : au pire, elles se croient un peu trop près. `src/modeles/batir.ts` dessine les mêmes.
 */
import { type Quat, qConj, qRot } from '../../physics/quat';
import { type Vec3, add, dot, scale, sub, v3 } from '../../physics/vec3';
import { sdBoite } from '../forme/sdf';
import type { Matiere } from './types';

export type Point2 = readonly [number, number];
export type Poly = readonly Point2[];

/** Où est posée une plaque : à plat, ou enroulée autour d'un axe vertical. */
export type Repere =
  | { genre: 'plan'; o: Vec3; u: Vec3; v: Vec3; n: Vec3 }
  /** u = angle × r, depuis l'angle `a` ; v = hauteur ; n = vers le dehors. */
  | { genre: 'arc'; cx: number; cz: number; r: number; a: number };

export type Forme3 =
  | { forme: 'bloc'; c: Vec3; demi: Vec3; q: Quat; arrondi: number }
  | { forme: 'tige'; a: Vec3; b: Vec3; r: number }
  /** Contour percé, d'épaisseur `e`. `dessin` : contour dessiné, s'il diffère (marches). */
  | { forme: 'plaque'; repere: Repere; contour: Poly; trous: readonly Poly[]; e: number; dessin?: Poly } // prettier-ignore
  /** Profil (rayon, hauteur) tourné autour d'un axe vertical. */
  | { forme: 'tour'; cx: number; cz: number; profil: Poly; e: number; a0?: number; a1?: number }
  | { forme: 'helice'; cx: number; cz: number; r0: number; r1: number; a0: number; a1: number; y0: number; y1: number; marche: number; e: number }; // prettier-ignore

export type Prim = Forme3 & {
  nom: string;
  matiere: Matiere;
  /** Dessinée sans être touchée, ou touchée sans être dessinée (barreaux d'une échelle). */
  seulement?: 'dessin' | 'contact';
};

/** Distance signée à un polygone, convexe ou non (négative dedans). */
export function sdPoly(poly: Poly, x: number, y: number): number {
  let d = Infinity;
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i]!;
    const [bx, by] = poly[j]!;
    const [ex, ey, wx, wy] = [bx - ax, by - ay, x - ax, y - ay];
    const k = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    const [qx, qy] = [wx - ex * k, wy - ey * k];
    d = Math.min(d, qx * qx + qy * qy);
    if (ay > y !== by > y && x < ax + (ex * (y - ay)) / ey) dedans = !dedans;
  }
  return Math.sqrt(d) * (dedans ? -1 : 1);
}

const TOUR = 2 * Math.PI;
/** Angle ramené dans [0, 2π[. */
const tour = (a: number): number => ((a % TOUR) + TOUR) % TOUR;

/** Milieu d'un contour en largeur, et les deux cercles qui l'encadrent : calculés une fois. */
interface Cercles {
  m: number;
  x: number;
  y: number;
  dedans: number;
  dehors: number;
}
const encadres = new WeakMap<Poly, Cercles>();
function encadrer(c: Poly): Cercles {
  let e = encadres.get(c);
  if (!e) {
    const [us, vs] = [c.map((p) => p[0]), c.map((p) => p[1])];
    const x = (Math.min(...us) + Math.max(...us)) / 2;
    const y = (Math.min(...vs) + Math.max(...vs)) / 2;
    const dehors = Math.max(...c.map((p) => Math.hypot(p[0] - x, p[1] - y)));
    encadres.set(c, (e = { m: x, x, y, dedans: -sdPoly(c, x, y), dehors }));
  }
  return e;
}

function plaque(p: Extract<Forme3, { forme: 'plaque' }>, q: Vec3): number {
  const r = p.repere;
  let u: number, v: number, w: number;
  let rho = 0;
  if (r.genre === 'plan') {
    const d = sub(q, r.o);
    [u, v, w] = [dot(d, r.u), dot(d, r.v), dot(d, r.n)];
  } else {
    const [dx, dz] = [q.x - r.cx, q.z - r.cz];
    rho = Math.hypot(dx, dz);
    // L'angle est compté depuis le milieu du contour : la coupure est à l'opposé.
    const { m } = encadrer(p.contour);
    const a = tour(Math.atan2(dz, dx) - r.a - m / r.r + Math.PI) - Math.PI;
    [u, v, w] = [m + a * r.r, q.y, rho - r.r];
  }
  // Loin de tout bord, seule l'épaisseur compte : on s'épargne le tour du contour.
  const c = encadrer(p.contour);
  const coeur = Math.hypot(u - c.x, v - c.y) - c.dedans;
  let d = coeur < -p.e ? coeur : sdPoly(p.contour, u, v);
  for (const t of p.trous) {
    const o = encadrer(t);
    const autour = Math.hypot(u - o.x, v - o.y) - o.dehors;
    d = Math.max(d, autour > p.e ? -autour : -sdPoly(t, u, v));
  }
  // Le long d'un arc, le chemin le plus court est la corde, pas l'arc.
  if (r.genre === 'arc' && d > 0) {
    const x = Math.min(d / (2 * r.r), Math.PI / 2);
    d *= Math.min(1, Math.sqrt(rho / r.r)) * (x > 1e-4 ? Math.sin(x) / x : 1);
  }
  const s = Math.abs(w) - p.e / 2;
  return Math.hypot(Math.max(d, 0), Math.max(s, 0)) + Math.min(Math.max(d, s), 0);
}

/** Écart (m) à une part de tour : 0 au bord, négatif dedans. `phi` compté depuis le début. */
function ecartAngle(phi: number, total: number, r: number): number {
  const dehors = Math.max(-phi, phi - total);
  if (dehors > 0) return dehors < Math.PI / 2 ? r * Math.sin(dehors) : r;
  return -r * Math.sin(Math.min(Math.PI / 2, phi, total - phi));
}

function revolution(p: Extract<Forme3, { forme: 'tour' }>, q: Vec3): number {
  const [dx, dz] = [q.x - p.cx, q.z - p.cz];
  const r = Math.hypot(dx, dz);
  let d = Infinity;
  for (let i = 1; i < p.profil.length; i++) {
    const [ax, ay] = p.profil[i - 1]!;
    const [bx, by] = p.profil[i]!;
    const [ex, ey, wx, wy] = [bx - ax, by - ay, r - ax, q.y - ay];
    const k = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    d = Math.min(d, Math.hypot(wx - ex * k, wy - ey * k));
  }
  d -= p.e / 2;
  if (p.a0 === undefined || p.a1 === undefined) return d;
  const total = p.a1 - p.a0;
  // Origine au milieu de la part, pour couper à l'opposé.
  const phi = tour(Math.atan2(dz, dx) - (p.a0 + p.a1) / 2 + Math.PI) - Math.PI + total / 2;
  return Math.max(d, ecartAngle(phi, total, r));
}

/** Hauteur de la ligne de marche : à mi-hauteur des marches, à 5 cm près d'elles au plus. */
export function ligneHelice(p: Extract<Forme3, { forme: 'helice' }>, phi: number): number {
  const total = Math.abs(p.a1 - p.a0);
  const m = p.marche;
  const f = (phi / total) * ((p.y1 - p.y0) / m);
  return Math.min(p.y1, p.y0 + m * (m <= MARCHE_LISSE_M ? f + 0.5 : Math.floor(f + 1e-6) + 1));
}

/** Marche la plus haute que l'on monte sans sauter : en dessous, le contact est une pente lisse. */
export const MARCHE_LISSE_M = 0.11;

function helice(p: Extract<Forme3, { forme: 'helice' }>, q: Vec3): number {
  const [dx, dz] = [q.x - p.cx, q.z - p.cz];
  const r = Math.hypot(dx, dz);
  const total = Math.abs(p.a1 - p.a0);
  const phi0 = tour((Math.atan2(dz, dx) - p.a0) * Math.sign(p.a1 - p.a0));
  const dr = Math.max(r - p.r1, p.r0 - r);
  // Vers l'axe, la vis est de plus en plus raide : la distance verticale compte de moins en moins.
  const pente = (p.y1 - p.y0) / total / Math.max(Math.min(r, p.r0), 1e-3);
  const cos = 1 / Math.hypot(1, pente);
  let mieux = Infinity;
  for (let phi = phi0 - TOUR; phi < total + TOUR; phi += TOUR) {
    const h = ligneHelice(p, Math.min(total * 0.999999, Math.max(0, phi)));
    const bas = p.e > 0 ? (h - p.e - q.y) * cos : p.y0 - q.y;
    const dv = Math.max((q.y - h) * cos, bas);
    const d = Math.hypot(Math.max(dr, 0), Math.max(dv, 0)) + Math.min(Math.max(dr, dv), 0);
    // Le bout est perpendiculaire à la verticale : on contourne son arête en rond.
    const bout = ecartAngle(phi, total, r);
    mieux = Math.min(mieux, Math.max(d, Math.hypot(Math.max(bout, 0), Math.max(dv, 0)) || bout));
  }
  return mieux;
}

/** Distance signée à une forme, dans le repère du plan. */
export function sdPrim(p: Forme3, q: Vec3): number {
  switch (p.forme) {
    case 'bloc':
      return sdBoite(qRot(qConj(p.q), sub(q, p.c)), p.demi, p.arrondi);
    case 'tige': {
      const [ab, aq] = [sub(p.b, p.a), sub(q, p.a)];
      const k = Math.min(1, Math.max(0, dot(aq, ab) / Math.max(dot(ab, ab), 1e-9)));
      const d = sub(aq, scale(ab, k));
      return Math.hypot(d.x, d.y, d.z) - p.r;
    }
    case 'plaque':
      return plaque(p, q);
    case 'tour':
      return revolution(p, q);
    case 'helice':
      return helice(p, q);
  }
}

/** Point d'une plaque : `u`, `v` dans le contour, `w` hors du plan moyen. */
export function surPlaque(r: Repere, u: number, v: number, w: number): Vec3 {
  if (r.genre === 'plan') return add(r.o, add(add(scale(r.u, u), scale(r.v, v)), scale(r.n, w)));
  const a = r.a + u / r.r;
  return v3(r.cx + (r.r + w) * Math.cos(a), v, r.cz + (r.r + w) * Math.sin(a));
}

export interface Boite {
  bas: Vec3;
  haut: Vec3;
}

/** Boîte qui contient la forme (repère du plan). */
export function boiteDe(p: Forme3): Boite {
  const pts: Vec3[] = [];
  let marge = 0;
  if (p.forme === 'bloc') {
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const z of [-1, 1])
          pts.push(add(p.c, qRot(p.q, v3(x * p.demi.x, y * p.demi.y, z * p.demi.z))));
  } else if (p.forme === 'tige') {
    pts.push(p.a, p.b);
    marge = p.r;
  } else if (p.forme === 'plaque') {
    for (const c of [p.contour, p.dessin ?? []])
      c.forEach(([u, v], i) => {
        const [u1, v1] = c[(i + 1) % c.length]!;
        const n = p.repere.genre === 'arc' ? Math.ceil(Math.abs(u1 - u) / 0.2) + 1 : 1;
        for (let k = 0; k < n; k++)
          for (const w of [-p.e / 2, p.e / 2])
            pts.push(surPlaque(p.repere, u + ((u1 - u) * k) / n, v + ((v1 - v) * k) / n, w));
      });
    marge = p.repere.genre === 'arc' ? 0.02 : 0;
  } else {
    const r = p.forme === 'tour' ? Math.max(...p.profil.map((x) => x[0])) + p.e / 2 : p.r1;
    const ys = p.forme === 'tour' ? p.profil.map((x) => x[1]) : [p.y0 - p.e, p.y1 + p.marche];
    marge = p.forme === 'tour' ? p.e / 2 : 0;
    for (const y of ys) pts.push(v3(p.cx - r, y, p.cz - r), v3(p.cx + r, y, p.cz + r));
  }
  const f = (k: 'x' | 'y' | 'z', g: typeof Math.min, s: number): number =>
    g(...pts.map((q) => q[k])) + s * marge;
  return {
    bas: v3(f('x', Math.min, -1), f('y', Math.min, -1), f('z', Math.min, -1)),
    haut: v3(f('x', Math.max, 1), f('y', Math.max, 1), f('z', Math.max, 1)),
  };
}

export const ecartBoite = (b: Boite, q: Vec3): number =>
  Math.hypot(
    Math.max(b.bas.x - q.x, 0, q.x - b.haut.x),
    Math.max(b.bas.y - q.y, 0, q.y - b.haut.y),
    Math.max(b.bas.z - q.z, 0, q.z - b.haut.z),
  );
