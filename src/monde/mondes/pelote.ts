/**
 * Pelote (EVO-12) : le jour y dure deux minutes. Un chemin fait le tour de la lune à la latitude où
 * le pas de marche suit le soleil ; un cadran compte ce qu'il reste de jour ; une crevasse ne montre
 * ses lanternes que la nuit.
 */
import { PETITS } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { qConj, qRot } from '../../physics/quat';
import { type ContexteCreusements, Creusements, type P2, type P3, type PlanCreusements } from '../forme/creusements'; // prettier-ignore
import type { Ecorce } from '../forme/formes';
import type { Rails } from '../rails';
import { barre, cercle, lampesAuSol, ouvrage } from './petitsCorps';
import { type Ouvrage, type Segment, Structures } from './structures';

const P = PETITS.pelote;
const DEG = Math.PI / 180;
const NORD: Vec3 = { x: 0, y: 1, z: 0 };
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const surLat = (lat: number, lon: number): Vec3 => ({
  x: Math.cos(lat) * Math.cos(lon),
  y: Math.sin(lat),
  z: Math.cos(lat) * Math.sin(lon),
});

/** Direction du soleil dans le repère de Pelote. */
export function soleilPelote(rails: Rails, t: number): Vec3 {
  const d = sub(rails.position('veilleuse', t), rails.position('pelote', t));
  return normalize(qRot(qConj(rails.rotation('pelote', t)), d));
}

/** Chemin du jour : le relief, adouci le long d'un parallèle. */
export class Chemin {
  private readonly table: Float64Array;
  readonly lat = P.chemin_deg * DEG;
  private static readonly N = 240;

  constructor(
    private readonly R: number,
    brut: (d: Vec3) => number,
  ) {
    const N = Chemin.N;
    const lu = Array.from({ length: N }, (_, i) => {
      const lon = (i / N) * 2 * Math.PI;
      return [-5, 0, 5].reduce((s, m) => s + brut(surLat(this.lat + m / R, lon)) / 3, 0);
    });
    // Moyenne glissante : le pas ne ralentit nulle part.
    this.table = Float64Array.from(lu, (_, i) => {
      let [s, w] = [0, 0];
      for (let k = -26; k <= 26; k++) {
        const p = Math.cos((k / 27) * (Math.PI / 2)) ** 2;
        s += p * lu[(i + k + N) % N]!;
        w += p;
      }
      return s / w;
    });
  }

  altitude(lon: number): number {
    const N = Chemin.N;
    const x = ((((lon / (2 * Math.PI)) % 1) + 1) % 1) * N;
    const i = Math.floor(x);
    return this.table[i % N]! + (this.table[(i + 1) % N]! - this.table[i % N]!) * (x - i);
  }

  /** Distance au milieu du chemin (m). */
  ecart(d: Vec3): number {
    return Math.abs(Math.asin(Math.max(-1, Math.min(1, d.y))) - this.lat) * this.R;
  }

  modeler(d: Vec3, h: number): number {
    const m = this.ecart(d);
    if (m > P.chemin_fondu_m) return h;
    const k = lisse((P.chemin_fondu_m - m) / (P.chemin_fondu_m - P.chemin_demi_m));
    return h + (this.altitude(Math.atan2(d.z, d.x)) - h) * k;
  }

  dir(lon: number, cote = 0): Vec3 {
    return surLat(this.lat + cote / this.R, lon);
  }
}

/** Les creusements de la mine et de la Crevasse, et la couleur du Chemin. */
class CreuxPelote extends Creusements {
  chemin: Chemin | null = null;

  override teinte(p: Vec3, pente: number, c: [number, number, number]): [number, number, number] {
    const out = super.teinte(p, pente, c);
    const m = this.chemin?.ecart(normalize(p)) ?? 99;
    const k = 0.75 * lisse((P.chemin_demi_m + 0.7 - m) / 0.9);
    if (k <= 0) return out;
    const clair = [0.86, 0.76, 0.52];
    return out.map((x, i) => x + (clair[i]! - x) * k) as [number, number, number];
  }

  override sansVegetation(p: Vec3): boolean {
    return super.sansVegetation(p) || (this.chemin?.ecart(normalize(p)) ?? 99) < P.chemin_demi_m + 1; // prettier-ignore
  }
}

