/** Lieux bâtis de Soufflet (EVO-09) : Corniche-abri, porte de la gorge, Abris de pierre, Valve. */
import { SOUFFLET } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import type { Respiration } from '../respiration';
import { Chantier, type Ouvrage, type Segment, Structures } from './structures';

const V = SOUFFLET.valve;
const DEG = Math.PI / 180;
/** Une lame : du pivot à la pointe, demi-largeur aux deux bouts, demi-épaisseur (m). */
export const LAME = { de: -1, a: 13.2, large: 4.4, pointe: 0.5, epais: 0.28, ecart: 0.32 } as const;
/** Les pivots sont sous la lèvre de l'anneau : ouvertes, les lames n'en dépassent pas. */
const PIVOT = V.rayon_m - 2.2;
const PENTE = (LAME.large - LAME.pointe) / (LAME.a - LAME.de);
const NORME = 1 / Math.hypot(1, PENTE);

/** Ce qui luit pendant un des quatre temps du souffle. */
export interface LueurTemps {
  rang: 0 | 1 | 2 | 3;
  segments: Segment[];
}

/** La Valve du nord : un iris de douze lames dans un anneau à demi enfoui, ouvert par le souffle. */
export class Valve {
  readonly centre: Vec3;
  readonly haut: Vec3;
  /** Vers le lieu d'où on la regarde. */
  readonly avant: Vec3;
  readonly cote: Vec3;

  constructor(
    pied: Vec3,
    vers: Vec3,
    private readonly souffle: (t: number) => number,
  ) {
    this.haut = normalize(pied);
    this.centre = add(pied, scale(this.haut, V.axe_m));
    const d = sub(vers, pied);
    this.avant = normalize(sub(d, scale(this.haut, dot(d, this.haut))));
    this.cote = cross(this.haut, this.avant);
  }

  /** Point à l'angle `a` (rad, depuis le haut), au rayon `r`, avancé de `x`. */
  pt(a: number, r: number, x = 0): Vec3 {
    const { centre, haut, cote, avant } = this;
    return add(centre, add(scale(avant, x), add(scale(haut, r * Math.cos(a)), scale(cote, r * Math.sin(a))))); // prettier-ignore
  }

  /** Angle (rad) dont chaque lame a pivoté : le souffle les écarte. */
  angle(t: number): number {
    return (V.repos_deg + (V.ouverture_deg - V.repos_deg) * this.souffle(t)) * DEG;
  }

  /** Repère de la lame `i` : son pivot, son axe vers la pointe, et le travers. */
  lame(i: number, t: number): { pivot: Vec3; long: Vec3; travers: Vec3 } {
    const f = (i / V.lames) * 2 * Math.PI;
    const a = f + this.angle(t);
    const [s, c] = [Math.sin(a), Math.cos(a)];
    return {
      pivot: this.pt(f, PIVOT, (i % 2 ? 1 : -1) * LAME.ecart),
      long: add(scale(this.haut, -c), scale(this.cote, -s)),
      travers: add(scale(this.haut, -s), scale(this.cote, c)),
    };
  }

  /** Distance signée aux lames. */
  sdf(p: Vec3, t: number): number {
    const d = sub(p, this.centre);
    const loin = length(d) - V.rayon_m - 2;
    if (loin > 2) return loin;
    const [x, y, z] = [dot(d, this.avant), dot(d, this.haut), dot(d, this.cote)];
    const a = this.angle(t);
    let s = Infinity;
    for (let i = 0; i < V.lames; i++) {
      const f = (i / V.lames) * 2 * Math.PI;
      const [sf, cf] = [Math.sin(f), Math.cos(f)];
      const [pz, py] = [z - PIVOT * sf, y - PIVOT * cf];
      // Le long de la lame, puis en travers.
      const [sg, cg] = [Math.sin(f + a), Math.cos(f + a)];
      const l = -(pz * sg + py * cg);
      const w = Math.abs(pz * cg - py * sg);
      const bord = (w - LAME.large + PENTE * (l - LAME.de)) * NORME;
      const plan = Math.max(bord, LAME.de - l, l - LAME.a);
      s = Math.min(s, Math.max(plan, Math.abs(x - (i % 2 ? 1 : -1) * LAME.ecart) - LAME.epais));
    }
    return s;
  }
}

interface Sites {
  so1: Vec3;
  so3: Vec3;
  so5: Vec3;
  so6: Vec3;
  refuges: Vec3[];
}
interface Gorges {
  /** Un point de l'axe de la gorge, en face de la Corniche-abri. */
  gorge: Vec3;
  /** Bout de la terrasse de so3. */
  seuil: Vec3;
  /** Axes des voies, du bas vers le haut. */
  voies: Vec3[][];
}

export class OuvragesSoufflet {
  readonly fixes: Structures;
  readonly lueurs: LueurTemps[] = [0, 1, 2, 3].map((r) => ({ rang: r as 0, segments: [] }));
  readonly valve: Valve;
  /** Trajet de la perle sur l'anneau : part du cycle (0 à 1) → point. */
  readonly perle: (cycle: number) => Vec3;

