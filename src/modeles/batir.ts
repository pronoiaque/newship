/**
 * Dessin des bâtiments (EVO-17), sans Babylon : les formes mêmes que touche le joueur, en triangles.
 * Chaque triangle va dehors (la coque, vue de loin) ou dedans (dessiné quand on peut le voir) ; les
 * coins sombres et la lueur des lampes sont peints dans les sommets, une fois pour toutes.
 */
import palette from '../../content/palette-claie.json';
import { qRot } from '../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import type { Bati } from '../monde/batir/batis';
import { bouger, pieceEn, versAngle } from '../monde/batir/compiler';
import type { Porte } from '../monde/batir/portes';
import {
  type Forme3,
  type Poly,
  type Prim,
  boiteDe,
  sdPoly,
  sdPrim,
  surPlaque,
} from '../monde/batir/prims';
import type { Matiere } from '../monde/batir/types';
import { fabriquer } from './objets';

const P = palette.couleurs;
export const TEINTES: Readonly<Record<Matiere, string>> = {
  osier: P.osier_clair,
  osier_fonce: P.osier_fonce,
  chaume: '#a98d5c',
  bois: P.bois,
  bois_clair: P.bois_clair,
  corde: P.corde,
  toile: '#6f9a92',
  toile_ocre: P.toile_ocre,
  toile_ecrue: P.toile_ecrue,
  cuivre: P.cuivre,
  argile: P.argile,
  pierre: P.pierre,
  suie: P.suie,
  mousse: '#6f9a4e',
  rouge: P.teinture_rouge,
  indigo: P.teinture_indigo,
  ivoire: P.ivoire,
  treillis: '#d9cfb6',
  nacre: '#cdc9d6',
  cyan: '#4fb0b4',
  resine: '#ffc66a',
  fil: '#8ff0ea',
};
/** Matières tressées : elles portent la texture de vannerie. */
const TRESSEES: ReadonlySet<Matiere> = new Set(['osier', 'osier_fonce', 'chaume', 'corde', 'treillis']); // prettier-ignore
const LUISENT: ReadonlySet<Matiere> = new Set(['resine', 'fil']);
/** Un brin de fil luit, il n'éclaire pas une pièce comme une lanterne. */
const LUEUR_FIL = 0.03;
/** Côté d'une maille de vannerie (m). */
const MAILLE_M = 0.5;
/** Largeur d'une planche (m). */
const PLANCHE_M = 0.24;
/** Une lampe éclaire plus blanc qu'elle ne paraît. */
const blanchir = (c: readonly number[]): number[] => c.map((x) => 0.45 * x + 0.5);

export const GROUPES = ['coque-tresse', 'coque-uni', 'dedans-tresse', 'dedans-uni', 'lueur'] as const; // prettier-ignore
export type Groupe = (typeof GROUPES)[number];

export interface MaillageBati {
  positions: number[];
  normales: number[];
  couleurs: number[];
  uvs: number[];
  indices: number[];
}
export const maillageVide = (): MaillageBati => ({ positions: [], normales: [], couleurs: [], uvs: [], indices: [] }); // prettier-ignore

interface Sommet {
  p: Vec3;
  n: Vec3;
  uv: readonly [number, number];
}
/** Reçoit une facette : trois ou quatre sommets, dans n'importe quel sens. */
type Facette = (s: readonly Sommet[]) => void;

const rgb = (hex: string): [number, number, number] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

const sommet = (p: Vec3, n: Vec3, u = 0, v = 0): Sommet => ({ p, n, uv: [u, v] });

/** Découpe une facette à quatre coins en morceaux d'au plus `pas` mètres : la lumière est aux coins. */
function carreau(
  f: Facette,
  [a, b, c, d]: readonly [Sommet, Sommet, Sommet, Sommet],
  pas = 0.45,
): void {
  // prettier-ignore
  const n = Math.max(1, Math.ceil(Math.max(length(sub(b.p, a.p)), length(sub(c.p, d.p))) / pas));
  const m = Math.max(1, Math.ceil(Math.max(length(sub(d.p, a.p)), length(sub(c.p, b.p))) / pas));
  const entre = (x: Sommet, y: Sommet, k: number): Sommet => ({
    p: add(x.p, scale(sub(y.p, x.p), k)),
    n: normalize(add(scale(x.n, 1 - k), scale(y.n, k))),
    uv: [x.uv[0] + (y.uv[0] - x.uv[0]) * k, x.uv[1] + (y.uv[1] - x.uv[1]) * k],
  });
  const en = (i: number, j: number): Sommet => entre(entre(a, b, i / n), entre(d, c, i / n), j / m);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) f([en(i, j), en(i + 1, j), en(i + 1, j + 1), en(i, j + 1)]);
}

