/**
 * Le Prisonnier du cristal (EVO-08, di8) : un Tisserand couché à 3 m sous la surface, paisible, une main
 * levée vers nous. On le voit par un pan de quartz clair, poli au ras du sol, sur lequel on marche.
 */
import { DIAPASON } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { rapport } from '../chant';
import type { Segment } from './structures';

const P = DIAPASON.prisonnier;
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export class Prisonnier {
  /** Centre du pan, et ses deux axes au sol : `ex` va des pieds à la tête. */
  readonly n: Vec3;
  readonly ex: Vec3;
  readonly ez: Vec3;

  constructor(
    readonly R: number,
    di8: Vec3,
    /** Hauteur du sol poli. */
    readonly h: number,
  ) {
    // À quelques pas de la stèle, du côté où le ventre est le plus franc.
    const figure = DIAPASON.figures[2];
    const u = normalize(cross(di8, { x: 0, y: 1, z: 0 }));
    const w = cross(u, di8);
    let n = di8;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 2 * Math.PI;
      const d = normalize(add(scale(di8, R), add(scale(u, P.pas_m * Math.cos(a)), scale(w, P.pas_m * Math.sin(a))))); // prettier-ignore
      if (n === di8 || rapport(d, figure) > rapport(n, figure)) n = d;
    }
    this.n = n;
    this.ez = normalize(sub(di8, scale(n, dot(di8, n))));
    this.ex = cross(this.ez, n);
  }

  /** Distance au sol (m) au centre du pan. */
  ecart(d: Vec3): number {
    return dot(d, this.n) > 0 ? length(cross(d, this.n)) * this.R : Infinity;
  }

  /** Le sol autour du pan, poli : `h` devient la hauteur du pan. */
  aplanir(d: Vec3, h: number): number {
    const s = this.ecart(d);
    return s < P.pan_m + 7 ? h + (this.h - h) * lisse((P.pan_m + 7 - s) / 6) : h;
  }

  touche(d: Vec3, demiAngle: number): boolean {
    return dot(d, this.n) > Math.cos(Math.min(Math.PI, demiAngle + 6 / this.R));
  }

  /** Écart au trou de la tuile : le pan de quartz le recouvre. */
  percee(p: Vec3): number {
    return this.ecart(normalize(p)) - P.pan_m + 0.7;
  }

  /** Point à (x, z) m du centre, à `y` mètres au-dessus du sol poli. */
  pt(x: number, y: number, z: number): Vec3 {
    const d = normalize(add(scale(this.n, this.R), add(scale(this.ex, x), scale(this.ez, z))));
    return scale(d, this.R + this.h + y);
  }

  /** Bout des doigts de la main levée. */
  get main(): Vec3 {
    return this.pt(0.62, -P.fond_m + 1.95, 0.5);
  }

  /** Le corps : long, mince, couché sur le dos, la tête un peu relevée. */
  corps(): Segment[] {
    const out: Segment[] = [];
    const y0 = -P.fond_m;
    const fil = (
      a: Vec3,
      b: Vec3,
      ra: number,
      rb = ra,
      matiere: Segment['matiere'] = 'craie',
    ): void =>
      // prettier-ignore
      void out.push({ a, b, ra, rb, matiere });
    const q = (x: number, y: number, z: number): Vec3 => this.pt(x, y0 + y, z);
    // Bassin, taille, épaules, cou ; la tête, longue, s'incline vers nous.
    fil(q(-0.12, 0, 0), q(0.2, 0.04, 0), 0.13, 0.09);
    fil(q(0.2, 0.04, 0), q(0.75, 0.12, 0), 0.09, 0.15);
    fil(q(0.72, 0.13, -0.17), q(0.72, 0.13, 0.17), 0.075);
    fil(q(0.75, 0.12, 0), q(1.08, 0.2, 0.02), 0.06, 0.045);
    fil(q(1.08, 0.2, 0.02), q(1.2, 0.26, 0.04), 0.05, 0.125);
    fil(q(1.2, 0.26, 0.04), q(1.38, 0.33, 0.07), 0.125, 0.115);
    fil(q(1.38, 0.33, 0.07), q(1.5, 0.37, 0.09), 0.115, 0.05);
    // Jambes : l'une droite, l'autre à demi repliée.
    fil(q(-0.15, 0, -0.08), q(-0.9, 0.05, -0.17), 0.08, 0.055);
    fil(q(-0.9, 0.05, -0.17), q(-1.62, 0, -0.2), 0.055, 0.035);
    fil(q(-1.62, 0, -0.2), q(-1.72, 0.13, -0.21), 0.035, 0.02);
    fil(q(-0.15, 0, 0.08), q(-0.78, 0.36, 0.25), 0.08, 0.055);
    fil(q(-0.78, 0.36, 0.25), q(-1.3, -0.05, 0.3), 0.055, 0.035);
    fil(q(-1.3, -0.05, 0.3), q(-1.42, 0.06, 0.32), 0.035, 0.02);
    // Un bras le long du corps, l'autre levé, paume ouverte.
    fil(q(0.72, 0.13, -0.17), q(0.2, 0.02, -0.4), 0.055, 0.04);
    fil(q(0.2, 0.02, -0.4), q(-0.32, 0, -0.32), 0.04, 0.025);
    fil(q(0.72, 0.13, 0.17), q(0.66, 0.85, 0.42), 0.055, 0.04);
    fil(q(0.66, 0.85, 0.42), q(0.62, 1.6, 0.46), 0.04, 0.03);
    for (let i = 0; i < 5; i++) {
      const e = (i - 2) * 0.09;
      fil(q(0.62, 1.6, 0.46), q(0.62 + e, 1.95 - 0.04 * Math.abs(i - 2), 0.5), 0.024, 0.012);
    }
    // Le fil qu'il tenait encore : il monte vers la surface et s'arrête à un pas d'elle.
    let a = this.main;
    for (let i = 1; i <= 7; i++) {
      const b = this.pt(0.62 + 0.1 * Math.sin(i * 0.9), -P.fond_m + 1.95 + (P.fond_m - 2.5) * (i / 7), 0.5 + 0.08 * Math.sin(i * 0.6)); // prettier-ignore
      fil(a, b, 0.012, 0.012, 'lueur');
      a = b;
    }
    return out;
  }

  /** Fêlures fines du pan, du bord vers le milieu : elles disent qu'il y a là du quartz. */
  felures(): Segment[] {
    const out: Segment[] = [];
    for (let k = 0; k < 13; k++) {
      let a = (k / 13) * 2 * Math.PI + 0.3 * Math.sin(k * 4.7);
      let r = P.pan_m - 0.7;
      const n = 2 + (k % 3);
      for (let i = 0; i < n; i++) {
        const [a1, r1] = [a + 0.22 * Math.sin(k * 3.1 + i * 2.3), r - 0.32 - 0.2 * ((k + i) % 2)];
        out.push({
          a: this.pt(r * Math.cos(a), 0.03, r * Math.sin(a)),
          b: this.pt(r1 * Math.cos(a1), 0.03, r1 * Math.sin(a1)),
          ra: 0.016 - 0.003 * i,
          rb: 0.013 - 0.003 * i,
          matiere: 'quartz',
        });
        [a, r] = [a1, r1];
      }
    }
    return out;
  }
}
