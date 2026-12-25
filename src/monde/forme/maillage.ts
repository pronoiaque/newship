import type { Vec3 } from '../../physics/vec3';
import { cross, length, normalize, scale, sub } from '../../physics/vec3';
import type { Forme } from './formes';
import { gradient } from './sdf';
import { CREUSEMENTS } from '../../config/valeurs';
import { manteauCendre } from '../mondes/cendreManteau';

/** Données de maillage indépendantes du moteur (testables sous Node). */
export interface Maillage {
  positions: Float32Array;
  normales: Float32Array;
  couleurs: Float32Array;
  indices: Uint32Array;
  /** Centre (repère du corps) : les positions lui sont relatives (précision float32). */
  centre: Vec3;
  /**
   * Manteau daté : normale de l'état entier (xyz) et, en w, l'épaisseur (Lisière, m) ou les deux
   * couches codées (Cendre, `mondes/cendreManteau.ts`), ou mur et fente (Frimas, `mondes/frimas.ts`).
   */
  manteau?: Float32Array;
}

// Faces du cube : normale, axe u, axe v.
export const FACES: [Vec3, Vec3, Vec3][] = [
  [
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: -1 },
    { x: 0, y: 1, z: 0 },
  ],
  [
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 1, z: 0 },
  ],
  [
    { x: 0, y: 1, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: -1 },
  ],
  [
    { x: 0, y: -1, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
  ],
  [
    { x: 0, y: 0, z: 1 },
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
  ],
  [
    { x: 0, y: 0, z: -1 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
  ],
];

/** Point du cube (face, u, v ∈ [-1, 1]) -> direction sur la sphère (projection « spherified »). */
export function directionCube(face: number, u: number, v: number): Vec3 {
  const [n, a, b] = FACES[face]!;
  const x = n.x + a.x * u + b.x * v;
  const y = n.y + a.y * u + b.y * v;
  const z = n.z + a.z * u + b.z * v;
  const x2 = x * x;
  const y2 = y * y;
  const z2 = z * z;
  return normalize({
    x: x * Math.sqrt(Math.max(0, 1 - y2 / 2 - z2 / 2 + (y2 * z2) / 3)),
    y: y * Math.sqrt(Math.max(0, 1 - x2 / 2 - z2 / 2 + (x2 * z2) / 3)),
    z: z * Math.sqrt(Math.max(0, 1 - x2 / 2 - y2 / 2 + (x2 * y2) / 3)),
  });
}

export interface CleTuile {
  face: number;
  niveau: number;
  ix: number;
  iy: number;
}

/** Espacement approximatif entre sommets d'une tuile (m). */
export function espacementTuile(rayon: number, niveau: number, segments: number): number {
  return ((Math.PI / 2) * rayon) / (2 ** niveau * segments);
}

/** Centre (direction) d'une tuile. */
export function directionTuile(k: CleTuile): Vec3 {
  const n = 2 ** k.niveau;
  return directionCube(k.face, -1 + (2 * (k.ix + 0.5)) / n, -1 + (2 * (k.iy + 0.5)) / n);
}

/**
 * Tuile d'écorce : (segments+1)² sommets échantillonnés **exactement** sur h(dir) de la forme
 * (le contact lit la même fonction), plus une jupe le long des bords contre les fissures.
 */
export function construireTuile(forme0: Forme, k: CleTuile, segments: number, t: number): Maillage {
  // Sol daté (Lisière) : on maille le sol sec ; le shader lève le manteau, sans jamais remailler.
  const forme = forme0.sec ?? forme0;
  const givre = forme0.givre;
  if (!forme.hauteur) throw new Error('construireTuile : écorce attendue');
  // Face interne d'une croûte : la matière est au-dessus, tout se retourne.
  const sens = forme.interne ? -1 : 1;
  const n = 2 ** k.niveau;
  const u0 = -1 + (2 * k.ix) / n;
  const v0 = -1 + (2 * k.iy) / n;
  const du = 2 / n / segments;
  const S = segments + 3; // grille avec une marge d'un sommet (normales)
  const pts: Vec3[] = new Array(S * S);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const d = directionCube(k.face, u0 + (i - 1) * du, v0 + (j - 1) * du);
      pts[j * S + i] = scale(d, forme.rayon + forme.hauteur(d, t));
    }
  // Creux (cuvette de Claie) : entre deux sommets, la corde passe au-dessus du vrai relief. Sur
  // une tuile grossière, l'écart atteint un mètre et l'œil du joueur, posé sur le relief exact,
  // passait sous le sol affiché. Chaque sommet est abaissé de la plus grande « flèche » des
  // cellules qui le touchent (moyenne des coins − relief au milieu) : le maillage reste sous le sol.
  const fleche = new Float32Array(S * S);
  for (let j = 0; j + 1 < S; j++)
    for (let i = 0; i + 1 < S; i++) {
      const h = (a: number, b: number) => length(pts[b * S + a]!) - forme.rayon;
      const moy = (h(i, j) + h(i + 1, j) + h(i, j + 1) + h(i + 1, j + 1)) / 4;
      const dm = directionCube(k.face, u0 + (i - 0.5) * du, v0 + (j - 0.5) * du);
      const f = (moy - forme.hauteur(dm, t)) * sens;
      if (f <= 0.02) continue;
      for (const [a, b] of [
        [i, j],
        [i + 1, j],
        [i, j + 1],
        [i + 1, j + 1],
      ] as const)
        fleche[b * S + a] = Math.max(fleche[b * S + a]!, f);
    }
  for (let q = 0; q < S * S; q++)
    if (fleche[q]! > 0) {
      const p = pts[q]!;
      pts[q] = scale(p, (length(p) - fleche[q]! * sens) / length(p));
    }
  const epais = givre ? pts.map((p) => givre.epaisseur(normalize(p), length(p) - forme.rayon)) : [];
  if (givre)
    // La flèche doit aussi couvrir l'état gelé, dont les creux ne sont pas les mêmes.
    for (let j = 1; j + 2 < S; j++)
      for (let i = 1; i + 2 < S; i++) {
        const dm = directionCube(k.face, u0 + (i - 0.5) * du, v0 + (j - 0.5) * du);
        const coins = [j * S + i, j * S + i + 1, (j + 1) * S + i, (j + 1) * S + i + 1];
        const f =
          coins.reduce((s, q) => s + epais[q]!, 0) / 4 - givre.epaisseur(dm, forme.hauteur(dm, t));
        if (f > 0.02) for (const q of coins) fleche[q] = Math.max(fleche[q]!, f + 1000);
      }
  if (givre)
    for (let q = 0; q < S * S; q++)
      if (fleche[q]! > 1000) epais[q] = Math.max(0, epais[q]! - (fleche[q]! - 1000));
  // Cendre : les couches que l'aube arrache.
  const feuillets = forme0.epluche
    ? manteauCendre(forme0.epluche, pts, S, (i, j) =>
        directionCube(k.face, u0 + (i - 0.5) * du, v0 + (j - 0.5) * du),
      )
    : (forme0.banquise?.manteau(pts, S, (i, j) => directionCube(k.face, u0 + (i - 0.5) * du, v0 + (j - 0.5) * du)) ?? null); // prettier-ignore
  const gele = feuillets
    ? feuillets.plein
    : givre
      ? pts.map((p, q) => scale(p, 1 + epais[q]! / length(p)))
      : pts;
  const centre = scale(directionTuile(k), forme.rayon + forme.hauteur(directionTuile(k), t));
  const V = segments + 1;
  const nb = V * V + 4 * segments;
  const positions = new Float32Array(nb * 3);
  const normales = new Float32Array(nb * 3);
  const couleurs = new Float32Array(nb * 4);
  const P = (i: number, j: number) => pts[j * S + i]!;
  let w = 0;
  const manteau = givre || feuillets ? new Float32Array(nb * 4) : undefined;
  const ecrire = (p: Vec3, nn: Vec3, i: number, j: number) => {
    if (manteau) {
      const g = normaleEn(i, j, gele);
      manteau.set(
        [g.x, g.y, g.z, feuillets ? feuillets.codes[j * S + i]! : epais[j * S + i]!],
        w * 4,
      );
    }
    const c = forme.couleur(p, nn, t);
    positions[w * 3] = p.x - centre.x;
    positions[w * 3 + 1] = p.y - centre.y;
    positions[w * 3 + 2] = p.z - centre.z;
    normales[w * 3] = nn.x;
    normales[w * 3 + 1] = nn.y;
    normales[w * 3 + 2] = nn.z;
    couleurs[w * 4] = c[0];
    couleurs[w * 4 + 1] = c[1];
    couleurs[w * 4 + 2] = c[2];
    // Le jour n'entre pas dans une cavité.
    couleurs[w * 4 + 3] = sens < 0 ? 0 : 1;
    w++;
  };
  const normaleEn = (i: number, j: number, grille = pts): Vec3 => {
    const P = (a: number, b: number) => grille[b * S + a]!;
    const dx = sub(P(i + 1, j), P(i - 1, j));
    const dy = sub(P(i, j + 1), P(i, j - 1));
    let nn = normalize(cross(dy, dx));
    // Orientation vers l'extérieur (vers le centre pour une face interne).
    const p = P(i, j);
    if ((nn.x * p.x + nn.y * p.y + nn.z * p.z) * sens < 0) nn = scale(nn, -1);
    return nn;
  };
  for (let j = 0; j < V; j++)
    for (let i = 0; i < V; i++) ecrire(P(i + 1, j + 1), normaleEn(i + 1, j + 1), i + 1, j + 1);
  // Jupes : sommets de bord abaissés vers le centre.
  const prof = espacementTuile(forme.rayon, k.niveau, segments) * 2 + 1;
  const bord: [number, number][] = [];
  for (let i = 0; i < segments; i++) bord.push([i, 0]);
  for (let j = 0; j < segments; j++) bord.push([segments, j]);
  for (let i = segments; i > 0; i--) bord.push([i, segments]);
  for (let j = segments; j > 0; j--) bord.push([0, j]);
  for (const [i, j] of bord) {
    const p = P(i + 1, j + 1);
    ecrire(
      scale(normalize(p), Math.hypot(p.x, p.y, p.z) - prof * sens),
      normaleEn(i + 1, j + 1),
      i + 1,
      j + 1,
    );
  }
  const idx: number[] = [];
  for (let j = 0; j < segments; j++)
    for (let i = 0; i < segments; i++) {
      const a = j * V + i;
      // Enroulement « main gauche » (Babylon) : face avant vers l'extérieur.
      idx.push(a, a + V, a + 1, a + 1, a + V, a + V + 1);
    }
  const vid = (i: number, j: number) => j * V + i;
  for (let e = 0; e < bord.length; e++) {
    const [i, j] = bord[e]!;
    const [i2, j2] = bord[(e + 1) % bord.length]!;
    const a = vid(i, j);
    const b = vid(i2, j2);
    const sa = V * V + e;
    const sb = V * V + ((e + 1) % bord.length);
    idx.push(a, b, sa, b, sb, sa);
  }
  if (sens < 0) idx.reverse();
  const m: Maillage = { positions, normales, couleurs, indices: new Uint32Array(idx), centre };
  if (manteau) m.manteau = manteau;
  const cr = forme.creusements;
  const demiAngle = (Math.PI / 4) * 2 ** -k.niveau * 1.5;
  if (
    cr &&
    espacementTuile(forme.rayon, k.niveau, segments) <= CREUSEMENTS.decoupeEspacement_m &&
    cr.toucheCavite(directionTuile(k), demiAngle)
  )
    return decouper(m, (p) => cr.percee(p) - CREUSEMENTS.decoupe_m, V * V);
  // Brèche et vitre de Diapason : la tuile s'arrête au bord de leur propre maillage.
  if (
    forme.trous?.touche(directionTuile(k), demiAngle) &&
    espacementTuile(forme.rayon, k.niveau, segments) <= CREUSEMENTS.decoupeEspacement_m
  )
    // prettier-ignore
    return decouper(m, (p) => forme.trous!.percee(p, sens < 0), V * V);
  return m;
}