/** Bords haut et bas de ce que la bande [u0, u1] garde d'un contour : [v en u0, v en u1]. */
function bords(poly: Poly, u0: number, u1: number): [number, number][] {
  const m = (u0 + u1) / 2;
  const out: [number, number][] = [];
  poly.forEach(([ax, ay], i) => {
    const [bx, by] = poly[(i + 1) % poly.length]!;
    if (ax > m === bx > m) return;
    const en = (u: number): number => ay + ((by - ay) * (u - ax)) / (bx - ax);
    out.push([en(u0), en(u1)]);
  });
  return out.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
}

/** Plaque percée : bandes verticales entre les sommets, puis la tranche. */
function plaque(p: Extract<Forme3, { forme: 'plaque' }>, f: Facette): void {
  const contour = p.dessin ?? p.contour;
  const r = p.repere;
  const arc = r.genre === 'arc';
  const pasU = arc ? 0.22 : 0.45;
  // Un trou de porte descend sous le mur : le dessin s'arrête au pied.
  const pied = Math.min(...contour.map((x) => x[1]));
  const trous = p.trous.map((l) => l.map(([u, v]) => [u, Math.max(v, pied)] as const));
  const tous = [contour, ...trous];
  const [min, max] = [Math.min(...contour.map((x) => x[0])), Math.max(...contour.map((x) => x[0]))];
  const coupes = [...new Set(tous.flat().map((x) => Math.round(x[0] * 1e4) / 1e4))].filter((u) => u >= min - 1e-4 && u <= max + 1e-4).sort((a, b) => a - b); // prettier-ignore
  // Un plancher se dessine en planches.
  if (r.genre === 'plan' && r.n.y > 0.99)
    for (let k = Math.ceil(min / PLANCHE_M); k * PLANCHE_M < max; k++) coupes.push(k * PLANCHE_M);
  coupes.sort((a, b) => a - b);
  const us: number[] = [];
  coupes.forEach((u, i) => {
    const s = coupes[i + 1];
    if (s === undefined) return void us.push(u);
    const n = Math.max(1, Math.ceil((s - u) / pasU));
    for (let k = 0; k < n; k++) us.push(u + ((s - u) * k) / n);
  });
  const normale = (u: number): Vec3 => {
    if (r.genre === 'plan') return r.n;
    const a = r.a + u / r.r;
    return v3(Math.cos(a), 0, Math.sin(a));
  };
  const face = (u: number, v: number, s: number): Sommet =>
    sommet(surPlaque(r, u, v, (s * p.e) / 2), scale(normale(u), s), u / MAILLE_M, v / MAILLE_M);
  for (let i = 0; i + 1 < us.length; i++) {
    const [u0, u1] = [us[i]!, us[i + 1]!];
    if (u1 - u0 < 1e-4) continue;
    const c = bords(contour, u0, u1);
    let pleins: [[number, number], [number, number]][] = [];
    for (let k = 0; k + 1 < c.length; k += 2) pleins.push([c[k]!, c[k + 1]!]);
    const mil = (x: [number, number]): number => x[0] + x[1];
    for (const trou of trous) {
      const t = bords(trou, u0, u1);
      for (let k = 0; k + 1 < t.length; k += 2) {
        const [bas, haut] = [t[k]!, t[k + 1]!];
        pleins = pleins.flatMap(([a, b]) => {
          if (mil(haut) <= mil(a) || mil(bas) >= mil(b)) return [[a, b]];
          const reste: typeof pleins = [];
          if (mil(bas) > mil(a) + 1e-4) reste.push([a, bas]);
          if (mil(haut) < mil(b) - 1e-4) reste.push([haut, b]);
          return reste;
        });
      }
    }
    for (const [a, b] of pleins)
      for (const s of [1, -1])
        carreau(f, [face(u0, a[0], s), face(u1, a[1], s), face(u1, b[1], s), face(u0, b[0], s)]);
  }
  // Tranche : le tour du contour, et celui de chaque trou.
  tous.forEach((poly, k) => {
    const vers = k ? -1 : 1;
    poly.forEach(([ax, ay], i) => {
      const [bx, by] = poly[(i + 1) % poly.length]!;
      const l = Math.hypot(bx - ax, by - ay);
      if (l < 1e-5) return;
      // On coupe aux mêmes endroits que les faces : un trou n'emporte que son morceau de bord.
      const ks = [0, 1];
      if (Math.abs(bx - ax) > 1e-4)
        for (const u of us) {
          const g = (u - ax) / (bx - ax);
          if (g > 1e-4 && g < 1 - 1e-4) ks.push(g);
        }
      ks.sort((a, b) => a - b);
      // Vers le vide : on tâte de quel côté du bord est la matière.
      let [nx, ny] = [(by - ay) / l, -(bx - ax) / l];
      const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
      if (sdPoly(poly, mx + nx * 1e-3, my + ny * 1e-3) * vers < 0) [nx, ny] = [-nx, -ny];
      for (let q = 0; q + 1 < ks.length; q++) {
        const [k0, k1] = [ks[q]!, ks[q + 1]!];
        const g = (k0 + k1) / 2;
        const [gx, gy] = [ax + (bx - ax) * g, ay + (by - ay) * g];
        if (k ? sdPoly(contour, gx, gy) > -1e-4 : trous.some((t) => sdPoly(t, gx, gy) < 1e-4))
          continue;
        const bord = (g: number, s: number): Sommet => {
          const [u, v] = [ax + (bx - ax) * g, ay + (by - ay) * g];
          const o = surPlaque(r, u, v, 0);
          const d = normalize(sub(surPlaque(r, u + nx * 1e-3, v + ny * 1e-3, 0), o));
          return sommet(surPlaque(r, u, v, (s * p.e) / 2), d, (l * g) / MAILLE_M, (s * p.e) / 2 / MAILLE_M); // prettier-ignore
        };
        carreau(f, [bord(k0, -1), bord(k1, -1), bord(k1, 1), bord(k0, 1)]);
      }
    });
  });
}

