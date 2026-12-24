/**
 * Maillage des pièces tournées (EVO-12), à partir des mêmes profils que le contact : faces, tranches
 * des portes et bouts de secteur. Logique pure, sans Babylon.
 */
import { type Vec3, add, cross, normalize, scale, sub, v3 } from '../../../physics/vec3';
import { Barre, type Bois, type Element, Helice, Paroi, type Trou, Tore } from './tournage';

export interface Brut {
  positions: number[];
  normales: number[];
  couleurs: number[];
  indices: number[];
}

export const brutVide = (): Brut => ({ positions: [], normales: [], couleurs: [], indices: [] });

type RVB = readonly [number, number, number];

/** Teinte, et nature du grain (canal alpha : 0 bois, 0,5 fibre, 1 métal). */
export const TEINTES: Record<Bois, { c: RVB; grain: number }> = {
  bois: { c: [0.5, 0.35, 0.21], grain: 0 },
  clair: { c: [0.68, 0.52, 0.34], grain: 0 },
  sombre: { c: [0.24, 0.17, 0.12], grain: 0 },
  bronze: { c: [0.66, 0.44, 0.2], grain: 1 },
  fil: { c: [0.88, 0.74, 0.48], grain: 0.5 },
  laine: { c: [0.72, 0.64, 0.5], grain: 0.5 },
  lueur: { c: [1, 0.77, 0.48], grain: 0.5 },
};

const TOUR = 2 * Math.PI;
/** Au-delà de cet angle entre deux facettes, l'arête reste vive (cosinus). */
const VIVE = 0.86;

class Plume {
  constructor(
    readonly b: Brut,
    private readonly m: Bois,
  ) {}

  sommet(p: Vec3, n: Vec3): number {
    const { b } = this;
    const { c, grain } = TEINTES[this.m];
    b.positions.push(p.x, p.y, p.z);
    b.normales.push(n.x, n.y, n.z);
    b.couleurs.push(c[0], c[1], c[2], grain);
    return b.positions.length / 3 - 1;
  }

  /** Quadrilatère (dans l'ordre du tour) tourné du côté de ses normales. */
  quad(p: readonly [Vec3, Vec3, Vec3, Vec3], n: readonly [Vec3, Vec3, Vec3, Vec3]): void {
    const i = p.map((q, k) => this.sommet(q, n[k]!)) as [number, number, number, number];
    const v = add(cross(sub(p[1], p[0]), sub(p[2], p[0])), cross(sub(p[2], p[0]), sub(p[3], p[0])));
    // Babylon : sens horaire vu du dehors.
    const envers = v.x * n[0].x + v.y * n[0].y + v.z * n[0].z > 0;
    const [a, b, c, d] = i;
    if (envers) this.b.indices.push(a, c, b, a, d, c);
    else this.b.indices.push(a, b, c, a, c, d);
  }
}

interface Arete {
  r0: number;
  y0: number;
  r1: number;
  y1: number;
  /** Normales sortantes aux deux bouts (r, y). */
  n0: readonly [number, number];
  n1: readonly [number, number];
}

const polaire = (r: number, a: number, y: number): Vec3 => v3(r * Math.cos(a), y, r * Math.sin(a));