/**
 * Découpe une tuile aux bouches des grottes : les triangles sont tranchés le long de la courbe où
 * `garde` s'annule (négatif : à enlever). Les jupes (sommets à partir de `debutJupes`) qui touchent
 * une bouche disparaissent.
 */
function decouper(m: Maillage, garde: (p: Vec3) => number, debutJupes: number): Maillage {
  const n = m.positions.length / 3;
  const g = new Float64Array(n);
  let touche = false;
  for (let i = 0; i < n; i++) {
    g[i] = garde({
      x: m.positions[i * 3]! + m.centre.x,
      y: m.positions[i * 3 + 1]! + m.centre.y,
      z: m.positions[i * 3 + 2]! + m.centre.z,
    });
    if (g[i]! < 0) touche = true;
  }
  if (!touche) return m;
  const pos = Array.from(m.positions);
  const nor = Array.from(m.normales);
  const col = Array.from(m.couleurs);
  const man = m.manteau ? Array.from(m.manteau) : null;
  const idx: number[] = [];
  const aretes = new Map<number, number>();
  /** Sommet sur l'arête (a gardé, b enlevé), à l'annulation de `garde`. */
  const couper = (a: number, b: number): number => {
    const cle = a * n + b;
    const deja = aretes.get(cle);
    if (deja !== undefined) return deja;
    const ga = Math.min(g[a]!, 50);
    const t = ga / (ga - g[b]!);
    const v = pos.length / 3;
    for (let c = 0; c < 3; c++) {
      pos.push(pos[a * 3 + c]! + (pos[b * 3 + c]! - pos[a * 3 + c]!) * t);
      nor.push(nor[a * 3 + c]! + (nor[b * 3 + c]! - nor[a * 3 + c]!) * t);
    }
    for (const q of man ? [col, man] : [col])
      for (let c = 0; c < 4; c++) q.push(q[a * 4 + c]! + (q[b * 4 + c]! - q[a * 4 + c]!) * t);
    aretes.set(cle, v);
    return v;
  };
  for (let i = 0; i < m.indices.length; i += 3) {
    const t = [m.indices[i]!, m.indices[i + 1]!, m.indices[i + 2]!];
    const dehors = t.filter((v) => g[v]! < 0).length;
    if (dehors === 0) {
      idx.push(...t);
      continue;
    }
    if (dehors === 3 || t.some((v) => v >= debutJupes)) continue;
    const poly: number[] = [];
    for (let e = 0; e < 3; e++) {
      const a = t[e]!;
      const b = t[(e + 1) % 3]!;
      if (g[a]! >= 0) poly.push(a);
      if (g[a]! >= 0 !== g[b]! >= 0) poly.push(g[a]! >= 0 ? couper(a, b) : couper(b, a));
    }
    for (let e = 1; e + 1 < poly.length; e++) idx.push(poly[0]!, poly[e]!, poly[e + 1]!);
  }
  return {
    positions: new Float32Array(pos),
    normales: new Float32Array(nor),
    couleurs: new Float32Array(col),
    indices: new Uint32Array(idx),
    centre: m.centre,
    ...(man ? { manteau: new Float32Array(man) } : {}),
  };
}