function bloc(p: Extract<Forme3, { forme: 'bloc' }>, f: Facette): void {
  const { demi, c, q } = p;
  const r = Math.min(p.arrondi, demi.x, demi.y, demi.z);
  const cotes = (h: number): number[] => {
    if (r < 0.004) return [-h, h];
    const k = h - r;
    const l = [-h, -k - r * 0.55, -k, k, k + r * 0.55, h];
    return k < 1e-3 ? [-h, -r * 0.55, 0, r * 0.55, h] : l;
  };
  const h = [demi.x, demi.y, demi.z];
  for (let axe = 0; axe < 3; axe++)
    for (const s of [-1, 1]) {
      const [i, j] = [(axe + 1) % 3, (axe + 2) % 3];
      const [ci, cj] = [cotes(h[i]!), cotes(h[j]!)];
      const en = (a: number, b: number): Sommet => {
        const l = [0, 0, 0];
        [l[axe], l[i], l[j]] = [s * h[axe]!, a, b];
        const plat = v3(axe === 0 ? s : 0, axe === 1 ? s : 0, axe === 2 ? s : 0);
        let [pt, n] = [v3(l[0], l[1], l[2]), plat];
        if (r >= 0.004) {
          const d = l.map((x, k) => Math.max(-(h[k]! - r), Math.min(h[k]! - r, x)));
          const dedans = v3(d[0], d[1], d[2]);
          n = normalize(sub(pt, dedans));
          pt = add(dedans, scale(n, r));
        }
        return sommet(add(c, qRot(q, pt)), qRot(q, n), a / MAILLE_M, b / MAILLE_M);
      };
      for (let x = 0; x + 1 < ci.length; x++)
        for (let y = 0; y + 1 < cj.length; y++)
          carreau(f, [en(ci[x]!, cj[y]!), en(ci[x + 1]!, cj[y]!), en(ci[x + 1]!, cj[y + 1]!), en(ci[x]!, cj[y + 1]!)]); // prettier-ignore
    }
}

