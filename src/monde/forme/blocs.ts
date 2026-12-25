/**
 * Maillage des `Volume` SDF par blocs de 16³ cellules (brique B8).
 * Logique pure sans dépendance Babylon : elle tourne dans le Web Worker (`tuileAtelier.ts`) comme sous
 * Node. Chaque bloc échantillonne une marge d'une cellule sur ses faces afin que deux blocs voisins
 * partagent exactement les mêmes sommets frontaliers, sans trou ni triangle dupliqué.
 *
 * Un corps le demande en posant `forme.blocs` (`BlocsForme`). De près, les blocs ont le pas demandé ;
 * au-delà, un bloc de niveau n couvre 2ⁿ fois plus large avec autant de cellules (`ArbreBlocs`).
 */
import type { Vec3 } from '../../physics/vec3';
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
  /** Cellules par côté d'un bloc. */
  cellules?: number;
  pas_m?: number;
  /** Matière ajoutée partout (m) : un mur plus mince qu'une cellule disparaîtrait. */
  gonfle_m?: number;
  /** Déborde d'une cellule sur le voisin, un peu en retrait : cache la fente entre deux niveaux. */
  jupe?: boolean;
}

/** Ce qu'un corps demande pour être dessiné par blocs. */
export interface BlocsForme {
  /** Cellules par côté : 32 divise par huit le nombre de dessins, pour des blocs plus longs à mailler. */
  cellules?: number;
  /** Côté d'une cellule au plus près (m). Une paroi doit en faire au moins une d'épaisseur. */
  pas_m?: number;
  /** Paroi la plus mince (m) : de loin, elle est épaissie pour ne pas se trouer. */
  epaisseur_m?: number;
  /** Cellules tolérées plus grosses à l'écran, en part du réglage commun : grands volumes sombres. */
  tolerance?: number;
  /** Champ à dessiner, quand une partie du contact est dessinée à part (meubles, pièces mobiles). */
  champ?: (p: Vec3, t: number) => number;
  /** Jour qui entre en un point, de 0 à 1 : alpha des couleurs de sommet, comme dans les grottes. */
  jour?: (p: Vec3) => number;
}

