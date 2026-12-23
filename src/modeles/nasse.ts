import { type Vec3, add, normalize, scale, v3 } from '../physics/vec3';
import { Modele, anneau, courbe } from './maillage';
import { NASSE_LOIN } from '../config/valeurs';

/**
 * La Nasse (LORE, MONDE-VIVANT §7) : **un seul modèle** pour l'extérieur et l'intérieur. La porte
 * et la verrière sont de vraies ouvertures dans la coque tressée. Origine au centre, z = avant,
 * porte à droite (+x), plancher à `NASSE.plancher`, sol sous les pieds à `NASSE.sol`.
 */
export type Matiere =
  | 'osier'
  | 'doublure'
  | 'osier_fonce'
  | 'bois'
  | 'cuivre'
  | 'laiton'
  | 'toile'
  | 'tissu_rouge'
  | 'tissu_bleu'
  | 'tissu_creme'
  | 'fer'
  | 'feuille'
  | 'verre'
  | 'lueur';

export const NASSE = {
  demiLongueur: 3.1,
  demiLargeur: 1.95,
  demiHauteur: 1.6,
  epaisseur: 0.09,
  plancher: -1,
  sol: -3,
  porte: { z: -0.55, y: -0.18, l: 0.52, h: 0.8 },
  /** Verrière : cône autour de la proue (rad), un peu relevé. */
  verriere: { angle: 0.86, site: 0.2 },
  oeil: v3(0, 0.02, 1.02),
} as const;

const N = NASSE;

/** Coque : s = −1 (poupe) à 1 (proue), a = angle autour de l'axe (0 = droite, π/2 = haut). */
export function coque(s: number, a: number, retrait = 0): Vec3 {
  const k = Math.min(1, Math.abs(s));
  const r = (1 - k ** 2.5) ** 0.5 * (s < 0 ? 1 - 0.1 * k : 1);
  return v3(
    Math.cos(a) * Math.max(0, N.demiLargeur * r - retrait),
    Math.sin(a) * Math.max(0, N.demiHauteur * r - retrait) + 0.12 * s * s,
    s * (N.demiLongueur - retrait),
  );
}

/** < 1 dans la porte (superellipse vue de côté). */
const dansPorte = (p: Vec3): number =>
  p.x < 0
    ? 9
    : ((Math.abs(p.z - N.porte.z) / N.porte.l) ** 3 +
        (Math.abs(p.y - N.porte.y) / N.porte.h) ** 3) **
      (1 / 3);
/** < 1 dans la verrière. */
const dansVerriere = (p: Vec3): number => {
  const d = normalize(v3(p.x / N.demiLargeur, p.y / N.demiHauteur, p.z / N.demiLongueur));
  const c = Math.sin(N.verriere.site) * d.y + Math.cos(N.verriere.site) * d.z;
  return Math.acos(Math.min(1, Math.max(-1, c))) / N.verriere.angle;
};

/** Paramètres d'un sommet, ramené sur le bord d'une ouverture s'il en est voisin. */
function sommet(i: number, j: number, NU: number, NV: number): { s: number; a: number; f: number } {
  const s0 = Math.sin((i / NU - 0.5) * Math.PI);
  const a0 = (j / NV) * 2 * Math.PI;
  const f = (s: number, a: number): number => {
    const p = coque(s, a);
    return Math.min(dansPorte(p), dansVerriere(p));
  };
  const f0 = f(s0, a0);
  if (f0 >= 1 || i < 2 || i > NU - 1) return { s: s0, a: a0, f: f0 };
  // Un sommet intérieur dont un voisin est dehors glisse jusqu'au bord : l'ouverture est nette.
  for (const [di, dj] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
  ] as const) {
    const s1 = Math.sin(((i + di) / NU - 0.5) * Math.PI);
    const a1 = ((j + dj) / NV) * 2 * Math.PI;
    if (f(s1, a1) < 1) continue;
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 14; k++) {
      const m = (lo + hi) / 2;
      if (f(s0 + (s1 - s0) * m, a0 + (a1 - a0) * m) < 1) lo = m;
      else hi = m;
    }
    return { s: s0 + (s1 - s0) * hi, a: a0 + (a1 - a0) * hi, f: 1 };
  }
  return { s: s0, a: a0, f: f0 };
}

/** Point de la coque dans la direction d'une courbe d'ouverture (bord de la verrière). */
function bordVerriere(t: number, retrait: number): Vec3 {
  const { angle, site } = N.verriere;
  const axe = v3(0, Math.sin(site), Math.cos(site));
  const h = v3(0, Math.cos(site), -Math.sin(site));
  const d = add(
    scale(axe, Math.cos(angle)),
    add(scale(v3(1), Math.sin(angle) * Math.cos(t)), scale(h, Math.sin(angle) * Math.sin(t))),
  );
  return surCoque(d, retrait);
}
/** Rayon issu du centre (espace normé) → point de la coque, par dichotomie. */
function surCoque(d: Vec3, retrait = 0): Vec3 {
  let lo = 0;
  let hi = 1;
  const a = Math.atan2(d.y, d.x);
  const r = Math.hypot(d.x, d.y);
  for (let k = 0; k < 30; k++) {
    const s = (lo + hi) / 2;
    const p = coque(s * Math.sign(d.z), a);
    const q = Math.hypot(p.x / N.demiLargeur, p.y / N.demiHauteur);
    if (q * Math.abs(d.z) > r * s) lo = s;
    else hi = s;
  }
  return coque(lo * Math.sign(d.z || 1), a, retrait);
}
/** Bord de porte : x de la coque à (y, z) donnés. */
function paroi(y: number, z: number, cote = 1, retrait = 0): Vec3 {
  const s = z / N.demiLongueur;
  const k = Math.abs(s);
  const r = (1 - k ** 2.5) ** 0.5 * (s < 0 ? 1 - 0.1 * k : 1);
  const yy = (y - 0.12 * s * s) / (N.demiHauteur * r);
  return v3(cote * (N.demiLargeur * r * Math.sqrt(Math.max(0, 1 - yy * yy)) - retrait), y, z);
}

