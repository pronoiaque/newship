/**
 * Les Pas à rebours (re5, Reflux) : les traces du joueur sont déjà là, de ses pieds jusqu'au lieu, et
 * chacune s'efface quand il marche dessus. S'il s'écarte, elles l'attendaient sur l'autre chemin.
 */
import { TRACES } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';

export interface Trace {
  p: Vec3;
  /** Normale du sol et sens de la marche. */
  haut: Vec3;
  cap: Vec3;
  gauche: boolean;
  /** Heures où elle apparaît et disparaît. */
  nee: number;
  fin: number;
}

export class Traces {
  liste: Trace[] = [];
  /** Change à chaque trace posée ou effacée. */
  version = 0;
  private etat: 'loin' | 'posees' | 'suivies' = 'loin';
  private t = -Infinity;

  constructor(
    private readonly lieu: Vec3,
    private readonly R: number,
    private readonly hauteur: (d: Vec3) => number,
  ) {}

  /** re5, au sol. */
  get centre(): Vec3 {
    return scale(this.lieu, this.R + this.hauteur(this.lieu));
  }

  /** Le joueur, à pied, a les pieds en `p`. */
  suivre(p: Vec3, t: number): void {
    // Nouvelle boucle.
    if (t < this.t) this.oublier();
    this.t = t;
    const loin = Math.acos(Math.min(1, dot(normalize(p), this.lieu))) * this.R;
    if (loin > TRACES.sortie_m) {
      if (this.etat !== 'loin') this.oublier();
      return;
    }
    if (this.etat === 'suivies') return;
    if (this.etat === 'loin') {
      if (loin > TRACES.entree_m) return;
      this.poser(p, t);
      this.etat = 'posees';
    }
    let pres = Infinity;
    // Sous ses pieds, ou plus loin du lieu que lui : sauté ou contourné, ce pas-là est derrière.
    const reste = (x: Trace): number => Math.acos(Math.min(1, dot(normalize(x.p), this.lieu))) * this.R; // prettier-ignore
    const atteint = this.liste.findLastIndex((x) => x.fin === Infinity && (length(sub(x.p, p)) < TRACES.pied_m || reste(x) > loin)); // prettier-ignore
    for (const [i, x] of this.liste.entries()) {
      if (x.fin < Infinity) continue;
      if (i <= atteint) {
        x.fin = t;
        this.version++;
      } else pres = Math.min(pres, length(sub(x.p, p)));
    }
    if (loin < TRACES.pas_m) {
      this.effacer(t);
      this.etat = 'suivies';
    } else if (pres > TRACES.ecart_m) {
      this.effacer(t);
      this.poser(p, t);
    }
  }

  private oublier(): void {
    this.liste = [];
    this.etat = 'loin';
    this.version++;
  }

  private effacer(t: number): void {
    for (const x of this.liste) x.fin = Math.min(x.fin, t);
    this.version++;
  }

  /** Une ligne de pas, de `p` au lieu, sur le sol. */
  private poser(p: Vec3, t: number): void {
    this.liste = this.liste.filter((x) => t - x.fin < TRACES.fondu_s);
    const a = normalize(p);
    const total = Math.acos(Math.min(1, dot(a, this.lieu))) * this.R;
    const axe = normalize(cross(a, this.lieu));
    const sol = (d: Vec3): Vec3 => scale(d, this.R + this.hauteur(d));
    let k = 0;
    for (let s = TRACES.pas_m * 1.3; s < total; s += TRACES.pas_m) {
      const an = s / this.R;
      const d = add(scale(a, Math.cos(an)), scale(cross(axe, a), Math.sin(an)));
      const gauche = k++ % 2 === 0;
      const q = sol(normalize(add(d, scale(axe, ((gauche ? 1 : -1) * TRACES.cote_m) / this.R))));
      const n = normalize(q);
      const e = 0.15 / this.R;
      const [u, v] = [normalize(cross(axe, n)), axe];
      const du = sub(sol(normalize(add(n, scale(u, e)))), sol(normalize(sub(n, scale(u, e)))));
      const dv = sub(sol(normalize(add(n, scale(v, e)))), sol(normalize(sub(n, scale(v, e)))));
      const haut = normalize(cross(dv, du));
      const droit = dot(haut, n) < 0 ? scale(haut, -1) : haut;
      // Pas de trace sur une marche de terrasse.
      if (dot(droit, n) < 0.8) continue;
      const cap = normalize(sub(du, scale(droit, dot(du, droit))));
      this.liste.push({ p: q, haut: droit, cap, gauche, nee: t, fin: Infinity });
    }
    this.version++;
  }
}
