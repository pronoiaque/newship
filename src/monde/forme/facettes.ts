/**
 * Relief taillé (EVO-08) : des cristaux en pyramides tronquées, à plusieurs échelles. Chaque face est
 * un vrai plan, chaque arête est vive. Le relief est le plus haut des cristaux présents au point.
 */
import { type Vec3, cross, normalize } from '../../physics/vec3';
import { hachage } from './bruit';

export interface EchelleFacettes {
  /** Côté de la maille des germes (m) ; un cristal ne dépasse jamais une maille. */
  maille: number;
  hauteur: number;
  /** Pente des flancs : la plus douce, la plus raide. */
  pente: readonly [number, number];
  /** Part des mailles qui portent un cristal. */
  part: number;
}

interface Cristal {
  germe: Vec3;
  /** Flancs : hauteur = c + g·(p − germe). Le premier plan est le sommet, légèrement penché. */
  plans: { c: number; g: Vec3 }[];
}

const COTES = 5;

export class Facettes {
  private readonly graine: number;
  private readonly cristaux = new Map<number, Cristal | null>();

  constructor(
    graine: string,
    private readonly echelles: readonly EchelleFacettes[],
  ) {
    this.graine = hachage(graine);
  }

  /** Hauteur (m) au point `p` de la sphère. */
  hauteur(p: Vec3): number {
    let h = 0;
    for (let e = 0; e < this.echelles.length; e++) h += this.echelle(p, e);
    return h;
  }

  private echelle(p: Vec3, e: number): number {
    const m = this.echelles[e]!.maille;
    const X = Math.floor(p.x / m);
    const Y = Math.floor(p.y / m);
    const Z = Math.floor(p.z / m);
    let h = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const c = this.cristal(X + i, Y + j, Z + k, e);
          if (!c) continue;
          const qx = p.x - c.germe.x;
          const qy = p.y - c.germe.y;
          const qz = p.z - c.germe.z;
          let bas = Infinity;
          for (const { c: c0, g } of c.plans) {
            const y = c0 + g.x * qx + g.y * qy + g.z * qz;
            if (y < bas) bas = y;
            if (bas <= h) break;
          }
          if (bas > h) h = bas;
        }
    return h;
  }

  private cristal(x: number, y: number, z: number, e: number): Cristal | null {
    const cle = (((x + 512) * 1024 + y + 512) * 1024 + z + 512) * 4 + e;
    const deja = this.cristaux.get(cle);
    if (deja !== undefined) return deja;
    const E = this.echelles[e]!;
    let s = (Math.imul(this.graine ^ Math.imul(x, 73856093), 1) ^ Math.imul(y, 19349663)) >>> 0;
    s = (s ^ Math.imul(z, 83492791) ^ Math.imul(e + 1, 2654435761)) >>> 0;
    const r = (): number => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let out: Cristal | null = null;
    if (r() < E.part) {
      const m = E.maille;
      const germe = { x: (x + r()) * m, y: (y + r()) * m, z: (z + r()) * m };
      const n = normalize(germe);
      const u = normalize(
        cross(Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, n),
      );
      const v = cross(n, u);
      const vers = (a: number, k: number): Vec3 => ({
        x: (u.x * Math.cos(a) + v.x * Math.sin(a)) * k,
        y: (u.y * Math.cos(a) + v.y * Math.sin(a)) * k,
        z: (u.z * Math.cos(a) + v.z * Math.sin(a)) * k,
      });
      const H = E.hauteur * (0.35 + 0.65 * r());
      const plans: Cristal['plans'] = [{ c: H, g: vers(r() * 6.283, 0.04 + 0.14 * r()) }];
      const a0 = r() * 6.283;
      for (let i = 0; i < COTES; i++) {
        const pente = E.pente[0] + (E.pente[1] - E.pente[0]) * r();
        // Le plateau s'arrête à `bord`, et le pied du flanc reste dans la maille (coins compris).
        const bord = Math.min(0.32 * m, 0.72 * m - H / pente) * (0.35 + 0.65 * r());
        plans.push({
          c: H + pente * Math.max(0, bord),
          g: vers(a0 + ((i + 0.35 * (r() - 0.5)) / COTES) * 6.283, -pente),
        });
      }
      out = { germe, plans };
    }
    if (this.cristaux.size > 60000) this.cristaux.clear();
    this.cristaux.set(cle, out);
    return out;
  }
}