/** Point du flanc de la coque à (y, z) : pour ce qu'on y accroche. */
export const pointCoque = paroi;

function construireCoque(m: Modele<Matiere>): void {
  const NU = Math.round(88 * m.detail);
  const NV = Math.round(72 * m.detail);
  const S = Array.from({ length: NU + 1 }, (_, i) =>
    Array.from({ length: NV + 1 }, (_, j) => sommet(i, j, NU, NV)),
  );
  const trou = (i: number, j: number): boolean =>
    [S[i]![j]!, S[i + 1]![j]!, S[i]![j + 1]!, S[i + 1]![j + 1]!].some((q) => q.f < 0.9999);
  const nappe = (mat: Matiere, retrait: number, envers: boolean): void =>
    m.nappe(
      mat,
      NU,
      NV,
      (u, v) => {
        const q = S[Math.round(u * NU)]![Math.round(v * NV)]!;
        return coque(q.s, q.a, retrait);
      },
      { trou, envers, boucleV: true, uv: (u, v) => [v * 26, u * 15] },
    );
  nappe('osier', 0, true);
  nappe('doublure', N.epaisseur, false);
  // Bourrelets des ouvertures : ils ferment l'épaisseur de la coque.
  const bv = (r: number): Vec3[] =>
    Array.from({ length: 56 }, (_, i) => bordVerriere((i / 56) * 2 * Math.PI, r));
  m.tube('osier_fonce', bv(N.epaisseur / 2), 0.085, 10, true);
  m.tube('laiton', bv(-0.05), 0.022, 6, true);
  const bp = (r: number, e: number): Vec3[] =>
    Array.from({ length: 48 }, (_, i) => {
      const t = (i / 48) * 2 * Math.PI;
      const g = (x: number): number => Math.sign(x) * Math.abs(x) ** (2 / 3);
      return paroi(
        N.porte.y + g(Math.sin(t)) * (N.porte.h + e),
        N.porte.z + g(Math.cos(t)) * (N.porte.l + e),
        1,
        r,
      );
    });
  m.tube('osier_fonce', bp(N.epaisseur / 2, 0), 0.075, 10, true);
  // Couples (cerceaux) et lisses, dehors et dedans.
  for (const s of [-0.93, -0.72, -0.46, 0.14, 0.42]) {
    const c = (r: number): Vec3[] =>
      Array.from({ length: 64 }, (_, i) => coque(s, (i / 64) * 2 * Math.PI, r));
    for (const [r, e] of [
      [-0.02, 0.045],
      [N.epaisseur + 0.02, 0.032],
    ] as const) {
      // On coupe le cerceau là où il croiserait une ouverture.
      let run: Vec3[] = [];
      const pts = c(r);
      const vider = (): void => {
        if (run.length > 2) m.tube('osier_fonce', run, e, 7);
        run = [];
      };
      for (const p of [...pts, pts[0]!])
        if (Math.min(dansPorte(p), dansVerriere(p)) < 1.02) vider();
        else run.push(p);
      vider();
    }
  }
  // Montants de la verrière et vitrage bombé.
  for (let k = 0; k < 4; k++) {
    const t = (k / 4) * Math.PI + Math.PI / 8;
    const a = bordVerriere(t, 0.03);
    const b = bordVerriere(t + Math.PI, 0.03);
    const pts = Array.from({ length: 17 }, (_, i) => {
      const q = add(scale(a, 1 - i / 16), scale(b, i / 16));
      return surCoque(
        normalize(v3(q.x / N.demiLargeur, q.y / N.demiHauteur, q.z / N.demiLongueur)),
        0.03,
      );
    });
    m.tube('osier_fonce', pts, 0.03, 7);
  }
  const { site } = N.verriere;
  m.tube(
    'osier_fonce',
    Array.from({ length: 32 }, (_, i) => {
      const t = (i / 32) * 2 * Math.PI;
      const d = 0.34;
      return surCoque(
        add(
          scale(v3(0, Math.sin(site), Math.cos(site)), Math.cos(d)),
          add(
            scale(v3(1), Math.sin(d) * Math.cos(t)),
            scale(v3(0, Math.cos(site), -Math.sin(site)), Math.sin(d) * Math.sin(t)),
          ),
        ),
        0.03,
      );
    }),
    0.026,
    7,
    true,
  );
  m.nappe(
    'verre',
    10,
    40,
    (u, v) => {
      const d = Math.max(0.001, u) * N.verriere.angle;
      const t = v * 2 * Math.PI;
      return surCoque(
        add(
          scale(v3(0, Math.sin(site), Math.cos(site)), Math.cos(d)),
          add(
            scale(v3(1), Math.sin(d) * Math.cos(t)),
            scale(v3(0, Math.cos(site), -Math.sin(site)), Math.sin(d) * Math.sin(t)),
          ),
        ),
        0.05,
      );
    },
    { boucleV: true },
  );
  // Rapiéçages de toile cirée, cousus.
  for (const [s, a, ds, da, mat] of [
    [0.25, 2.5, 0.15, 0.3, 'toile'],
    [-0.62, 0.9, 0.12, 0.34, 'tissu_rouge'],
    [-0.15, 1.75, 0.13, 0.26, 'toile'],
    [-0.35, 3.5, 0.17, 0.27, 'tissu_bleu'],
    [0.1, 5.6, 0.14, 0.3, 'toile'],
  ] as const) {
    m.nappe(
      mat,
      8,
      8,
      (u, v) =>
        coque(s + (u * 2 - 1) * ds, a + (v * 2 - 1) * da * (1 - 0.12 * Math.sin(u * 5)), -0.03),
      { envers: true, uv: (u, v) => [u * 2, v * 2] },
    );
    const bord: Vec3[] = [];
    for (let i = 0; i < 40; i++) {
      const q = i / 10;
      const [u, v] = q < 1 ? [q, 0] : q < 2 ? [1, q - 1] : q < 3 ? [3 - q, 1] : [0, 4 - q];
      bord.push(
        coque(s + (u * 2 - 1) * ds, a + (v * 2 - 1) * da * (1 - 0.12 * Math.sin(u * 5)), -0.03),
      );
    }
    m.tube('osier_fonce', bord, 0.016, 5, true);
  }
}

