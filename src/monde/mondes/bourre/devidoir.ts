/**
 * Dévidoir (EVO-12) : un tambour de 80 m qui se vide de son fil, un tour toutes les 2:20. La quatrième
 * spire bouche la porte du Mécanisme : elle s'en va à 9:20. Dedans, deux salles autour d'un noyau : le
 * frein à mâchoires, puis neuf poulies en marche jusqu'à la jonction (14:00).
 */
import { BOURRE } from '../../../config/valeurs';
import { type Vec3, v3 } from '../../../physics/vec3';
import { alea, hachage } from '../../forme/bruit';
import { CHARIOT, JONCTION_S, RENVOI, filParti, hauteurSpire } from './horloge';
import { type Groupe, Outil } from './outil';
import { Barre, type Element, Helice, Paroi, type Pt, Tore } from './tournage';

const D = BOURRE.devidoir;
const TOUR = 2 * Math.PI;
const DEG = Math.PI / 180;
const pol = (r: number, a: number, y: number): Vec3 => v3(r * Math.cos(a), y, r * Math.sin(a));
const ajoute = (c: Vec3, x: number, y: number, z: number): Vec3 => v3(c.x + x, c.y + y, c.z + z);

/** Porte du Mécanisme : sous la fin de la quatrième spire. */
export const PORTE = { a: 0.041, y: -2, demi_y: 0.7, demi: 1.6 / D.rayon_m } as const;
/** Mur entre les deux salles, et son passage. */
const MUR = { y0: 3.5, y1: 4.5 };
const PASSAGE = { a: 62 * DEG, demi: 2 / D.noyau_m, haut_m: 4 };
const SALLE = { haut: 37, bout: 16 };
/** Goulotte où repose le fil, et ses deux rails. */
const GOULOTTE = { y0: -6.6, y1: 0.6, r: D.rayon_m - 0.1 };
const RAILS = { y: [-8.2, 2.2], r: Math.hypot(RENVOI.x, RENVOI.z) };
const FREIN = { a: -42 * DEG, y: -9.5, r: 5 };

/** Les neuf poulies : rayon (m), de 3 à 8 m de large. */
export const POULIES = [1.5, 2.6, 4, 2.1, 3.3, 1.8, 3.7, 2.4, 3] as const;

function tambour(): Paroi {
  const [R, J, h] = [D.rayon_m, D.joue_m, D.demi_m];
  const cavite = (y0: number, y1: number): Pt[] => [[D.noyau_m, y0], [SALLE.haut, y0], [SALLE.haut, y1], [D.noyau_m, y1]]; // prettier-ignore
  const { y0, y1, r } = GOULOTTE;
  return new Paroi(
    'bois',
    [
      [[0, -h - 3], [12, -h - 3], [12.6, -h - 2.4], [J - 5, -h - 2.4], [J - 4.4, -h - 3], [J - 0.6, -h - 3], [J, -h - 2.4], [J, -h - 0.6], [J - 0.6, -h], [R, -h], [R, y0], [r, y0], [r, y1], [R, y1], [R, h], [J - 0.6, h], [J, h + 0.6], [J, h + 2.4], [J - 0.6, h + 3], [J - 4.4, h + 3], [J - 5, h + 2.4], [12.6, h + 2.4], [12, h + 3], [0, h + 3]], // prettier-ignore
      cavite(-SALLE.bout, MUR.y0),
      cavite(MUR.y1, SALLE.bout),
    ],
    {
      cotes: 120,
      pas: 3,
      trous: [
        { r: [SALLE.haut - 1, R + 1], y: [PORTE.y - PORTE.demi_y, PORTE.y + PORTE.demi_y], a: PORTE.a, demi: PORTE.demi }, // prettier-ignore
        { r: [D.noyau_m, D.noyau_m + PASSAGE.haut_m], y: [MUR.y0 - 1, MUR.y1 + 1], a: PASSAGE.a, demi: PASSAGE.demi }, // prettier-ignore
      ],
    },
  );
}

