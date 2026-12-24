/**
 * Rouet (EVO-12) : une roue d'une minute. On court sur la bande de roulement, dehors. Une trappe
 * descend dans un rayon creux jusqu'au sas ; en dessous, le moyeu ne tourne pas : sa porte passe sous le
 * sas une fois par tour. Dedans, le nœud des fils et la rosace d'aiguillages.
 */
import { BOURRE } from '../../../config/valeurs';
import { qAxeAngle, qEntre } from '../../../physics/quat';
import { type Vec3, length, normalize, scale, v3 } from '../../../physics/vec3';
import { type Groupe, type Lampe, Outil } from './outil';
import { Barre, type Element, Paroi, type Pt, Tore } from './tournage';

const O = BOURRE.rouet;
const TOUR = 2 * Math.PI;
const DEG = Math.PI / 180;
const pol = (r: number, a: number, y: number): Vec3 => v3(r * Math.cos(a), y, r * Math.sin(a));

/** Jante : dessous, épaisseur (m). */
const DESSOUS = 99;
/** Trappe, sas et portes : tous sur l'axe +X de la roue. */
const PUITS = { demi_m: 2, tube_m: 3.2, sas_m: 7, sas_x: 28.5 };
const COURONNE = { dedans: O.moyeu_m + 0.3, dehors: O.moyeu_m + 1.1, demi_y: 14 };
/** Paliers du rayon creux : distance au centre (m). */
export const PALIERS = [97, 88, 79, 70, 61, 52, 43] as const;
/** Azimut de la porte du moyeu, dans le monde : face au sas à 0:30, puis chaque minute. */
const PORTE = { a: Math.PI, demi: 2.6 / O.moyeu_m, y: 2 };
/** Leviers d'aiguillage, un par fil. */
export const FILS = 12;

/** Angle du moyeu dans le repère de la roue : il reste immobile dans le monde. */
export const azimutPorte = (t: number, periode_s: number): number => PORTE.a + (TOUR * t) / periode_s; // prettier-ignore

const arcs = (r: number, a0: number, a1: number, n: number, yc = 0): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [Math.max(0, r * Math.cos(a)), yc + r * Math.sin(a)] as Pt;
  });

const boule = (r: number, n: number): Pt[] => arcs(r, -Math.PI / 2, Math.PI / 2, n);

/** Rayon tourné comme un balustre, du moyeu à la jante. */
const BALUSTRE: readonly Pt[] = [
  [2.6, 22.6], [2.6, 25], [1.7, 26], [2.9, 28.5], [2.9, 30], [1.5, 32], [1.9, 40], [2.7, 52], [2.9, 58], [2.7, 64], [1.9, 76], [1.5, 86], [2.9, 88.5], [2.9, 90], [1.7, 92], [2.8, 95], [3.2, 100],
]; // prettier-ignore

