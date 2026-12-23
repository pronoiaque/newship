import type { Vec3 } from '../../physics/vec3';
import type { PlanVillage } from '../village/plan';
import type { Cavite, ContexteCreusements, P2, PlanCreusements, Tranchee } from './creusements';
import { dirLatLon } from './repereCorps';

/**
 * Le relief d'Osier (EVO-06 S5) :
 * - **le mont Écheveau**, au sud de la Rampe, et sa corniche jusqu'à la cime ;
 * - **la Lézarde**, canyon d'argile entre Claie et le Puits aux échos ;
 * - **le Puits aux échos** (os3), puits vertical sur une caverne, avec une galerie pour y entrer à pied ;
 * - **le Chas**, grotte traversante sous le flanc de l'Écheveau ;
 * - **l'Ourdissoir**, grotte ouverte dans la paroi de la Lézarde ;
 * - la butte de la Colline aux brises (os7) et la Falaise d'argile (os10).
 *
 * Les positions « Claie » sont dans le repère de la combe (mètres au sol depuis le Hamac) ; les
 * autres, dans le repère local de leur zone.
 */
export function planOsier(
  c: ContexteCreusements,
  village: PlanVillage,
  lieux: ReadonlyMap<string, Vec3>,
): PlanCreusements {
  const claie = c.repere(dirLatLon(village.centre.lat, village.centre.lon));
  const etapes: Record<string, Vec3> = {};
  const sites: PlanCreusements['sites'] = [];
  const elements: PlanCreusements['elements'] = [];

  // ---- Le mont Écheveau et sa corniche ----
  const mont = c.poser({
    type: 'sommet',
    nom: 'mont-echeveau',
    centre: claie.dir(20, 335),
    rayon: 125,
    hauteur: 80,
    exposant: 1.3,
    aretes: 0.24,
    detail: 7,
  });
  const rm = c.repere(mont.centre);
  const versMont = (d: Vec3): P2 => {
    const l = rm.local(d);
    return [l.x, l.z];
  };
  // Pied de la corniche : du côté de Claie.
  const [cx, cz] = versMont(claie.n);
  const lc = Math.hypot(cx, cz);
  const depart: P2 = [(cx / lc) * 118, (cz / lc) * 118];
  const corniche = c.poser({
    type: 'tranchee',
    nom: 'corniche-echeveau',
    genre: 'corniche',
    centre: mont.centre,
    axe: c.axeCorniche('mont-echeveau', depart, 0.36, 1),
    demiLargeur: 1.7,
    pente: 2.2,
    relief: 0,
    remblai: 1.3,
  } satisfies Tranchee);
  etapes['echeveau-pied'] = c.point(rm, corniche.axe[0]![0], corniche.axe[0]![2]);
  etapes['echeveau-cime'] = c.point(rm, 0, 0);

  // ---- Le Chas : tunnel sous le flanc est de l'Écheveau, avec une salle au milieu ----
  const chas = tunnelTraversant(c, 'chas', mont.centre, [
    [70, -78],
    [66, -44],
    [58, -14],
    [63, 18],
    [72, 46],
    [76, 80],
  ]);
  elements.push(...chas.elements);
  Object.assign(etapes, chas.etapes);

  // ---- La Lézarde : canyon entre Claie et le Puits ----
  const az = (deg: number, s: number): Vec3 => {
    const a = (deg * Math.PI) / 180;
    return claie.dir(Math.cos(a) * s, Math.sin(a) * s);
  };
  const centreLezarde = az(-61, 372);
  const rl = c.repere(centreLezarde);
  const local = (d: Vec3): P2 => {
    const l = rl.local(d);
    return [l.x, l.z];
  };
  const ptsLezarde = [
    az(-56, 222),
    az(-59, 262),
    az(-63.5, 306),
    az(-60, 345),
    az(-58.5, 382),
    az(-63, 418),
    az(-61, 456),
    az(-63.5, 492),
    az(-61, 520),
  ].map(local);
  const axe = c.axeCanyon(rl, ptsLezarde, 19, 80);
  // Terrasse à mi-hauteur (posée d'abord : le fond la recreuse), puis le fond.
  c.poser({
    type: 'tranchee',
    nom: 'lezarde-terrasse',
    genre: 'canyon',
    centre: centreLezarde,
    axe: axe.map(([x, y, z], i) => {
      const bout = Math.min(1, Math.min(i, axe.length - 1 - i) / 12);
      return [x, y + 9.5 * bout, z] as const;
    }),
    demiLargeur: 10,
    pente: 2.4,
    relief: 3,
    remblai: 0,
  });
  c.poser({
    type: 'tranchee',
    nom: 'lezarde',
    genre: 'canyon',
    centre: centreLezarde,
    axe,
    demiLargeur: 5,
    pente: 2.6,
    relief: 1.8,
    remblai: 0,
  });
  const milieu = Math.floor(axe.length * 0.52);
  const point = (i: number): Vec3 => c.point(rl, axe[i]![0], axe[i]![2]);
  etapes['lezarde-nord'] = point(0);
  etapes['lezarde-milieu'] = point(milieu);
  etapes['lezarde-sud'] = point(axe.length - 1);

  // ---- L'Ourdissoir : grotte dans la paroi de la Lézarde ----
  {
    const a = axe[milieu]!;
    const b = axe[milieu + 1]!;
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const nx = -(b[2] - a[2]) / l;
    const nz = (b[0] - a[0]) / l;
    const y = a[1] + 0.3;
    const q = (s: number, t = 0, dy = 0) =>
      [a[0] + nx * s - nz * t, y + dy, a[2] + nz * s + nx * t] as const;
    const ourdissoir: Cavite = {
      type: 'cavite',
      nom: 'ourdissoir',
      centre: centreLezarde,
      vides: [
        { forme: 'tube', a: q(2, 0, 0), b: q(19, 1), ra: 2.3, rb: 2 },
        { forme: 'salle', c: q(29, 2), r: [10, 5.2, 8.5] },
        { forme: 'tube', a: q(31, 6), b: q(38, 16, 1.5), ra: 1.8, rb: 1.5 },
        { forme: 'salle', c: q(41, 19, 1.5), r: [5, 3.4, 5] },
      ],
      piliers: [{ x: q(30, -2)[0], z: q(30, -2)[2], r: 0.9 }],
    };
    elements.push(ourdissoir);
    const s = q(25, 1);
    etapes['ourdissoir'] = c.point(rl, s[0], s[2], s[1]);
    etapes['ourdissoir-seuil'] = c.point(rl, q(0)[0], q(0)[2]);
  }

  // ---- Le Puits aux échos (os3) ----
  const os3 = lieux.get('os3');
  if (os3) {
    const r3 = c.repere(os3);
    const h0 = c.sol(r3.n);
    const fond = h0 - 16.5;
    // La galerie sort du côté de la Lézarde.
    const s = r3.local(centreLezarde);
    const a0 = Math.atan2(s.z, s.x);
    const P = (dist: number, ecart_deg: number): P2 => {
      const a = a0 + (ecart_deg * Math.PI) / 180;
      return [Math.cos(a) * dist, Math.sin(a) * dist];
    };
    const salle = P(5, 160);
    const g0 = P(11, 40);
    const g1 = P(27, 62);
    const g2 = P(42, 44);
    const g3 = P(52, 28);
    const bouche = P(66, 20);
    const yb = c.sol(r3.dir(...bouche));
    const Lf = Math.hypot(bouche[0] - g3[0], bouche[1] - g3[1]);
    const y3 = yb - Lf * 0.38;
    // La galerie descend à pente régulière de g3 au fond.
    const d1 = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]);
    const d2 = Math.hypot(g2[0] - g1[0], g2[1] - g1[1]);
    const d3 = Math.hypot(g3[0] - g2[0], g3[1] - g2[1]);
    const pente = (y3 - fond) / (d1 + d2 + d3);
    const y1 = fond + pente * d1;
    const y2 = y1 + pente * d2;
    elements.push(
      c.poser({
        type: 'tranchee',
        nom: 'puits-rampe',
        genre: 'rampe',
        centre: os3,
        axe: [
          [g3[0], y3, g3[1]],
          [bouche[0], yb, bouche[1]],
        ],
        demiLargeur: 2,
        pente: 1.8,
        relief: 0.6,
        remblai: 0,
      }),
      {
        type: 'cavite',
        nom: 'puits-aux-echos',
        centre: os3,
        vides: [
          { forme: 'puits', x: 0, z: 0, bas: fond, haut: h0 + 3, r: 2.3 },
          { forme: 'salle', c: [salle[0], fond, salle[1]], r: [14, 7.5, 11] },
          {
            forme: 'tube',
            a: [g0[0] * 0.4, fond, g0[1] * 0.4],
            b: [g0[0], fond, g0[1]],
            ra: 2.6,
            rb: 2.3,
          },
          { forme: 'tube', a: [g0[0], fond, g0[1]], b: [g1[0], y1, g1[1]], ra: 2.3, rb: 2 },
          { forme: 'tube', a: [g1[0], y1, g1[1]], b: [g2[0], y2, g2[1]], ra: 2, rb: 2 },
          { forme: 'tube', a: [g2[0], y2, g2[1]], b: [g3[0], y3, g3[1]], ra: 2, rb: 2.1 },
          {
            forme: 'tube',
            a: [g3[0], y3, g3[1]],
            b: [
              g3[0] + (bouche[0] - g3[0]) * 0.35,
              y3 + Lf * 0.35 * 0.38,
              g3[1] + (bouche[1] - g3[1]) * 0.35,
            ],
            ra: 2.1,
            rb: 2.1,
          },
        ],
        piliers: [
          { x: salle[0] + 3 * Math.cos(a0 + 2), z: salle[1] + 7 * Math.sin(a0 + 2), r: 1.1 },
        ],
      } satisfies Cavite,
    );
    sites.push({ lieu: 'os3', p: c.point(r3, P(3.4, 150)[0], P(3.4, 150)[1], fond) });
    etapes['puits-bouche'] = c.point(r3, bouche[0], bouche[1]);
    etapes['puits-margelle'] = c.point(r3, P(5, -90)[0], P(5, -90)[1]);
    etapes['puits-galerie'] = c.point(r3, g1[0], g1[1], y1);
  }

  // ---- La Colline aux brises (os7) : une butte douce ----
  const os7 = lieux.get('os7');
  if (os7) {
    c.poser({
      type: 'sommet',
      nom: 'colline-aux-brises',
      centre: os7,
      rayon: 85,
      hauteur: 24,
      exposant: 1.25,
      aretes: 0.15,
      detail: 0,
    });
    sites.push({ lieu: 'os7', p: c.point(c.repere(os7), 0, 0) });
  }

  // ---- La Falaise d'argile (os10) : un front de taille au pied duquel on lit les nœuds ----
  const os10 = lieux.get('os10');
  if (os10) {
    const r10 = c.repere(os10);
    const h = c.sol(r10.n);
    c.poser({
      type: 'tranchee',
      nom: 'falaise-argile',
      genre: 'falaise',
      centre: os10,
      axe: [
        [-30, h - 0.5, -34],
        [-20, h - 4.5, -18],
        [-8, h - 9.5, 0],
        [4, h - 9.5, 14],
        [14, h - 5, 27],
        [26, h - 0.5, 38],
      ],
      demiLargeur: 6,
      pente: 2.6,
      relief: 1.6,
      remblai: 0,
    });
    sites.push({ lieu: 'os10', p: c.point(r10, -2, 7) });
  }
  return { elements, sites, etapes };
}