function construireDehors(m: Modele<Matiere>): void {
  // Deux réacteurs de cuivre emmaillotés, portés par des bras tressés.
  for (const c of [-1, 1]) {
    const o = v3(c * 2.35, 0.35, -1.75);
    m.tour(
      'cuivre',
      o,
      v3(0, 0, -1),
      [
        [0.02, -1.0],
        [0.2, -0.95],
        [0.36, -0.7],
        [0.42, -0.3],
        [0.42, 0.3],
        [0.34, 0.6],
        [0.28, 0.72],
        [0.4, 1.05],
        [0.36, 1.05],
        [0.24, 0.76],
        [0.02, 0.7],
      ],
      28,
    );
    m.bouchon('lueur', add(o, v3(0, 0, -0.78)), v3(0, 0, -1), 0.23, 20);
    for (const z of [-0.55, -0.4, 0.25, 0.4])
      m.tube('laiton', anneau(add(o, v3(0, 0, -z)), v3(0.43), v3(0, 0.43), 24), 0.03, 6, true);
    for (let k = 0; k < 5; k++)
      m.tube(
        'tissu_creme',
        anneau(add(o, v3(0, 0, 0.2 - k * 0.085)), v3(0.44), v3(0, 0.44, 0.05), 24),
        0.045,
        6,
        true,
      );
    for (const [y, z] of [
      [0.25, -1.4],
      [0.05, -2.05],
    ] as const)
      m.tube(
        'osier_fonce',
        courbe(
          [paroi(y, z, c, 0.05), v3(c * 1.9, y + 0.12, z), add(o, v3(-c * 0.3, 0, z + 1.75))],
          5,
        ),
        0.075,
        8,
      );
    m.tube(
      'cuivre',
      courbe(
        [add(o, v3(-c * 0.1, 0.4, 0.3)), v3(c * 1.95, 0.95, -1.2), paroi(0.75, -0.95, c, 0.03)],
        7,
      ),
      0.045,
      8,
    );
  }
  // Trois pieds tressés : deux à l'arrière, un sous la proue.
  for (const [x, z] of [
    [-1.55, -1.5],
    [1.55, -1.5],
    [0, 1.9],
  ] as const) {
    const haut = v3(x * 0.62, -1.18, z * 0.8);
    const bas = v3(x * 1.12, N.sol + 0.08, z * 1.12);
    for (let b = 0; b < 3; b++)
      m.tube(
        'osier_fonce',
        Array.from({ length: 22 }, (_, i) => {
          const k = i / 21;
          const t = k * 11 + (b * 2 * Math.PI) / 3;
          const r = 0.075 * (1 - 0.35 * k);
          return add(
            add(scale(haut, 1 - k), scale(bas, k)),
            v3(r * Math.cos(t), 0, r * Math.sin(t)),
          );
        }),
        (k) => 0.062 - 0.016 * k,
        7,
      );
    m.tour('bois', v3(bas.x, N.sol, bas.z), v3(0, 1), [
      [0.02, 0],
      [0.34, 0],
      [0.36, 0.05],
      [0.26, 0.11],
      [0.1, 0.17],
      [0.02, 0.18],
    ]);
    m.tube(
      'laiton',
      anneau(v3(bas.x, N.sol + 0.15, bas.z), v3(0.12), v3(0, 0, 0.12), 16),
      0.022,
      6,
      true,
    );
  }
  // Lanterne de proue au bout de sa perche.
  const p = courbe([v3(0, 1.38, 1.5), v3(0, 1.95, 2.3), v3(0, 1.98, 3.1), v3(0, 1.72, 3.5)], 6);
  m.tube('osier_fonce', p, (k) => 0.055 - 0.025 * k, 8);
  lanterne(m, v3(0, 1.6, 3.5), 1);
  // Cheminée du poêle, réservoir ventral, cordages, fanion.
  m.tube('fer', [v3(-1.0, 0.9, -1.75), v3(-1.0, 1.95, -1.75)], 0.07, 12);
  m.tour('cuivre', v3(-1.0, 1.95, -1.75), v3(0, 1), [
    [0.07, 0],
    [0.16, 0.05],
    [0.03, 0.2],
  ]);
  m.tour('cuivre', v3(0, -1.63, 0.5), v3(0, 0, -1), [
    [0.02, -0.75],
    [0.25, -0.6],
    [0.32, -0.3],
    [0.32, 0.9],
    [0.25, 1.2],
    [0.02, 1.35],
  ]);
  for (const z of [-0.5, 0.2])
    m.tube('laiton', anneau(v3(0, -1.63, z), v3(0.33), v3(0, 0.33), 20), 0.025, 6, true);
  for (const c of [-1, 1])
    m.tube(
      'tissu_creme',
      courbe(
        [
          v3(c * 0.15, 1.7, 1.9),
          paroi(1.0, 0.9, c, -0.1),
          paroi(0.55, -0.4, c, -0.16),
          paroi(0.7, -1.5, c, -0.1),
        ],
        6,
      ),
      0.018,
      5,
    );
  m.tube('osier_fonce', [v3(0, 1.5, -1.6), v3(0, 2.75, -1.95)], 0.028, 7);
  m.nappe('tissu_rouge', 12, 4, (u, v) =>
    v3(0.07 * Math.sin(u * 7) * u, 2.7 - v * 0.42 * (1 - u) - u * 0.2, -1.95 - u * 0.95),
  );
  m.nappe(
    'tissu_rouge',
    12,
    4,
    (u, v) => v3(0.07 * Math.sin(u * 7) * u, 2.7 - v * 0.42 * (1 - u) - u * 0.2, -1.95 - u * 0.95),
    { envers: true },
  );
}

