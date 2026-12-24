import type { Vec3 } from '../physics/vec3';

/** Données échangées entre le verrouillage, le pilote et ce qui les montre (verrière, ardoise). */

export type EtatPilote =
  | 'MANUAL'
  | 'CLEAR_TERRAIN'
  | 'ALIGN'
  | 'MATCH_VELOCITY'
  | 'APPROACH'
  | 'COAST'
  | 'BRAKE'
  | 'SETTLE'
  | 'AVOID_LINE_OF_SIGHT'
  | 'ABORT';

export type Ordre = 'APPROACH' | 'MATCH_VEL';

/** `souple` : proposé sous le regard. `ferme` : accroché. `fantome` : accroché mais caché. */
export type Prise = 'aucune' | 'souple' | 'ferme' | 'fantome';

export interface TargetSelectionState {
  cible: string | null;
  prise: Prise;
  /** Astre qui cache la cible accrochée. */
  cachee_par: string | null;
}

export interface AutopilotTelemetry {
  etat: EtatPilote;
  ordre: Ordre | null;
  cible: string | null;
  /** Distance au point d'arrêt (m), vitesse de rapprochement et dérive (m/s). */
  reste_m: number;
  rapprochement_ms: number;
  derive_ms: number;
  /** Vitesse que l'enveloppe autorise ici (m/s). */
  enveloppe_ms: number;
  obstacle: string | null;
  /** Le freinage normal ne suffit plus : pleine poussée. */
  urgence: boolean;
  /** Pourquoi le pilote a rendu la main, une seule fois. */
  rendu: string | null;
}

/** Mouvement relatif, repère du monde (axes fixes, origine mobile). */
export interface Relatif {
  /** Du vaisseau vers la cible : r = p_t − p_s, sa longueur et sa direction. */
  r: Vec3;
  d: number;
  u: Vec3;
  /** v_rel = v_t − v_s. Rapprochement = −v_rel · u. */
  vRel: Vec3;
  rapprochement: number;
  /** Dérive : part de v_rel perpendiculaire à u. */
  derive: Vec3;
}

export const MOTS_ETAT: Record<EtatPilote, string> = {
  MANUAL: '',
  CLEAR_TERRAIN: 'dégage',
  ALIGN: 's’oriente',
  MATCH_VELOCITY: 'cale sa vitesse',
  APPROACH: 'rejoint',
  COAST: 'file',
  BRAKE: 'freine',
  SETTLE: 'tient sa place',
  AVOID_LINE_OF_SIGHT: 'contourne',
  ABORT: '',
};