/**
 * Surface nets : maillage d'une forme quelconque (grottes, structures, corps non sphériques)
 * dans le cube [-B, B]³ découpé en n³ cellules.
 */
export function surfaceNets(forme: Forme, n: number, t: number): Maillage {
  const B = forme.rayonEnglobant * 1.02;
  const h = (2 * B) / n;
  const N1 = n + 1;
  const champ = new Float32Array(N1 * N1 * N1);
  for (let k = 0; k <= n; k++)
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++)
        champ[(k * N1 + j) * N1 + i] = forme.sdf(
          { x: -B + i * h, y: -B + j * h, z: -B + k * h },
          t,
        );
  const index = new Int32Array(n * n * n).fill(-1);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const ARETES: [number, number][] = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  const coin = (c: number): [number, number, number] => [c & 1, (c >> 1) & 1, (c >> 2) & 1];
  const f = (p: Vec3) => forme.sdf(p, t);
  for (let k = 0; k < n; k++)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const vals: number[] = [];
        let masque = 0;
        for (let c = 0; c < 8; c++) {
          const [a, b, cc] = coin(c);
          const v = champ[((k + cc) * N1 + (j + b)) * N1 + (i + a)]!;
          vals.push(v);
          if (v < 0) masque |= 1 << c;
        }
        if (masque === 0 || masque === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let m = 0;
        for (const [c0, c1] of ARETES) {
          const v0 = vals[c0]!;
          const v1 = vals[c1]!;
          if (v0 < 0 === v1 < 0) continue;
          const tt = v0 / (v0 - v1);
          const [a0, b0, k0] = coin(c0);
          const [a1, b1, k1] = coin(c1);
          sx += a0 + (a1 - a0) * tt;
          sy += b0 + (b1 - b0) * tt;
          sz += k0 + (k1 - k0) * tt;
          m++;
        }
        const p = { x: -B + (i + sx / m) * h, y: -B + (j + sy / m) * h, z: -B + (k + sz / m) * h };
        const nn = gradient(f, p, h * 0.3);
        const c = forme.couleur(p, nn, t);
        index[(k * n + j) * n + i] = pos.length / 3;
        pos.push(p.x, p.y, p.z);
        nor.push(nn.x, nn.y, nn.z);
        col.push(c[0], c[1], c[2], 1);
      }
  const idx: number[] = [];
  const I = (i: number, j: number, k: number) => index[(k * n + j) * n + i]!;
  // Une face par arête de la grille qui traverse la surface.
  for (let k = 1; k < n; k++)
    for (let j = 1; j < n; j++)
      for (let i = 1; i < n; i++) {
        const v0 = champ[(k * N1 + j) * N1 + i]! < 0;
        // arête +X
        if (i < n && v0 !== champ[(k * N1 + j) * N1 + i + 1]! < 0) {
          const q = [I(i, j - 1, k - 1), I(i, j, k - 1), I(i, j, k), I(i, j - 1, k)];
          quad(idx, q, v0);
        }
        if (j < n && v0 !== champ[(k * N1 + j + 1) * N1 + i]! < 0) {
          const q = [I(i - 1, j, k - 1), I(i - 1, j, k), I(i, j, k), I(i, j, k - 1)];
          quad(idx, q, v0);
        }
        if (k < n && v0 !== champ[((k + 1) * N1 + j) * N1 + i]! < 0) {
          const q = [I(i - 1, j - 1, k), I(i, j - 1, k), I(i, j, k), I(i - 1, j, k)];
          quad(idx, q, v0);
        }
      }
  return {
    positions: new Float32Array(pos),
    normales: new Float32Array(nor),
    couleurs: new Float32Array(col),
    indices: new Uint32Array(idx),
    centre: { x: 0, y: 0, z: 0 },
  };
}

function quad(idx: number[], q: number[], sens: boolean): void {
  if (q.some((x) => x < 0)) return;
  const [a, b, c, d] = q as [number, number, number, number];
  // Même sens que les tuiles d'écorce : Babylon écarte l'autre face.
  if (sens) idx.push(a, c, b, a, d, c);
  else idx.push(a, b, c, a, c, d);
}
