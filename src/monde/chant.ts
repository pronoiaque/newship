/**
 * Le Chant de Diapason (EVO-08) : la croûte vibre selon une figure. Dans les ventres elle devient
 * fluide ; sur les lignes de poussière elle reste dure. La même formule tourne dans le shader
 * (`src/rendu/materiaux/diapason.ts`) : toute retouche se fait aux deux endroits.
 */
import { DIAPASON } from '../config/valeurs';
import { type Vec3, dot, length, scale, sub } from '../physics/vec3';

const PHI = (1 + Math.sqrt(5)) / 2;
const L = Math.hypot(1, PHI);
/** Les six axes d'un icosaèdre. */
export const AXES: readonly Vec3[] = [
  { x: 0, y: 1 / L, z: PHI / L },
  { x: 0, y: 1 / L, z: -PHI / L },
  { x: 1 / L, y: PHI / L, z: 0 },
  { x: 1 / L, y: -PHI / L, z: 0 },
  { x: PHI / L, y: 0, z: 1 / L },
  { x: PHI / L, y: 0, z: -1 / L },
];

export interface Figure {
  /** Nombre d'onde : plus il est grand, plus les taches sont petites. */
  k: number;
  /** Au-delà, |f| ouvre la croûte (35 % de la surface). */
  seuil: number;
  /** Hauteur de la note, par rapport à la plus grave. */
  note: number;
}

/** Amplitude signée de la figure dans la direction `d`. */
export function amplitude(d: Vec3, k: number): number {
  let s = 0;
  for (const a of AXES) s += Math.cos(k * dot(d, a));
  return s / 6;
}

/** Amplitude rapportée au seuil : au-dessus de 1, la porte s'ouvre. */
export const rapport = (d: Vec3, f: Figure): number => Math.abs(amplitude(d, f.k)) / f.seuil;

/** Distance (m) au bord du ventre, sur une sphère de rayon `r` : positive dedans. */
export function profondeurVentre(d: Vec3, f: Figure, r: number): number {
  let g = { x: 0, y: 0, z: 0 };
  let s = 0;
  for (const a of AXES) {
    const c = f.k * dot(d, a);
    s += Math.cos(c) / 6;
    const q = (-Math.sin(c) * f.k) / 6;
    g = { x: g.x + a.x * q, y: g.y + a.y * q, z: g.z + a.z * q };
  }
  const pente = length(sub(g, scale(d, dot(g, d))));
  // Au sommet d'un ventre la pente s'annule : on borne, la distance reste sous-estimée.
  return ((Math.abs(s) - f.seuil) * r) / Math.max(pente, f.k * 0.12);
}

export interface EtatChant {
  /** Rang du Chant commencé en dernier. */
  rang: number;
  /** Secondes depuis son début. */
  depuis: number;
  actif: boolean;
  figure: Figure;
  suivante: Figure;
  /** Glissement de la poussière vers la figure suivante, 0 à 1. */
  glisse: number;
  /** Frisson d'avant le Chant, 0 à 1. */
  frisson: number;
}

export class Chant {
  constructor(
    readonly periode: number,
    readonly fenetre: number,
  ) {}

  /** Figure du Chant de rang `n` : trois en boucle, puis la note descend quand l'étoile gonfle. */
  figure(n: number): Figure {
    const F = DIAPASON.figures;
    const t = n * this.periode;
    if (t >= DIAPASON.graveDepuis_s) return F[4];
    if (t >= DIAPASON.basDepuis_s) return F[3];
    return F[(((n % 3) + 3) % 3) as 0 | 1 | 2];
  }

  etat(t: number): EtatChant {
    const rang = Math.floor(t / this.periode);
    const depuis = t - rang * this.periode;
    const u = Math.min(1, Math.max(0, (depuis - this.fenetre) / DIAPASON.glisse_s));
    return {
      rang,
      depuis,
      actif: depuis < this.fenetre,
      figure: this.figure(rang),
      suivante: this.figure(rang + 1),
      glisse: u * u * (3 - 2 * u),
      frisson: Math.max(0, 1 - (this.periode - depuis) / DIAPASON.frisson_s),
    };
  }

  /**
   * Figure qui ouvre la croûte à l'instant `t`, ou null si elle est dure. Le cristal met un instant
   * à s'assouplir : à l'instant 0 de la boucle, où l'on pose tout, le sol est encore dur.
   */
  ouverte(t: number): Figure | null {
    const e = this.etat(t);
    return e.actif && e.depuis > DIAPASON.assouplit_s ? e.figure : null;
  }

  /** Secondes avant que la croûte ne durcisse (0 si elle est dure). */
  reste(t: number): number {
    const e = this.etat(t);
    return e.actif ? this.fenetre - e.depuis : 0;
  }
}