function tige(p: Extract<Forme3, { forme: 'tige' }>, f: Facette): void {
  const l = length(sub(p.b, p.a));
  const axe = normalize(sub(p.b, p.a));
  const u = normalize(cross(Math.abs(axe.y) < 0.9 ? v3(0, 1) : v3(1), axe));
  const w = cross(axe, u);
  const n = p.r < 0.04 ? 6 : 12;
  const [a, b] = [sub(p.a, scale(axe, p.r * 0.7)), add(p.b, scale(axe, p.r * 0.7))];
  const tour = (k: number): Vec3 => {
    const g = (k / n) * 2 * Math.PI;
    return add(scale(u, Math.cos(g)), scale(w, Math.sin(g)));
  };
  const en = (o: Vec3, k: number, v: number): Sommet =>
    sommet(add(o, scale(tour(k), p.r)), tour(k), k / n, v);
  for (let k = 0; k < n; k++) {
    carreau(f, [en(a, k, 0), en(a, k + 1, 0), en(b, k + 1, l), en(b, k, l)], 0.8);
    for (const [o, d] of [
      [a, scale(axe, -1)],
      [b, axe],
    ] as const)
      // prettier-ignore
      f([sommet(o, d), sommet(en(o, k, 0).p, d), sommet(en(o, k + 1, 0).p, d)]);
  }
}

function tourner(p: Extract<Forme3, { forme: 'tour' }>, f: Facette): void {
  const rMax = Math.max(...p.profil.map((x) => x[0]));
  const [a0, a1] = [p.a0 ?? 0, p.a1 ?? 2 * Math.PI];
  const plein = p.a0 === undefined;
  const n = Math.max(3, Math.ceil((Math.min(64, Math.max(14, (2 * Math.PI * rMax) / 0.32)) * (a1 - a0)) / (2 * Math.PI))); // prettier-ignore
  const tuiles = Math.max(1, Math.round(((a1 - a0) * rMax) / MAILLE_M));
  // Normale de chaque segment du profil, puis celle des sommets, en onglet.
  const ns = p.profil.slice(1).map(([bx, by], i) => {
    const [ax, ay] = p.profil[i]!;
    const l = Math.hypot(bx - ax, by - ay) || 1;
    return [(by - ay) / l, -(bx - ax) / l] as const;
  });
  let v = 0;
  p.profil.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = p.profil[i]!;
    const l = Math.hypot(bx - ax, by - ay);
    const onglet = (k: number): readonly [number, number] => {
      const [g, d] = [ns[k - 1] ?? ns[k]!, ns[k] ?? ns[k - 1]!];
      const s = 1 + g[0] * d[0] + g[1] * d[1];
      return s < 0.3 ? ns[i]! : [(g[0] + d[0]) / s, (g[1] + d[1]) / s];
    };
    const [na, nb] = [onglet(i), onglet(i + 1)];
    const m = Math.max(1, Math.ceil(l / 0.45));
    const en = (k: number, j: number, s: number): Sommet => {
      const a = a0 + ((a1 - a0) * k) / n;
      const g = j / m;
      const [nr, ny] = [na[0] + (nb[0] - na[0]) * g, na[1] + (nb[1] - na[1]) * g];
      const e = (s * p.e) / 2;
      const axe = ax + (bx - ax) * g;
      // Sur l'axe, les deux peaux se ferment en pointe.
      const pointe = axe < 1e-6 && Math.abs(ny) > 0.2;
      // Le contact arrondit les lèvres du profil : le dessin les prolonge d'autant.
      const bout =
        pointe || !plein
          ? 0
          : i === 0 && j === 0
            ? -1
            : i === p.profil.length - 2 && j === m
              ? 1
              : 0;
      const saillie = (bout * p.e * 0.35) / l;
      const r = pointe ? 0 : Math.max(0, axe + nr * e + (bx - ax) * saillie);
      const y = ay + (by - ay) * g + (pointe ? e / ny : ny * e + (by - ay) * saillie);
      const lisse = normalize(v3(nr * Math.cos(a) * s, ny * s, nr * Math.sin(a) * s));
      return sommet(v3(p.cx + r * Math.cos(a), y, p.cz + r * Math.sin(a)), lisse, (k / n) * tuiles, (v + l * g) / MAILLE_M); // prettier-ignore
    };
    for (let k = 0; k < n; k++)
      for (let j = 0; j < m; j++)
        for (const s of [1, -1]) f([en(k, j, s), en(k + 1, j, s), en(k + 1, j + 1, s), en(k, j + 1, s)]); // prettier-ignore
    // Les deux lèvres du profil, et les bouts d'une part de tour.
    for (const [bout, j, sens] of [
      [0, 0, -1],
      [p.profil.length - 2, m, 1],
    ] as const) {
      // prettier-ignore
      if (i !== bout) continue;
      for (let k = 0; k < n; k++) {
        const c = [en(k, j, -1), en(k + 1, j, -1), en(k + 1, j, 1), en(k, j, 1)];
        const [dr, dy] = [((bx - ax) / l) * sens, ((by - ay) / l) * sens];
        const a = a0 + ((a1 - a0) * (k + 0.5)) / n;
        const nn = v3(dr * Math.cos(a), dy, dr * Math.sin(a));
        f(c.map((x) => ({ ...x, n: nn })));
      }
    }
    if (!plein)
      for (const [k, sens] of [
        [0, -1],
        [n, 1],
      ] as const) {
        // prettier-ignore
        const a = k ? a1 : a0;
        const nn = v3(-Math.sin(a) * sens, 0, Math.cos(a) * sens);
        for (let j = 0; j < m; j++)
          f([en(k, j, -1), en(k, j + 1, -1), en(k, j + 1, 1), en(k, j, 1)].map((x) => ({ ...x, n: nn }))); // prettier-ignore
      }
    v += l;
  });
}

