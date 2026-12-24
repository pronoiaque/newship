/**
 * Maillage des `Volume` SDF par blocs de 16³ cellules (brique B8).
 * Logique pure sans dépendance Babylon, prête à tourner dans un Web Worker ou sous Node.
 * Chaque bloc échantillonne une marge d'une cellule sur ses faces afin que deux blocs voisins
 * partagent exactement les mêmes sommets frontaliers, sans trou ni triangle dupliqué.
 */
import type { Vec3 } from '../../physics/vec3';
import { distance } from '../../physics/vec3';
import type { Forme } from './formes';
import type { Maillage } from './maillage';
import { gradient } from './sdf';

export const BLOC_CELLULES = 16;
export const CELLULE_BLOC_DEFAUT_M = 0.6;

export interface CleBloc {
  ix: number;
  iy: number;
  iz: number;
}

export interface ConfigBlocs {
  cellules?: number;
  pas_m?: number;
}

export interface BlocMaille {
  cle: CleBloc;
  id: string;
  version: string | number;
  maillage: Maillage | null;
  vide: boolean;
}

const ARETES: readonly (readonly [number, number])[] = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];

const coin = (c: number): [number, number, number] => [c & 1, (c >> 1) & 1, (c >> 2) & 1];
const clamp = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));

export function cleBlocId(k: CleBloc): string {
  return `${k.ix},${k.iy},${k.iz}`;
}

export function tailleBloc(cfg: ConfigBlocs = {}): number {
  return (cfg.cellules ?? BLOC_CELLULES) * (cfg.pas_m ?? CELLULE_BLOC_DEFAUT_M);
}

export function origineBloc(k: CleBloc, taille: number): Vec3 {
  return { x: k.ix * taille, y: k.iy * taille, z: k.iz * taille };
}

export function centreBloc(k: CleBloc, taille: number): Vec3 {
  const half = 0.5 * taille;
  return { x: k.ix * taille + half, y: k.iy * taille + half, z: k.iz * taille + half };
}

function distanceBoitePoint(o: Vec3, taille: number, p: Vec3): number {
  const dx = Math.max(o.x - p.x, 0, p.x - (o.x + taille));
  const dy = Math.max(o.y - p.y, 0, p.y - (o.y + taille));
  const dz = Math.max(o.z - p.z, 0, p.z - (o.z + taille));
  return Math.hypot(dx, dy, dz);
}

/**
 * Liste les blocs intersectant la sphère `(foyer, rayon_m)` et la boîte englobante `[-B, B]³`,
 * triés par distance croissante au `foyer`.
 */
export function blocsAutour(
  foyer: Vec3,
  rayon_m: number,
  rayonEnglobant: number,
  taille: number,
): CleBloc[] {
  const B = rayonEnglobant * 1.02;
  const x0 = Math.max(-B, foyer.x - rayon_m);
  const x1 = Math.min(B, foyer.x + rayon_m);
  const y0 = Math.max(-B, foyer.y - rayon_m);
  const y1 = Math.min(B, foyer.y + rayon_m);
  const z0 = Math.max(-B, foyer.z - rayon_m);
  const z1 = Math.min(B, foyer.z + rayon_m);
  if (x0 > x1 || y0 > y1 || z0 > z1) return [];

  const ix0 = Math.floor(x0 / taille);
  const ix1 = Math.floor(x1 / taille);
  const iy0 = Math.floor(y0 / taille);
  const iy1 = Math.floor(y1 / taille);
  const iz0 = Math.floor(z0 / taille);
  const iz1 = Math.floor(z1 / taille);

  const liste: { cle: CleBloc; d: number }[] = [];
  for (let iz = iz0; iz <= iz1; iz++) {
    for (let iy = iy0; iy <= iy1; iy++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const cle = { ix, iy, iz };
        const o = origineBloc(cle, taille);
        if (distanceBoitePoint(o, taille, foyer) > rayon_m) continue;
        liste.push({ cle, d: distance(centreBloc(cle, taille), foyer) });
      }
    }
  }
  liste.sort((a, b) => a.d - b.d);
  return liste.map((e) => e.cle);
}

/**
 * Maille un bloc unique par Surface Nets avec marge d'une cellule pour les coutures inter-blocs.
 * Chaque arête propre au bloc (`i, j, k ∈ [1..n]`) est émise de façon canonique, une seule fois
 * sur toute la grille infinie. Retourne `null` si le bloc est vide.
 */