function lanterne(m: Modele<Matiere>, c: Vec3, e: number): void {
  m.tour(
    'lueur',
    add(c, v3(0, -0.13 * e)),
    v3(0, 1),
    [
      [0.01, -0.1 * e],
      [0.08 * e, -0.07 * e],
      [0.1 * e, 0],
      [0.08 * e, 0.07 * e],
      [0.01, 0.1 * e],
    ],
    16,
  );
  for (let k = 0; k < 6; k++) {
    const t = (k / 6) * 2 * Math.PI;
    const d = v3(Math.cos(t), 0, Math.sin(t));
    m.tube(
      'laiton',
      courbe(
        [
          add(c, scale(d, 0.03 * e)),
          add(c, add(scale(d, 0.13 * e), v3(0, -0.13 * e))),
          add(c, add(scale(d, 0.05 * e), v3(0, -0.27 * e))),
        ],
        4,
      ),
      0.009 * e,
      5,
    );
  }
  m.tour(
    'laiton',
    c,
    v3(0, 1),
    [
      [0.09 * e, -0.02 * e],
      [0.06 * e, 0.03 * e],
      [0.01, 0.07 * e],
    ],
    12,
  );
  m.tour(
    'laiton',
    add(c, v3(0, -0.29 * e)),
    v3(0, 1),
    [
      [0.01, 0],
      [0.06 * e, 0.01 * e],
      [0.05 * e, 0.04 * e],
    ],
    12,
  );
}

/** Dessus du pupitre : u de l'œil vers la vitre (0 à 1), v de gauche à droite (0 à 1). */
export function pupitre(u: number, v: number): Vec3 {
  const t = (v - 0.5) * 1.9;
  const r = 0.86 + u * 0.3;
  return v3(Math.sin(t) * r, N.plancher + 0.62 + u * 0.22, 0.9 + Math.cos(t) * r * 0.95);
}