function vis(p: Extract<Forme3, { forme: 'helice' }>, f: Facette): void {
  const n = Math.round((p.y1 - p.y0) / p.marche);
  const pt = (r: number, a: number, y: number): Vec3 =>
    v3(p.cx + r * Math.cos(a), y, p.cz + r * Math.sin(a));
  const s = Math.sign(p.a1 - p.a0);
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => p.a0 + ((p.a1 - p.a0) * k) / n) as [number, number];
    const y = p.y0 + (i + 1) * p.marche;
    const bas = p.e > 0 ? y - p.e : p.y0;
    const plat = (h: number, ny: number): void =>
      carreau(f, [pt(p.r0, a, h), pt(p.r1, a, h), pt(p.r1, b, h), pt(p.r0, b, h)].map((q) => sommet(q, v3(0, ny))) as [Sommet, Sommet, Sommet, Sommet]); // prettier-ignore
    plat(y, 1);
    if (p.e > 0) plat(bas, -1);
    const contre = (g: number, h0: number, h1: number, sens: number): void => {
      const d = v3(-Math.sin(g) * sens, 0, Math.cos(g) * sens);
      carreau(f, [pt(p.r0, g, h0), pt(p.r1, g, h0), pt(p.r1, g, h1), pt(p.r0, g, h1)].map((q) => sommet(q, d)) as [Sommet, Sommet, Sommet, Sommet]); // prettier-ignore
    };
    contre(a, i ? Math.max(bas, y - p.marche) : bas, y, -s);
    if (i === n - 1) contre(b, bas, y, s);
    else if (p.e > 0) contre(b, bas, Math.min(y, bas + p.marche), s);
    for (const [r, sens] of [
      [p.r1, 1],
      [p.r0, -1],
    ] as const) {
      // prettier-ignore
      const d = (g: number): Vec3 => v3(Math.cos(g) * sens, 0, Math.sin(g) * sens);
      carreau(f, [sommet(pt(r, a, bas), d(a)), sommet(pt(r, b, bas), d(b)), sommet(pt(r, b, y), d(b)), sommet(pt(r, a, y), d(a))]); // prettier-ignore
    }
  }
}

/** Triangles d'une forme. */
export function mailler(p: Forme3, f: Facette): void {
  switch (p.forme) {
    case 'plaque':
      return plaque(p, f);
    case 'bloc':
      return bloc(p, f);
    case 'tige':
      return tige(p, f);
    case 'tour':
      return tourner(p, f);
    case 'helice':
      return vis(p, f);
  }
}

type Peinture = (s: Sommet) => readonly [number, number, number];

/** Range une facette dans un maillage, tournée vers sa normale (faces avant de Babylon). */
function ranger(m: MaillageBati, s: readonly Sommet[], peindre: Peinture): void {
  const base = m.positions.length / 3;
  let n = v3();
  for (const x of s) {
    m.positions.push(x.p.x, x.p.y, x.p.z);
    m.normales.push(x.n.x, x.n.y, x.n.z);
    m.couleurs.push(...peindre(x), 1);
    m.uvs.push(x.uv[0], x.uv[1]);
    n = add(n, x.n);
  }
  for (let i = 1; i + 1 < s.length; i++) {
    const g = cross(sub(s[i]!.p, s[0]!.p), sub(s[i + 1]!.p, s[0]!.p));
    if (length(g) < 1e-9) continue;
    if (dot(g, n) < 0) m.indices.push(base, base + i, base + i + 1);
    else m.indices.push(base, base + i + 1, base + i);
  }
}