export function maillerBloc(
  forme: Forme,
  k: CleBloc,
  t: number,
  cfg: ConfigBlocs = {},
): Maillage | null {
  const n = cfg.cellules ?? BLOC_CELLULES;
  const h = cfg.pas_m ?? CELLULE_BLOC_DEFAUT_M;
  const L = n * h;
  const o = origineBloc(k, L);
  const centre = centreBloc(k, L);

  // Saut rapide si le bloc entier est clairement loin de la surface.
  const vCentre = forme.sdf(centre, t);
  const demiDiag = L * Math.SQRT2 * 0.95 + 2 * h;
  if (Math.abs(vCentre) > demiDiag) {
    let memeSigne = true;
    const signeRef = vCentre < 0;
    for (let c = 0; c < 8; c++) {
      const [a, b, cc] = coin(c);
      const vc = forme.sdf({ x: o.x + a * L, y: o.y + b * L, z: o.z + cc * L }, t);
      if (vc < 0 !== signeRef || Math.abs(vc) <= 2 * h) {
        memeSigne = false;
        break;
      }
    }
    if (memeSigne) return null;
  }

  // Grille avec marge d'une cellule de chaque côté : N1 = n + 3 nœuds, M = n + 2 cellules.
  const ox = o.x - h;
  const oy = o.y - h;
  const oz = o.z - h;
  const N1 = n + 3;
  const M = n + 2;
  const champ = new Float32Array(N1 * N1 * N1);
  let aNegatif = false;
  let aPositif = false;
  for (let iz = 0; iz < N1; iz++) {
    const z = oz + iz * h;
    for (let iy = 0; iy < N1; iy++) {
      const y = oy + iy * h;
      const base = (iz * N1 + iy) * N1;
      for (let ix = 0; ix < N1; ix++) {
        const v = forme.sdf({ x: ox + ix * h, y, z }, t);
        champ[base + ix] = v;
        if (v < 0) aNegatif = true;
        else aPositif = true;
      }
    }
  }
  if (!aNegatif || !aPositif) return null;

  const index = new Int32Array(M * M * M).fill(-1);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const f = (p: Vec3) => forme.sdf(p, t);

  for (let iz = 0; iz < M; iz++) {
    for (let iy = 0; iy < M; iy++) {
      for (let ix = 0; ix < M; ix++) {
        const vals: number[] = [];
        let masque = 0;
        for (let c = 0; c < 8; c++) {
          const [a, b, cc] = coin(c);
          const v = champ[((iz + cc) * N1 + (iy + b)) * N1 + (ix + a)]!;
          vals.push(v);
          if (v < 0) masque |= 1 << c;
        }
        if (masque === 0 || masque === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let m = 0;
        for (const [c0, c1] of ARETES) {
          const v0 = vals[c0]!;
          const v1 = vals[c1]!;
          if (v0 < 0 === v1 < 0) continue;
          const tt = v0 / (v0 - v1);
          const [a0, b0, k0] = coin(c0);
          const [a1, b1, k1] = coin(c1);
          sx += a0 + (a1 - a0) * tt;
          sy += b0 + (b1 - b0) * tt;
          sz += k0 + (k1 - k0) * tt;
          m++;
        }
        let p: Vec3 = {
          x: ox + (ix + sx / m) * h,
          y: oy + (iy + sy / m) * h,
          z: oz + (iz + sz / m) * h,
        };
        let nn = gradient(f, p, h * 0.3);
        // Projection douce d'un pas vers la surface exacte (identique entre blocs voisins).
        const d0 = f(p);
        if (Math.abs(d0) > 0.05 * h) {
          const pas = clamp(d0, -0.45 * h, 0.45 * h);
          p = { x: p.x - nn.x * pas, y: p.y - nn.y * pas, z: p.z - nn.z * pas };
          nn = gradient(f, p, h * 0.3);
        }
        const c = forme.couleur(p, nn, t);
        index[(iz * M + iy) * M + ix] = pos.length / 3;
        pos.push(p.x - centre.x, p.y - centre.y, p.z - centre.z);
        nor.push(nn.x, nn.y, nn.z);
        col.push(c[0], c[1], c[2], 1);
      }
    }
  }

  const idxBrut: number[] = [];
  const I = (i: number, j: number, l: number): number => index[(l * M + j) * M + i]!;
  // Émission canonique : seules les arêtes propres au bloc (`1..n`).
  for (let iz = 1; iz <= n; iz++) {
    for (let iy = 1; iy <= n; iy++) {
      for (let ix = 1; ix <= n; ix++) {
        const v0 = champ[(iz * N1 + iy) * N1 + ix]! < 0;
        if (v0 !== champ[(iz * N1 + iy) * N1 + ix + 1]! < 0) {
          quad(
            idxBrut,
            [I(ix, iy - 1, iz - 1), I(ix, iy, iz - 1), I(ix, iy, iz), I(ix, iy - 1, iz)],
            v0,
          );
        }
        if (v0 !== champ[(iz * N1 + iy + 1) * N1 + ix]! < 0) {
          quad(
            idxBrut,
            [I(ix - 1, iy, iz - 1), I(ix - 1, iy, iz), I(ix, iy, iz), I(ix, iy, iz - 1)],
            v0,
          );
        }
        if (v0 !== champ[((iz + 1) * N1 + iy) * N1 + ix]! < 0) {
          quad(
            idxBrut,
            [I(ix - 1, iy - 1, iz), I(ix, iy - 1, iz), I(ix, iy, iz), I(ix - 1, iy, iz)],
            v0,
          );
        }
      }
    }
  }
  if (idxBrut.length === 0) return null;

  // Compactage : ne garder que les sommets effectivement référencés.
  const nbBrut = pos.length / 3;
  const remap = new Int32Array(nbBrut).fill(-1);
  const posOut: number[] = [];
  const norOut: number[] = [];
  const colOut: number[] = [];
  const idxOut = new Uint32Array(idxBrut.length);
  for (let i = 0; i < idxBrut.length; i++) {
    const ancien = idxBrut[i]!;
    let nouveau = remap[ancien]!;
    if (nouveau < 0) {
      nouveau = posOut.length / 3;
      remap[ancien] = nouveau;
      posOut.push(pos[ancien * 3]!, pos[ancien * 3 + 1]!, pos[ancien * 3 + 2]!);
      norOut.push(nor[ancien * 3]!, nor[ancien * 3 + 1]!, nor[ancien * 3 + 2]!);
      colOut.push(
        col[ancien * 4]!,
        col[ancien * 4 + 1]!,
        col[ancien * 4 + 2]!,
        col[ancien * 4 + 3]!,
      );
    }
    idxOut[i] = nouveau;
  }

  return {
    positions: new Float32Array(posOut),
    normales: new Float32Array(norOut),
    couleurs: new Float32Array(colOut),
    indices: idxOut,
    centre,
  };
}

function quad(idx: number[], q: [number, number, number, number], sens: boolean): void {
  if (q[0] < 0 || q[1] < 0 || q[2] < 0 || q[3] < 0) return;
  const [a, b, c, d] = q;
  if (sens) idx.push(a, b, c, a, c, d);
  else idx.push(a, c, b, a, d, c);
}

/** Cache incrémental de blocs, avec budget CPU par frame et invalidation ciblée par zone. */
export class CacheBlocs {
  private readonly cache = new Map<string, BlocMaille>();
  readonly taille: number;

  constructor(readonly cfg: ConfigBlocs = {}) {
    this.taille = tailleBloc(cfg);
  }

  get actifs(): ReadonlyMap<string, BlocMaille> {
    return this.cache;
  }

  invaliderZone(centre: Vec3, rayon_m: number): number {
    let retires = 0;
    for (const [id, bloc] of this.cache) {
      const o = origineBloc(bloc.cle, this.taille);
      if (distanceBoitePoint(o, this.taille, centre) <= rayon_m) {
        this.cache.delete(id);
        retires++;
      }
    }
    return retires;
  }

  invaliderTout(): void {
    this.cache.clear();
  }

  mettreAJour(
    forme: Forme,
    foyer: Vec3,
    rayon_m: number,
    t: number,
    budgetMs = 4,
  ): { ajoutes: BlocMaille[]; retires: string[]; restants: number } {
    const version = forme.version?.(t) ?? 0;
    const retires: string[] = [];
    const maxDist = rayon_m + this.taille;
    for (const [id, bloc] of this.cache) {
      const o = origineBloc(bloc.cle, this.taille);
      if (distanceBoitePoint(o, this.taille, foyer) > maxDist) {
        this.cache.delete(id);
        retires.push(id);
      }
    }

    const voulus = blocsAutour(foyer, rayon_m, forme.rayonEnglobant, this.taille);
    const aFaire: CleBloc[] = [];
    for (const cle of voulus) {
      const existant = this.cache.get(cleBlocId(cle));
      if (!existant || existant.version !== version) aFaire.push(cle);
    }

    const debut = performance.now();
    const ajoutes: BlocMaille[] = [];
    let i = 0;
    while (i < aFaire.length) {
      if (i > 0 && performance.now() - debut >= budgetMs) break;
      const cle = aFaire[i]!;
      const id = cleBlocId(cle);
      const maillage = maillerBloc(forme, cle, t, this.cfg);
      const bloc: BlocMaille = { cle, id, version, maillage, vide: maillage === null };
      this.cache.set(id, bloc);
      ajoutes.push(bloc);
      i++;
    }
    return { ajoutes, retires, restants: aFaire.length - i };
  }
}
