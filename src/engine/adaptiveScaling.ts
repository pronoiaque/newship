import { type NiveauPreReglage, PERF, PREREGLAGES } from '../config/valeurs';

export interface ScalingConfig {
  base: number;
  max: number;
  budgetMs: number;
  degradationApres_s: number;
  remonteeApres_s: number;
  remonteeRatio: number;
  pasRemontee: number;
  lissage: number;
  frameIgnoreeMs: number;
}

/**
 * Scaling adaptatif (prompt §4.1) : descente au niveau max si la moyenne de frame dépasse
 * le budget pendant 3 s, remontée prudente (par petits pas) quand on est nettement sous le budget.
 * Logique pure : le moteur applique le niveau renvoyé via setHardwareScalingLevel.
 */
export class AdaptiveScaling {
  level: number;
  /** Moyenne lissée de la durée de frame (ms). */
  moyenneMs: number;
  private auDessus_s = 0;
  private enDessous_s = 0;
  actif = true;

  constructor(readonly cfg: ScalingConfig) {
    this.level = cfg.base;
    this.moyenneMs = cfg.budgetMs;
  }

  /** À appeler à chaque frame avec sa durée réelle ; renvoie le niveau à appliquer. */
  update(frameMs: number): number {
    if (!this.actif || frameMs <= 0 || frameMs > this.cfg.frameIgnoreeMs) return this.level;
    const c = this.cfg;
    this.moyenneMs += (frameMs - this.moyenneMs) * c.lissage;
    const dt = frameMs / 1000;

    if (this.moyenneMs > c.budgetMs) {
      this.auDessus_s += dt;
      this.enDessous_s = 0;
      if (this.auDessus_s >= c.degradationApres_s && this.level < c.max) {
        this.level = c.max;
        this.auDessus_s = 0;
      }
    } else {
      this.auDessus_s = 0;
      if (this.moyenneMs < c.budgetMs * c.remonteeRatio) {
        this.enDessous_s += dt;
        if (this.enDessous_s >= c.remonteeApres_s && this.level > c.base) {
          this.level = Math.max(c.base, this.level - c.pasRemontee);
          this.enDessous_s = 0;
        }
      } else {
        this.enDessous_s = 0;
      }
    }
    return this.level;
  }
}

/**
 * Scaling voulu : `force` (?scale=) d'abord ; sinon l'échelle 1, verrouillée, si le joueur l'a
 * choisie ; sinon celle du préréglage, adaptée à la fluidité. Un banc garde celle du préréglage.
 */
export function scalingVoulu(
  niveau: NiveauPreReglage,
  o: { force?: number | undefined; fixe: boolean; banc: boolean },
): AdaptiveScaling {
  const base = o.force ?? (o.fixe && !o.banc ? 1 : undefined);
  const s = new AdaptiveScaling(scalingConfigPour(niveau, base));
  s.actif = base === undefined && !o.banc;
  return s;
}

/** Configuration du scaling pour un préréglage (EVO-06) ; `base` force un niveau (?scale=). */
export function scalingConfigPour(niveau: NiveauPreReglage, base?: number): ScalingConfig {
  const p = PREREGLAGES[niveau];
  return {
    base: base ?? p.scaling,
    max: Math.max(PERF.scalingMax, base ?? p.scaling),
    budgetMs: p.budgetMs,
    degradationApres_s: PERF.degradationApres_s,
    remonteeApres_s: PERF.remonteeApres_s,
    remonteeRatio: PERF.remonteeRatio,
    pasRemontee: PERF.pasRemontee,
    lissage: PERF.lissage,
    frameIgnoreeMs: PERF.frameIgnoreeMs,
  };
}
