/**
 * La Bibliothèque des fins (re9, Reflux) : une rotonde à trois niveaux qui se bâtit de la fin vers le
 * début. En bas, les fins, rangées depuis toujours. Au-dessus, deux étages de craie tombés tout autour
 * remontent pierre à pierre. Les marches sont couchées dans le sol : elles se lèvent en dernier, la plus
 * haute d'abord. Une marche ne fait que monter : elle porte qui s'y trouve, elle n'écrase personne.
 */
import { DEMEURES_REFLUX } from '../../config/valeurs';
import { type Quat, qAxeAngle, qMul, qRot } from '../../physics/quat';
import { type Vec3, add, normalize, scale, v3 } from '../../physics/vec3';
import { type Bati, poseBati } from '../batir/batis';
import type { Element, Plan } from '../batir/types';
import { alea, hachage } from '../forme/bruit';
import { type MatierePiece, type Piece, type Pose, chute, hisse } from '../mobiles';

const B = DEMEURES_REFLUX.biblio;
const RAD = Math.PI / 180;
/** Pans d'un étage, et angle d'un pan (degrés). Le pan 0 est au-dessus de l'entrée. */
export const PANS = 14;
const PAN = 360 / PANS;
/** Milieu du mur, sa demi-épaisseur ; anneau des étages : du vide central au mur (m). */
const MUR = 6;
const DEMI_MUR = 0.18;
const [VIDE, BORD] = [3.2, 5.8];
/** Marches : une de moins que de hauteurs à franchir, l'étage est la dernière. */
const MARCHES = B.hauteurs - 1;
const HAUTEUR = B.etage_m / B.hauteurs;
const PAS = 120 / MARCHES;
/** Angle où finit chaque escalier : au bord d'un pan. Les trois pans d'avant restent ouverts. */
const FINS = [6.5 * PAN, 12.5 * PAN] as const;
const OUVERTS = [
  [4, 5, 6],
  [10, 11, 12],
] as const;
/** Pans qui portent un rayonnage, et pans percés d'une fenêtre, par étage. */
const RAYONS = [
  [13, 0, 1, 2, 3],
  [1, 3, 5, 7, 9],
] as const;
const FENETRES: readonly (readonly number[])[] = [[5, 7, 9, 11], []];
/** Distance au centre d'où une pierre glisse à sa place : tout l'édifice est derrière elle (m). */
const DEHORS = 9.4;
/** Et en chemin, son milieu ne passe jamais plus près (m). */
const PRES = 8.4;
const ENFONCE = 0.3;

/** Rayonnages du bas : ceux des fins, pleins. */
const BAS = [7, 8, 9, 10, 11, 12].map((s) => s * PAN);

const autour = (r: number, a: number): [number, number] => [
  r * Math.cos(a * RAD),
  r * Math.sin(a * RAD),
];

function rayonsDuBas(): Element[] {
  return BAS.flatMap((a, k): Element[] => {
    const [x, z] = autour(5.5, a);
    const [fx, fz] = autour(5.74, a);
    const cote = (d: number, r: number, y: number): [number, number, number] => {
      const [px, pz] = autour(r, a);
      return [px - d * Math.sin(a * RAD), y, pz + d * Math.cos(a * RAD)];
    };
    const rouleaux = [0.81, 1.43, 2.05].flatMap(
      (y, j) =>
      [-0.66, -0.4, -0.14, 0.12, 0.38, 0.64]
        // Au bout de la dernière rangée, une place vide : la troisième fin.
        .filter((_, i) => !(k === BAS.length - 1 && j === 0 && i === 5))
        .map((d, i): Element => ({ genre: 'tige', nom: `rouleau-${k}-${j}-${i}`, a: cote(d, 5.36, y + 0.09), b: cote(d, 5.62, y + 0.09), r: 0.085, matiere: (i + j + k) % 5 ? 'ivoire' : 'fil' })), // prettier-ignore
    );
    return [
      { genre: 'meuble', nom: `rayon-${k}`, type: 'rayonnage', p: [x, 0.02, z], cap: a + 180 },
      // Un fond cyan : ivoire sur ivoire, les rangées ne se lisaient pas.
      { genre: 'bloc', nom: `fond-${k}`, p: [fx, 0.1, fz], t: [0.05, 2.45, 1.7], cap: a, matiere: 'cyan' }, // prettier-ignore
      ...rouleaux,
    ];
  });
}

