/**
 * Fuseau (EVO-12) : un fuseau creux qui culbute bout sur bout. Le bas est aux deux bouts : à la
 * taille on flotte, puis on tombe vers la Pointe du côté où l'on a franchi le milieu.
 */
import { BOURRE } from '../../../config/valeurs';
import { type Vec3, length, v3 } from '../../../physics/vec3';
import { type Groupe, Outil } from './outil';
import { Barre, type Element, Helice, Paroi, type Pt, type Trou } from './tournage';

const F = BOURRE.fuseau;
const DEG = Math.PI / 180;
/** Ceinture plane où l'on se pose, et baies de la taille (m). */
const CEINTURE = { demi: 9, saillie: 3 };
const BAIE = { demi_y: 4, demi: 6.5 * DEG, a0: 30 * DEG };
/** Anneaux : première et dernière cote, largeur, épaisseur (m). */
const ANNEAU = { de: 13, a: 73, large: 1.8, epais: 0.5 };
/** La Carte des fils : azimut, anneau d'où on la lit (compté depuis la taille). */
const CARTE = { a: 71 * DEG, rang: 3, large: 3.2 };

const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Rayon du bois tourné, sans la ceinture ni les perles. */
const galbe = (y: number): number =>
  F.rayon_m * Math.max(0, Math.cos((Math.PI / 2) * Math.min(1, Math.abs(y) / F.long_m))) ** 0.9;

function dehors(y: number): number {
  const a = Math.abs(y);
  if (a <= CEINTURE.demi) return F.rayon_m + CEINTURE.saillie;
  // Trois perles tournées avant la pointe.
  const perle = a > 88 && a < 112 ? 1.3 * Math.abs(Math.sin(((a - 88) / 8) * Math.PI)) : 0;
  return galbe(y) + perle;
}

/** Rayon de la salle à la hauteur `y` ; 0 au-delà du sol des Pointes. */
export function salle(y: number): number {
  const a = Math.abs(y);
  const d = F.pointe_m - 8;
  if (a <= d) return galbe(y) - F.paroi_m;
  return a < F.pointe_m ? (galbe(d) - F.paroi_m) * Math.sqrt(1 - ((a - d) / 8) ** 2) : 0;
}

export const coteAnneau = (k: number): number =>
  ANNEAU.de + ((ANNEAU.a - ANNEAU.de) * k) / (F.anneaux - 1);

function coque(): Paroi {
  const ext: Pt[] = [];
  const int: Pt[] = [];
  const cotes = [0, 3, 6, CEINTURE.demi, CEINTURE.demi + 0.01];
  for (let y = 12; y < F.long_m; y += y < 86 ? 3 : 1.5) cotes.push(y);
  for (const y of cotes) ext.push([dehors(y), y]);
  for (let y = 0; y < F.pointe_m - 8; y += 3) int.push([salle(y), y]);
  for (let k = 0; k <= 10; k++) {
    const u = (k / 10) * (Math.PI / 2);
    int.push([salle(F.pointe_m - 8) * Math.cos(u), F.pointe_m - 8 + 8 * Math.sin(u)]);
  }
  const miroir = (l: Pt[]): Pt[] => l.slice(1).map(([r, y]) => [r, -y] as Pt).reverse(); // prettier-ignore
  const trous: Trou[] = Array.from({ length: 6 }, (_, k) => ({
    r: [30, 60],
    y: [-BAIE.demi_y, BAIE.demi_y],
    a: BAIE.a0 + k * 60 * DEG,
    demi: BAIE.demi,
  }));
  return new Paroi(
    'bois',
    [
      [[0, -F.long_m], ...miroir(ext), ...ext, [0, F.long_m]],
      [...miroir(int), ...int],
    ],
    { trous, cotes: 120, pas: 3 },
  );
}

const pol = (r: number, a: number, y: number): Vec3 => v3(r * Math.cos(a), y, r * Math.sin(a));

/** Les mondes de la Carte : écart d'azimut (°) et hauteur au-dessus de l'anneau (m). */
const CLOUS: readonly (readonly [number, number])[] = [
  [0, 1.4], [-7, 2.6], [6, 3.1], [-3, 4.6], [9, 5.4], [-10, 5.9], [2, 6.8], [-6, 8.2], [7, 8.9], [-1, 10.2], [11, 10.6], [-11, 9.8], [4, 12],
]; // prettier-ignore
/** Fils tendus entre eux : le premier est celui de Dévidoir à Rouet. */
const LIENS: readonly (readonly [number, number])[] = [
  [6, 4], [12, 1], [9, 7], [3, 0], [3, 6], [5, 11], [10, 8], [2, 6], [7, 6],
]; // prettier-ignore

