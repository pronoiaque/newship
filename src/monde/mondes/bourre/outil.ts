/**
 * Un outil géant de la Bourre : des groupes de pièces tournées, fixes ou en rotation, qui servent au
 * dessin (`src/rendu/bourre.ts`) et au contact.
 */
import { type Vec3, v3 } from '../../../physics/vec3';
import type { Piece } from '../../mobiles';
import type { Feu } from './quenouille';
import type { Element } from './tournage';

/** Rotation d'un groupe autour d'un axe parallèle à Y ; `fin` : l'instant où elle s'arrête (s). */
export interface Rotation {
  centre: Vec3;
  /** Tours par seconde, dans le sens de `qAxeAngle(+Y)`. */
  hz: number;
  /** Tours déjà faits à t = 0. */
  tours0?: number;
  fin?: number;
}

export interface Groupe {
  nom: string;
  elements: readonly Element[];
  tourne?: Rotation;
  /** Glisse le long de Y (m). */
  leve?: (t: number) => number;
  /** Tourne sur lui-même en plus, sans que le contact change (dessin). */
  rouage?: Rotation;
  /** Tremble tant que la machine marche (dessin). */
  vibre?: boolean;
  /** Dessiné, mais on n'y touche pas (gravures à fleur). */
  decor?: boolean;
  /** Distance propre, quand la pièce change avec l'heure (fil qui part). */
  distance?: (p: Vec3, t: number) => number;
}

/** Angle (rad, sens de `qAxeAngle(+Y)`) d'un groupe à l'instant `t`. */
export function angleGroupe(g: Groupe, t: number): number {
  const r = g.tourne;
  if (!r) return 0;
  return 2 * Math.PI * (((r.tours0 ?? 0) + r.hz * Math.min(t, r.fin ?? Infinity)) % 1);
}

/** Lampe : sa place dans le repère de son groupe (sans groupe, celui du corps). */
export type Lampe = Vec3 & { groupe?: string; force?: number };

/** Le groupe ne bouge jamais. */
export const fixe = (g: Groupe): boolean =>
  !g.tourne && !g.leve && !g.rouage && !g.vibre && !g.distance;

/** Écart sous lequel un point appartient à la pièce (m). */
const CONTACT = 0.06;
/** Au-delà, la distance à la boule suffit (m). */
const LOIN = 3;

interface Suivi {
  g: Groupe;
  piece: Piece | null;
  t: number;
  c: number;
  s: number;
}

export class Outil {
  private readonly suivis: Suivi[];
  /** Rayon de la boule qui contient tout (m). */
  readonly englobant: number;

  constructor(
    readonly id: string,
    readonly groupes: readonly Groupe[],
    readonly ancres: ReadonlyMap<string, Vec3>,
    /** Lampes (repère du corps), pour le dessin. */
    readonly lampes: readonly Lampe[],
    readonly options: {
      /** Rayon de l'enveloppe dans une direction : ce que l'on survole sans rien toucher. */
      survol: (d: Vec3) => number;
      /** Attache du fil venu de la direction `d`. */
      attache?: (d: Vec3) => Vec3;
      /** Dans l'ouvrage, d'où l'on ne peut pas prendre le fil. */
      dedans: (p: Vec3) => boolean;
      /** À l'abri de l'étoile (dessin) ; par défaut, `dedans`. */
      clos?: (p: Vec3) => boolean;
      /** Chemins à garder libres : ni décor ni plante. */
      passage?: (p: Vec3) => boolean;
      /** Quenouille : ses fibres, et le feu qu'on y met. */
      feu?: Feu;
      semis_m?: number;
      /** Heure où la machine s'arrête de trembler (s). */
      arret?: number;
      /** Pesanteur (repère du corps), hors attraction de la Veilleuse. */
      gravite: (p: Vec3, mu: number) => Vec3;
      /** Le sol y tourne : vitesse de la vue autour de +Y (rad/s). */
      vire?: (p: Vec3) => number;
    },
  ) {
    this.englobant = 1 + Math.max(...groupes.flatMap((g) => g.elements.map((e) => Math.hypot(e.centre.x, e.centre.y, e.centre.z) + e.rayon))); // prettier-ignore
    this.suivis = groupes
      .filter((g) => !g.decor)
      .map((g) => ({ g, piece: g.tourne ? pieceDe(g.nom, g.tourne) : null, t: NaN, c: 1, s: 0 }));
  }