const centreDe = (s: readonly Sommet[]): Vec3 =>
  scale(s.reduce((a, x) => add(a, x.p), v3()), 1 / s.length); // prettier-ignore

type Groupes = Record<Groupe, MaillageBati>;

/** Tout le bâtiment, portes exceptées, rangé par groupe. */
export function maillerBati(b: Bati): Groupes {
  const g = maillerParMorceaux(b);
  for (;;) {
    const x = g.next();
    if (x.done) return x.value;
  }
}

/** Le même, une forme à la fois : le dessin l'étale sur plusieurs images. */
export function* maillerParMorceaux(b: Bati): Generator<void, Groupes> {
  const { plan, prims, ouvertures, objets } = b.c;
  const out = Object.fromEntries(GROUPES.map((g) => [g, maillageVide()])) as Record<Groupe, MaillageBati>; // prettier-ignore
  // Un bol est un petit cône : il ne couvre personne. Une part de coupole (la conque de la Tour, sur
  // Reflux) ne couvre pas les pièces d'en dessous.
  const toits = plan.elements
    .filter((e) => e.genre === 'toit' && !('a0' in e) && !('r' in e && e.r < 1))
    .map((e) => e.nom);
  const couverts = prims.filter((p) => toits.some((n) => p.nom === n || p.nom.startsWith(`${n}.`)));
  const hauteurs = new Map<Prim, (q: Vec3) => number>();
  for (const p of couverts) hauteurs.set(p, dessousDe(p));
  /** Pièce où est ce point, s'il est aussi sous le toit. */
  const piece = (q: Vec3): string | null => {
    const id = pieceEn(plan, q);
    if (id === null || !couverts.length) return id;
    return couverts.some((p) => hauteurs.get(p)!(q) > q.y) ? id : null;
  };
  const lampes = prims
    .filter((p) => LUISENT.has(p.matiere))
    .map((p) => {
      const x = boiteDe(p);
      const c = scale(add(x.bas, x.haut), 0.5);
      return { c, piece: pieceEn(plan, c), rgb: blanchir(rgb(TEINTES[p.matiere])).map((k) => k * (p.matiere === 'fil' ? LUEUR_FIL : 1)) }; // prettier-ignore
    });
  const jours = ouvertures.flatMap((o) => {
    if (!o.dehors || (o.porte && !b.porte(o.porte).c.def.ouverte)) return [];
    return [{ ...o, dehors: o.dehors, piece: pieceEn(plan, sub(o.c, scale(o.dehors, 0.25))) }];
  });
  const PORTEE = 0.32;
  /** Place libre devant un point, jusqu'à `PORTEE` : un coin en a moins. */
  const libre = (q: Vec3): number => {
    let s = PORTEE;
    for (let i = 0; i < prims.length; i++) {
      const x = b.c.boites[i]!;
      if (q.y < x.bas.y - s || q.y > x.haut.y + s || q.x < x.bas.x - s || q.x > x.haut.x + s || q.z < x.bas.z - s || q.z > x.haut.z + s) continue; // prettier-ignore
      if (prims[i]!.seulement !== 'dessin') s = Math.min(s, sdPrim(prims[i]!, q));
    }
    return Math.max(0, s) / PORTEE;
  };
  // Un même sommet sert à plusieurs carreaux : sa lumière se calcule une fois.
  const connus = new Map<string, readonly [number, number, number]>();
  /** Ombre des coins, lueur des lampes et jour des fenêtres. */
  const lumiere = (s: Sommet, ou: string | null): readonly [number, number, number] => {
    const [p, n] = [s.p, s.n];
    const cle = `${ou}${Math.round(p.x * 200)},${Math.round(p.y * 200)},${Math.round(p.z * 200)},${Math.round(n.x * 8)},${Math.round(n.y * 8)},${Math.round(n.z * 8)}`; // prettier-ignore
    const deja = connus.get(cle);
    if (deja) return deja;
    const coin = 0.5 + 0.5 * libre(add(p, scale(n, PORTEE)));
    const l: [number, number, number] = ou === null ? [1, 1, 1] : [0.4, 0.4, 0.42];
    if (ou !== null) {
      for (const x of lampes) {
        if (x.piece !== ou) continue;
        const d = sub(x.c, p);
        const r = length(d);
        const k = (0.35 + 0.65 * Math.max(0, dot(d, n) / (r || 1))) / (1 + (r * r) / 3);
        for (let i = 0; i < 3; i++) l[i]! += 0.85 * k * x.rgb[i]!;
      }
      for (const o of jours) {
        if (o.piece !== ou) continue;
        const d = sub(o.c, p);
        const r = length(d) || 1;
        const k = (Math.max(0, dot(d, o.dehors) / r) * (0.4 + 0.6 * Math.max(0, dot(d, n) / r))) / (1 + (r * r) / (4 * o.taille)); // prettier-ignore
        for (let i = 0; i < 3; i++) l[i]! += 0.7 * k;
      }
    }
    const out = [l[0] * coin, l[1] * coin, l[2] * coin] as const;
    connus.set(cle, out);
    return out;
  };
  const eclairer = (
    s: Sommet,
    ou: string | null,
    c: readonly [number, number, number],
  ): [number, number, number] => {
    // prettier-ignore
    const l = lumiere(s, ou);
    return [Math.min(1, c[0] * l[0]), Math.min(1, c[1] * l[1]), Math.min(1, c[2] * l[2])];
  };
  const recevoir = (matiere: Matiere | null, teinte: string) => {
    const c = rgb(teinte);
    return (s: readonly Sommet[]): void => {
      if (matiere && LUISENT.has(matiere)) return ranger(out.lueur, s, () => c);
      const milieu = centreDe(s);
      const ou = piece(add(milieu, scale(normalize(s.reduce((a, x) => add(a, x.n), v3())), 0.03)));
      const groupe = `${ou === null ? 'coque' : 'dedans'}-${matiere && TRESSEES.has(matiere) ? 'tresse' : 'uni'}` as Groupe; // prettier-ignore
      const planche = matiere?.startsWith('bois') && s[0]!.n.y > 0.99;
      const ton = planche
        ? 0.88 + (0.12 * ((Math.floor(milieu.x / PLANCHE_M + 400) * 5) % 4)) / 3
        : 1;
      const teint = [c[0] * ton, c[1] * ton, c[2] * ton] as const;
      ranger(out[groupe], s, (x) => eclairer(x, ou, teint));
    };
  };
  for (const p of prims) {
    if (p.seulement !== 'contact') mailler(p, recevoir(p.matiere, TEINTES[p.matiere]));
    yield;
  }
  for (const o of objets) {
    const [x, z] = [versAngle(o.cap), versAngle(o.cap + 90)];
    const tourne = (a: readonly number[], i: number): Vec3 =>
      add(add(scale(x, a[i]!), scale(z, a[i + 2]!)), v3(0, a[i + 1]!));
    for (const [couleur, m] of fabriquer(o.recette).m.parts) {
      const f = recevoir(null, P[couleur as keyof typeof P] ?? P.bois);
      for (let i = 0; i < m.indices.length; i += 3)
        f([0, 1, 2].map((k) => {
          const j = 3 * m.indices[i + k]!;
          return sommet(add(o.p, scale(tourne(m.positions, j), o.echelle)), tourne(m.normales, j));
        })); // prettier-ignore
    }
  }
  return out;
}