  constructor(
    private readonly R: number,
    private readonly sol: (d: Vec3) => number,
    s: Sites,
    g: Gorges,
    readonly respiration: Respiration,
  ) {
    const c = new Chantier('valve-du-nord', s.so6, R, sol, s.so5);
    this.valve = new Valve(c.pt(-V.recul_m, 0, 0), c.pt(0, 0, 0), (t) => respiration.souffle(t));
    this.perle = this.anneau(c);
    this.fixes = new Structures(
      [
        this.corniche(s.so1, g.gorge),
        this.porte(g.seuil, s.so3),
        this.abris(s.so5, s.so6),
        c.finir(),
        ...s.refuges.map((d, i) => this.refuge(d, i, s.so5)),
        ...g.voies.map((v, i) => this.jalons(v, i)),
      ],
      R,
    );
  }

  sdf(p: Vec3, t: number): number {
    return Math.min(this.fixes.sdf(p), this.valve.sdf(p, t));
  }

  occupe(p: Vec3): boolean {
    return this.fixes.sdf(p) < 1.5 || length(sub(p, this.valve.centre)) < V.rayon_m + 4;
  }

  /** so1 : une vague de pierre au-dessus du vide, ouverte sur la gorge. */
  private corniche(centre: Vec3, vers: Vec3): Ouvrage {
    const c = new Chantier('corniche-abri', centre, this.R, this.sol, vers);
    for (let i = -5; i <= 5; i++) {
      const z = i * 1.05;
      const creux = 0.5 * Math.cos(i * 0.6);
      const q = [c.pt(-4.6, z, -0.8), c.pt(-5.2, z, 2.4), c.pt(-4 + creux, z, 4.5), c.pt(-1.2, z * 1.06, 5.4 + creux), c.pt(2.2 + creux, z * 1.1, 5.2)]; // prettier-ignore
      for (let k = 0; k < 4; k++)
        c.fil(q[k]!, q[k + 1]!, 0.78 - k * 0.09, 'pierre', 0.69 - k * 0.09);
    }
    // Un banc, tourné vers la brume, et deux braises pour le retrouver de nuit.
    c.fil(c.pt(-3.3, -2.6, 0.2), c.pt(-3.3, 2.6, 0.2), 0.32, 'pierre');
    for (const z of [-4.6, 4.6]) c.fil(c.pt(1.9, z, 4.2), c.pt(1.9, z, 3.9), 0.16, 'lueur');
    return c.finir();
  }

  /**
   * so3 : la porte au bout de la terrasse, à −80 m, et quatorze tuyaux le long de la paroi. Quatre
   * groupes, deux grands et deux petits : celui du temps en cours luit.
   */
  private porte(seuil: Vec3, so3: Vec3): Ouvrage {
    const c = new Chantier('porte-des-souffles', seuil, this.R, this.sol, sub(seuil, so3));
    const h = (z: number): number => this.sol(normalize(c.pt(0, z, 0)));
    const paroi = h(6) > h(-6) ? 1 : -1;
    const y0 = length(seuil) - this.R;
    const sur = (x: number, z: number, haut: number): Vec3 => scale(normalize(c.pt(x, z, 0)), this.R + y0 + haut); // prettier-ignore
    for (const z of [-2, 2]) c.fil(sur(1.2, z, -0.8), sur(1.4, z * 0.8, 5.2), 0.55, 'pierre', 0.4);
    c.fil(sur(1.4, -2.3, 5.2), sur(1.4, 2.3, 5.2), 0.5, 'pierre');
    for (let i = -3; i <= 3; i++) c.fil(sur(1.3, i * 0.42, 0), sur(1.4, i * 0.36, 5), 0.07, i % 2 ? 'fil' : 'lueur'); // prettier-ignore
    let x = -1.4;
    [5, 2, 5, 2].forEach((nb, rang) => {
      for (let i = 0; i < nb; i++) {
        const haut = nb > 2 ? 7.5 + 4 * Math.sin((Math.PI * (i + 0.5)) / nb) : 3.4 + 0.6 * i;
        const r = nb > 2 ? 0.42 : 0.3;
        const [a, b] = [sur(x, paroi * 3.3, -0.8), sur(x, paroi * 3.7, haut)];
        c.fil(a, b, r, 'pierre', r * 0.85);
        this.lueurs[rang]!.segments.push(bague(a, b, 0.3, r + 0.07), bague(a, b, 0.92, r + 0.05));
        x -= 0.8;
      }
      x -= 0.4;
    });
    return c.finir();
  }