/** Tunnel qui traverse un relief : deux rampes d'accès, des tubes et une salle au milieu. */
function tunnelTraversant(
  c: ContexteCreusements,
  nom: string,
  centre: Vec3,
  pts: P2[],
): Pick<PlanCreusements, 'elements' | 'etapes'> {
  const rep = c.repere(centre);
  const n = pts.length;
  const sol = (p: P2): number => c.sol(rep.dir(p[0], p[1]));
  const dist = (a: P2, b: P2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const lerp = (a: P2, b: P2, t: number): P2 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  // Bouches : là où le flanc dépasse le fond de 7 m en venant de chaque bout.
  const y0 = sol(pts[0]!);
  const y1 = sol(pts[n - 1]!);
  const total = pts.slice(1).reduce((s, p, i) => s + dist(pts[i]!, p), 0);
  const fond = (u: number): number => y0 + ((y1 - y0) * u) / total;
  const long = (u: number): P2 => {
    let acc = 0;
    for (let i = 1; i < n; i++) {
      const L = dist(pts[i - 1]!, pts[i]!);
      if (u <= acc + L || i === n - 1)
        return lerp(pts[i - 1]!, pts[i]!, Math.min(1, (u - acc) / L));
      acc += L;
    }
    return pts[n - 1]!;
  };
  let u0 = 0;
  while (u0 < total / 2 && sol(long(u0)) - fond(u0) < 6.5) u0 += 1;
  let u1 = total;
  while (u1 > total / 2 && sol(long(u1)) - fond(u1) < 6.5) u1 -= 1;
  const P3de = (u: number) => {
    const p = long(u);
    return [p[0], fond(u), p[1]] as const;
  };
  const rampes: Tranchee[] = (
    [
      ['a', 0, u0 + 2],
      ['b', u1 - 2, total],
    ] as const
  ).map(([k, a, b]) => {
    const axe = [];
    for (let i = 0; i <= 6; i++) axe.push(P3de(a + ((b - a) * i) / 6));
    return {
      type: 'tranchee',
      nom: `${nom}-rampe-${k}`,
      genre: 'rampe',
      centre,
      axe,
      demiLargeur: 2.6,
      pente: 2,
      relief: 0.8,
      remblai: 0,
    };
  });
  for (const r of rampes) c.poser(r);
  const vides: Cavite['vides'] = [];
  const nb = Math.max(4, Math.round((u1 - u0) / 14));
  for (let i = 0; i < nb; i++) {
    const a = u0 - 3 + ((u1 - u0 + 6) * i) / nb;
    const b = u0 - 3 + ((u1 - u0 + 6) * (i + 1)) / nb;
    vides.push({
      forme: 'tube',
      a: P3de(a),
      b: P3de(b),
      ra: 2.2 + 0.4 * Math.sin(i * 2.3),
      rb: 2.2 + 0.4 * Math.sin((i + 1) * 2.3),
    });
  }
  const um = (u0 + u1) / 2;
  const m = P3de(um);
  vides.push({ forme: 'salle', c: [m[0] - 5, m[1], m[2]], r: [12, 8, 10] });
  return {
    elements: [
      {
        type: 'cavite',
        nom,
        centre,
        vides,
        piliers: [
          { x: m[0] - 9, z: m[2] + 3, r: 1 },
          { x: m[0] - 6, z: m[2] - 5, r: 0.8 },
        ],
      },
    ],
    etapes: {
      [`${nom}-nord`]: c.point(rep, pts[0]![0], pts[0]![1]),
      [`${nom}-salle`]: c.point(rep, m[0], m[2], m[1]),
      [`${nom}-sud`]: c.point(rep, pts[n - 1]![0], pts[n - 1]![1]),
    },
  };
}