/** Hauteur du dessous d'un morceau de toit à l'aplomb d'un point ; −∞ s'il n'y est pas. */
function dessousDe(p: Prim): (q: Vec3) => number {
  if (p.forme === 'tour')
    return (q) => {
      const r = Math.hypot(q.x - p.cx, q.z - p.cz);
      for (let i = 1; i < p.profil.length; i++) {
        const [[ax, ay], [bx, by]] = [p.profil[i - 1]!, p.profil[i]!];
        if (r <= Math.max(ax, bx) && r >= Math.min(ax, bx))
          return ay + ((by - ay) * (r - ax)) / (bx - ax || 1);
      }
      return -Infinity;
    };
  if (p.forme === 'plaque' && p.repere.genre === 'plan') {
    const { o, u, v, n } = p.repere;
    return (q) => {
      if (Math.abs(n.y) < 1e-3) return -Infinity;
      const y = o.y - ((q.x - o.x) * n.x + (q.z - o.z) * n.z) / n.y;
      const d = sub(v3(q.x, y, q.z), o);
      return sdPoly(p.contour, dot(d, u), dot(d, v)) < 0.02 ? y : -Infinity;
    };
  }
  return () => -Infinity;
}

/**
 * Les battants tels qu'ils sont à l'instant `t`. Ceux du dehors se voient de loin, avec de quoi boucher
 * les fenêtres quand l'intérieur n'est pas dessiné (`aveugle`) ; les autres vont avec le dedans.
 */