/** Roue à gorge percée de cinq jours : sa rotation se voit. */
function roue(c: Vec3, r: number, epais: number): Element[] {
  const e = epais / 2;
  const g = Math.min(0.4, r * 0.16);
  const [m, k] = [r - 0.8, Math.min(0.55, r * 0.3)];
  return [
    new Paroi(
      'clair',
      [[[0, -e - 0.15], [k, -e - 0.15], [k, -e * 0.4], [m, -e * 0.4], [m, -e], [r, -e], [r - g, -0.36], [r - g, 0.36], [r, e], [m, e], [m, e * 0.4], [k, e * 0.4], [k, e + 0.15], [0, e + 0.15]]], // prettier-ignore
      {
        o: c,
        cotes: 40,
        trous: Array.from({ length: 5 }, (_, i) => ({ r: [k + (m - k) * 0.25, k + (m - k) * 0.85], y: [-e, e], a: (i / 5) * TOUR, demi: 0.4 }) as const), // prettier-ignore
      },
    ),
  ];
}

const tourne = (centre: Vec3, r: number, sens = 1): Groupe['tourne'] & object => ({ centre, hz: (sens * D.fil_ms) / (TOUR * r), fin: JONCTION_S }); // prettier-ignore

/** Chaque spire laisse voir un tronçon de gravure ; la dernière montre un peigne pris au fil. */
function gravures(): Element[] {
  const h = alea(hachage('devidoir-gravure'));
  const out: Element[] = [];
  const trait = (a: number, y: number, a1: number, y1: number, clair: boolean): void => {
    const r = GOULOTTE.r - 0.015;
    out.push(new Barre(clair ? 'lueur' : 'sombre', pol(r, a, y), pol(r, a1, y1), 0.045));
  };
  const m = 1 / D.rayon_m;
  for (let k = 0; k < D.tours; k++)
    for (let i = 0; i < 40; i++) {
      const a = ((i + 0.5) / 40) * TOUR;
      if (Math.abs(((a - PORTE.a + Math.PI) % TOUR) - Math.PI) < 3 * m) continue;
      const y = -D.tours + k + a / TOUR;
      if (k === D.tours - 1 && i % 5 === 2) {
        // Le Peigne : une poignée, cinq dents, et le fil qui passe entre elles.
        trait(a - 0.9 * m, y - 0.3, a + 0.9 * m, y - 0.3, true);
        for (let d = -2; d <= 2; d++) trait(a + d * 0.42 * m, y - 0.3, a + d * 0.42 * m, y + 0.2, true); // prettier-ignore
        trait(a - 2 * m, y + 0.05, a + 2 * m, y + 0.05, false);
        continue;
      }
      const sorte = Math.floor(h() * 4);
      const l = (0.5 + 0.7 * h()) * m;
      if (sorte === 0) for (const d of [-0.25, 0, 0.25]) trait(a - l, y + d, a + l, y + d, false);
      if (sorte === 1) for (const s of [-1, 1]) trait(a - l, y - 0.3 * s, a + l, y + 0.3 * s, false); // prettier-ignore
      if (sorte === 2) for (const s of [-1, 1]) trait(a, y - 0.3, a + s * l, y + 0.3, false);
      if (sorte === 3)
        for (let q = 0; q < 6; q++) {
          const [u, v] = [(q / 6) * TOUR, ((q + 1) / 6) * TOUR];
          trait(a + 0.3 * m * Math.cos(u), y + 0.3 * Math.sin(u), a + 0.3 * m * Math.cos(v), y + 0.3 * Math.sin(v), false); // prettier-ignore
        }
    }
  return out;
}

