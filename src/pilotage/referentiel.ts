import type { Monde } from '../monde/monde';
import { type Vec3, add, dot, length, scale, sub, v3 } from '../physics/vec3';
import { type EtatMobile, versMonde, vitesseMonde } from '../physique/repere';
import type { Relatif } from './etats';

/** Décompose un écart de position et de vitesse. */
export function relatif(r: Vec3, vRel: Vec3): Relatif {
  const d = length(r);
  const u = d > 1e-6 ? scale(r, 1 / d) : v3(0, 1, 0);
  const vr = dot(vRel, u);
  return { r, d, u, vRel, rapprochement: -vr, derive: sub(vRel, scale(u, vr)) };
}

/**
 * Suit la cible dans un repère d'axes fixes. Le vaisseau est intégré dans le repère du corps
 * dominant : on passe toujours par le monde, donc un changement de corps dominant ne se voit pas.
 */
export class ReferenceFrameTracker {
  constructor(private readonly monde: Monde) {}

  suivre(e: EtatMobile, cible: string, t: number): Relatif {
    const { rails } = this.monde;
    return relatif(
      sub(rails.position(cible, t), versMonde(this.monde, e.corps, e.p, t)),
      sub(rails.vitesse(cible, t), vitesseMonde(this.monde, e, t)),
    );
  }

  /** Gravité du vaisseau vue de la cible : champ au vaisseau moins l'accélération de la cible. */
  graviteRelative(e: EtatMobile, cible: string, t: number, borne: number): Vec3 {
    const m = this.monde;
    let a = m.rails.acceleration(cible, t);
    // Quelques rails sautent (Grésil, Cendre avalée) : une accélération folle n'est pas suivie.
    const l = length(a);
    if (l > borne) a = scale(a, borne / l);
    return add(m.champ.en(versMonde(m, e.corps, e.p, t), t), scale(a, -1));
  }
}
