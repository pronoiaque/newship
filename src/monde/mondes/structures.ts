/**
 * Ouvrages tisserands (EVO-07) : des fils tendus, des cordons et des mâts. Une seule liste de
 * segments sert au dessin (`src/rendu/structures.ts`) et au contact : on touche ce qu'on voit.
 */
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';

export type Matiere = 'fil' | 'mat' | 'pierre' | 'lueur' | 'quartz' | 'prisme' | 'craie';

export interface Segment {
  a: Vec3;
  b: Vec3;
  /** Rayons aux deux bouts (m). */
  ra: number;
  rb: number;
  matiere: Matiere;
}

/** Segments proches les uns des autres : écartés d'un coup quand le joueur est loin. */
export interface Ouvrage {
  nom: string;
  centre: Vec3;
  rayon: number;
  segments: Segment[];
}

export class Structures {
  readonly altitudeMax: number;

  constructor(
    readonly ouvrages: readonly Ouvrage[],
    rayon: number,
  ) {
    this.altitudeMax = Math.max(0, ...ouvrages.map((o) => length(o.centre) + o.rayon - rayon));
  }

  sdf(p: Vec3): number {
    let s = Infinity;
    for (const o of this.ouvrages) {
      const loin = length(sub(p, o.centre)) - o.rayon;
      // Hors de la boule : une borne sûre suffit.
      if (loin > 2) {
        s = Math.min(s, loin);
        continue;
      }
      for (const g of o.segments) s = Math.min(s, distance(p, g));
    }
    return s;
  }

  /** Vraie distance à la matière si elle est à moins de `portee` (Infinity au-delà). */
  aPortee(p: Vec3, portee: number): number {
    let s = Infinity;
    for (const o of this.ouvrages) {
      if (length(sub(p, o.centre)) - o.rayon > portee) continue;
      for (const g of o.segments) s = Math.min(s, distance(p, g));
    }
    return s < portee ? s : Infinity;
  }
}

export function distance(p: Vec3, g: Segment): number {
  const ab = sub(g.b, g.a);
  const ap = sub(p, g.a);
  const k = Math.min(1, Math.max(0, dot(ap, ab) / Math.max(dot(ab, ab), 1e-9)));
  return length(sub(ap, scale(ab, k))) - (g.ra + (g.rb - g.ra) * k);
}

/** Plan de travail posé sur le sol : x vers `vers` (ou l'est), z à sa droite, h au-dessus du sol. */
export class Chantier {
  private readonly segments: Segment[] = [];
  private readonly n: Vec3;
  private readonly ex: Vec3;
  private readonly ez: Vec3;

  constructor(
    private readonly nom: string,
    centre: Vec3,
    private readonly rayon: number,
    private readonly sol: (d: Vec3) => number,
    vers?: Vec3,
  ) {
    this.n = normalize(centre);
    const ref = vers ?? { x: -this.n.z, y: 0, z: this.n.x };
    this.ex = normalize(sub(ref, scale(this.n, dot(ref, this.n))));
    this.ez = cross(this.n, this.ex);
  }

  /** Point à (x, z) mètres du centre, à `h` au-dessus du sol. */
  pt(x: number, z: number, h: number): Vec3 {
    const d = normalize(add(scale(this.n, this.rayon), add(scale(this.ex, x), scale(this.ez, z))));
    return scale(d, this.rayon + this.sol(d) + h);
  }

  fil(a: Vec3, b: Vec3, ra: number, matiere: Matiere = 'fil', rb = ra): void {
    this.segments.push({ a, b, ra, rb, matiere });
  }

  /** Cordon couché sur le sol, à demi enfoui, du point (x0, z0) au point (x1, z1). */
  cordon(x0: number, z0: number, x1: number, z1: number, r: number, m: Matiere = 'fil'): void {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 3));
    for (let i = 0; i < n; i++) {
      const q = (k: number): Vec3 =>
        this.pt(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n, r * 0.15);
      this.fil(q(i), q(i + 1), r, m);
    }
  }

  /** Cercle d'axe `n`, en `k` segments. */
  cercle(
    c: Vec3,
    n: Vec3,
    rayon: number,
    r: number,
    k: number,
    m: Matiere = 'mat',
    libre: (a: Vec3, b: Vec3) => boolean = () => true,
  ): void {
    const [u, v] = base(n);
    const q = (i: number): Vec3 => {
      const a = (i / k) * 2 * Math.PI;
      return add(c, add(scale(u, rayon * Math.cos(a)), scale(v, rayon * Math.sin(a))));
    };
    for (let i = 0; i < k; i++) if (libre(q(i), q(i + 1))) this.fil(q(i), q(i + 1), r, m);
  }

  /** Tour en hyperboloïde : deux nappes de fils droits qui se croisent et la pincent à mi-hauteur. */
  tour(
    x: number,
    z: number,
    hauteur: number,
    bas: number,
    haut: number,
    fils: number,
    torsion = 2.2,
    libre: (a: Vec3, b: Vec3) => boolean = () => true,
  ): void {
    const pied = this.pt(x, z, -0.4);
    const n = normalize(pied);
    const [u, v] = base(n);
    const q = (a: number, r: number, h: number): Vec3 =>
      add(pied, add(scale(n, h), add(scale(u, r * Math.cos(a)), scale(v, r * Math.sin(a)))));
    for (let i = 0; i < fils; i++) {
      const a = (i / fils) * 2 * Math.PI;
      for (const s of [-1, 1]) {
        const [p0, p1] = [q(a, bas, 0), q(a + s * torsion, haut, hauteur)];
        if (libre(p0, p1)) this.fil(p0, p1, 0.15, 'fil', 0.09);
      }
    }
    // Rayon de la nappe à la hauteur relative k : la corde passe plus près de l'axe que ses bouts.
    const nappe = (k: number): number =>
      Math.sqrt(
        ((1 - k) * bas) ** 2 + (k * haut) ** 2 + 2 * k * (1 - k) * bas * haut * Math.cos(torsion),
      );
    for (const k of [0.3, 0.55, 0.8])
      this.cercle(add(pied, scale(n, hauteur * k)), n, nappe(k), 0.13, fils, 'mat', libre);
    this.cercle(add(pied, scale(n, hauteur)), n, haut, 0.24, fils, 'mat', libre);
    const [l0, l1] = [0, 0.9].map((h) => add(pied, scale(n, hauteur * 0.55 + h))) as [Vec3, Vec3];
    if (libre(l0, l1)) this.fil(l0, l1, 0.4, 'lueur');
  }

  finir(): Ouvrage {
    const pts = this.segments.flatMap((s) => [s.a, s.b]);
    const centre = scale(
      pts.reduce((s, p) => add(s, p), { x: 0, y: 0, z: 0 }),
      1 / pts.length,
    );
    const rayon = Math.max(
      ...this.segments.flatMap((s) => [
        length(sub(s.a, centre)) + s.ra,
        length(sub(s.b, centre)) + s.rb,
      ]),
    );
    return { nom: this.nom, centre, rayon, segments: this.segments };
  }
}

function base(n: Vec3): [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, n));
  return [u, cross(n, u)];
}