function construireDedans(m: Modele<Matiere>): void {
  const y0 = N.plancher;
  // Plancher : lames découpées au contour de la coque.
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.2;
    let z1 = 0;
    while (z1 < 2.75 && Math.abs(paroi(y0, z1, 1, 0.12).x) > Math.abs(x) + 0.09) z1 += 0.04;
    let z0 = 0;
    while (z0 > -2.75 && Math.abs(paroi(y0, z0, 1, 0.12).x) > Math.abs(x) + 0.09) z0 -= 0.04;
    if (z1 - z0 < 0.3) continue;
    m.bloc(
      'bois',
      v3(x, y0 - 0.03, (z0 + z1) / 2),
      v3(0.096, 0.03, (z1 - z0) / 2),
      undefined,
      0.1,
      6,
    );
  }
  // Tapis rond tressé.
  for (let k = 1; k <= 7; k++)
    m.tube(
      k % 3 === 0 ? 'tissu_rouge' : k % 3 === 1 ? 'tissu_creme' : 'tissu_bleu',
      anneau(v3(0, y0 + 0.012, -0.35), v3(k * 0.085), v3(0, 0, k * 0.085), 32),
      0.044,
      6,
      true,
    );

  // Poste de pilotage : siège en coquille d'osier, pupitre courbe, cadrans, manches.
  const zs = 0.95;
  m.nappe(
    'osier',
    14,
    16,
    (u, v) => {
      const t = (v - 0.5) * 2.6;
      const h = u * 0.56;
      const r = 0.38 + 0.05 * Math.sin(u * 3);
      return v3(
        Math.sin(t) * r,
        y0 + 0.42 + h * (1 - 0.25 * Math.abs(t / 1.3) ** 2),
        zs - 0.05 - Math.cos(t) * r * 0.85 - u * 0.12,
      );
    },
    { uv: (u, v) => [v * 5, u * 4] },
  );
  m.nappe(
    'osier',
    14,
    16,
    (u, v) => {
      const t = (v - 0.5) * 2.6;
      const h = u * 0.56;
      const r = 0.35 + 0.05 * Math.sin(u * 3);
      return v3(
        Math.sin(t) * r,
        y0 + 0.42 + h * (1 - 0.25 * Math.abs(t / 1.3) ** 2),
        zs - 0.05 - Math.cos(t) * r * 0.85 - u * 0.12,
      );
    },
    { envers: true, uv: (u, v) => [v * 5, u * 4] },
  );
  m.tour('tissu_rouge', v3(0, y0 + 0.36, zs), v3(0, 1), [
    [0.02, 0],
    [0.3, 0.01],
    [0.34, 0.06],
    [0.3, 0.12],
    [0.02, 0.13],
  ]);
  m.tour('bois', v3(0, y0, zs), v3(0, 1), [
    [0.26, 0],
    [0.24, 0.05],
    [0.08, 0.1],
    [0.07, 0.3],
    [0.24, 0.37],
  ]);
  m.nappe('bois', 5, 28, pupitre, { uv: (u, v) => [u, v * 4] });
  m.nappe('bois', 5, 28, (u, v) => add(pupitre(u, v), v3(0, -0.06)), { envers: true });
  for (const u of [0, 1])
    m.tube(
      'laiton',
      Array.from({ length: 29 }, (_, i) => add(pupitre(u, i / 28), v3(0, -0.03))),
      0.035,
      8,
    );
  for (const v of [0.08, 0.36, 0.64, 0.92]) {
    const p = pupitre(0.6, v);
    m.tube(
      'osier_fonce',
      courbe([add(p, v3(0, -0.05)), add(p, v3(0, -0.45, 0.02)), v3(p.x * 0.85, y0, p.z - 0.12)], 5),
      0.03,
      7,
    );
  }
  for (const [v, r] of CADRANS_NASSE) {
    const { p, n } = cadran(v);
    m.tour(
      'laiton',
      p,
      n,
      [
        [r * 1.02, -0.02],
        [r * 1.18, 0.0],
        [r * 1.18, 0.035],
        [r * 1.02, 0.045],
        [r * 1.0, 0.012],
      ],
      26,
    );
    m.bouchon('tissu_creme', add(p, scale(n, 0.014)), n, r, 26);
    for (let k = 0; k <= 8; k++) {
      const t = (-0.75 + (k / 8) * 1.5) * Math.PI;
      const b = normalize(v3(-n.y * n.x, 1 - n.y * n.y, -n.y * n.z));
      const a = v3(b.y * n.z - b.z * n.y, b.z * n.x - b.x * n.z, b.x * n.y - b.y * n.x);
      const d = add(scale(a, Math.sin(t)), scale(b, Math.cos(t)));
      const q = add(p, scale(n, 0.018));
      m.tube('fer', [add(q, scale(d, r * 0.78)), add(q, scale(d, r * 0.93))], 0.004, 4);
    }
  }
  consoles(m);

  // Nid-couchette à la poupe : vannerie ronde, coussins, couverture.
  const nid = v3(0, y0 + 0.1, -2.02);
  for (let k = 0; k < 8; k++) {
    const r = 0.62 + 0.09 * Math.sin((k / 7) * 2.2);
    m.tube(
      k % 2 ? 'osier_fonce' : 'osier',
      Array.from({ length: 48 }, (_, i) => {
        const t = (i / 48) * 2 * Math.PI;
        return add(
          nid,
          v3(
            Math.cos(t) * r * 1.28,
            k * 0.062 + 0.012 * Math.sin(t * 12 + k * Math.PI),
            Math.sin(t) * r * 0.86,
          ),
        );
      }),
      0.042,
      6,
      true,
      5,
    );
  }
  m.nappe(
    'tissu_creme',
    8,
    32,
    (u, v) => {
      const t = v * 2 * Math.PI;
      return add(
        nid,
        v3(Math.cos(t) * u * 0.82, 0.3 - 0.1 * Math.cos(u * 2.6), Math.sin(t) * u * 0.55),
      );
    },
    { boucleV: true, envers: true },
  );
  for (const [x, z, r, mat] of [
    [-0.5, -0.16, 0.24, 'tissu_bleu'],
    [-0.42, 0.18, 0.2, 'tissu_rouge'],
    [-0.16, -0.3, 0.19, 'toile'],
  ] as const)
    m.bloc(
      mat,
      add(nid, v3(x, 0.4, z)),
      v3(r, 0.1, r * 0.8),
      [normalize(v3(1, 0.35)), normalize(v3(-0.35, 1)), v3(0, 0, 1)],
      0.6,
      12,
    );
  m.nappe(
    'tissu_rouge',
    18,
    18,
    (u, v) => {
      const x = 0.02 + u * 0.84;
      const z = (v * 2 - 1) * 0.5 * Math.sqrt(Math.max(0.1, 1 - (x / 0.95) ** 2));
      return add(
        nid,
        v3(
          x,
          0.44 + 0.045 * Math.sin(u * 9 + v * 3) * Math.sin(v * 7) + 0.05 * Math.sin(v * Math.PI),
          z,
        ),
      );
    },
    { envers: true },
  );

  // Poêle de fonte et bouilloire, à gauche ; coffre et étagères à droite et à gauche.
  const po = v3(-1.12, y0, -1.02);
  m.tour('fer', po, v3(0, 1), [
    [0.02, 0.1],
    [0.2, 0.1],
    [0.24, 0.16],
    [0.25, 0.42],
    [0.27, 0.45],
    [0.27, 0.48],
    [0.02, 0.49],
  ]);
  for (let k = 0; k < 3; k++) {
    const t = k * 2.1;
    m.tube(
      'fer',
      [
        add(po, v3(0.17 * Math.cos(t), 0.12, 0.17 * Math.sin(t))),
        add(po, v3(0.22 * Math.cos(t), 0, 0.22 * Math.sin(t))),
      ],
      0.02,
      6,
    );
  }
  m.bouchon('lueur', add(po, v3(0.252, 0.27)), v3(1), 0.075, 14);
  m.tube(
    'laiton',
    anneau(add(po, v3(0.252, 0.27)), v3(0, 0.085), v3(0, 0, 0.085), 18),
    0.013,
    6,
    true,
  );
  m.tube(
    'fer',
    courbe(
      [
        add(po, v3(-0.06, 0.48, -0.1)),
        add(po, v3(-0.06, 0.95, -0.12)),
        v3(-1.05, 0.5, -1.5),
        v3(-1.0, 1.0, -1.75),
      ],
      6,
    ),
    0.06,
    10,
  );
  m.tour('cuivre', add(po, v3(0.06, 0.49, 0.05)), v3(0, 1), [
    [0.09, 0],
    [0.12, 0.04],
    [0.1, 0.13],
    [0.04, 0.17],
    [0.015, 0.2],
  ]);
  m.tube(
    'cuivre',
    courbe(
      [add(po, v3(0.14, 0.55, 0.05)), add(po, v3(0.2, 0.6, 0.05)), add(po, v3(0.23, 0.67, 0.05))],
      4,
    ),
    0.018,
    6,
  );
  m.tube(
    'laiton',
    courbe(
      [
        add(po, v3(-0.03, 0.62, 0.05)),
        add(po, v3(0.06, 0.76, 0.05)),
        add(po, v3(0.15, 0.62, 0.05)),
      ],
      6,
    ),
    0.01,
    5,
  );

  for (const [y, z0, z1] of [
    [-0.02, -0.45, 0.65],
    [0.42, -0.45, 0.55],
  ] as const) {
    const zm = (z0 + z1) / 2;
    const x = paroi(y, zm, -1, 0.26).x;
    m.bloc('bois', v3(x, y, zm), v3(0.15, 0.018, (z1 - z0) / 2), undefined, 0.1, 6);
    m.tube('laiton', [v3(x + 0.14, y + 0.09, z0), v3(x + 0.14, y + 0.09, z1)], 0.008, 5);
    for (const z of [z0 + 0.05, z1 - 0.05])
      m.tube(
        'osier_fonce',
        courbe([v3(x + 0.13, y - 0.02, z), paroi(y - 0.2, z, -1, 0.1)], 4),
        0.015,
        5,
      );
    let z = z0 + 0.1;
    let k = y > 0.2 ? 1 : 0;
    while (z < z1 - 0.08) {
      const r = 0.045 + ((k * 37) % 5) * 0.006;
      const h = 0.13 + ((k * 53) % 7) * 0.012;
      if (k % 4 === 3)
        m.bloc(
          k % 8 === 3 ? 'tissu_rouge' : 'tissu_bleu',
          v3(x, y + 0.11, z),
          v3(0.09, 0.09, 0.025),
          undefined,
          0.1,
          6,
        );
      else {
        const mat = (['cuivre', 'tissu_creme', 'feuille'] as const)[k % 3]!;
        m.tour(
          mat,
          v3(x, y + 0.018, z),
          v3(0, 1),
          [
            [r * 0.8, 0],
            [r, h * 0.2],
            [r, h * 0.75],
            [r * 0.6, h * 0.92],
          ],
          12,
        );
        m.tour(
          'bois',
          v3(x, y + 0.018 + h * 0.9, z),
          v3(0, 1),
          [
            [r * 0.66, 0],
            [r * 0.62, 0.025],
            [0.005, 0.03],
          ],
          10,
        );
      }
      z += r * 2 + 0.035;
      k++;
    }
  }
  // Coffre, rouleaux de cartes, plante suspendue, outils.
  m.bloc('bois', v3(1.0, y0 + 0.17, 0.42), v3(0.24, 0.17, 0.34), undefined, 0.12);
  m.bloc('osier_fonce', v3(1.0, y0 + 0.37, 0.42), v3(0.25, 0.05, 0.35), undefined, 0.3);
  for (const z of [0.2, 0.64])
    m.tube(
      'laiton',
      [v3(0.75, y0 + 0.02, z), v3(0.745, y0 + 0.4, z), v3(1.0, y0 + 0.43, z)],
      0.014,
      5,
    );
  m.tour('osier', v3(1.12, y0, -1.45), v3(0, 1), [
    [0.13, 0],
    [0.17, 0.2],
    [0.19, 0.4],
    [0.17, 0.4],
    [0.14, 0.05],
  ]);
  for (const [dx, dz, i] of [
    [0.06, 0.02, 0.1],
    [-0.07, 0.05, -0.06],
    [0.0, -0.08, 0.02],
  ] as const)
    m.tube(
      'tissu_creme',
      [v3(1.12 + dx, y0 + 0.05, -1.45 + dz), v3(1.12 + dx + i, y0 + 0.72, -1.45 + dz * 2)],
      0.032,
      10,
    );
  const pl = v3(0.95, 0.5, 0.35);
  m.tour(
    'cuivre',
    pl,
    v3(0, 1),
    [
      [0.02, 0],
      [0.09, 0.02],
      [0.12, 0.12],
      [0.1, 0.12],
    ],
    14,
  );
  for (let k = 0; k < 3; k++) {
    const t = k * 2.1;
    m.tube(
      'tissu_creme',
      [add(pl, v3(0.11 * Math.cos(t), 0.12, 0.11 * Math.sin(t))), v3(0.93, 1.18, 0.35)],
      0.005,
      4,
    );
  }
  for (let k = 0; k < 13; k++) {
    const t = k * 2.4;
    const l = 0.16 + ((k * 7) % 5) * 0.035;
    const d = v3(Math.cos(t), 0, Math.sin(t));
    const lat = v3(-d.z, 0, d.x);
    for (const envers of [false, true])
      m.nappe(
        'feuille',
        8,
        2,
        (u, v) => {
          const w = 0.035 * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.05));
          return add(
            add(pl, v3(0, 0.13 + 0.3 * l * Math.sin(u * 2) * 2 - u * u * l * 0.9)),
            add(scale(d, u * l), scale(lat, (v * 2 - 1) * w)),
          );
        },
        { envers },
      );
  }
  // Lanterne du plafond et guirlande de perles.
  m.tube('fer', [v3(0, 1.5, -0.3), v3(0, 1.08, -0.3)], 0.008, 5);
  lanterne(m, v3(0, 1.08, -0.3), 1.2);
  const fil = courbe(
    [
      paroi(0.85, -1.4, -1, 0.16),
      v3(-0.45, 0.93, -1.35),
      v3(0.35, 0.9, -1.35),
      paroi(0.85, -1.4, 1, 0.16),
    ],
    8,
  );
  m.tube('tissu_creme', fil, 0.005, 4);
  fil.forEach((p, i) => {
    if (i % 2 === 0)
      m.bloc(
        (['laiton', 'tissu_rouge', 'tissu_bleu', 'cuivre'] as const)[(i / 2) % 4]!,
        add(p, v3(0, -0.02)),
        v3(0.022, 0.022, 0.022),
        undefined,
        1,
        8,
      );
  });
}

