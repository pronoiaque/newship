/**
 * Pièces de charpente immobiles (EVO-13) : meubles cloués de la Carène, maisons éclatées de la Dérive.
 * La même liste de boîtes sert au dessin (`src/rendu/boites.ts`) et au contact.
 */
import { type Quat, qConj, qRot } from '../../physics/quat';
import { type Vec3, dot, length, sub, v3 } from '../../physics/vec3';

export type Couleur = readonly [number, number, number];

export interface Boite {
  p: Vec3;
  q: Quat;
  demi: Vec3;
  teinte: Couleur;
  /** Sans contact : fils, brins, étoffes que l'on traverse. */
  legere?: boolean;
  /** Part de lumière propre (0 à 1) : lampes, bords incandescents. */
  lueur?: number;
}

interface Noeud {
  bas: Vec3;
  haut: Vec3;
  enfants: [Noeud, Noeud] | null;
  /** Rangs des boîtes d'une feuille. */
  l: number[];
}

/** Au-delà de cet écart (m), la distance au groupe suffit. */
const LOIN = 4;

// `Math.hypot` coûte dix fois une racine carrée, et le contact passe ici des centaines de fois par pas.
const norme = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);

const ecart = (n: Noeud, p: Vec3): number =>
  norme(
    Math.max(n.bas.x - p.x, 0, p.x - n.haut.x),
    Math.max(n.bas.y - p.y, 0, p.y - n.haut.y),
    Math.max(n.bas.z - p.z, 0, p.z - n.haut.z),
  );

function sdBoite(p: Vec3, b: Vec3): number {
  const [x, y, z] = [Math.abs(p.x) - b.x, Math.abs(p.y) - b.y, Math.abs(p.z) - b.z];
  if (x <= 0 && y <= 0 && z <= 0) return Math.max(x, y, z);
  return norme(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0));
}

export class Boites {
  private readonly solides: { b: Boite; inv: Quat }[];
  private readonly racine: Noeud | null;
  /** Distance à l'origine du point le plus lointain (m). */
  readonly portee: number;

  constructor(readonly liste: readonly Boite[]) {
    this.solides = liste.filter((b) => !b.legere).map((b) => ({ b, inv: qConj(b.q) }));
    this.portee = Math.max(0, ...liste.map((b) => length(b.p) + length(b.demi)));
    const cadres = this.solides.map(({ b }, i) => {
      const [x, y, z] = [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)].map((a) => qRot(b.q, a)) as [Vec3, Vec3, Vec3]; // prettier-ignore
      const e = (a: Vec3): number =>
        Math.abs(dot(x, a)) * b.demi.x + Math.abs(dot(y, a)) * b.demi.y + Math.abs(dot(z, a)) * b.demi.z; // prettier-ignore
      return { i, c: b.p, d: v3(e(v3(1, 0, 0)), e(v3(0, 1, 0)), e(v3(0, 0, 1))) };
    });
    const monter = (l: typeof cadres): Noeud => {
      const borne = (k: 'x' | 'y' | 'z', s: 1 | -1): number =>
        s * Math.max(...l.map((q) => s * q.c[k] + q.d[k]));
      const bas = v3(borne('x', -1), borne('y', -1), borne('z', -1));
      const haut = v3(borne('x', 1), borne('y', 1), borne('z', 1));
      if (l.length <= 4) return { bas, haut, enfants: null, l: l.map((q) => q.i) };
      const d = sub(haut, bas);
      const axe = d.x > d.y && d.x > d.z ? 'x' : d.y > d.z ? 'y' : 'z';
      const tri = [...l].sort((u, w) => u.c[axe] - w.c[axe]);
      const m = l.length >> 1;
      return { bas, haut, enfants: [monter(tri.slice(0, m)), monter(tri.slice(m))], l: [] };
    };
    this.racine = cadres.length ? monter(cadres) : null;
  }

  /** Distance à la boîte la plus proche ; loin d'elles, une borne sûre. */
  sdf(p: Vec3): number {
    let s = Infinity;
    const descendre = (n: Noeud, d: number): void => {
      if (d >= s) return;
      if (d > LOIN) {
        s = d;
        return;
      }
      if (n.enfants) {
        const [a, b] = n.enfants;
        const [da, db] = [ecart(a, p), ecart(b, p)];
        if (da < db) {
          descendre(a, da);
          descendre(b, db);
        } else {
          descendre(b, db);
          descendre(a, da);
        }
        return;
      }
      for (const i of n.l) {
        const { b, inv } = this.solides[i]!;
        s = Math.min(s, sdBoite(qRot(inv, sub(p, b.p)), b.demi));
      }
    };
    if (this.racine) descendre(this.racine, ecart(this.racine, p));
    return s;
  }
}
