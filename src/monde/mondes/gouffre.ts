/**
 * Gouffre du Pont de prismes (EVO-08) : deux rives aplanies, un vide entre elles. La croûte est trop
 * mince pour le contenir : elle gonfle d'autant vers la cavité.
 */
import { DIAPASON } from '../../config/valeurs';
import { type Vec3, add, dot, normalize, scale, sub, cross } from '../../physics/vec3';
import { type Figure, profondeurVentre } from '../chant';

const G = DIAPASON.gouffre;
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export class Gouffre {
  /** Demi-longueur des rives : au-delà, le sol ne s'ouvre plus pendant le Chant du Pont (m). */
  readonly rive: number;
  private readonly ex: Vec3;
  private readonly ez: Vec3;
  private readonly cosMax: number;

  constructor(
    private readonly R: number,
    private readonly n: Vec3,
    vers: Vec3,
    /** Hauteur des rives. */
    readonly h0: number,
    figure: Figure,
  ) {
    // Le Pont s'oriente là où les deux rives restent dures au plus près.
    const u = normalize(sub(vers, scale(n, dot(vers, n))));
    const v = cross(n, u);
    let mieux = { x: Infinity, ex: u };
    for (let deg = 0; deg < 180; deg += 5) {
      const a = (deg * Math.PI) / 180;
      const ex = add(scale(u, Math.cos(a)), scale(v, Math.sin(a)));
      const dur = (x: number): boolean =>
        [-1, 1].every((s) => {
          const d = normalize(add(n, scale(ex, (s * x) / R)));
          return profondeurVentre(d, figure, R) < -G.marge_m;
        });
      let x = G.large_m / 2 + 6;
      while (x < mieux.x && !dur(x)) x += 1;
      if (x < mieux.x) mieux = { x, ex };
    }
    this.rive = mieux.x;
    this.ex = mieux.ex;
    this.ez = cross(n, this.ex);
    this.cosMax = Math.cos((Math.hypot(this.rive + 9 + G.fondu_m, G.long_m) + 20) / R);
  }

  /** Direction à (x, z) mètres du milieu du Pont ; x court d'une rive à l'autre. */
  dir(x: number, z: number): Vec3 {
    const [a, b] = [x / this.R, z / this.R];
    return normalize({
      x: this.n.x + this.ex.x * a + this.ez.x * b,
      y: this.n.y + this.ex.y * a + this.ez.y * b,
      z: this.n.z + this.ex.z * a + this.ez.z * b,
    });
  }

  private place(d: Vec3): { x: number; z: number } | null {
    const c = dot(d, this.n);
    if (c < this.cosMax) return null;
    return { x: (Math.abs(dot(d, this.ex)) / c) * this.R, z: (Math.abs(dot(d, this.ez)) / c) * this.R }; // prettier-ignore
  }

  /** Relief `h` aplani sur les rives, puis creusé. */
  modeler(d: Vec3, h: number): number {
    const q = this.place(d);
    if (!q) return h;
    const w = lisse((this.rive + 9 + G.fondu_m - q.x) / G.fondu_m) * lisse((8 + G.fondu_m - q.z) / G.fondu_m); // prettier-ignore
    const vide = lisse((G.large_m / 2 - q.x) / G.paroi_m) * lisse((G.long_m - q.z) / 30);
    return h + (this.h0 - h) * w - G.profond_m * vide;
  }

  /** Ce que la face interne descend en plus vers la cavité. */
  renflement(d: Vec3): number {
    const q = this.place(d);
    if (!q) return 0;
    const f = G.renflement_m;
    return (
      G.profond_m *
      lisse((G.large_m / 2 - G.paroi_m + f - q.x) / f) *
      lisse((G.long_m - 30 + f + 10 - q.z) / f)
    );
  }

  /** Parois raides : le champ y est divisé d'autant. */
  facteur(d: Vec3): number {
    const q = this.place(d);
    return q && q.x < G.large_m / 2 + 4 && q.z < G.long_m + 4 ? G.facteur : 1;
  }
}