/** Cadrans du pupitre : (position le long du pupitre, rayon), de gauche à droite. */
export const CADRANS_NASSE: readonly [v: number, r: number][] = [
  [0.14, 0.075],
  [0.29, 0.085],
  [0.42, 0.075],
  [0.58, 0.075],
  [0.71, 0.085],
  [0.86, 0.075],
];

/** Centre et normale d'un cadran, tourné vers l'œil du pilote. */
export function cadran(v: number): { p: Vec3; n: Vec3 } {
  const t = (v - 0.5) * 1.9;
  const r = 1.08;
  const p = v3(Math.sin(t) * r, N.plancher + 0.86, 0.9 + Math.cos(t) * r * 0.95);
  return { p, n: normalize(v3(N.oeil.x - p.x, N.oeil.y + 0.25 - p.y, N.oeil.z - p.z)) };
}

/** Coque et équipements extérieurs (portent des ombres), aménagement intérieur (à part). */
export function construireNasse(): { dehors: Modele<Matiere>; dedans: Modele<Matiere> } {
  const dehors = new Modele<Matiere>();
  construireCoque(dehors);
  construireDehors(dehors);
  const dedans = new Modele<Matiere>();
  construireDedans(dedans);
  return { dehors, dedans };
}

/** Modèle allégé, vu de loin : coque, réacteurs, pieds, lanterne, porte ; ni verre ni cabine. */
export function construireNasseLointaine(): Modele<Matiere> {
  const m = new Modele<Matiere>(NASSE_LOIN.detail, 0.036);
  construireCoque(m);
  construireDehors(m);
  m.parts.delete('verre');
  return m;
}