export const BIBLIOTHEQUE: Plan = {
  id: 'bibliotheque-des-fins',
  nom: 'La Bibliothèque des fins',
  famille: 'tisserand',
  pieces: [
    { id: 'fins', nom: 'La salle des fins', contour: { forme: 'disque', c: [0, 0], r: MUR }, y0: -0.2, y1: B.etage_m - 0.3 }, // prettier-ignore
  ],
  elements: [
    {
      genre: 'plancher', nom: 'sol', contour: { forme: 'disque', c: [0, 0], r: MUR }, y: 0.02, e: 0.3,
      trous: [{ forme: 'secteur', c: [0, 0], r0: 4.05, r1: BORD, a0: FINS[0] - 120, a1: FINS[0] }],
    }, // prettier-ignore
    {
      genre: 'murCourbe', nom: 'mur', c: [0, 0], r: MUR, a0: -195, a1: 165, y: 0, h: B.etage_m, e: 2 * DEMI_MUR,
      ouvertures: [
        { nom: 'entree', a: 0, bas: 0, l: 1.9, h: 3.6, forme: 'arche' },
        ...[-154.3, -102.9, -51.4].map((a, i) => ({ nom: `jour-${i}`, a, bas: 3.2, l: 1.5, h: 1.3, forme: 'hexagone' as const, croisillons: true })),
        { nom: 'jour-escalier', a: 107, bas: 3.2, l: 1.5, h: 1.3, forme: 'hexagone', croisillons: true },
      ],
    }, // prettier-ignore
    // Le fil autour duquel tout se rebâtit : il monte déjà jusqu'au dernier étage.
    { genre: 'tige', nom: 'fil', a: [0, 0.1, 0], b: [0, B.fil_m, 0], r: 0.05, matiere: 'fil' },
    { genre: 'meuble', nom: 'pied-du-fil', type: 'lampe_fil', p: [0, 0.02, 0], cap: 0 },
    ...rayonsDuBas(),
    { genre: 'meuble', nom: 'pupitre', type: 'pupitre', p: [-1.3, 0.02, -1.2], cap: 60 },
    { genre: 'meuble', nom: 'siege', type: 'siege_haut', p: [-2.3, 0.02, 0.6], cap: -40 },
  ],
  noeuds: [
    { id: 'dehors', p: [7.2, 0.02, 0] },
    { id: 'seuil', p: [4.6, 0.02, 0] },
    { id: 'salle', p: [2.2, 0.02, 0] },
    { id: 'rayons', p: [1.6, 0.02, -3.4] },
    { id: 'fond', p: [-3.2, 0.02, -1.6] },
  ],
  passages: [
    { de: 'dehors', vers: 'seuil' },
    { de: 'seuil', vers: 'salle' },
    { de: 'salle', vers: 'rayons' },
    { de: 'rayons', vers: 'fond' },
  ],
};

/** Où se lit le lieu re9 : devant le bout de la dernière rangée (repère du plan). */
export const LIEU_RE9: Vec3 = v3(2.7, 0.03, -2.6);

/** Milieu de la marche `i` (1 = la plus basse) de l'escalier `e` (0 ou 1), posée ou couchée. */
export function marche(e: 0 | 1, i: number, levee: boolean): Vec3 {
  const [x, z] = autour(4.93, FINS[e] - 120 + (i - 0.5) * PAS);
  const y0 = e * B.etage_m;
  return v3(x, levee ? y0 + i * HAUTEUR : e ? y0 + 0.16 : 0.02, z);
}
export const NB_MARCHES = MARCHES;

/** Milieu d'un pan d'étage (1 ou 2) : on s'y tient quand il est posé. */
export function pan(etage: 1 | 2, s: number, r = 4.4): Vec3 {
  const [x, z] = autour(r, s * PAN);
  return v3(x, etage * B.etage_m, z);
}

/** Une pierre à poser : sa place (repère du plan), et comment elle est couchée dehors. */
interface APoser {
  matiere: MatierePiece;
  demi: Vec3;
  /** Angle (degrés) et place, axe x vers le dehors. */
  a: number;
  p: Vec3;
  /** Couchée : rotation, puis décalage du milieu par rapport à celui du tas. */
  couche: Quat;
  de: Vec3;
  /** Même tas au sol. */
  tas: string;
  /** Marche : heure où elle se lève, et jusqu'où. */
  leve?: { t0: number; y: number };
}