/** Lanternes qui descendent dans la Crevasse (pe5) : on ne les voit que la nuit. */
export interface CrevasseLanternes {
  dir: Vec3;
  /** Du bord vers le fond. */
  lanternes: Vec3[];
  /** 0 en plein jour, 1 la nuit. */
  clarte: (t: number) => number;
}

export interface Pierre {
  /** Pied de la pierre, angle horaire (rad) où l'ombre du style la touche. */
  p: Vec3;
  angle: number;
  /** Perles restantes : autant de pas de jour avant la nuit. */
  perles: number;
}

/**
 * Cadran (pe3) : un style parallèle à l'axe de la lune ; son ombre tourne donc d'un pas régulier, et
 * passe d'une pierre à l'autre. Chaque pierre porte autant de perles qu'il reste de pas avant la nuit.
 */
export class Cadran {
  readonly pierres: Pierre[] = [];
  readonly ouvrage: Ouvrage;
  readonly centre: Vec3;
  readonly pointe: Vec3;

  constructor(dir: Vec3, sol: (d: Vec3, h: number) => Vec3) {
    const n = dir;
    this.centre = sol(n, 0);
    const pole = scale(NORD, Math.sign(n.y));
    this.pointe = add(this.centre, scale(pole, P.style_m));
    const seg: Segment[] = [
      barre(add(this.centre, scale(pole, -1)), this.pointe, 0.26, 'mat', 0.16),
      ...cercle(this.pointe, pole, 0.7, 0.09, 12, 'mat'),
    ];
    const lon0 = Math.atan2(n.z, n.x);
    const nb = Math.round(180 / P.pas_deg);
    for (let i = 0; i <= nb; i++) {
      const angle = (-90 + i * P.pas_deg) * DEG;
      // Au ras de l'horizon, l'ombre part à l'opposé du soleil.
      const s = surLat(0, lon0 + angle * 0.9999);
      const o = sub(scale(pole, dot(s, n)), scale(s, dot(pole, n)));
      const u = normalize(sub(o, scale(n, dot(o, n))));
      const p = sol(normalize(add(this.centre, scale(u, P.cadran_m))), 0);
      const haut = normalize(p);
      const tete = add(p, scale(haut, 1.05));
      const perles = nb - i;
      this.pierres.push({ p, angle, perles });
      seg.push(barre(sub(p, scale(haut, 0.4)), tete, 0.42, 'pierre', 0.34));
      // Un chapelet couché sur la pierre, côté cadran.
      const cote = normalize(cross(haut, u));
      for (let k = 0; k < perles; k++) {
        const c = add(add(tete, scale(haut, 0.32)), scale(cote, (k - (perles - 1) / 2) * 0.24));
        seg.push(barre(c, add(c, scale(haut, 0.05)), 0.09, 'lueur'));
      }
    }
    this.ouvrage = ouvrage('cadran', seg);
  }

  /** Pierre que l'ombre a touchée en dernier, ou null la nuit. */
  lire(soleil: Vec3): Pierre | null {
    const n = normalize(this.centre);
    const h = Math.atan2(soleil.z, soleil.x) - Math.atan2(n.z, n.x);
    const a = Math.atan2(Math.sin(h), Math.cos(h));
    return Math.abs(a) > Math.PI / 2 ? null : this.pierres.filter((x) => x.angle <= a).at(-1)!;
  }
}

/** pe2 → pe6 : une rampe à ciel ouvert, un palier, une salle. On en ressort à pied. */
function mine(c: ContexteCreusements, plan: PlanCreusements, pe2: Vec3): Vec3 {
  const rep = c.repere(pe2);
  const [ca, sa] = [Math.cos(0.6), Math.sin(0.6)];
  const q = (s: number, y: number): P3 => [ca * s, y, sa * s];
  const sol = (s: number): number => c.sol(rep.dir(ca * s, sa * s));
  const [haut, bas] = [6, 25];
  const centre = bas + 13.5;
  const h0 = sol(haut);
  const fond = Math.min(h0, sol(bas), sol(centre), sol(centre + 7)) - P.mine_m;
  plan.elements.push(
    c.poser({
      type: 'tranchee',
      nom: 'mine-rampe',
      genre: 'rampe',
      centre: pe2,
      axe: [0, 0.25, 0.5, 0.75, 1, 1.15].map((u) =>
        q(haut + (bas - haut) * u, h0 + (fond - h0) * Math.min(1, u)),
      ),
      demiLargeur: 1.8,
      pente: 2.4,
      relief: 0.5,
      remblai: 0,
    }),
    c.poser({
      type: 'cavite',
      nom: 'mine-de-cuivre',
      centre: pe2,
      vides: [
        { forme: 'tube', a: q(bas + 2, fond), b: q(centre, fond), ra: 2, rb: 1.9 },
        { forme: 'salle', c: q(centre, fond), r: [7.5, 4.6, 6.5] },
      ],
      piliers: [],
    }),
  );
  plan.etapes['mine-haut'] = c.point(rep, ca * (haut - 2), sa * (haut - 2));
  plan.etapes['mine-seuil'] = c.point(rep, ca * bas, sa * bas, fond);
  plan.etapes['mine-salle'] = c.point(rep, ca * (centre - 4), sa * (centre - 4), fond);
  return c.point(rep, ca * centre, sa * centre, fond);
}