export function batirDevidoir(): Outil {
  const N = D.noyau_m;
  const fixes: Element[] = [tambour()];
  const lampes: Vec3[] = [];
  const lampe = (a: number, y: number, h: number, sol: number = N): void => {
    fixes.push(new Barre('sombre', pol(sol - 0.3, a, y), pol(sol + h, a, y), 0.1, 0.07));
    fixes.push(new Barre('lueur', pol(sol + h + 0.2, a, y), pol(sol + h + 0.45, a, y), 0.24, 0.16));
    lampes.push(pol(sol + h + 0.3, a, y));
  };
  // Rails du chariot, à claire-voie : on passe entre les poteaux.
  for (const y of RAILS.y) {
    fixes.push(new Tore('bronze', y, RAILS.r, 0.26));
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) / 24) * TOUR;
      fixes.push(new Barre('sombre', pol(D.rayon_m - 0.3, a, y), pol(RAILS.r, a, y), 0.2, 0.14));
    }
  }
  // L'amarre : le fil y reste noué quand le tambour est nu.
  fixes.push(new Barre('bronze', pol(D.rayon_m - 0.5, 0, 0), pol(D.rayon_m + 1.3, 0, 0), 0.42, 0.55)); // prettier-ignore
  // La corde qui pend sous la porte, jusqu'au noyau.
  fixes.push(new Barre('fil', pol(N - 0.2, PORTE.a + 0.08, PORTE.y), pol(SALLE.haut + 0.2, PORTE.a + 0.08, PORTE.y), 0.1)); // prettier-ignore

  // --- Le frein : une roue de dix mètres, deux mâchoires de douze.
  const cf = pol(N + FREIN.r + 2.1, FREIN.a, FREIN.y);
  for (const s of [-1, 1]) {
    const pied = (z: number, y: number): Vec3 => pol(N - 0.4, FREIN.a + z / N, y);
    for (const z of [-3.2, 3.2]) fixes.push(new Barre('sombre', pied(z, FREIN.y + s * 2.6), ajoute(cf, 0, s * 2.6, 0), 0.36, 0.3)); // prettier-ignore
  }
  fixes.push(new Barre('bronze', ajoute(cf, 0, -2.6, 0), ajoute(cf, 0, 2.6, 0), 0.34));
  const machoire = (s: number): Element => new Paroi('bronze', [[[FREIN.r + 0.12, -1.2], [FREIN.r + 1.2, -1.2], [FREIN.r + 1.2, 1.2], [FREIN.r + 0.12, 1.2]]], { o: cf, cotes: 60, secteur: { a: FREIN.a + (s * Math.PI) / 2, demi: 67 * DEG } }); // prettier-ignore
  const bras = (s: number): Element => {
    const a = FREIN.a + s * (Math.PI / 2 + 60 * DEG);
    const p = v3(cf.x + (FREIN.r + 0.7) * Math.cos(a), cf.y, cf.z + (FREIN.r + 0.7) * Math.sin(a));
    return new Barre('sombre', p, pol(N - 0.3, FREIN.a + (s * 5.6) / N, FREIN.y), 0.34, 0.42);
  };

  // --- Les neuf poulies, un poteau de chaque côté, et le fil qui serpente de l'une à l'autre.
  const yp = 10.4;
  const poulies: Groupe[] = [];
  const centres = POULIES.map((r, i) => pol(N + r + 0.6 + (i % 3) * 1.1, ((i + 0.35) / 9) * TOUR, yp)); // prettier-ignore
  POULIES.forEach((r, i) => {
    const c = centres[i]!;
    poulies.push({ nom: `poulie-${i}`, elements: roue(c, r, 1.4), tourne: tourne(c, r, i % 2 ? -1 : 1) }); // prettier-ignore
    const a = Math.atan2(c.z, c.x);
    for (const s of [-1, 1]) fixes.push(new Barre('sombre', pol(N - 0.3, a, yp + s * 1.25), ajoute(c, 0, s * 1.25, 0), 0.24, 0.2)); // prettier-ignore
    fixes.push(new Barre('bronze', ajoute(c, 0, -1.4, 0), ajoute(c, 0, 1.4, 0), 0.2));
    // Le brin passe en haut d'une roue, puis en bas de la suivante.
    const [suivant, q] = [centres[(i + 1) % 9]!, POULIES[(i + 1) % 9]!];
    const bord = (p: Vec3, rp: number, haut: boolean): Vec3 => {
      const l = Math.hypot(p.x, p.z);
      const k = 1 + ((haut ? 1 : -1) * (rp - 0.58)) / l;
      return v3(p.x * k, p.y, p.z * k);
    };
    fixes.push(new Barre('fil', bord(c, r, i % 2 === 0), bord(suivant, q, i % 2 !== 0), 0.1));
  });
  for (const a of [-20, 100, 215]) lampe(a * DEG, 1.4, 2.6);
  for (const a of [40, 160, 280]) lampe(a * DEG, 15, 3.2);
  lampe(PASSAGE.a + 0.2, 2.6, 2.6);
  // Dehors : deux fanaux près de la porte et du bout du fil.
  for (const [a, y] of [[0.12, 3.6], [Math.PI / 2, 6.5], [Math.PI, 3.6], [-Math.PI / 2, 6.5]] as const) lampe(a, y, 2.8, D.rayon_m); // prettier-ignore

  const fil = new Helice('fil', D.fil_m, () => D.rayon_m + 0.4, 1, -D.tours, 0, D.tours * TOUR);
  const g = v3(RENVOI.x, 0, RENVOI.z);
  const arc = (u: number): Vec3 => v3(g.x - RENVOI.r * Math.cos(u), 0, g.z - RENVOI.r * Math.sin(u)); // prettier-ignore
  const renvoi = Array.from({ length: 6 }, (_, i) => new Barre('fil', arc((i / 6) * (Math.PI / 2)), arc(((i + 1) / 6) * (Math.PI / 2)), D.fil_m)); // prettier-ignore
  const spin = { centre: g, hz: D.fil_ms / (TOUR * RENVOI.r), fin: JONCTION_S };
  const groupes: Groupe[] = [
    { nom: 'tambour', elements: fixes },
    { nom: 'gravures', elements: gravures(), decor: true },
    { nom: 'fil', elements: [fil], distance: (p, t) => fil.distance(p, filParti(t)) },
    { nom: 'chariot', elements: [new Barre('bronze', v3(g.x, RAILS.y[0]!, g.z), v3(g.x, RAILS.y[1]!, g.z), 0.24)], tourne: CHARIOT }, // prettier-ignore
    { nom: 'renvoi', elements: renvoi, tourne: CHARIOT, leve: hauteurSpire },
    { nom: 'renvoi-roue', elements: roue(g, RENVOI.r - D.fil_m + 0.1, 1.2), tourne: CHARIOT, leve: hauteurSpire, rouage: spin }, // prettier-ignore
    { nom: 'frein', elements: roue(cf, FREIN.r, 2), tourne: tourne(cf, FREIN.r) },
    { nom: 'machoires', elements: [-1, 1].flatMap((s) => [machoire(s), bras(s)]), vibre: true },
    ...poulies,
  ];
  const bout = D.demi_m + 3;
  const ancres = new Map<string, Vec3>([
    ['dv1', pol(D.rayon_m, 100 * DEG, 5)],
    ['dv2', pol(N, FREIN.a + 26 * DEG, FREIN.y + 2)],
    ['dv3', pol(D.rayon_m, 8 * DEG, 5)],
    ['dv4', pol(N, 218 * DEG, 13)],
    ['dv5', v3(0, bout, 0)],
    ['dv6', v3(0, -bout, 0)],
  ]);
  return new Outil('devidoir', groupes, ancres, lampes, {
    survol: (d) => {
      const c = Math.hypot(d.x, d.z);
      return Math.min((D.joue_m + 1) / Math.max(c, 1e-6), (bout + 1) / Math.max(Math.abs(d.y), 1e-6)); // prettier-ignore
    },
    // Sur la poulie de renvoi, là où commence le brin visible.
    attache: (d) => pol(RENVOI.x + D.fil_m, Math.atan2(d.z, d.x), 0),
    dedans: (p) => Math.hypot(p.x, p.z) < SALLE.haut + 1.5 && Math.abs(p.y) < D.demi_m,
    arret: JONCTION_S,
    // La goulotte et ses rails dehors ; dedans, l'aplomb de la porte et le passage du mur.
    passage: (p) => {
      const r = Math.hypot(p.x, p.z);
      if (r > SALLE.haut) return p.y > RAILS.y[0]! - 2 && p.y < RAILS.y[1]! + 2;
      const a = Math.atan2(p.z, p.x);
      return [PORTE.a, PASSAGE.a].some((b) => Math.abs(a - b) < 0.4);
    },
    // Le tambour attire vers son axe, pas vers un point : on y marche d'aplomb d'une joue à l'autre.
    gravite: (p, mu) => {
      const y = p.y - Math.max(-SALLE.bout, Math.min(SALLE.bout, p.y));
      const q = Math.max(1e-3, Math.hypot(p.x, y, p.z));
      const g0 = -Math.min(4.5, mu / q) / q;
      return v3(g0 * p.x, g0 * y, g0 * p.z);
    },
  });
}
