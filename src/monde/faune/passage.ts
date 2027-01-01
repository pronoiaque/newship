/**
 * Le passage d'une nuée (EVO-19) : quand on marche depuis un moment sans voir de bête, des sansonnets
 * arrivent de derrière l'horizon, passent au-dessus de la tête et s'en vont. Ils naissent et
 * disparaissent toujours hors de vue. C'est le seul rendez-vous qui dépende du joueur.
 */
import { FAUNE } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import type { Forme } from '../forme/formes';
import { Nuee } from './nuee';
import { tourner } from './pose';

const N = FAUNE.nuee;
const P = N.passage;

/** Le sol laisse-t-il voir ce point depuis cet œil ? (le décor posé dessus n'est pas compté) */
export function voit(f: Forme, oeil: Vec3, p: Vec3, t: number): boolean {
  const v = sub(p, oeil);
  const d = length(v);
  const pas = Math.max(3, d / 80);
  for (let x = pas; x < d - 4; x += pas) {
    const q = add(oeil, scale(v, x / d));
    const l = length(q);
    if (l < f.rayon + f.hauteur!(scale(q, 1 / l), t)) return false;
  }
  return true;
}

interface Vol {
  /** Milieu de la nuée (direction), route suivie, altitude (m) et l'instant où c'est vrai. */
  d: Vec3;
  cap: Vec3;
  y: number;
  t: number;
  /** Altitude visée, et le joueur a-t-il été dépassé. */
  vise: number;
  passe: boolean;
  /** L'a-t-on vue de près ? Sinon elle reviendra sans attendre. */
  vue: boolean;
}

/** Ce qu'on sait du joueur, dans le repère de l'astre. */
export interface Promeneur {
  oeil: Vec3;
  /** Devant lui, à plat. */
  cap: Vec3;
  /** À pied et à l'air libre. */
  dehors: boolean;
}

export class Passage {
  readonly nuee: Nuee;
  private vol: Vol | null = null;
  private t = -1;
  private seul = 0;
  private dernier = -Infinity;
  private prochain = 0;

  constructor(
    private readonly f: Forme,
    /** Durée de la boucle sur Reflux, où la nuée passe à reculons ; sinon null. */
    private readonly rebours: number | null = null,
    /** Distance aux constructions. */
    private readonly libre: (p: Vec3) => number = () => Infinity,
  ) {
    this.nuee = new Nuee((cote, long, dessus, heure) => {
      const v = this.vol!;
      const t = rebours === null ? heure : rebours - heure;
      const p = this.point(v.d, v.cap, long + P.vitesse_ms * (t - v.t), cote);
      return scale(p, f.rayon + v.y + dessus);
    }, [], rebours); // prettier-ignore
  }

  get enCours(): boolean {
    return this.vol !== null;
  }

  annuler(): void {
    this.vol = null;
  }

  private point(d: Vec3, cap: Vec3, long: number, cote: number): Vec3 {
    const a = long / this.f.rayon;
    const q = add(scale(d, Math.cos(a)), scale(cap, Math.sin(a)));
    return normalize(add(q, scale(cross(cap, d), cote / this.f.rayon)));
  }

  /** À chaque image. `enVue` : une autre bête se voit-elle déjà ? Demandé une fois par seconde. */
  pas(t: number, j: Promeneur | null, camera: Vec3, enVue: () => boolean): void {
    const dt = t - this.t;
    this.t = t;
    if (dt < 0) {
      this.seul = this.prochain = 0;
      this.dernier = -Infinity;
    }
    // Nouvelle boucle ou saut de l'horloge : rien à raccorder.
    if (dt < 0 || dt > 0.5) return this.annuler();
    if (this.vol) this.avancer(this.vol, dt, j);
    const top = t >= this.prochain;
    if (top) this.prochain = t + 1;
    if (this.vol) {
      if (!top) return;
      const c = scale(this.vol.d, this.f.rayon + this.vol.y);
      if (length(sub(c, camera)) < P.vue_m && voit(this.f, camera, c, t)) this.vol.vue = true;
      if (this.vol.passe && this.cachee(this.vol, camera)) {
        if (this.vol.vue) this.dernier = t;
        this.annuler();
        this.seul = 0;
      }
      return;
    }
    if (!j?.dehors || !top) return;
    this.seul = enVue() ? 0 : this.seul + 1;
    if (this.seul >= P.attente_s && t - this.dernier >= P.repos_s && this.heure(t)) this.partir(j);
  }

