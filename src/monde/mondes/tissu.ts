/**
 * Le tissu du Métier (EVO-14) : un fil par astre, tiré de `Rails`, un point toutes les trois secondes,
 * et le fil vert du joueur, un point par seconde. Le temps monte le long de l'axe. Les mêmes brins
 * servent au dessin (`src/rendu/graine.ts`) et au contact.
 */
import { GRAINE } from '../../config/valeurs';
import { type Vec3, add, length, scale, sub, v3 } from '../../physics/vec3';
import type { Evenements } from '../evenements';
import type { Rails } from '../rails';
import { sdCapsule } from '../forme/sdf';
import { hauteurPeigne, projeterSurMetier } from './graine';

export interface Brin {
  a: Vec3;
  b: Vec3;
  /** Heure où il est tissé. */
  t: number;
  /** Astre, ou « trame » : le fil tendu de Dévidoir à Rouet. */
  id: string;
}

const { fil_m: FIL, pas_s: PAS, rayon_m: R, demi_m: H } = GRAINE.metier;
/** Mailles de la grille de recherche (m) : au-delà d'une demi-maille, une borne suffit. */
const MAILLE = 1;
const cle = (x: number, y: number, z: number): number =>
  (Math.floor(x / MAILLE) + 64) * 16384 +
  (Math.floor(y / MAILLE) + 64) * 128 +
  Math.floor(z / MAILLE) +
  64;

/** Taille de la perle d'un astre sur le peigne (m). */
export const rayonPerle = (rails: Rails, id: string, t: number): number =>
  id === 'veilleuse'
    ? 0.35 * Math.sqrt(rails.rayon(id, t) / rails.R0)
    : 0.12 + (0.22 * rails.def(id).rayon) / 600;

export class Tissu {
  /** Tous les brins de la boucle, dans l'ordre où ils sont tissés. */
  readonly brins: Brin[] = [];
  /** Le fil du joueur : une place par seconde. */
  readonly trace: { t: number; p: Vec3 }[] = [];
  private readonly grille = new Map<number, Brin[]>();
  private readonly fils = new Map<number, Brin[]>();
  private memo: { t: number; perles: { p: Vec3; r: number; id: string }[] } = {
    t: NaN,
    perles: [],
  };

  constructor(
    private readonly rails: Rails,
    private readonly ev: Evenements,
  ) {
    const n = Math.floor(rails.duree / PAS);
    for (let i = 1; i <= n; i++) {
      const [t0, t1] = [(i - 1) * PAS, i * PAS];
      for (const id of rails.ids) {
        if (!rails.visible(id, t1)) continue;
        this.brins.push({ a: this.place(id, t0), b: this.place(id, t1), t: t1, id });
      }
      if (i % 4 === 0) {
        const [d, r] = [this.place('devidoir', t1), this.place('rouet', t1)];
        const b = add(d, scale(sub(r, d), ev.filDevidoir(t1)));
        this.brins.push({ a: d, b, t: t1, id: 'trame' });
      }
    }
    for (const b of this.brins) this.ranger(this.grille, b);
  }

  /** Couleur du fil d'un astre : la plus claire des siennes ; jamais de vert, c'est celui du joueur. */
  couleur(id: string): string {
    if (id === 'trame') return '#efe4c8';
    const { palette } = this.rails.def(id);
    return (id === 'fanal' ? palette[0] : palette[palette.length - 1]) ?? '#efe4c8';
  }

  /** Place d'un astre dans le tissu, à l'heure `t`. */
  place(id: string, t: number): Vec3 {
    return this.poser(this.rails.position(id, t), t);
  }

  private poser(monde: Vec3, t: number): Vec3 {
    const p = projeterSurMetier(monde);
    return v3(p.x, hauteurPeigne(t, this.rails.duree), p.z);
  }

  private ranger(g: Map<number, Brin[]>, b: Brin): void {
    const m = MAILLE / 2;
    const bornes = (u: number, w: number): number[] => {
      const out: number[] = [];
      const fin = Math.floor((Math.max(u, w) + m) / MAILLE);
      for (let i = Math.floor((Math.min(u, w) - m) / MAILLE); i <= fin; i++) out.push(i * MAILLE);
      return out;
    };
    for (const x of bornes(b.a.x, b.b.x))
      for (const y of bornes(b.a.y, b.b.y))
        for (const z of bornes(b.a.z, b.b.z)) {
          const k = cle(x, y, z);
          const l = g.get(k);
          if (l) l.push(b);
          else g.set(k, [b]);
        }
  }

  /** Une position du joueur, au plus une par seconde. */
  noter(t: number, monde: Vec3): void {
    const avant = this.trace[this.trace.length - 1];
    if (avant && t < avant.t + 1) return;
    const p = this.poser(monde, t);
    this.trace.push({ t, p });
    if (avant) this.ranger(this.fils, { a: avant.p, b: p, t, id: 'joueur' });
  }

  /** Nouvelle boucle : son fil est à refaire. */
  effacer(): void {
    this.trace.length = 0;
    this.fils.clear();
  }

  /** Où en est chaque astre, à l'instant même : les perles du peigne. */
  perles(t: number): readonly { p: Vec3; r: number; id: string }[] {
    if (this.memo.t !== t)
      this.memo = {
        t,
        perles: this.rails.ids
          .filter((id) => this.rails.visible(id, t))
          .map((id) => ({ id, p: this.place(id, t), r: rayonPerle(this.rails, id, t) })),
      };
    return this.memo.perles;
  }

  /** Nombre de brins tissés à l'heure `t` (ils sont rangés par heure). */
  tisses(t: number): number {
    let [a, b] = [0, this.brins.length];
    while (a < b) {
      const m = (a + b) >> 1;
      if (this.brins[m]!.t <= t) a = m + 1;
      else b = m;
    }
    return a;
  }

  /** Distance au tissu déjà fait ; loin des fils, une borne sûre. */
  sdf(p: Vec3, t: number): number {
    const hors = Math.max(Math.hypot(p.x, p.z) - R - 0.6, Math.abs(p.y) - H - 0.6);
    if (hors > 0.5) return hors;
    const k = cle(p.x, p.y, p.z);
    let s = MAILLE / 2 - FIL;
    for (const g of [this.grille, this.fils])
      for (const b of g.get(k) ?? []) if (b.t <= t) s = Math.min(s, sdCapsule(p, b.a, b.b, FIL));
    for (const x of this.perles(t)) s = Math.min(s, length(sub(p, x.p)) - x.r);
    return s;
  }
}