export function batirRouet(periode_s: number): Outil {
  const w = TOUR / periode_s;
  const versX = qAxeAngle(v3(0, 0, 1), -Math.PI / 2);
  const [R, h] = [O.jante_m, O.demi_m];
  const lampes: Lampe[] = [];
  const roue: Element[] = [];
  const lampe = (e: Element[], p: Vec3, r = 0.24): void => {
    e.push(new Barre('lueur', p, v3(p.x + 0.01, p.y, p.z), r));
    // Le rayon creux est étroit : ses lampes sont petites ; celles de la bande, plus vives.
    lampes.push(
      e === roue
        ? { ...p, force: length(p) > R ? 1.2 : 0.35 }
        : { ...p, groupe: 'moyeu', force: 1.4 },
    );
  };
  // --- La jante, sa bande de roulement et ses deux lèvres.
  roue.push(
    new Paroi(
      'bois',
      [[[DESSOUS, -h + 1], [DESSOUS + 1, -h], [R + 0.3, -h], [R + 0.3, -h + 0.5], [R, -h + 0.8], [R, h - 0.8], [R + 0.3, h - 0.5], [R + 0.3, h], [DESSOUS + 1, h], [DESSOUS, h - 1]]], // prettier-ignore
      {
        cotes: 192,
        pas: 2.4,
        trous: [{ r: [DESSOUS - 1, R + 1], y: [-PUITS.demi_m, PUITS.demi_m], a: 0, demi: PUITS.demi_m / 106 }], // prettier-ignore
      },
    ),
    // La couronne porte les rayons et cache la porte du moyeu, sauf sous le sas.
    new Paroi(
      'clair',
      [
        [
          ...arcs(COURONNE.dehors, -Math.asin(COURONNE.demi_y / COURONNE.dehors), Math.asin(COURONNE.demi_y / COURONNE.dehors), 20), // prettier-ignore
          ...arcs(COURONNE.dedans, Math.asin(COURONNE.demi_y / COURONNE.dedans), -Math.asin(COURONNE.demi_y / COURONNE.dedans), 20), // prettier-ignore
        ],
      ],
      {
        cotes: 96,
        trous: [{ r: [18, 25], y: [-PUITS.demi_m, PUITS.demi_m], a: 0, demi: PUITS.demi_m / COURONNE.dehors }], // prettier-ignore
      },
    ),
  );
  for (let k = 1; k < 6; k++) {
    const q = qEntre(v3(0, 1, 0), pol(1, (k / 6) * TOUR, 0));
    roue.push(new Paroi('clair', [[[0, 22.6], ...BALUSTRE, [0, 100]]], { q, cotes: 20, pas: 4 }));
  }
  // --- Le rayon creux : tube, paliers en quinconce, sas.
  const t = PUITS.tube_m;
  const bas = Math.asin((COURONNE.dehors - 0.6 - PUITS.sas_x) / PUITS.sas_m);
  const col = Math.acos((t + 0.1) / PUITS.sas_m);
  roue.push(
    new Paroi('clair', [[[t, 33.6], [t + 0.9, 33.6], [t + 0.9, 60], [t + 1.6, 63], [t + 1.6, 66], [t + 0.9, 69], [t + 0.9, DESSOUS + 0.5], [t, DESSOUS + 0.5]]], { q: versX, cotes: 40, pas: 5 }), // prettier-ignore
    new Paroi('bois', [[...arcs(PUITS.sas_m, bas, col, 14, PUITS.sas_x), ...arcs(PUITS.sas_m + 0.8, col, bas, 14, PUITS.sas_x)]], { q: versX, cotes: 40 }), // prettier-ignore
  );
  PALIERS.forEach((x, i) => {
    const a = i % 2 ? Math.PI : 0;
    roue.push(new Paroi('bois', [[[0, x - 0.3], [t + 0.2, x - 0.3], [t + 0.2, x], [0, x]]], { q: versX, cotes: 40, secteur: { a, demi: (2 * Math.PI) / 3 } })); // prettier-ignore
    if (i % 2 === 0) lampe(roue, v3(x + 2.4, 0, 2.95), 0.2);
  });
  lampe(roue, v3(27, 3.9, 3.9));
  lampe(roue, v3(27, -3.9, -3.9));
  // Quatre fanaux autour de la trappe, un tous les soixante degrés sur la bande.
  for (const [a, y] of [
    [0.045, 3.4],
    [-0.045, 3.4],
    [0.045, -3.4],
    [-0.045, -3.4],
  ] as const) {
    roue.push(new Barre('sombre', pol(R - 0.3, a, y), pol(R + 2.6, a, y), 0.12, 0.08));
    lampe(roue, pol(R + 2.8, a, y));
  }

  // --- Le moyeu, immobile : la roue tourne autour de lui.
  const moyeu: Element[] = [
    new Paroi('sombre', [[...boule(O.moyeu_m, 48)], [...boule(O.moyeu_m - 0.8, 48)]], {
      cotes: 96,
      trous: [{ r: [18, 24], y: [-PORTE.y, PORTE.y], a: PORTE.a, demi: PORTE.demi }],
    }),
    new Paroi('laine', [boule(O.noeud_m, 24)], { cotes: 48 }),
  ];
  // Le nœud : trois tours de gros fil, et douze brins qui filent vers la coque.
  for (const [y, r] of [[-2.6, 7.75], [0, 8.05], [2.6, 7.75]] as const) moyeu.push(new Tore('fil', y, r, 0.22)); // prettier-ignore
  for (let k = 0; k < FILS; k++) {
    const y = 1 - (2 * (k + 0.5)) / FILS;
    const d = pol(Math.sqrt(1 - y * y), k * 2.399963 + 0.5, y);
    if (Math.abs(y) > 0.8) continue;
    moyeu.push(new Barre('fil', scale(d, O.noeud_m - 0.3), scale(d, O.moyeu_m - 0.6), 0.2));
  }
  // La rosace : un levier par fil, autour du pôle.
  for (let k = 0; k < FILS; k++) {
    const a = (k / FILS) * TOUR;
    const pied = normalize(pol(0.36, a, 1));
    const p = scale(pied, O.noeud_m);
    const haut = normalize(v3(pied.x * (k === 0 ? -0.6 : 2.2), 1, pied.z * (k === 0 ? -0.6 : 2.2)));
    const tete = v3(p.x + haut.x * 0.95, p.y + haut.y * 0.95, p.z + haut.z * 0.95);
    moyeu.push(new Barre('sombre', scale(pied, O.noeud_m - 0.2), tete, 0.07, 0.05));
    moyeu.push(new Barre(k === 0 ? 'lueur' : 'bronze', tete, v3(tete.x, tete.y + 0.02, tete.z), 0.13)); // prettier-ignore
    // Chaque levier a sa rainure, qui part du pôle.
    moyeu.push(new Barre('bronze', scale(normalize(pol(0.12, a, 1)), O.noeud_m), scale(pied, O.noeud_m), 0.05)); // prettier-ignore
  }
  for (const [a, y] of [[0.8, 14], [2.9, -14], [4.9, 14], [0, -14], [3.6, 4], [5.6, -4]] as const) lampe(moyeu, pol(Math.sqrt(20.6 ** 2 - y * y), a, y), 0.3); // prettier-ignore
  // Le siège de l'aiguilleur, sur la calotte nord, dehors.
  const s = O.moyeu_m;
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) moyeu.push(new Barre('sombre', v3(3 + x, s - 0.6, z), v3(3 + x * 0.8, s + 0.6, z * 0.8), 0.08)); // prettier-ignore
  moyeu.push(new Barre('clair', v3(2.6, s + 0.65, 0), v3(3.4, s + 0.65, 0), 0.32), new Barre('clair', v3(3.6, s + 0.7, 0), v3(3.9, s + 1.9, 0), 0.22)); // prettier-ignore

  const groupes: Groupe[] = [
    { nom: 'roue', elements: roue },
    { nom: 'moyeu', elements: moyeu, tourne: { centre: v3(), hz: -1 / periode_s } },
  ];
  const ancres = new Map<string, Vec3>([
    ['ro1', pol(R, -5 * DEG, 0)],
    ['ro2', v3(0, -O.noeud_m, 0)],
    ['ro3', v3(0, O.noeud_m, 0)],
    ['ro4', pol(R, 93 * DEG, 3)],
    ['ro5', pol(COURONNE.dehors, 9 * DEG, 0)],
    ['ro6', v3(0, O.moyeu_m, 0)],
    ['ro7', pol(R, -110 * DEG, -4)],
  ]);
  return new Outil('rouet', groupes, ancres, lampes, {
    survol: (d) => {
      const c = Math.hypot(d.x, d.z);
      return Math.min((R + 1.2) / Math.max(c, 1e-6), 24 / Math.max(Math.abs(d.y), 1e-6));
    },
    attache: (d) => pol(R, Math.atan2(d.z, d.x), Math.max(-6, Math.min(6, (R * d.y) / Math.hypot(d.x, d.z)))), // prettier-ignore
    dedans: (p) => length(p) < O.moyeu_m + 0.5 || (length(p) < R - 1 && p.x > 0 && Math.hypot(p.y, p.z) < PUITS.sas_m + 1), // prettier-ignore
    clos: (p) => {
      const c = Math.hypot(p.y, p.z);
      if (length(p) < O.moyeu_m + 0.5) return true;
      const sas =
        Math.hypot(p.x - PUITS.sas_x, c) < PUITS.sas_m + 0.4 && length(p) > COURONNE.dehors - 0.1;
      return sas || (p.x > PUITS.sas_x && p.x < O.jante_m - 1 && c < PUITS.tube_m + 0.4);
    },
    // La trappe, le rayon creux et le sas.
    passage: (p) => p.x > 0 && Math.hypot(p.y, p.z) < 8,
    vire: (p) => (length(p) < O.moyeu_m ? -w : 0),
    gravite: (p, mu) => {
      const r = Math.max(1e-3, length(p));
      // Dehors, l'attraction moins la force centrifuge ; dans la roue, une pesanteur constante.
      const k = Math.min(1, Math.max(0, (r - DESSOUS) / 10));
      const loin = 1 - Math.min(1, Math.max(0, (r - R * 1.08) / (R * 0.35)));
      const dedans = -O.dedans_ms2 / r;
      const a = dedans + (-mu / (r * r) - dedans) * k;
      const c = w * w * loin * k;
      return v3((a + c) * p.x, a * p.y, (a + c) * p.z);
    },
  });
}
