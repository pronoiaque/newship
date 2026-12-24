/**
 * La surface de la rivière, d'une rive à l'autre. Dans un virage en pente, la rive intérieure est
 * plus près de l'aval, donc plus basse : l'eau y penche, comme dans un vrai rapide. Sans cela elle
 * dépasserait la berge et flotterait.
 */
import { VILLAGE } from '../../config/valeurs';
import type { Vec3 } from '../../physics/vec3';
import type { Village } from './village';

const PAS = 0.5;
/** Garde sous la berge (m). */
const GARDE = 0.08;

export class SurfaceEau {
  /** Baisse de l'eau au pied de chaque berge, tous les PAS mètres : côté négatif, côté positif. */
  private readonly rives: readonly [number[], number[]];
  /** Écart à l'axe où l'eau touche la berge (m). */
  readonly bord = VILLAGE.litDemiLargeur_m + 1.5;

  constructor(
    private readonly village: Village,
    sol: (d: Vec3) => number,
  ) {
    const c = village.combe;
    const n = Math.ceil(c.longueurRiviere / PAS) + 1;
    const rive = (cote: -1 | 1): number[] => {
      const brut = Array.from({ length: n }, (_, i) => {
        const u = Math.min(c.longueurRiviere, i * PAS);
        let manque = 0;
        for (let s = this.bord - 0.6; s <= this.bord + 0.01; s += 0.2) {
          const [x, z] = this.point(u, s * cote);
          if (this.deborde(x, z, s)) continue;
          manque = Math.max(manque, c.niveauEau(u) + GARDE - sol(village.repere.dir(x, z)));
        }
        return manque;
      });
      // Le plus fort des voisins, puis leur moyenne : lisse, et l'eau reste sous la berge.
      const F = 3;
      const autour = (t: number[], i: number): number[] => t.slice(Math.max(0, i - F), i + F + 1);
      const fort = brut.map((_, i) => Math.max(...autour(brut, i)));
      return fort.map((_, i) => {
        const v = autour(fort, i);
        return v.reduce((a, b) => a + b, 0) / v.length;
      });
    };
    this.rives = [rive(-1), rive(1)];
  }

  /** Point du plan, à `s` mètres de l'axe (vers la rive positive). */
  point(u: number, s: number): [number, number] {
    const c = this.village.combe;
    const [x, z] = c.pointRiviere(u);
    const [x2, z2] = c.pointRiviere(Math.min(c.longueurRiviere, u + 0.5));
    const [x0, z0] = c.pointRiviere(Math.max(0, u - 0.5));
    const l = Math.hypot(x2 - x0, z2 - z0) || 1;
    return [x - ((z2 - z0) / l) * s, z + ((x2 - x0) / l) * s];
  }

  /** Dans un virage serré, ce point du ruban appartient déjà au tronçon voisin. */
  deborde(x: number, z: number, s: number): boolean {
    return this.village.combe.surRiviere(x, z).d < Math.abs(s) - 0.35;
  }

  /** Hauteur de l'eau (m au-dessus du rayon nominal). */
  niveau(u: number, s: number): number {
    const axe = this.village.combe.niveauEau(u);
    const r = this.rives[s < 0 ? 0 : 1];
    const k = Math.min(r.length - 1, Math.max(0, u / PAS));
    const a = Math.floor(k);
    const b = Math.min(r.length - 1, a + 1);
    const baisse = r[a]! + (r[b]! - r[a]!) * (k - a);
    const t = Math.min(1, Math.abs(s) / (this.bord - 0.6));
    return axe - baisse * t * t * (3 - 2 * t);
  }
}