/** Arêtes du profil : normales lissées, coupées aux bords des portes et tous les `pas` mètres. */
function aretes(x: Paroi): Arete[] {
  const { trous = [], pas = 1000 } = x.options;
  const out: Arete[] = [];
  for (const c of x.contours) {
    const n = c.length;
    const normales = c.map(([r, y], i) => {
      const [r1, y1] = c[(i + 1) % n]!;
      const l = Math.hypot(r1 - r, y1 - y) || 1;
      const [a, b] = [(y1 - y) / l, -(r1 - r) / l];
      const [mr, my] = [(r + r1) / 2, (y + y1) / 2];
      const s = x.profil(mr + a * 0.01, my + b * 0.01) > 0 ? 1 : -1;
      return [a * s, b * s] as const;
    });
    c.forEach(([r, y], i) => {
      const [r1, y1] = c[(i + 1) % n]!;
      if ((r < 1e-6 && r1 < 1e-6) || Math.hypot(r1 - r, y1 - y) < 1e-6) return;
      const ici = normales[i]!;
      const joint = (v: readonly [number, number]): readonly [number, number] => {
        if (v[0] * ici[0] + v[1] * ici[1] < VIVE) return ici;
        const l = Math.hypot(v[0] + ici[0], v[1] + ici[1]);
        return [(v[0] + ici[0]) / l, (v[1] + ici[1]) / l];
      };
      const [na, nb] = [joint(normales[(i + n - 1) % n]!), joint(normales[(i + 1) % n]!)];
      const coupes = new Set([0, 1]);
      for (const t of trous) {
        if (r !== r1) for (const v of t.r) coupes.add((v - r) / (r1 - r));
        if (y !== y1) for (const v of t.y) coupes.add((v - y) / (y1 - y));
      }
      const m = Math.ceil(Math.hypot(r1 - r, y1 - y) / pas);
      for (let k = 1; k < m; k++) coupes.add(k / m);
      const l = [...coupes].filter((k) => k >= 0 && k <= 1).sort((a, b) => a - b);
      for (let k = 0; k + 1 < l.length; k++) {
        const [u, v] = [l[k]!, l[k + 1]!];
        if (v - u < 1e-7) continue;
        const mel = (w: number): readonly [number, number] => [na[0] + (nb[0] - na[0]) * w, na[1] + (nb[1] - na[1]) * w]; // prettier-ignore
        out.push({ r0: r + (r1 - r) * u, y0: y + (y1 - y) * u, r1: r + (r1 - r) * v, y1: y + (y1 - y) * v, n0: mel(u), n1: mel(v) }); // prettier-ignore
      }
    });
  }
  return out;
}

const tour = (a: number): number => ((a % TOUR) + TOUR) % TOUR;
const ecart = (a: number, b: number): number => Math.abs(tour(a - b + Math.PI) - Math.PI);

/** Tranches horizontales du profil : trapèzes [y0, y1, rayons intérieurs et extérieurs]. */
function tranches(x: Paroi, borne?: Trou): [number, number, number, number, number, number][] {
  const pts = x.contours.flat();
  const ys = [...pts.map((p) => p[1]), ...(borne ? borne.y : [])]
    .filter((y) => !borne || (y >= borne.y[0] && y <= borne.y[1]))
    .sort((a, b) => a - b);
  const out: [number, number, number, number, number, number][] = [];
  for (let i = 0; i + 1 < ys.length; i++) {
    const [a, b] = [ys[i]!, ys[i + 1]!];
    if (b - a < 1e-6) continue;
    const m = (a + b) / 2;
    const cr: { m: number; a: number; b: number }[] = [];
    for (const c of x.contours)
      c.forEach(([r, y], k) => {
        const [r1, y1] = c[(k + 1) % c.length]!;
        if (y > m === y1 > m) return;
        const en = (v: number): number => r + ((r1 - r) * (v - y)) / (y1 - y);
        cr.push({ m: en(m), a: en(a), b: en(b) });
      });
    cr.sort((u, v) => u.m - v.m);
    const lim = (r: number): number => (borne ? Math.max(borne.r[0], Math.min(borne.r[1], r)) : r);
    for (let k = 0; k + 1 < cr.length; k += 2) {
      const [u, v] = [cr[k]!, cr[k + 1]!];
      const q = [lim(u.a), lim(v.a), lim(u.b), lim(v.b)] as const;
      if (q[1] - q[0] + q[3] - q[2] > 1e-6) out.push([a, b, ...q]);
    }
  }
  return out;
}