/** Porte tressée : épouse la coque, coulisse vers l'arrière. */
export function construirePorte(): Modele<Matiere> {
  const m = new Modele<Matiere>();
  const f = (retrait: number) => (u: number, v: number) => {
    const t = v * 2 * Math.PI;
    const g = (x: number): number => Math.sign(x) * Math.abs(x) ** (2 / 3);
    return paroi(
      N.porte.y + g(Math.sin(t)) * N.porte.h * u,
      N.porte.z + g(Math.cos(t)) * N.porte.l * u,
      1,
      retrait,
    );
  };
  const uv = (u: number, v: number): [number, number] => [
    u * Math.cos(v * 2 * Math.PI) * 1.4,
    u * Math.sin(v * 2 * Math.PI) * 2.2,
  ];
  m.nappe('toile', 6, 32, f(0.08), { boucleV: true, uv });
  m.nappe('toile', 6, 32, f(0.11), { boucleV: true, envers: true, uv });
  for (const dy of [-0.4, 0, 0.4])
    m.tube(
      'osier_fonce',
      [-0.42, 0, 0.42].map((dz) => paroi(N.porte.y + dy, N.porte.z + dz, 1, 0.07)),
      0.022,
      6,
    );
  return m;
}

/** Passerelle : repère à la charnière (bas de la porte), le long de +x, baissée par rotation z. */
export const PASSERELLE = { longueur: 4.2, pivot: paroi(N.plancher, N.porte.z, 1, 0.02) };
export function construirePasserelle(): Modele<Matiere> {
  const m = new Modele<Matiere>();
  const L = PASSERELLE.longueur;
  for (const z of [-0.42, 0.42]) m.tube('osier_fonce', [v3(0, 0, z), v3(L, 0, z)], 0.045, 8);
  for (let x = 0.14; x < L; x += 0.24)
    m.bloc('bois', v3(x, 0.02, 0), v3(0.095, 0.022, 0.44), undefined, 0.12, 6);
  return m;
}