export function maillerPortes(b: Bati, t: number, dehors: boolean, aveugle = false): MaillageBati {
  const out = maillageVide();
  for (const porte of b.portes)
    if (dehors === !!b.c.ouvertures.find((o) => o.nom === porte.nom)?.dehors)
      battant(out, porte, porte.ouverture(t));
  if (aveugle) {
    const sombre = rgb('#2a1d12');
    for (const o of b.c.ouvertures) {
      if (!o.dehors) continue;
      const u = cross(v3(0, 1), o.dehors);
      const c = add(o.c, scale(o.dehors, -0.13));
      const h = o.taille / 2 + 0.03;
      const pt = (x: number, y: number): Sommet => sommet(add(c, add(scale(u, x * h), v3(0, y * h))), o.dehors!); // prettier-ignore
      ranger(out, [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)], () => sombre);
    }
  }
  return out;
}

function battant(out: MaillageBati, porte: Porte, k: number): void {
  const { c } = porte;
  const teinte = rgb(TEINTES[c.matiere]);
  const fonce = teinte.map((x) => x * 0.6) as [number, number, number];
  if (!c.ouvert) {
    iris(out, porte, k, teinte);
    return;
  }
  const ici = (s: readonly Sommet[]): Sommet[] =>
    s.map((x) => {
      const p = bouger(c.ouvert!, k, x.p);
      return { ...x, p, n: normalize(sub(bouger(c.ouvert!, k, add(x.p, x.n)), p)) };
    });
  // Lattes : la teinte alterne, on lit le sens du battant et la poignée. Debout si le battant est
  // courbe ou en arche : ses facettes sont des bandes verticales.
  const debout = c.battant.repere.genre === 'arc' || c.battant.contour.length > 4;
  mailler(c.battant, (s) => {
    const d = sub(centreDe(s), c.c);
    const y = debout ? dot(d, c.u) : d.y;
    const latte = 0.86 + 0.14 * (Math.floor(y / 0.12 + 100) % 2);
    ranger(out, ici(s), () => teinte.map((x) => x * latte) as [number, number, number]);
  });
  const d = scale(c.n, 0.07);
  tige({ forme: 'tige', a: sub(c.poignee, d), b: add(c.poignee, d), r: 0.03 }, (s) =>
    ranger(out, ici(s), () => fonce),
  );
}

/** Six pétales : le trou du milieu grandit en tournant. */
function iris(
  out: MaillageBati,
  porte: Porte,
  k: number,
  teinte: readonly [number, number, number],
): void {
  // prettier-ignore
  const { battant: p } = porte.c;
  if (p.repere.genre !== 'plan') return;
  const us = p.contour.map((x) => x[0]);
  const vs = p.contour.map((x) => x[1]);
  const [cu, cv] = [(Math.min(...us) + Math.max(...us)) / 2, (Math.min(...vs) + Math.max(...vs)) / 2]; // prettier-ignore
  const { n, u, v } = p.repere;
  const bord = (a: number): [number, number] => {
    // Du milieu vers le bord du contour, par moitiés.
    let [bas, haut] = [0, 4];
    for (let i = 0; i < 16; i++) {
      const m = (bas + haut) / 2;
      if (sdPoly(p.contour, cu + m * Math.cos(a), cv + m * Math.sin(a)) < 0) bas = m;
      else haut = m;
    }
    return [bas * Math.cos(a), bas * Math.sin(a)];
  };
  const S = 5;
  for (let i = 0; i < 6; i++) {
    const ton = 0.82 + 0.18 * (i % 2);
    for (let j = 0; j < S; j++) {
      const [a, b] = [j, j + 1].map((x) => ((i + x / S) * Math.PI) / 3) as [number, number];
      for (const s of [1, -1]) {
        const pt = ([x, y]: [number, number], f: number, tourne: number): Sommet => {
          const [cc, ss] = [Math.cos(tourne) * f, Math.sin(tourne) * f];
          return sommet(add(surPlaque(p.repere, cu, cv, (s * p.e) / 2), add(scale(u, x * cc - y * ss), scale(v, x * ss + y * cc))), scale(n, s)); // prettier-ignore
        };
        const [f, tourne] = [k * 0.97, (k * (1 - k) * Math.PI) / 2];
        ranger(out, [pt(bord(a), 1, 0), pt(bord(b), 1, 0), pt(bord(b), f, tourne), pt(bord(a), f, tourne)], () => teinte.map((x) => x * ton) as [number, number, number]); // prettier-ignore
      }
    }
  }
}