/** Un pas par arête du profil : l'ouvrage se bâtit sans figer l'image. */
function* paroi(b: Brut, x: Paroi): Generator<void> {
  const plume = new Plume(b, x.matiere);
  const { trous = [], secteur, cotes = 48, q } = x.options;
  const tournee = (n: Vec3): Vec3 => (q ? sub(x.versGroupe(n), x.versGroupe(v3())) : n);
  const P = (r: number, a: number, y: number): Vec3 => x.versGroupe(polaire(r, a, y));
  const quad = (p: [Vec3, Vec3, Vec3, Vec3], n: [Vec3, Vec3, Vec3, Vec3]): void => plume.quad(p, n);

  // Découpe du tour : pas régulier, plus les bords des portes et du secteur.
  let angles: number[] = Array.from({ length: cotes }, (_, i) => (i / cotes) * TOUR);
  const bords = trous.flatMap((t) => [t.a - t.demi, t.a + t.demi]);
  if (secteur) bords.push(secteur.a - secteur.demi, secteur.a + secteur.demi);
  // Un sommet régulier trop près d'un bord lui cède la place.
  const min = TOUR / cotes / 5;
  angles = angles.filter((a) => bords.every((c) => ecart(a, c) > min));
  angles = [...angles, ...bords.map(tour)].sort((a, c) => a - c);
  const pas = angles
    .map((a, i) => [a, i + 1 < angles.length ? angles[i + 1]! : angles[0]! + TOUR] as const)
    .filter(([a, c]) => c - a > 1e-7 && (!secteur || ecart((a + c) / 2, secteur.a) < secteur.demi));
  const dans = (t: Trou, a: number): boolean => ecart(a, t.a) < t.demi;

  for (const e of aretes(x)) {
    yield;
    const [mr, my] = [(e.r0 + e.r1) / 2, (e.y0 + e.y1) / 2];
    const ici = trous.filter((t) => mr > t.r[0] + 1e-6 && mr < t.r[1] - 1e-6 && my > t.y[0] + 1e-6 && my < t.y[1] - 1e-6); // prettier-ignore
    for (const [a, c] of pas) {
      if (ici.some((t) => dans(t, (a + c) / 2))) continue;
      const n = (k: readonly [number, number], u: number): Vec3 => tournee(normalize(polaire(k[0], u, k[1]))); // prettier-ignore
      quad(
        [P(e.r0, a, e.y0), P(e.r0, c, e.y0), P(e.r1, c, e.y1), P(e.r1, a, e.y1)],
        [n(e.n0, a), n(e.n0, c), n(e.n1, c), n(e.n1, a)],
      );
    }
  }
  /** Face plane d'un demi-plan passant par l'axe. */
  const plan = (a: number, sens: number, borne?: Trou): void => {
    const n = tournee(v3(-Math.sin(a) * sens, 0, Math.cos(a) * sens));
    for (const [y0, y1, ra, rb, rc, rd] of tranches(x, borne))
      quad([P(ra, a, y0), P(rb, a, y0), P(rd, a, y1), P(rc, a, y1)], [n, n, n, n]);
  };
  if (secteur) {
    plan(secteur.a - secteur.demi, -1);
    plan(secteur.a + secteur.demi, 1);
  }
  for (const t of trous) {
    plan(t.a - t.demi, 1, t);
    plan(t.a + t.demi, -1, t);
    // Haut, bas, fond et dessus de la porte, là où la matière commence juste derrière.
    const secteurs = pas.filter(([a, c]) => dans(t, (a + c) / 2));
    const pts = x.contours.flat();
    const EPS = 1e-4;
    const uniq = (l: number[]): number[] => [...new Set(l)].sort((a, c) => a - c);
    for (const s of [0, 1] as const) {
      const sens = s ? -1 : 1;
      const y = t.y[s];
      const rs = uniq([...coupesA(x, y - sens * EPS), t.r[0], t.r[1]]).filter((r) => r >= t.r[0] && r <= t.r[1]); // prettier-ignore
      for (let i = 0; i + 1 < rs.length; i++) {
        const [r0, r1] = [rs[i]!, rs[i + 1]!];
        const m = (r0 + r1) / 2;
        if (x.profil(m, y - sens * EPS) >= 0 || x.profil(m, y + sens * EPS) >= 0) continue;
        const n = tournee(v3(0, sens, 0));
        for (const [a, c] of secteurs) quad([P(r0, a, y), P(r0, c, y), P(r1, c, y), P(r1, a, y)], [n, n, n, n]); // prettier-ignore
      }
      const r = t.r[s];
      const ys = uniq([...pts.map((p) => p[1]), t.y[0], t.y[1]]).filter((v) => v >= t.y[0] && v <= t.y[1]); // prettier-ignore
      for (let i = 0; i + 1 < ys.length; i++) {
        const [y0, y1] = [ys[i]!, ys[i + 1]!];
        const m = (y0 + y1) / 2;
        if (r <= 0 || x.profil(r - sens * EPS, m) >= 0 || x.profil(r + sens * EPS, m) >= 0) continue; // prettier-ignore
        const n = (a: number): Vec3 => tournee(polaire(sens, a, 0));
        for (const [a, c] of secteurs) quad([P(r, a, y0), P(r, c, y0), P(r, c, y1), P(r, a, y1)], [n(a), n(c), n(c), n(a)]); // prettier-ignore
      }
    }
  }
}