function planPelote(
  c: ContexteCreusements,
  lieux: { pe2: Vec3; pe5: Vec3 },
  sites: { pe6: Vec3; pe5: Vec3 },
): PlanCreusements {
  const plan: PlanCreusements = { elements: [], sites: [], etapes: {}, strates: [[0.3, 0.25, 0.16], [0.6, 0.47, 0.28]] }; // prettier-ignore
  sites.pe6 = mine(c, plan, lieux.pe2);
  const rep = c.repere(lieux.pe5);
  const pts: P2[] = [[-52, 9], [-30, 4], [-8, -2], [8, 2], [30, -3], [52, -10]]; // prettier-ignore
  const axe = c.axeCanyon(rep, pts, P.crevasse_m, 30);
  plan.elements.push(
    c.poser({
      type: 'tranchee',
      nom: 'crevasse-aux-lanternes',
      genre: 'canyon',
      centre: lieux.pe5,
      axe,
      demiLargeur: 1.9,
      pente: 2.8,
      relief: 0.8,
      remblai: 0,
    }),
  );
  sites.pe5 = c.point(rep, 0, 0);
  plan.sites.push({ lieu: 'pe6', p: sites.pe6 }, { lieu: 'pe5', p: sites.pe5 });
  plan.etapes['crevasse-entree'] = c.point(rep, ...pts[0]!);
  return plan;
}

export function habillerPelote(e: Ecorce, lieux: ReadonlyMap<string, Vec3>, rails: Rails): void {
  const R = e.rayon;
  const lieu = (id: string): Vec3 => normalize(lieux.get(id)!);
  const [pe1, pe2, pe3, pe4, pe5] = ['pe1', 'pe2', 'pe3', 'pe4', 'pe5'].map(lieu) as [Vec3, Vec3, Vec3, Vec3, Vec3]; // prettier-ignore
  const chemin = new Chemin(R, (d) => e.hauteurAvantModelage(d, 0));
  e.modeleur = (d, h) => chemin.modeler(d, h);
  const nu = (d: Vec3): number => e.hauteurSansCreusements(d, 0);
  const sites = {} as { pe6: Vec3; pe5: Vec3 };
  const creux = new CreuxPelote(R, nu, (c) => planPelote(c, { pe2, pe5 }, sites));
  creux.chemin = chemin;
  e.creusements = creux;
  const sol = (d: Vec3, h: number): Vec3 => scale(d, R + creux.hauteur(d, nu(d)) + h);
  /** Repère au sol d'un lieu : point à (x, z) mètres, à `h` au-dessus du sol. */
  const place = (n: Vec3): ((x: number, z: number, h: number) => Vec3) => {
    const est = normalize(cross(NORD, n));
    const nord = cross(n, est);
    return (x, z, h) => sol(normalize(add(scale(n, R), add(scale(est, x), scale(nord, z)))), h);
  };

  const cadran = new Cadran(pe3, sol);
  const crevasse = lanternes(sites.pe5, creux, sol, rails);
  // Deux lampes de mineur, de part et d'autre du berceau.
  const cote = normalize(cross(sub(sites.pe6, scale(pe2, dot(sites.pe6, pe2))), sites.pe6));
  const mine = lampesAuSol(
    'lampe-mine',
    [-4, 4].map((k) => add(sites.pe6, scale(cote, k))),
  );
  const o: Ouvrage[] = [
    ...cabanes(place(pe1)),
    chevalement(place(pe2)),
    berceau(sites.pe6),
    ...mine.ouvrages,
    cadran.ouvrage,
    lunette(place(pe4), pe4),
    ...crevasse.ouvrages,
    ...bornes(chemin, sol),
  ];
  const s = new Structures(o, R);
  e.structures = s;
  e.petit = {
    genre: 'pelote',
    crevasse: crevasse.lueurs,
    cadran,
    veilleuses: { lampes: mine.lampes, dessous: (p) => creux.percee(p) < 0 },
  };
  e.ajouter((p) => s.sdf(p), R + s.altitudeMax + 1);
  e.exclureVegetation = (p) =>
    s.sdf(p) < 1.5 || length(sub(p, cadran.centre)) < P.cadran_m + 1.5 || creux.sansVegetation(p);
}

