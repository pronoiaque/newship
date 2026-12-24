import { PILOTAGE, VAISSEAU } from '../config/valeurs';
import { rayonSoi } from '../monde/champ';
import type { Monde } from '../monde/monde';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import type { Relatif } from './etats';

/** Distance entre le centre de la cible et le point d'arrêt. */
export function distanceArret(m: Monde, id: string, t: number): number {
  const d = m.rails.def(id);
  const { arret } = PILOTAGE;
  if (d.type === 'etoile') return arret.etoileR * m.rails.rayon(id, t);
  const f = m.formes.get(id);
  const R = f?.rayonEnglobant ?? d.rayon;
  // Un moyeu qui tourne vite (Fuseau) ou qui bascule (la Carène) entraîne tout ce qui entre dans sa
  // zone : on s'arrête devant, à la lisière.
  const w = d.rotation_s ? (2 * Math.PI) / d.rotation_s : 0;
  if (w * w * R > arret.tournantMax_ms2 || d.mecanique.periode_bascule_s)
    return rayonSoi(d.loi === 'aucune' ? R : d.rayon, d.loi !== 'aucune') + arret.structure_m;
  return R + (f?.type === 'ecorce' ? arret.astre_m : arret.structure_m);
}

/**
 * Enveloppe de vitesse : v(s) = (a/k)·(√(1 + 2k²s/a) − 1). Loin, c'est √(2as), le freinage à `a`
 * constant ; près, c'est k·s, qui se pose sans osciller. La décélération qu'elle demande,
 * v·dv/ds, reste partout sous `a`.
 */
export function enveloppe(s: number, a: number, k: number, vMax: number): number {
  if (s < 0) return -Math.min(PILOTAGE.recul_ms, -s * k);
  return Math.min(vMax, (a / k) * (Math.sqrt(1 + (2 * k * k * s) / a) - 1));
}

/** Vitesse de rapprochement permise à la distance `d` du centre d'une cible. */
export const vitessePermise = (m: Monde, cible: string, d: number, t: number): number =>
  Math.max(
    0,
    enveloppe(
      d - distanceArret(m, cible, t),
      PILOTAGE.marge * VAISSEAU.pousseePrincipale,
      PILOTAGE.gainArret,
      PILOTAGE.vitesseMax_ms,
    ),
  );

/** Décélération demandée par l'enveloppe à la vitesse `v`. */
export function freinageEnveloppe(s: number, v: number, a: number, k: number): number {
  return s <= 0 ? 0 : (v * k) / Math.sqrt(1 + (2 * k * k * s) / a);
}

export interface Obstacle {
  id: string;
  /** Du vaisseau vers l'obstacle (monde), là où il sera au moment du passage. */
  c: Vec3;
  /** Rayon à respecter (m). */
  garde: number;
  /** Rayon solide (m). */
  dur: number;
  /** v_obstacle − v_cible. */
  v: Vec3;
}

/** Trouve l'astre qui barre la route et la direction pour en faire le tour. */
export class SafetySupervisor {
  private courant: string | null = null;
  private cote: Vec3 | null = null;
  private depuis = -Infinity;
  private dernier: { t: number; o: Obstacle | null } = { t: -Infinity, o: null };
  private voisin: { t: number; id: string | null } = { t: -Infinity, id: null };

  constructor(private readonly monde: Monde) {}

  reinitialiser(): void {
    this.courant = null;
    this.cote = null;
    this.dernier = { t: -Infinity, o: null };
    this.voisin = { t: -Infinity, id: null };
  }

  /** Relevé cinq fois par seconde ; entre deux, l'obstacle garde sa place par rapport au vaisseau. */
  obstacle(p: Vec3, r: Relatif, cible: string, arret: number, t: number): Obstacle | null {
    const c = PILOTAGE.evitement;
    if (Math.abs(t - this.dernier.t) < c.periode_s) return this.dernier.o;
    const { rails } = this.monde;
    const pt = rails.position(cible, t);
    let choix: Obstacle | null = null;
    let sMin = Infinity;
    for (const id of rails.ids) {
      if (id === cible || !rails.visible(id, t)) continue;
      const dur = this.dur(id, t);
      // Où sera-t-il, vu de la cible, quand on passera à sa hauteur ?
      const la = sub(rails.position(id, t), p);
      const tau = Math.min(
        c.prevision_s,
        Math.max(0, dot(la, r.u)) / Math.max(20, r.rapprochement),
      );
      const rel = sub(rails.position(id, t + tau), rails.position(cible, t + tau));
      const centre = sub(add(rel, pt), p);
      const s = dot(centre, r.u);
      if (s <= 0 || s >= Math.min(r.d, c.portee_m + dur)) continue;
      // Une lune tout près de sa planète : la garde ne doit pas avaler le point d'arrêt.
      const garde = Math.min(
        dur * c.margeR + c.marge_m,
        Math.max(dur + 20, length(rel) - arret * 0.6),
      );
      const ecart = length(sub(centre, scale(r.u, s)));
      if (ecart >= garde * (id === this.courant ? c.hysteresis : 1)) continue;
      if (s < sMin) {
        sMin = s;
        choix = {
          id,
          c: centre,
          garde,
          dur,
          v: sub(rails.vitesse(id, t), rails.vitesse(cible, t)),
        };
      }
    }
    // Une lune qui file entre et sort de la route : on finit le tour commencé.
    const tenu = this.dernier.o;
    if (tenu && choix?.id !== tenu.id && t - this.depuis < c.dureeMin_s) {
      const centre = sub(rails.position(tenu.id, t), p);
      if (dot(centre, r.u) > 0) choix = { ...tenu, c: centre };
    }
    if (choix?.id !== this.courant) {
      this.cote = null;
      this.depuis = t;
    }
    this.courant = choix?.id ?? null;
    this.dernier = { t, o: choix };
    return choix;
  }