/** Rayons où le profil est coupé à la hauteur `y`. */
function coupesA(x: Paroi, y: number): number[] {
  const out: number[] = [];
  for (const c of x.contours)
    c.forEach(([r, ya], k) => {
      const [r1, yb] = c[(k + 1) % c.length]!;
      if (ya > y !== yb > y) out.push(r + ((r1 - r) * (y - ya)) / (yb - ya));
    });
  return out;
}

/** Tube le long d'une ligne ; `cotes` pans, bouts bombés. */
function tube(
  b: Brut,
  m: Bois,
  ligne: readonly Vec3[],
  rayon: (k: number) => number,
  cotes: number,
): void {
  const plume = new Plume(b, m);
  const n = ligne.length;
  const axe = (i: number): Vec3 => normalize(sub(ligne[Math.min(n - 1, i + 1)]!, ligne[Math.max(0, i - 1)]!)); // prettier-ignore
  let u = normalize(cross(Math.abs(axe(0).y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), axe(0)));
  const anneaux: number[] = [];
  const poser = (c: Vec3, r: number, d: Vec3, pente: number): void => {
    // Le repère suit la ligne sans se tordre.
    u = normalize(sub(u, scale(d, u.x * d.x + u.y * d.y + u.z * d.z)));
    const v = cross(d, u);
    anneaux.push(b.positions.length / 3);
    for (let i = 0; i <= cotes; i++) {
      const a = (i / cotes) * TOUR;
      const k = add(scale(u, Math.cos(a)), scale(v, Math.sin(a)));
      plume.sommet(add(c, scale(k, r)), normalize(add(scale(k, Math.sqrt(1 - pente * pente)), scale(d, pente)))); // prettier-ignore
    }
  };
  const [ra, rb] = [rayon(0), rayon(1)];
  const [da, db] = [axe(0), axe(n - 1)];
  for (const k of [0.98, 0.7]) poser(sub(ligne[0]!, scale(da, ra * k)), ra * Math.sqrt(1 - k * k), da, -k); // prettier-ignore
  ligne.forEach((p, i) => poser(p, rayon(i / (n - 1)), axe(i), 0));
  for (const k of [0.7, 0.98]) poser(add(ligne[n - 1]!, scale(db, rb * k)), rb * Math.sqrt(1 - k * k), db, k); // prettier-ignore
  for (let j = 0; j + 1 < anneaux.length; j++)
    for (let i = 0; i < cotes; i++) {
      const [p, q] = [anneaux[j]! + i, anneaux[j + 1]! + i];
      b.indices.push(p, q, p + 1, p + 1, q, q + 1);
    }
}

/** Segments par tour et pans d'un fil enroulé : `VueOutil` retire le fil par segments entiers. */
export const finesseFil = (e: Helice): { segments: number; pans: number } =>
  e.r < 0.5 ? { segments: 64, pans: 6 } : { segments: 96, pans: 10 };

/** Maille une pièce d'un trait. */
export function maillerElement(b: Brut, e: Element): void {
  const g = etapes(b, e);
  while (!g.next().done);
}

/** Maille une pièce par petites étapes. */
export function* etapes(b: Brut, e: Element): Generator<void> {
  if (e instanceof Paroi) yield* paroi(b, e);
  else if (e instanceof Barre) {
    const court = Math.max(e.ra, e.rb);
    tube(b, e.matiere, [e.a, e.b], (k) => e.ra + (e.rb - e.ra) * k, court > 0.6 ? 16 : court > 0.15 ? 10 : 6); // prettier-ignore
  } else if (e instanceof Tore) {
    const n = Math.ceil(Math.max(32, e.R * 2.2));
    const l = Array.from({ length: n + 1 }, (_, i) => polaire(e.R, (i / n) * TOUR, e.y));
    tube(b, e.matiere, l, () => e.r, 8);
  } else if (e instanceof Helice) {
    // Du dernier tour au premier : ce qui est parti est toujours la fin de la liste.
    const { segments, pans } = finesseFil(e);
    const n = Math.round(((e.phi1 - e.phi0) / TOUR) * segments);
    const l = Array.from({ length: n + 1 }, (_, i) =>
      e.point(e.phi1 + ((e.phi0 - e.phi1) * i) / n),
    );
    tube(b, e.matiere, l, () => e.r, pans);
  }
}