/** pe1 : trois cabanes d'osier, amarrées au roc comme des ballons. */
function cabanes(pt: (x: number, z: number, h: number) => Vec3): Ouvrage[] {
  return [0, 1, 2].map((i) => {
    const a = (i / 3) * 2 * Math.PI + 0.5;
    const [cx, cz] = [7.5 * Math.cos(a), 7.5 * Math.sin(a)];
    const r = 2.5;
    const H = 3.4 + 0.5 * i;
    const seg: Segment[] = [];
    const pied = pt(cx, cz, 0);
    const n = normalize(pied);
    /** Point de la coque : angle, hauteur relative. */
    const q = (b: number, k: number): Vec3 => {
      const rr = r * (1 - 0.92 * k ** 2.6);
      const bas = pt(cx + rr * Math.cos(b), cz + rr * Math.sin(b), 0);
      return add(sub(bas, scale(n, dot(sub(bas, pied), n))), scale(n, H * k - 0.15));
    };
    // La porte regarde le milieu du campement.
    const porte = a + Math.PI;
    const brins = 16;
    for (let b = 0; b < brins; b++) {
      const an = porte + ((b + 0.5) / brins) * 2 * Math.PI;
      const ouvert = b < 2 || b >= brins - 2;
      for (let k = ouvert ? 3 : 0; k < 6; k++)
        seg.push(barre(q(an, k / 6), q(an, (k + 1) / 6), 0.09, 'fil'));
    }
    for (let k = 1; k <= 11; k++) {
      const y = k / 12;
      for (let b = 0; b < brins; b++) {
        if (y < 0.5 && (b < 2 || b >= brins - 2)) continue;
        const an = (j: number): number => porte + (j / brins) * 2 * Math.PI;
        seg.push(barre(q(an(b), y), q(an(b + 1), y), k % 3 ? 0.07 : 0.12, k % 3 ? 'fil' : 'mat'));
      }
    }
    const cime = add(pied, scale(n, H));
    for (let k = 0; k < 3; k++) {
      const an = porte + Math.PI + (k - 1) * 1.1;
      const x = pt(cx + 5.2 * Math.cos(an), cz + 5.2 * Math.sin(an), 0);
      seg.push(barre(sub(x, scale(n, 0.4)), cime, 0.05, 'fil'));
      seg.push(barre(sub(x, scale(n, 0.4)), add(x, scale(n, 0.35)), 0.22, 'pierre'));
    }
    seg.push(barre(add(pied, scale(n, H - 1.2)), add(pied, scale(n, H - 0.95)), 0.16, 'lueur'));
    return ouvrage(`cabane-${i}`, seg);
  });
}

