import { PILOTAGE } from '../config/valeurs';
import type { Monde } from '../monde/monde';
import { type Vec3, dot, length, normalize, scale, sub } from '../physics/vec3';
import type { TargetSelectionState } from './etats';

const borne = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * Choix et accrochage de la cible. Au regard : l'astre dont on vise le mieux le disque, avec une
 * prime à celui qu'on tient déjà. Accrochée, une cible ne se perd plus : cachée, elle devient un
 * fantôme ; détruite, elle est rendue avec un mot.
 */
export class TargetLockController {
  private etat: TargetSelectionState = { cible: null, prise: 'aucune', cachee_par: null };
  private dernier = -Infinity;

  constructor(private readonly monde: Monde) {}

  get lecture(): Readonly<TargetSelectionState> {
    return this.etat;
  }

  get ferme(): boolean {
    return this.etat.prise === 'ferme' || this.etat.prise === 'fantome';
  }

  /** Note d'un astre sous le regard : 1 au centre de son disque, 0 au bord du cône. */
  note(angle: number, rayonApparent: number, distance: number): number {
    const c = PILOTAGE.verrou;
    const portee = c.cone_rad + rayonApparent;
    if (angle > portee) return 0;
    return (
      1 -
      angle / portee +
      c.primeTaille * borne(rayonApparent / 0.1) +
      c.primeProche * (1 - borne(distance / 40000))
    );
  }

  /** Premier astre qui cache `cible` vu de `oeil`, ou null. */
  occulteur(oeil: Vec3, cible: string, t: number): string | null {
    const { rails } = this.monde;
    const r = sub(rails.position(cible, t), oeil);
    const d = length(r);
    const u = scale(r, 1 / Math.max(d, 1e-6));
    for (const id of rails.ids) {
      if (id === cible || !rails.visible(id, t) || rails.def(id).loi === 'aucune') continue;
      const c = sub(rails.position(id, t), oeil);
      const s = dot(c, u);
      if (s <= 0 || s >= d - rails.rayon(cible, t)) continue;
      // Tout le disque est caché, pas seulement le centre.
      const bord = rails.rayon(id, t) - (rails.rayon(cible, t) * s) / d;
      if (length(sub(c, scale(u, s))) < bord) return id;
    }
    return null;
  }

  /** À chaque image. Rend un mot quand la cible accrochée n'existe plus. */
  mettreAJour(oeil: Vec3, avant: Vec3, t: number, maintenant: number): string | null {
    const { rails } = this.monde;
    if (this.ferme) {
      const id = this.etat.cible!;
      if (!rails.visible(id, t)) {
        this.liberer();
        return `${rails.def(id).nom} n’est plus là.`;
      }
      if (maintenant - this.dernier < PILOTAGE.verrou.periode_s) return null;
      this.dernier = maintenant;
      const par = this.occulteur(oeil, id, t);
      this.etat = { cible: id, prise: par ? 'fantome' : 'ferme', cachee_par: par };
      return null;
    }
    if (maintenant - this.dernier < PILOTAGE.verrou.periode_s) return null;
    this.dernier = maintenant;
    let meilleur: string | null = null;
    let top = 0;
    for (const id of rails.ids) {
      if (!rails.visible(id, t)) continue;
      const r = sub(rails.position(id, t), oeil);
      const d = length(r);
      const R = rails.rayon(id, t);
      // On ne vise pas l'astre sur lequel on est.
      if (d < R * 1.2) continue;
      const angle = Math.acos(Math.min(1, Math.max(-1, dot(normalize(r), avant))));
      let n = this.note(angle, Math.asin(Math.min(1, R / d)), d);
      if (n <= 0) continue;
      if (id === this.etat.cible) n += PILOTAGE.verrou.prime;
      if (n > top && !this.occulteur(oeil, id, t)) {
        top = n;
        meilleur = id;
      }
    }
    this.etat = { cible: meilleur, prise: meilleur ? 'souple' : 'aucune', cachee_par: null };
    return null;
  }

  accrocher(id: string | null = this.etat.cible): boolean {
    if (!id) return false;
    this.etat = { cible: id, prise: 'ferme', cachee_par: null };
    this.dernier = -Infinity;
    return true;
  }

  liberer(): void {
    this.etat = { cible: null, prise: 'aucune', cachee_par: null };
    this.dernier = -Infinity;
  }

  /** Cible suivante (ou précédente), de la plus proche à la plus lointaine ; elle est accrochée. */
  cycler(oeil: Vec3, t: number, sens: 1 | -1): string | null {
    const { rails } = this.monde;
    const tri = rails.ids
      .filter((id) => rails.visible(id, t))
      .map((id) => ({ id, d: length(sub(rails.position(id, t), oeil)) - rails.rayon(id, t) }))
      .filter((x) => x.d > 0.2 * rails.rayon(x.id, t))
      .sort((a, b) => a.d - b.d);
    if (!tri.length) return null;
    const i = tri.findIndex((x) => x.id === this.etat.cible);
    const k = i < 0 ? (sens > 0 ? 0 : tri.length - 1) : (i + sens + tri.length) % tri.length;
    this.accrocher(tri[k]!.id);
    return tri[k]!.id;
  }
}