/** Bloc de niveau `niveau` : cellules 2ⁿ fois plus grandes. */
export interface CleNiveau extends CleBloc {
  niveau: number;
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

export function cleBlocId(k: CleBloc | CleNiveau): string {
  return `${'niveau' in k ? `${k.niveau}:` : ''}${k.ix},${k.iy},${k.iz}`;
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
  const centre = centreBloc(k, L);
  const gonfle = cfg.gonfle_m ?? 0;
  const champDessin = forme.blocs?.champ ?? ((p: Vec3, tt: number): number => forme.sdf(p, tt));
  const jour = forme.blocs?.jour;
  const f = (p: Vec3): number => champDessin(p, t) - gonfle;

  // Un champ ne surestime jamais la distance : au-delà de la demi-diagonale, rien ne passe ici.
  const DEMI = Math.sqrt(3) / 2;
  if (Math.abs(f(centre)) > DEMI * (L + 4 * h)) return null;

  // Grille avec marge d'une cellule de chaque côté : N1 = n + 3 nœuds, M = n + 2 cellules. Les nœuds
  // sont numérotés sur la grille entière : deux blocs voisins lisent le champ aux mêmes points, au bit
  // près. Sinon, une paroi posée pile sur la grille aurait un signe d'un côté et l'autre en face.
  const N1 = n + 3;
  const M = n + 2;
  const coord = (origine: number, i: number): number => (origine * n + i - 1) * h;
  const champ = new Float32Array(N1 * N1 * N1);
  let aNegatif = false;
  let aPositif = false;
  // Par paquets de 4³ nœuds : loin de la surface, une seule lecture suffit pour le signe.
  const P = 4;
  const loin = DEMI * (P + 2) * h;
  for (let cz = 0; cz < N1; cz += P)
    for (let cy = 0; cy < N1; cy += P)
      for (let cx = 0; cx < N1; cx += P) {
        const m = (P - 1) / 2;
        const vm = f({ x: coord(k.ix, cx + m), y: coord(k.iy, cy + m), z: coord(k.iz, cz + m) });
        const uni = Math.abs(vm) > loin;
        for (let iz = cz; iz < Math.min(cz + P, N1); iz++)
          for (let iy = cy; iy < Math.min(cy + P, N1); iy++)
            for (let ix = cx; ix < Math.min(cx + P, N1); ix++) {
              const v = uni
                ? vm
                : f({ x: coord(k.ix, ix), y: coord(k.iy, iy), z: coord(k.iz, iz) });
              champ[(iz * N1 + iy) * N1 + ix] = v;
              if (v < 0) aNegatif = true;
              else aPositif = true;
            }
      }
  if (!aNegatif || !aPositif) return null;

  const index = new Int32Array(M * M * M).fill(-1);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];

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
          x: coord(k.ix, ix + sx / m),
          y: coord(k.iy, iy + sy / m),
          z: coord(k.iz, iz + sz / m),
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
        const clair = jour ? jour({ x: p.x + nn.x, y: p.y + nn.y, z: p.z + nn.z }) : 1;
        // Au-delà du bloc, seule la jupe se sert de ces sommets.
        if (ix > n || iy > n || iz > n)
          p = { x: p.x - 0.12 * h * nn.x, y: p.y - 0.12 * h * nn.y, z: p.z - 0.12 * h * nn.z };
        index[(iz * M + iy) * M + ix] = pos.length / 3;
        pos.push(p.x - centre.x, p.y - centre.y, p.z - centre.z);
        nor.push(nn.x, nn.y, nn.z);
        col.push(c[0], c[1], c[2], clair);
      }
    }
  }

  const idxBrut: number[] = [];
  const I = (i: number, j: number, l: number): number => index[(l * M + j) * M + i]!;
  // Émission canonique : seules les arêtes propres au bloc (`1..n`), et la jupe s'il en faut une.
  const fin = cfg.jupe ? n + 1 : n;
  for (let iz = 1; iz <= fin; iz++) {
    for (let iy = 1; iy <= fin; iy++) {
      for (let ix = 1; ix <= fin; ix++) {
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
  // Même sens que les tuiles d'écorce : Babylon écarte l'autre face.
  if (sens) idx.push(a, c, b, a, d, c);
  else idx.push(a, b, c, a, c, d);
}

/** État d'un bloc aux yeux de l'arbre : maillé (même s'il est vide), ou absent. */
export type BlocPret = (id: string) => boolean;

export interface ChoixBlocs {
  /** Blocs à montrer maintenant : ils couvrent tout le corps, sans se chevaucher. */
  montrer: string[];
  /** Blocs montrés, et tous ceux qui les contiennent : à garder en mémoire. */
  utiles: string[];
  /** Blocs à mailler, le plus gênant à l'écran d'abord. */
  demander: CleNiveau[];
}

/**
 * Niveaux de détail d'un volume : huit racines autour de l'origine, chacune coupée en huit tant que
 * ses cellules se voient trop. Un bloc reste affiché tant que les huit qui le remplacent ne sont pas
 * tous prêts : le corps s'affine sans jamais se trouer.
 */
export class ArbreBlocs {
  readonly niveaux: number;
  private readonly n: number;
  private readonly configs: Required<ConfigBlocs>[] = [];
  /** Blocs que le champ dit loin de toute surface à une heure donnée : ni maillés, ni coupés. */
  private readonly deserts = new Map<string, boolean>();
  private version: string | undefined;

  constructor(private readonly forme: Forme) {
    const b = forme.blocs ?? {};
    this.n = b.cellules ?? BLOC_CELLULES;
    const pas = b.pas_m ?? CELLULE_BLOC_DEFAUT_M;
    const epaisseur = b.epaisseur_m ?? pas;
    this.niveaux = Math.max(
      0,
      Math.ceil(Math.log2((forme.rayonEnglobant * 1.02) / (this.n * pas))),
    );
    for (let i = 0; i <= this.niveaux; i++) {
      const pas_m = pas * 2 ** i;
      this.configs.push({
        cellules: this.n,
        pas_m,
        gonfle_m: i ? Math.max(0, (pas_m * 1.05 - epaisseur) / 2) : 0,
        jupe: i > 0,
      });
    }
  }

  /** Réglages de maillage d'un niveau : au-delà du plus fin, parois épaissies et jupe. */
  config(niveau: number): Required<ConfigBlocs> {
    return this.configs[niveau]!;
  }

  mailler(k: CleNiveau, t: number): Maillage | null {
    return maillerBloc(this.forme, k, t, this.config(k.niveau));
  }

  get racines(): CleNiveau[] {
    const out: CleNiveau[] = [];
    for (let c = 0; c < 8; c++) {
      const [a, b, d] = coin(c);
      out.push({ niveau: this.niveaux, ix: a - 1, iy: b - 1, iz: d - 1 });
    }
    return out;
  }

  /** `cam` : caméra dans le repère du corps ; un côté de cellule reste sous `tolerance_px`. */
  choisir(
    cam: Vec3,
    pxParRad: number,
    tolerance_px: number,
    pret: BlocPret,
    t: number,
  ): ChoixBlocs {
    const version = this.forme.version?.(t);
    if (version !== this.version) {
      this.version = version;
      this.deserts.clear();
    }
    const montrer: string[] = [];
    const utiles: string[] = [];
    const voulus: { k: CleNiveau; px: number }[] = [];
    const px = (k: CleNiveau): number => {
      const { pas_m } = this.config(k.niveau);
      const L = this.n * pas_m;
      return (pas_m * pxParRad) / Math.max(0.5, distanceBoitePoint(origineBloc(k, L), L, cam));
    };
    const visiter = (k: CleNiveau): void => {
      const p = px(k);
      utiles.push(cleBlocId(k));
      if (k.niveau > 0 && p > tolerance_px) {
        const enfants = this.enfants(k, t);
        const manquent = enfants.filter((e) => !pret(cleBlocId(e)));
        if (!manquent.length) {
          for (const e of enfants) visiter(e);
          return;
        }
        for (const e of manquent) voulus.push({ k: e, px: p });
      }
      montrer.push(cleBlocId(k));
    };
    for (const r of this.racines) {
      if (this.desert(r, t)) continue;
      if (pret(cleBlocId(r))) visiter(r);
      else voulus.push({ k: r, px: Infinity });
    }
    voulus.sort((a, b) => b.px - a.px);
    return { montrer, utiles, demander: voulus.map((v) => v.k) };
  }

  /** Ceux des huit enfants où une surface peut passer. */
  private enfants(k: CleNiveau, t: number): CleNiveau[] {
    const out: CleNiveau[] = [];
    for (let c = 0; c < 8; c++) {
      const [a, b, d] = coin(c);
      const e = { niveau: k.niveau - 1, ix: 2 * k.ix + a, iy: 2 * k.iy + b, iz: 2 * k.iz + d };
      if (!this.desert(e, t)) out.push(e);
    }
    return out;
  }

  private desert(k: CleNiveau, t: number): boolean {
    const id = cleBlocId(k);
    let d = this.deserts.get(id);
    if (d === undefined) {
      const { pas_m, gonfle_m } = this.config(k.niveau);
      const L = this.n * pas_m;
      const s = Math.abs(
        (this.forme.blocs?.champ ?? this.forme.sdf.bind(this.forme))(centreBloc(k, L), t),
      );
      d = s > (Math.sqrt(3) / 2) * (L + 4 * pas_m) + gonfle_m;
      this.deserts.set(id, d);
    }
    return d;
  }
}