  /**
   * Barrière : on ne tombe vers aucun astre plus vite que ce que l'on saurait freiner. Les
   * accélérations voulues perdent leur part dirigée vers lui, et la correction passe devant tout.
   * `vs` : vitesse du vaisseau par rapport à la cible.
   */
  barriere(p: Vec3, vs: Vec3, cible: string, t: number, consignes: readonly Vec3[]): Vec3[] {
    const { rails } = this.monde;
    const c = PILOTAGE.barriere;
    if (Math.abs(t - this.voisin.t) >= PILOTAGE.evitement.periode_s) {
      let id: string | null = null;
      let min = Infinity;
      for (const k of rails.ids) {
        if (k === cible || !rails.visible(k, t)) continue;
        const h = length(sub(rails.position(k, t), p)) - this.dur(k, t);
        if (h < min) {
          min = h;
          id = k;
        }
      }
      this.voisin = { t, id };
    }
    const id = this.voisin.id;
    if (!id) return [...consignes];
    const r = sub(p, rails.position(id, t));
    const d = length(r);
    const n = scale(r, 1 / Math.max(d, 1e-6));
    const h = Math.max(0, d - this.dur(id, t) - c.marge_m);
    const v = sub(add(vs, rails.vitesse(cible, t)), rails.vitesse(id, t));
    const plancher = -PILOTAGE.gainVitesse * (dot(v, n) + Math.sqrt(2 * c.freinage_ms2 * h));
    const an = consignes.reduce((x, a) => x + dot(a, n), 0);
    if (an >= plancher) return [...consignes];
    return [scale(n, plancher), ...consignes.map((a) => sub(a, scale(n, dot(a, n))))];
  }

  /** Rayon solide, relief compris. L'étoile gonfle : son rayon du moment, pas celui de la fin. */
  private dur(id: string, t: number): number {
    const { rails, formes } = this.monde;
    return rails.def(id).type === 'etoile'
      ? rails.rayon(id, t) * PILOTAGE.evitement.etoileR
      : (formes.get(id)?.rayonEnglobant ?? rails.rayon(id, t));
  }

  /**
   * Direction du contournement : hors de la garde, la tangente au cercle de garde ; dedans, on
   * longe en s'éloignant d'autant plus qu'on est bas. Les deux se rejoignent sur le cercle.
   */
  contourner(o: Obstacle, u: Vec3): { dir: Vec3; vitesse: number } {
    const c = PILOTAGE.evitement;
    const d = length(o.c);
    const n = scale(o.c, -1 / Math.max(d, 1e-6));
    let cote = sub(u, scale(n, dot(u, n)));
    // Pile à l'opposé de la cible : on garde le côté déjà choisi, ou l'on en choisit un.
    if (length(cote) < 0.05) {
      const s = this.cote ?? cross(n, Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0));
      cote = sub(s, scale(n, dot(s, n)));
    }
    cote = normalize(cote);
    this.cote = cote;
    const G = o.garde * c.large;
    // Vitesse où un virage de rayon G tient dans la moitié de la poussée latérale.
    const vG = Math.sqrt(0.5 * VAISSEAU.pousseeLaterale * G);
    if (d > G) {
      const b = Math.asin(G / d);
      return {
        dir: add(scale(n, -Math.cos(b)), scale(cote, Math.sin(b))),
        vitesse: Math.sqrt(vG * vG + 2 * c.freinage_ms2 * (d - G)),
      };
    }
    const s = Math.min(1, ((G - d) / Math.max(20, G - o.dur)) * 1.2);
    return { dir: add(scale(cote, Math.sqrt(1 - s * s)), scale(n, s)), vitesse: vG };
  }
}

/**
 * Estime ce que le modèle ignore (traînée de l'air, repère tournant du corps dominant, marées) en
 * comparant l'accélération mesurée à celle demandée. C'est le terme intégral du régulateur : il ne
 * s'emballe pas, car il lit la poussée réellement appliquée, et il est borné.
 */
export class Perturbation {
  valeur = v3();
  private avant: { v: Vec3; a: Vec3 } | null = null;

  reinitialiser(): void {
    this.valeur = v3();
    this.avant = null;
  }

  /** `v` : vitesse du vaisseau par rapport à la cible. `a` : accélération prévue pour ce pas. */
  mesurer(dt: number, v: Vec3, saut: boolean): void {
    if (this.avant && !saut && dt > 0) {
      const ecart = sub(scale(sub(v, this.avant.v), 1 / dt), this.avant.a);
      const { borne_ms2, constante_s } = PILOTAGE.perturbation;
      // Un choc ou un saut de rail n'est pas une perturbation à compenser.
      if (length(ecart) < 40) {
        const x = add(this.valeur, scale(sub(ecart, this.valeur), 1 - Math.exp(-dt / constante_s)));
        const l = length(x);
        this.valeur = l > borne_ms2 ? scale(x, borne_ms2 / l) : x;
      }
    }
    this.avant = null;
  }

  prevoir(v: Vec3, a: Vec3): void {
    this.avant = { v, a };
  }
}