  /** Point du corps → repère du groupe à l'instant `t`. */
  private vers(x: Suivi, p: Vec3, t: number): Vec3 {
    const r = x.g.tourne;
    const y = p.y - (x.g.leve?.(t) ?? 0);
    if (!r) return y === p.y ? p : v3(p.x, y, p.z);
    if (x.t !== t) {
      const a = angleGroupe(x.g, t);
      x.t = t;
      x.c = Math.cos(a);
      x.s = Math.sin(a);
    }
    const [dx, dz] = [p.x - r.centre.x, p.z - r.centre.z];
    return v3(r.centre.x + x.c * dx - x.s * dz, y, r.centre.z + x.s * dx + x.c * dz);
  }

  private distance(x: Suivi, p: Vec3, t: number, max: number): number {
    const q = this.vers(x, p, t);
    if (x.g.distance) return x.g.distance(q, t);
    let s = Infinity;
    for (const e of x.g.elements) {
      const c = e.centre;
      const loin = Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z) - e.rayon;
      if (loin >= Math.min(s, max)) continue;
      s = Math.min(s, loin > LOIN ? loin : e.distance(q));
    }
    return s;
  }

  /** Rayon où l'on cherche des places pour le décor (m). */
  get semis(): number {
    return this.options.semis_m ?? this.englobant * 1.2;
  }

  clos(p: Vec3): boolean {
    return (this.options.clos ?? this.options.dedans)(p);
  }

  /** Rien ne pousse ni ne traîne ici : pièces qui bougent, chemins. */
  occupe(p: Vec3): boolean {
    if (this.options.passage?.(p)) return true;
    // Quenouille : seul le manteau change, et `passage` en tient déjà le décor à l'écart.
    if (this.options.feu) return false;
    return this.suivis.some((x) => !fixe(x.g) && this.distance(x, p, 0, 2) < 2);
  }

  /** Point fixe d'un groupe → repère du corps, à l'instant `t`. */
  placeDe(nom: string | undefined, p: Vec3, t: number): Vec3 {
    const g = nom && this.groupes.find((x) => x.nom === nom);
    if (!g || !g.tourne) return p;
    const a = angleGroupe(g, t);
    const c = g.tourne.centre;
    const [dx, dz] = [p.x - c.x, p.z - c.z];
    return v3(
      c.x + Math.cos(a) * dx + Math.sin(a) * dz,
      p.y,
      c.z - Math.sin(a) * dx + Math.cos(a) * dz,
    );
  }

  sdf(p: Vec3, t: number): number {
    let s = Infinity;
    for (const x of this.suivis) s = Math.min(s, this.distance(x, p, t, s));
    return s;
  }

  /** Pièce en rotation que touche `p`, ou null (même contrat que `Mobiles.touche`). */
  touche(p: Vec3, t: number): Piece | null {
    let s = CONTACT;
    let out: Piece | null = null;
    for (const x of this.suivis) {
      const d = this.distance(x, p, t, s);
      if (d < s) {
        s = d;
        out = x.piece;
      }
    }
    return out;
  }

  /** Vrai si `p` est dans la matière du groupe nommé (tests). */
  distanceA(nom: string, p: Vec3, t: number): number {
    const x = this.suivis.find((y) => y.g.nom === nom);
    if (!x) throw new Error(`Groupe inconnu : ${nom}`);
    return this.distance(x, p, t, Infinity);
  }
}

function pieceDe(nom: string, r: Rotation): Piece {
  const q0 = { x: 0, y: 0, z: 0, w: 1 };
  return {
    site: nom,
    matiere: 'sombre',
    demi: v3(1, 1, 1),
    depart: { p: { ...r.centre }, q: q0 },
    trajets: [],
    tourne: { centre: r.centre, axe: v3(0, 1, 0), hz: r.hz, ...(r.fin ? { fin: r.fin } : {}) },
  };
}