const PLAT = qAxeAngle(v3(0, 0, 1), 0);
/** Sur la face extérieure, ou sur le dos. */
const SUR_FACE = qAxeAngle(v3(0, 0, 1), Math.PI / 2);
const SUR_DOS = qAxeAngle(v3(0, 0, 1), -Math.PI / 2);

/** Pierres d'un étage, dans l'ordre où elles se posent. */
function etage(e: 1 | 2): APoser[] {
  const y0 = e * B.etage_m;
  const out: APoser[] = [];
  const place = (r: number, a: number, y: number): Vec3 => {
    const [x, z] = autour(r, a);
    return v3(x, y, z);
  };
  // L'anneau du plancher ; un pan sur deux est plus bas d'un doigt, leurs coins se recouvrent.
  const ouverts: readonly number[] = OUVERTS[e - 1]!;
  for (let s = 0; s < PANS; s++) {
    if (ouverts.includes(s)) continue;
    const demi = v3((BORD - VIDE) / 2, 0.15, BORD * Math.tan((PAN / 2) * RAD) - 0.01);
    out.push({ matiere: 'dalle', demi, a: s * PAN, p: place((BORD + VIDE) / 2, s * PAN, y0 - 0.15 - (s % 2) * 0.015), couche: PLAT, de: v3(0, 0.15), tas: `sol-${s}` }); // prettier-ignore
  }
  // Les marches de l'escalier suivant arrivent couchées sur l'anneau.
  if (e === 1)
    for (let i = 1; i <= MARCHES; i++) {
      const c = marche(1, i, false);
      out.push({
        matiere: 'dalle', demi: v3(0.85, 0.08, 0.47), a: FINS[1] - 120 + (i - 0.5) * PAS, p: v3(c.x, c.y - 0.08, c.z),
        couche: PLAT, de: v3(0, 0.08, i % 2 ? 0.6 : -0.6), tas: `marche-${(i + 1) >> 1}`,
        leve: { t0: B.escalier_haut_s + (MARCHES - i) * B.marche_s, y: marche(1, i, true).y - 0.08 },
      }); // prettier-ignore
    }
  // Rayonnages : le dos, trois tablettes, et ce qu'elles portent. En haut, rien n'est encore écrit.
  for (const s of RAYONS[e - 1]!) {
    const [a, tas] = [s * PAN, `rayon-${s}`];
    const un = (matiere: MatierePiece, demi: Vec3, r: number, h: number): void => {
      out.push({ matiere, demi, a, p: place(r, a, y0 + h), couche: SUR_DOS, de: v3(h - 1.1, 5.76 - r, 0), tas }); // prettier-ignore
    };
    un('dalle', v3(0.04, 1.1, 0.85), 5.72, 1.1);
    for (const h of [0.35, 1.0, 1.65]) un('dalle', v3(0.17, 0.03, 0.85), 5.5, h);
    if (e === 1) for (const h of [0.49, 1.14]) un('rouleaux', v3(0.14, 0.11, 0.75), 5.5, h);
  }
  // Le mur, deux assises ; une fenêtre a une allège et un linteau tenu par ses voisins.
  const large = MUR * Math.tan((PAN / 2) * RAD) - 0.03;
  const h = B.etage_m / 2;
  const murs: APoser[][] = [[], [], []];
  for (let s = 0; s < PANS; s++)
    for (const c of [0, 1]) {
      const fenetre = FENETRES[e - 1]!.includes(s);
      if (e === 2 && c && s % 2) continue;
      const haut = fenetre ? (c ? 1.2 : 1.1) : h;
      const y = y0 + (c ? (fenetre ? B.etage_m - haut : h) : 0) + haut / 2;
      murs[c && fenetre ? 2 : c]!.push({
        matiere: 'craie', demi: v3(DEMI_MUR, haut / 2 - 0.004, large), a: s * PAN, p: place(MUR, s * PAN, y),
        couche: SUR_FACE, de: v3(0, DEMI_MUR * (!c && (e === 1 || s % 2 === 0) ? 3 : 1)), tas: `mur-${s}`,
      }); // prettier-ignore
    }
  // Un pan sur trois à la fois : les pierres ne montent pas l'une derrière l'autre.
  for (const m of murs) for (const k of [0, 1, 2]) out.push(...m.filter((_, i) => i % 3 === k));
  return out;
}