/** pe2 : le chevalement de la mine, sa roue et ses tas de cuivre. */
function chevalement(pt: (x: number, z: number, h: number) => Vec3): Ouvrage {
  const seg: Segment[] = [];
  const n = normalize(pt(0, 0, 0));
  const tete = pt(0, 0, 8.5);
  for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]] as const) seg.push(barre(pt(x, z, -0.5), pt(x * 0.25, z * 0.25, 8.5), 0.22, 'mat', 0.16)); // prettier-ignore
  for (const h of [2.6, 5.4]) {
    const k = 2.6 * (1 - (0.75 * h) / 8.5);
    const c = [
      [-k, -k],
      [k, -k],
      [k, k],
      [-k, k],
    ] as const;
    c.forEach(([x, z], i) => seg.push(barre(pt(x, z, h), pt(...c[(i + 1) % 4]!, h), 0.11, 'mat')));
  }
  const axe = normalize(sub(pt(1, 0, 0), pt(-1, 0, 0)));
  seg.push(...cercle(add(tete, scale(n, 0.9)), axe, 1.5, 0.13, 18, 'mat'));
  for (let i = 0; i < 3; i++) {
    const d = normalize(add(scale(n, Math.cos(i * 1.047)), scale(cross(axe, n), Math.sin(i * 1.047)))); // prettier-ignore
    seg.push(barre(add(add(tete, scale(n, 0.9)), scale(d, 1.5)), add(add(tete, scale(n, 0.9)), scale(d, -1.5)), 0.07, 'mat')); // prettier-ignore
  }
  seg.push(barre(add(tete, scale(n, 0.2)), pt(0, 0, 1.2), 0.05, 'fil'));
  seg.push(barre(pt(0, 0, 0.5), pt(0, 0, 1.1), 0.45, 'mat', 0.55));
  for (let i = 0; i < 9; i++) {
    const [x, z] = [-5.5 + 1.1 * Math.cos(i * 2.4), 2 + 1.1 * Math.sin(i * 2.4)];
    seg.push(barre(pt(x, z, -0.2), pt(x + 0.3, z, 0.25 + 0.12 * (i % 3)), 0.5, 'mat', 0.3));
  }
  return ouvrage('chevalement', seg);
}

/** pe6 : un berceau à six bras, vide : le moteur qui y tenait est celui de la Nasse. */
function berceau(c: Vec3): Ouvrage {
  const n = normalize(c);
  const u = normalize(cross(NORD, n));
  const v = cross(n, u);
  const q = (a: number, r: number, h: number): Vec3 =>
    add(c, add(scale(n, h), add(scale(u, r * Math.cos(a)), scale(v, r * Math.sin(a)))));
  const seg: Segment[] = [...cercle(q(0, 0, 0.25), n, 1.7, 0.2, 18, 'pierre')];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * Math.PI;
    seg.push(barre(q(a, 1.7, 0.1), q(a, 1.9, 1.3), 0.16, 'mat'));
    seg.push(barre(q(a, 1.9, 1.3), q(a, 1.05, 2.1), 0.14, 'mat', 0.08));
    seg.push(barre(q(a, 1.05, 2.1), q(a, 1.0, 2.2), 0.1, 'lueur'));
  }
  seg.push(barre(q(0, 0, 0.1), q(0, 0, 0.18), 0.5, 'lueur'));
  return ouvrage('berceau', seg);
}

/** pe4 : la Lunette de Sisal, et sa stèle couverte de croix. */
function lunette(pt: (x: number, z: number, h: number) => Vec3, n: Vec3): Ouvrage {
  const [a, b] = [pt(-2.6, 0, 1.9), pt(4.6, 0, 6.2)];
  const axe = normalize(sub(b, a));
  const q = (k: number): Vec3 => add(a, scale(sub(b, a), k));
  const seg: Segment[] = [
    barre(q(0), q(0.36), 0.34, 'mat', 0.4),
    barre(q(0.36), q(1), 0.62, 'mat', 0.8),
    barre(q(-0.1), q(0), 0.2, 'quartz'),
    ...cercle(q(0.36), axe, 0.66, 0.12, 14, 'pierre'),
    ...cercle(q(0.7), axe, 0.76, 0.1, 14, 'pierre'),
    ...cercle(q(1.03), axe, 0.92, 0.14, 16, 'pierre'),
  ];
  for (const [x, z] of [[-1.4, 2], [-1.4, -2], [3.4, 0]] as const) seg.push(barre(pt(x, z, -0.4), sub(q(0.42), scale(n, 0.5)), 0.16, 'pierre', 0.11)); // prettier-ignore
  // Le registre : douze croix, une par passage, toutes à la même hauteur.
  const [s0, s1] = [pt(-4.6, -1.5, 0.7), pt(-4.6, 1.5, 0.7)];
  for (const h of [0, 0.5, 1]) seg.push(barre(add(s0, scale(n, h)), add(s1, scale(n, h)), 0.3, 'pierre')); // prettier-ignore
  const large = normalize(sub(s1, s0));
  const face = cross(large, n);
  const vers = dot(face, sub(pt(0, 0, 0), s0)) > 0 ? face : scale(face, -1);
  for (let i = 0; i < 12; i++) {
    const c = add(add(s0, scale(large, 0.25 + 0.5 * (i % 6))), add(scale(n, 0.5 * Math.floor(i / 6) + 0.25), scale(vers, 0.24))); // prettier-ignore
    for (const s of [-1, 1]) {
      const d = scale(add(large, scale(n, s)), 0.13);
      seg.push(barre(sub(c, d), add(c, d), 0.03, 'craie'));
    }
  }
  return ouvrage('lunette', seg);
}

