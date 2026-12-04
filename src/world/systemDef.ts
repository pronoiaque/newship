import type { Corps } from '../content/schema';
import {
  G_SPECIFIQUE,
  G_SURFACE_PAR_TAILLE,
  MU_ETOILE,
  RAILS,
  RAYON_PAR_TAILLE,
  RAYON_SPECIFIQUE,
  ROTATION_PROPRE_S,
  type Rail,
} from '../config/valeurs';
import type { LoiGravite } from '../physics/gravity';

/** Définition physique et visuelle d'un corps, prête pour les rails, la forme et le rendu. */
export interface BodyDef {
  id: string;
  nom: string;
  type: string;
  arc: string;
  /** Corps dont il dépend (un seul en général ; deux pour la Navette). */
  parents: string[];
  loi: LoiGravite;
  /** Paramètre gravitationnel : mu = g·R (1/r) ou g·R² (1/r²). */
  mu: number;
  rayon: number;
  palette: string[];
  rail: Rail;
  rotation_s: number | null;
  /** Mécanique du lore (horaires datés), telle que dans universe.json. */
  mecanique: Record<string, unknown>;
}

export function muDepuisSurface(loi: LoiGravite, g: number, rayon: number): number {
  if (loi === '1/r2') return g * rayon * rayon;
  if (loi === '1/r') return g * rayon;
  return 0;
}

/** Construit les 30 définitions à partir des corps de universe.json et de VALEURS. */
export function buildBodyDefs(corps: readonly Corps[]): BodyDef[] {
  return corps.map((c) => {
    const rail = RAILS[c.id];
    if (!rail) throw new Error(`Corps sans rail dans VALEURS : ${c.id}`);
    const loi = c.gravite;
    const rayon = RAYON_SPECIFIQUE[c.id] ?? RAYON_PAR_TAILLE[c.taille];
    const g = G_SPECIFIQUE[c.id] ?? G_SURFACE_PAR_TAILLE[c.taille];
    const mu = c.type === 'etoile' ? MU_ETOILE : muDepuisSurface(loi, g, rayon);
    const parents = c.parent === null ? [] : Array.isArray(c.parent) ? c.parent : [c.parent];
    return {
      id: c.id,
      nom: c.nom,
      type: c.type,
      arc: c.arc,
      parents,
      loi,
      mu,
      rayon,
      palette: c.palette,
      rail,
      rotation_s: ROTATION_PROPRE_S[c.id] ?? null,
      mecanique: c.mecanique as Record<string, unknown>,
    };
  });
}