/** Les pièces mobiles de la Bibliothèque. `sol` : hauteur du terrain dans une direction. */
export function pierresBibliotheque(
  b: Bati,
  R: number,
  sol: (d: Vec3) => number,
  libre: (d: Vec3) => boolean,
): Piece[] {
  const haut = normalize(b.pose.p);
  const r = alea(hachage('reflux-bibliotheque'));
  const pose = (p: Vec3, a: number): Pose => ({ p: b.versCorps(p), q: qMul(b.pose.q, qAxeAngle(v3(0, 1, 0), -a * RAD)) }); // prettier-ignore
  const pieces: Piece[] = [];
  // Marches du bas : couchées dans le sol depuis le début.
  for (let i = 1; i <= MARCHES; i++) {
    const a = FINS[0] - 120 + (i - 0.5) * PAS;
    const [bas, fin] = [marche(0, i, false), marche(0, i, true)].map((p) => pose(v3(p.x, p.y - 0.08, p.z), a)) as [Pose, Pose]; // prettier-ignore
    pieces.push({ site: 'biblio', matiere: 'dalle', demi: v3(0.85, 0.08, 0.47), depart: bas, trajets: [hisse(bas, fin, B.escalier_bas_s + (MARCHES - i) * B.marche_s)] }); // prettier-ignore
  }
  // Les tas, dehors : trois rangs autour de la rotonde, rien devant l'entrée.
  const places: { a: number; r: number; d: Vec3 }[] = [];
  for (const rang of [10.2, 13.6, 17, 20.4]) {
    const n = Math.floor((rang * (360 - 2 * B.devant_deg) * RAD) / 3.3);
    for (let k = 0; k <= n; k++) {
      const a = B.devant_deg + (k / n) * (360 - 2 * B.devant_deg);
      const [x, z] = autour(rang, a);
      const d = normalize(b.versCorps(v3(x, 0, z)));
      if (libre(d)) places.push({ a, r: rang, d });
    }
  }
  const tas = new Map<string, Pose>();
  const couche = (nom: string, a: number): Pose => {
    let t = tas.get(nom);
    if (t) return t;
    const [ax, az] = autour(DEHORS, a);
    // La pierre va tout droit de son tas au-dessus du bord : ce trajet doit contourner l'édifice.
    const cout = (p: (typeof places)[number]): number => {
      const [px, pz] = autour(p.r, p.a);
      const [ux, uz] = [ax - px, az - pz];
      const k = Math.min(1, Math.max(0, -(px * ux + pz * uz) / (ux * ux + uz * uz)));
      const pres = Math.hypot(px + k * ux, pz + k * uz);
      return Math.hypot(ux, uz) + 100 * Math.max(0, PRES - pres);
    };
    const i = places.reduce((m, p, k) => (cout(p) < cout(places[m]!) ? k : m), 0);
    const [{ d }] = places.splice(i, 1) as [(typeof places)[number]];
    const p = scale(d, R + sol(d) - ENFONCE);
    t = { p, q: qMul(poseBati(p, d, b.pose.p).q, qAxeAngle(v3(0, 1, 0), (r() - 0.5) * 0.5)) };
    tas.set(nom, t);
    return t;
  };
  for (const [e, [t0, t1]] of [
    [1, B.milieu_s],
    [2, B.debut_s],
  ] as const) {
    // prettier-ignore
    const l = etage(e);
    l.forEach((x, k) => {
      const t = couche(`${e}-${x.tas}`, ((x.a % 360) + 360) % 360);
      const de: Pose = { p: add(t.p, qRot(t.q, x.de)), q: qMul(t.q, x.couche) };
      const a = pose(x.p, x.a);
      const [dx, dz] = autour(DEHORS - Math.hypot(x.p.x, x.p.z), x.a);
      const glisse = qRot(b.pose.q, v3(dx, 0, dz));
      const piece: Piece = { site: 'biblio', matiere: x.matiere, demi: x.demi, depart: de, trajets: [chute(de, a, haut, t0 + ((k + 1) * (t1 - t0)) / l.length, glisse)] }; // prettier-ignore
      if (x.leve) piece.trajets.push(hisse(a, pose(v3(x.p.x, x.leve.y, x.p.z), x.a), x.leve.t0));
      pieces.push(piece);
    });
  }
  return pieces;
}
