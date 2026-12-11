import { VILLAGE } from '../../config/valeurs';
import { type Vec3, sub } from '../../physics/vec3';
import { type Quat, qConj, qRot } from '../../physics/quat';
import { sdBoite, sdCapsule, sdCylindre, sdSphere } from './sdf';

/**
 * Collisions SDF des prefabs (EVO-06 S2) : chaque primitive `COL_*` d'un prefab posé est compilée
 * dans le repère du corps (position, rotation inverse, dimensions), puis indexée dans une grille
 * de hachage (cellules de 8 m). Une primitive est inscrite dans toutes les cellules que touche sa
 * boîte englobante élargie de la marge M ; une requête ne lit que sa cellule et renvoie
 * min(distance aux primitives inscrites, M). C'est un champ exact sous M et une borne inférieure
 * au-delà : il reste 1-lipschitzien (minimum de champs 1-lipschitziens).
 */
export type FormePrimitive = 'box' | 'cyl' | 'capsule' | 'sphere';

export interface PrimitiveMonde {
  forme: FormePrimitive;
  /** Centre (box, sphere) ou centre de la base (cyl, capsule), repère du corps. */
  p: Vec3;
  /** Rotation du repère de la primitive vers le corps. */
  q: Quat;
  /** box : demi-dimensions ; cyl/capsule : (rayon, hauteur) ; sphere : (rayon). */
  dims: Vec3;
  /** Emplacement d'origine (diagnostic, tests d'interpénétration). */
  source: string;
}

interface Compilee {
  forme: FormePrimitive;
  p: Vec3;
  qi: Quat;
  dims: Vec3;
}

/** Distance signée à une primitive (repère du corps). */
export function sdPrimitive(
  c: { forme: FormePrimitive; p: Vec3; qi: Quat; dims: Vec3 },
  q: Vec3,
): number {
  const l = qRot(c.qi, sub(q, c.p));
  switch (c.forme) {
    case 'box':
      return sdBoite(l, c.dims);
    case 'cyl':
      return sdCylindre({ x: l.x, y: l.y - c.dims.y / 2, z: l.z }, c.dims.x, c.dims.y / 2);
    case 'capsule': {
      const r = c.dims.x;
      const a = { x: 0, y: Math.min(r, c.dims.y / 2), z: 0 };
      const b = { x: 0, y: Math.max(c.dims.y - r, c.dims.y / 2), z: 0 };
      return sdCapsule(l, a, b, r);
    }
    case 'sphere':
      return sdSphere(l, c.dims.x);
  }
}

/** Boîte englobante (repère du corps) d'une primitive. */
export function englobante(c: PrimitiveMonde): { min: Vec3; max: Vec3 } {
  const coins: Vec3[] = [];
  const d = c.dims;
  const [lo, hi]: [Vec3, Vec3] =
    c.forme === 'box'
      ? [{ x: -d.x, y: -d.y, z: -d.z }, d]
      : c.forme === 'sphere'
        ? [
            { x: -d.x, y: -d.x, z: -d.x },
            { x: d.x, y: d.x, z: d.x },
          ]
        : [
            { x: -d.x, y: 0, z: -d.x },
            { x: d.x, y: d.y, z: d.x },
          ];
  for (const x of [lo.x, hi.x])
    for (const y of [lo.y, hi.y])
      for (const z of [lo.z, hi.z]) {
        const r = qRot(c.q, { x, y, z });
        coins.push({ x: r.x + c.p.x, y: r.y + c.p.y, z: r.z + c.p.z });
      }
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const k of coins) {
    min.x = Math.min(min.x, k.x);
    min.y = Math.min(min.y, k.y);
    min.z = Math.min(min.z, k.z);
    max.x = Math.max(max.x, k.x);
    max.y = Math.max(max.y, k.y);
    max.z = Math.max(max.z, k.z);
  }
  return { min, max };
}

export class Composite {
  private readonly grille = new Map<number, Compilee[]>();
  readonly primitives: readonly PrimitiveMonde[];
  readonly cellule: number;
  readonly marge: number;
  /** Rayon (depuis le centre du corps) qui englobe toutes les primitives. */
  readonly rayonMax: number;
  /** Sphère englobant toutes les cellules occupées : hors d'elle, le champ croît avec la distance. */
  private readonly centre: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly rayonBord: number = 0;

  constructor(
    prims: PrimitiveMonde[],
    cellule: number = VILLAGE.celluleComposite_m,
    marge: number = VILLAGE.margeComposite_m,
  ) {
    this.primitives = prims;
    this.cellule = cellule;
    this.marge = marge;
    let rmax = 0;
    const bmin = { x: Infinity, y: Infinity, z: Infinity };
    const bmax = { x: -Infinity, y: -Infinity, z: -Infinity };
    for (const p of prims) {
      const c: Compilee = { forme: p.forme, p: p.p, qi: qConj(p.q), dims: p.dims };
      const { min, max } = englobante(p);
      rmax = Math.max(rmax, Math.hypot(max.x, max.y, max.z), Math.hypot(min.x, min.y, min.z));
      bmin.x = Math.min(bmin.x, min.x);
      bmin.y = Math.min(bmin.y, min.y);
      bmin.z = Math.min(bmin.z, min.z);
      bmax.x = Math.max(bmax.x, max.x);
      bmax.y = Math.max(bmax.y, max.y);
      bmax.z = Math.max(bmax.z, max.z);
      const i0 = Math.floor((min.x - marge) / cellule);
      const i1 = Math.floor((max.x + marge) / cellule);
      const j0 = Math.floor((min.y - marge) / cellule);
      const j1 = Math.floor((max.y + marge) / cellule);
      const k0 = Math.floor((min.z - marge) / cellule);
      const k1 = Math.floor((max.z + marge) / cellule);
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++)
          for (let k = k0; k <= k1; k++) {
            const cle = Composite.cle(i, j, k);
            let l = this.grille.get(cle);
            if (!l) this.grille.set(cle, (l = []));
            l.push(c);
          }
    }
    this.rayonMax = rmax + marge;
    if (prims.length) {
      this.centre = {
        x: (bmin.x + bmax.x) / 2,
        y: (bmin.y + bmax.y) / 2,
        z: (bmin.z + bmax.z) / 2,
      };
      this.rayonBord =
        Math.hypot(bmax.x - bmin.x, bmax.y - bmin.y, bmax.z - bmin.z) / 2 +
        marge +
        cellule * Math.sqrt(3);
    }
  }

  private static cle(i: number, j: number, k: number): number {
    return ((i + 1024) * 2048 + (j + 1024)) * 2048 + (k + 1024);
  }

  /** Nombre de cellules occupées (diagnostic). */
  get cellules(): number {
    return this.grille.size;
  }

  /** Distance signée bornée à la marge (m). */
  sdf(q: Vec3): number {
    const s = this.cellule;
    const l = this.grille.get(
      Composite.cle(Math.floor(q.x / s), Math.floor(q.y / s), Math.floor(q.z / s)),
    );
    let d = this.marge;
    if (!l) {
      const c = this.centre;
      return Math.max(d, Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z) - this.rayonBord);
    }
    for (const c of l) {
      const v = sdPrimitive(c, q);
      if (v < d) d = v;
    }
    return d;
  }

  /** Primitives inscrites dans la cellule d'un point (marchabilité). */
  autour(q: Vec3): readonly Compilee[] {
    const s = this.cellule;
    return (
      this.grille.get(
        Composite.cle(Math.floor(q.x / s), Math.floor(q.y / s), Math.floor(q.z / s)),
      ) ?? []
    );
  }
}