/**
 * Manches, à portée de bras d'un Vannier : pied (pivot) sur une console qui sort du pupitre.
 * Gauche : poussées (avant, côté, hauteur) ; droite : attitude (tangage, roulis, lacet).
 */
export const MANCHES = {
  x: 0.34,
  y: N.plancher + 0.58,
  z: 1.47,
  /** Milieu de la poignée au-dessus du pivot. */
  prise: 0.255,
  /** Inclinaison (rad) et course verticale (m) à fond de commande. */
  inclinaison: 0.35,
  course: 0.035,
} as const;

/** Commandes du pilote, chacune dans [−1, 1]. */
export interface EntreesManches {
  tangage: number;
  roulis: number;
  avant: number;
  vertical: number;
  lacet?: number;
  lateral?: number;
}

/** Pose d'un manche : position du pivot, rotations (x puis z, lacet autour de la tige). */
export interface PoseManche {
  p: Vec3;
  x: number;
  y: number;
  z: number;
}

/** Position des deux manches (gauche, droit) pour des commandes données. */
export function poserManches(e: EntreesManches): [PoseManche, PoseManche] {
  const b = (x: number): number => Math.max(-1, Math.min(1, x)) * MANCHES.inclinaison;
  const { x, y, z, course } = MANCHES;
  return [
    {
      p: v3(-x, y + b(e.vertical) * (course / MANCHES.inclinaison), z),
      x: b(e.avant),
      y: 0,
      z: -b(e.lateral ?? 0),
    },
    { p: v3(x, y, z), x: b(e.tangage), y: b(e.lacet ?? 0), z: -b(e.roulis) },
  ];
}

/** Aiguilles : trois quarts de tour, de −135° (0) à +135° (1), sens horaire vu du pilote. */
export const angleAiguille = (v: number): number =>
  (-0.75 + 1.5 * Math.max(0, Math.min(1, v))) * Math.PI;

/** Consoles des manches, en porte-à-faux sous le bord du pupitre. */
function consoles(m: Modele<Matiere>): void {
  const { x, y, z } = MANCHES;
  for (const c of [-1, 1]) {
    m.bloc('bois', v3(c * x, y - 0.05, z + 0.12), v3(0.075, 0.022, 0.2), undefined, 0.25, 8);
    m.tube(
      'laiton',
      anneau(v3(c * x, y - 0.026, z), v3(0.055), v3(0, 0, 0.055), 20),
      0.007,
      6,
      true,
    );
    m.tube(
      'osier_fonce',
      courbe(
        [v3(c * x, y - 0.06, z + 0.05), v3(c * x, y - 0.16, z + 0.2), v3(c * x, y - 0.3, z + 0.34)],
        5,
      ),
      0.018,
      7,
    );
  }
}

/** Manche à balai : pivot à l'origine. */
export function construireManche(): Modele<Matiere> {
  const m = new Modele<Matiere>();
  m.tour('laiton', v3(), v3(0, 1), [
    [0.06, -0.02],
    [0.06, 0.01],
    [0.03, 0.04],
    [0.015, 0.05],
  ]);
  m.tube('fer', [v3(0, 0.03), v3(0, 0.2)], 0.012, 8);
  m.tour('bois', v3(0, 0.18), v3(0, 1), [
    [0.012, 0],
    [0.026, 0.02],
    [0.022, 0.07],
    [0.03, 0.11],
    [0.024, 0.14],
    [0.002, 0.15],
  ]);
  return m;
}