function carte(): Element[] {
  const y0 = -coteAnneau(CARTE.rang);
  const tete = ([da, h]: readonly [number, number]): Vec3 => pol(salle(y0 + h) - 0.55, CARTE.a + da * DEG, y0 + h); // prettier-ignore
  const out: Element[] = CLOUS.map(([da, h]) => new Barre('bronze', pol(salle(y0 + h) + 0.3, CARTE.a + da * DEG, y0 + h), tete([da, h]), 0.09, 0.24)); // prettier-ignore
  LIENS.forEach(([a, b], i) => out.push(new Barre(i ? 'fil' : 'lueur', tete(CLOUS[a]!), tete(CLOUS[b]!), i ? 0.05 : 0.07))); // prettier-ignore
  return out;
}

export function batirFuseau(periode_s: number): Outil {
  const w2 = ((2 * Math.PI) / periode_s) ** 2;
  const bois: Element[] = [coque()];
  const lampes: Vec3[] = [];
  const lampe = (p: Vec3, e: Element[]): void => {
    e.push(new Barre('lueur', p, v3(p.x, p.y + 0.01, p.z), 0.3));
    lampes.push(p);
  };
  for (const s of [-1, 1])
    for (let k = 0; k < F.anneaux; k++) {
      const y = s * coteAnneau(k);
      const large = s < 0 && k === CARTE.rang ? CARTE.large : ANNEAU.large;
      const [a, b] = [y, y + s * ANNEAU.epais];
      bois.push(new Paroi('clair', [[[salle(y) - large, a], [salle(y) + 1, a], [salle(y) + 1, b], [salle(y) - large, b]]], { cotes: 96 })); // prettier-ignore
    }
  // Quatre cordes de chaque côté, de la première prise au fond : on s'y retient en tombant.
  const cordes: Element[] = [];
  for (const s of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const a = (k + 0.5) * 90 * DEG;
      cordes.push(new Barre('fil', pol(salle(13) - 3, a, s * 13), pol(9, a, s * 85), 0.16));
      lampe(pol(salle(coteAnneau(5)) - 0.4, a + 45 * DEG, s * (coteAnneau(5) - 1.6)), cordes);
      if (k % 2) lampe(pol(salle(14) - 0.4, a + 45 * DEG, s * 11), cordes);
    }
  for (const s of [-1, 1]) lampe(pol(5.4, 0.8, s * (F.pointe_m - 3)), cordes);
  // Le moyeu : deux tourillons de bronze sur l'axe de la culbute.
  const r = F.rayon_m + CEINTURE.saillie;
  for (const s of [-1, 1]) cordes.push(new Barre('bronze', v3(s * (r - 1), 0, 0), v3(s * (r + 2.2), 0, 0), 1.2, 0.8)); // prettier-ignore
  const groupes: Groupe[] = [
    { nom: 'coque', elements: bois },
    { nom: 'cordes', elements: cordes },
    { nom: 'carte', elements: carte() },
    {
      nom: 'fibres',
      elements: [-1, 1].map((s) => new Helice('laine', 0.4, (y) => galbe(y) + 0.1, s * 3.6, s * 12, 0, 20 * 2 * Math.PI)), // prettier-ignore
    },
  ];
  const yc = -coteAnneau(CARTE.rang);
  const ancres = new Map<string, Vec3>([
    ['fu1', v3(0, F.pointe_m, 0)],
    ['fu2', pol(salle(0), 60 * DEG, 0)],
    ['fu3', pol(salle(coteAnneau(2)) - 0.9, 200 * DEG, coteAnneau(2))],
    ['fu4', v3(0, -F.pointe_m, 0)],
    ['fu5', pol(salle(yc) - 1.4, CARTE.a, yc)],
    ['fu6', pol(r, 120 * DEG, 0)],
    ['fu7', pol(r, 8 * DEG, 0)],
  ]);
  return new Outil('fuseau', groupes, ancres, lampes, {
    survol: () => F.long_m + 1,
    dedans: (p) => Math.hypot(p.x, p.z) < salle(p.y) + 1,
    // La taille et ses baies, et l'anneau d'où se lit la Carte.
    passage: (p) => Math.hypot(p.x, p.z) < salle(0) + 6 && (Math.abs(p.y) < 10 || (Math.abs(Math.atan2(p.z, p.x) - CARTE.a) < 0.5 && p.y < yc + 14 && p.y > yc - 1)), // prettier-ignore
    gravite: (p, mu) => {
      const r2 = Math.max(length(p) ** 2, 1);
      const ro = Math.hypot(p.x, p.z);
      // Dans la salle, seule compte la culbute ; dehors, le fuseau attire encore un peu.
      const w = lisse((ro - salle(p.y)) / F.paroi_m);
      const a = (-mu / r2) * w;
      const c = w2 * (1 - lisse((Math.sqrt(r2) - F.long_m * 1.05) / 55));
      return v3(a * p.x, (a + c) * p.y, a * p.z);
    },
  });
}