  /** Le dernier soir, les sansonnets dorment : pas de passage. Sur Reflux, c'est au réveil. */
  private heure(t: number): boolean {
    return this.rebours === null
      ? t < FAUNE.soir_s - P.marge_s
      : t > this.rebours - FAUNE.soir_s && t < this.rebours - P.marge_s;
  }

  private cachee(v: Vol, oeil: Vec3): boolean {
    const [A, B, H] = N.demi_m;
    const y = this.f.rayon + v.y;
    for (const [long, cote] of [[0, 0], [1.4 * B, 0], [-1.4 * B, 0], [0, A], [0, -A]] as const) {
      const p = scale(this.point(v.d, v.cap, long, cote), y + 2 * H);
      if (voit(this.f, oeil, p, this.t)) return false;
    } // prettier-ignore
    return true;
  }

  /** Ils partent de là où le relief les cache, plutôt devant le joueur. */
  private partir(j: Promeneur): void {
    const haut = normalize(j.oeil);
    const devant = normalize(sub(j.cap, scale(haut, dot(j.cap, haut))));
    for (const a of [0.35, -0.35, 0.9, -0.9, 1.6, -1.6, 2.5, -2.5]) {
      const vers = tourner(devant, haut, a);
      for (let s = P.pres_m; s <= P.loin_m; s += 15) {
        const d = this.point(haut, vers, s, 0);
        // La route du retour : vers le joueur.
        const cap = normalize(sub(scale(d, dot(haut, d)), haut));
        const v: Vol = {
          d,
          cap: scale(cap, -1),
          y: 0,
          t: this.t,
          vise: 0,
          passe: false,
          vue: false,
        };
        v.y = v.vise = this.altitude(v);
        if (!this.cachee(v, j.oeil)) continue;
        this.vol = v;
        return;
      }
    }
    // Trop à découvert (un sommet) : on réessaie dans quelques secondes.
    this.seul -= 5;
  }

  /** De quoi passer au-dessus de tout ce qu'il y a devant, dessous et juste derrière. */
  private altitude(v: Vol): number {
    let y = -Infinity;
    for (let s = -45; s <= 120; s += 15)
      for (const cote of [-22, -11, 0, 11, 22]) {
        const d = this.point(v.d, v.cap, s, cote);
        let h = this.f.hauteur!(d, this.t) + P.haut_m;
        // Un bâtiment, un surplomb : on passe au-dessus.
        const gene = (): boolean => {
          const p = scale(d, this.f.rayon + h);
          return this.libre(p) < 14 || (cote % 22 === 0 && this.f.sdf(p, this.t) < 14);
        };
        for (let k = 0; k < 4 && gene(); k++) h += 10;
        y = Math.max(y, h);
      }
    return y;
  }

  private avancer(v: Vol, dt: number, j: Promeneur | null): void {
    const R = this.f.rayon;
    if (j && !v.passe) {
      const u = normalize(j.oeil);
      const plat = sub(u, scale(v.d, dot(u, v.d)));
      const reste = R * Math.acos(Math.max(-1, Math.min(1, dot(u, v.d))));
      const cote = cross(v.d, v.cap);
      const ecart = Math.atan2(dot(plat, cote), dot(plat, v.cap));
      if (reste < 15 || (Math.abs(ecart) > 1.5 && reste < 120)) v.passe = true;
      else {
        const max = P.vire_rads * dt;
        v.cap = tourner(v.cap, v.d, Math.max(-max, Math.min(max, ecart)));
      }
    } else v.passe = true;
    const a = (P.vitesse_ms * dt) / R;
    const d = normalize(add(scale(v.d, Math.cos(a)), scale(v.cap, Math.sin(a))));
    const cap = sub(scale(v.cap, Math.cos(a)), scale(v.d, Math.sin(a)));
    v.cap = normalize(sub(cap, scale(d, dot(cap, d))));
    v.d = d;
    if (Math.floor(4 * this.t) !== Math.floor(4 * v.t)) v.vise = this.altitude(v);
    const max = P.monte_ms * dt;
    v.y += Math.max(-max, Math.min(max, v.vise - v.y));
    v.t = this.t;
  }
}