  /** so5 : sept huttes à demi enfouies ; toutes tournent le dos à la Valve du nord. */
  private abris(centre: Vec3, vent: Vec3): Ouvrage {
    const c = new Chantier('abris-de-pierre', centre, this.R, this.sol, vent);
    for (let i = 0; i < 7; i++) {
      const a = ((i + 0.5) / 7) * 2 * Math.PI;
      const [cx, cz] = [13 * Math.cos(a), 13 * Math.sin(a)];
      const q = (b: number, r: number, h: number): Vec3 => c.pt(cx + r * Math.cos(b), cz + r * Math.sin(b), h); // prettier-ignore
      const N = 8;
      const angle = (k: number): number => (-108 + (216 * k) / N) * DEG;
      for (let k = 0; k < N; k++)
        [0.1, 0.65, 1.15, 1.6].forEach((h, j) =>
          c.fil(q(angle(k), 2.7 - j * 0.12, h), q(angle(k + 1), 2.7 - j * 0.12, h), 0.36, 'pierre'),
        );
      for (let k = 0; k <= N; k++) c.fil(q(angle(k), 2.3, 1.7), q(0, 0.3, 2.9), 0.2, 'pierre', 0.14); // prettier-ignore
      c.fil(q(0, 0.3, 2.65), q(0, 0.3, 2.5), 0.13, 'lueur');
    }
    return c.finir();
  }

  /** so6 : l'anneau, et sur sa face quatre arcs qui s'allument l'un après l'autre. */
  private anneau(c: Chantier): (cycle: number) => Vec3 {
    const v = this.valve;
    const N = 40;
    for (let k = 0; k < N; k++)
      c.fil(v.pt((k / N) * 2 * Math.PI, V.rayon_m), v.pt(((k + 1) / N) * 2 * Math.PI, V.rayon_m), 2.2, 'pierre'); // prettier-ignore
    // La part de l'anneau qui sort de terre porte le cycle entier, de gauche à droite.
    const [de, a] = [118, -118];
    const angle = (x: number): number => (de + (a - de) * x) * DEG;
    const total = SOUFFLET.temps_s.reduce((x, y) => x + y, 0);
    let debut = 0;
    SOUFFLET.temps_s.forEach((duree, rang) => {
      const [x0, x1] = [debut / total + 0.008, (debut + duree) / total - 0.008];
      const n = Math.max(3, Math.round((x1 - x0) * 48));
      for (let k = 0; k < n; k++) {
        const q = (j: number): Vec3 => v.pt(angle(x0 + ((x1 - x0) * j) / n), V.rayon_m, 2.15);
        this.lueurs[rang]!.segments.push({ a: q(k), b: q(k + 1), ra: 0.3, rb: 0.3, matiere: 'lueur' }); // prettier-ignore
      }
      debut += duree;
    });
    return (cycle) => v.pt(angle(cycle), V.rayon_m, 2.5);
  }

  /** Entre so5 et so6 : un cairn et son feu, visibles de la butte précédente. */
  private refuge(d: Vec3, i: number, vers: Vec3): Ouvrage {
    const c = new Chantier(`refuge-${i}`, d, this.R, this.sol, vers);
    for (let k = 0; k < 4; k++)
      c.fil(c.pt(-3, 0, k * 0.95), c.pt(-3, 0, k * 0.95 + 0.5), 1.1 - k * 0.2, 'pierre');
    c.fil(c.pt(-3, 0, 3), c.pt(-3, 0, 8.5), 0.14, 'mat', 0.09);
    c.fil(c.pt(-3, 0, 8.4), c.pt(-3, 0, 9), 0.38, 'lueur');
    return c.finir();
  }

  /** Bornes basses du côté du vide : de nuit, on lit la voie d'en haut. */
  private jalons(voie: readonly Vec3[], i: number): Ouvrage {
    const c = new Chantier(`jalons-${i}`, voie[0]!, this.R, this.sol);
    const haut = voie.length - 4;
    for (let k = haut % 6; k <= haut; k += 6) {
      if (k < 2) continue;
      const [p, avant] = [voie[k]!, sub(voie[k + 1]!, voie[k - 1]!)];
      const n = normalize(p);
      const lateral = normalize(cross(n, avant));
      const cote = [1, -1].map((s) => add(p, scale(lateral, 2 * s)));
      const h = [6, -6].map((s) => this.sol(normalize(add(p, scale(lateral, s)))));
      const pied = cote[h[0]! < h[1]! ? 0 : 1]!;
      // La dernière, à l'entrée, est haute : on la voit de loin.
      const H = k === haut ? 3 : 0.45;
      c.fil(add(pied, scale(n, -0.5)), add(pied, scale(n, H)), 0.2, 'pierre', 0.15);
      c.fil(add(pied, scale(n, H + 0.1)), add(pied, scale(n, H + 0.17)), 0.13, 'lueur');
    }
    return c.finir();
  }
}

/** Bague lumineuse autour d'un tuyau, à la hauteur relative `k`. */
function bague(a: Vec3, b: Vec3, k: number, r: number): Segment {
  const axe = sub(b, a);
  const p = add(a, scale(axe, k));
  return { a: p, b: add(p, scale(axe, 0.3 / length(axe))), ra: r, rb: r, matiere: 'lueur' };
}