/** pe5 : six cordes tombent du bord ; trois lanternes sur chacune, et le fil d'Osier au fond. */
function lanternes(
  fond: Vec3,
  creux: Creusements,
  sol: (d: Vec3, h: number) => Vec3,
  rails: Rails,
): { ouvrages: Ouvrage[]; lueurs: CrevasseLanternes } {
  const n = normalize(fond);
  const rep = creux.tranchees.find((t) => t.nom === 'crevasse-aux-lanternes')!.repere;
  const lueurs: Vec3[] = [];
  const ouvrages = [-25, -16, -7, 7, 16, 25].map((x, i) => {
    const cote = i % 2 ? 1 : -1;
    const bord = sol(rep.dir(x, cote * 9.5), 1.9);
    const pied = sol(rep.dir(x, cote * 9.5), -0.5);
    const autre = sol(rep.dir(x + 2, -cote * 9.5), 0.2);
    const seg = [barre(pied, bord, 0.14, 'mat'), barre(bord, autre, 0.05, 'fil')];
    // La corde passe d'un bord à l'autre ; ses lanternes pendent de plus en plus bas.
    for (let k = 0; k < 3; k++) {
      const h = add(bord, scale(sub(autre, bord), 0.32 + 0.18 * k));
      let l = sub(h, scale(n, 1.4 + 2.1 * k));
      // Jamais dans la paroi : la corde est plus courte là où la crevasse se resserre.
      while (length(l) < length(sol(normalize(l), 2.2))) l = add(l, scale(n, 0.2));
      seg.push(barre(h, add(l, scale(n, 0.3)), 0.03, 'fil'));
      seg.push(...cercle(add(l, scale(n, 0.28)), n, 0.2, 0.05, 8, 'mat'));
      lueurs.push(l);
    }
    return ouvrage(`lanternes-${i}`, seg);
  });
  // Un fil relie Pelote à Osier : il sort du roc, fait une boucle, et y retourne.
  const [a, b, c, d] = [rep.dir(-3.2, 0), rep.dir(-1.6, 0.2), rep.dir(0.4, 0.2), rep.dir(2.4, 0)];
  ouvrages.push(
    ouvrage('fil-cousu', [
      barre(sol(a, -0.4), sol(b, 0.5), 0.16, 'fil'),
      barre(sol(b, 0.5), sol(c, 0.5), 0.16, 'fil'),
      barre(sol(c, 0.5), sol(d, -0.4), 0.16, 'fil'),
    ]),
  );
  const clarte = (t: number): number => {
    const s = dot(soleilPelote(rails, t), n);
    return 1 - lisse((s + P.crepuscule) / (2 * P.crepuscule));
  };
  return { ouvrages, lueurs: { dir: n, lanternes: lueurs, clarte } };
}

/** Douze bornes au bord du Chemin du jour. */
function bornes(chemin: Chemin, sol: (d: Vec3, h: number) => Vec3): Ouvrage[] {
  return Array.from({ length: 12 }, (_, i) => {
    const d = chemin.dir((i / 12) * 2 * Math.PI, P.chemin_demi_m + 1.2);
    const n = normalize(d);
    const tete = sol(d, 1.7);
    return ouvrage(`borne-${i}`, [
      barre(sol(d, -0.4), tete, 0.3, 'pierre', 0.2),
      ...cercle(sol(d, 1.25), n, 0.3, 0.06, 10, 'fil'),
      barre(add(tete, scale(n, 0.25)), add(tete, scale(n, 0.32)), 0.12, 'lueur'),
    ]);
  });
}

/** Longueur du jour (s) mesurée sur les rails, pour les tests et la fiche. */
export function dureeDuJour(rails: Rails, t: number): number {
  const a = soleilPelote(rails, t);
  const b = soleilPelote(rails, t + 1);
  const v = Math.atan2(length(cross(a, b)), dot(a, b));
  return (2 * Math.PI) / v;
}
