/**
 * L'état d'une porte (EVO-17) est une fonction du temps : ce que les habitants en font à heure fixe,
 * et ce que le joueur en a fait pendant cette boucle. Le dernier ordre donné l'emporte.
 *
 * Une porte ne coince personne : en mouvement on passe au travers, et elle se rouvre si l'on est dans
 * son passage (`garder`). Fermée ou rabattue contre le mur, elle est aussi dure que lui.
 */
import { type Vec3, sub } from '../../physics/vec3';
import { type PorteCompilee, bouger } from './compiler';
import { sdPrim } from './prims';
import type { OrdrePorte } from './types';

const DUREE_S = 0.7;
/** Part de la course sous laquelle une porte est tenue pour fermée (ou pour ouverte, à l'autre bout). */
const REPOS = 0.001;

export class Porte {
  /** Ordres donnés pendant la boucle, dans l'ordre du temps. */
  private ordres: OrdrePorte[] = [];
  private memo = { t: NaN, n: -1, k: 0 };
  /** Heures des habitants : l'EVO-18 peut les poser ici. */
  horaires: readonly OrdrePorte[];
  readonly duree: number;

  constructor(readonly c: PorteCompilee) {
    this.horaires = c.def.horaires ?? [];
    this.duree = c.def.duree_s ?? DUREE_S;
  }

  get nom(): string {
    return this.c.nom;
  }

  /** Personne n'y a touché depuis le réveil. */
  get intacte(): boolean {
    return !this.ordres.length;
  }

  /** Tous les ordres jusqu'à `t`, du plus ancien au plus récent. */
  private jusqua(t: number): OrdrePorte[] {
    // À la même heure, le joueur passe après l'habitant : il a le dernier mot.
    return [...this.horaires, ...this.ordres].filter((o) => o.t <= t).sort((a, b) => a.t - b.t);
  }

  /** Part de la course à l'instant `t` : 0 fermée, 1 ouverte. */
  ouverture(t: number): number {
    const m = this.memo;
    if (m.t === t && m.n === this.ordres.length) return m.k;
    let k = this.c.def.ouverte ? 1 : 0;
    const l = this.jusqua(t);
    l.forEach((o, i) => {
      const course = ((l[i + 1]?.t ?? t) - o.t) / this.duree;
      k = o.ouvrir ? Math.min(1, k + course) : Math.max(0, k - course);
    });
    this.memo = { t, n: this.ordres.length, k };
    return k;
  }

  /** Ce que la porte fait, ou vient de faire : vrai si on l'a ouverte. */
  veutOuvrir(t: number): boolean {
    return this.jusqua(t).at(-1)?.ouvrir ?? !!this.c.def.ouverte;
  }

  ordonner(t: number, ouvrir: boolean): void {
    this.ordres.push({ t, ouvrir });
  }

  /** La main sur la poignée : ouvre, ou ferme. */
  manier(t: number): void {
    this.ordonner(t, !this.veutOuvrir(t));
  }

  /** Quelqu'un est-il dans le passage ? `p` : ses pieds, repère du plan. */
  dansLePassage(p: Vec3, rayon: number, hauteur: number): boolean {
    const d = sub(p, this.c.c);
    return (
      Math.abs(d.x * this.c.u.x + d.z * this.c.u.z) < this.c.l / 2 + rayon &&
      Math.abs(d.x * this.c.n.x + d.z * this.c.n.z) < 0.18 + rayon &&
      d.y < this.c.h &&
      d.y > -hauteur
    );
  }

  /** À appeler à chaque pas : une porte qui se referme sur quelqu'un se rouvre. */
  garder(p: Vec3, rayon: number, hauteur: number, t: number): void {
    const k = this.ouverture(t);
    if (k > REPOS && !this.veutOuvrir(t) && this.dansLePassage(p, rayon, hauteur))
      this.ordonner(t, true);
  }

  /** Nouvelle boucle : ce que le joueur a fait est oublié. */
  reinitialiser(): void {
    this.ordres = [];
    this.memo = { t: NaN, n: -1, k: 0 };
  }

  sdf(q: Vec3, t: number): number {
    const k = this.ouverture(t);
    if (k <= REPOS) return sdPrim(this.c.battant, q);
    if (k >= 1 - REPOS && this.c.ouvert)
      return sdPrim(this.c.battant, bouger(this.c.ouvert, 1, q, true));
    return Infinity;
  }
}
