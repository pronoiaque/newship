import { type Vec3, add, scale } from './vec3';

/** État intégré par Verlet : position, vitesse et accélération du pas précédent. */
export interface EtatVerlet {
  pos: Vec3;
  vel: Vec3;
  acc: Vec3;
}

/**
 * Un pas de **velocity Verlet** (symplectique : l'énergie ne dérive pas sur les longues durées).
 *   x(t+h) = x + v·h + ½·a·h²
 *   a'     = f(x(t+h))
 *   v(t+h) = v + ½·(a + a')·h
 */
export function verletStep(s: EtatVerlet, h: number, accel: (pos: Vec3) => Vec3): void {
  s.pos = add(add(s.pos, scale(s.vel, h)), scale(s.acc, 0.5 * h * h));
  const a1 = accel(s.pos);
  s.vel = add(s.vel, scale(add(s.acc, a1), 0.5 * h));
  s.acc = a1;
}

/**
 * Pas fixe découplé du rendu (accumulateur). Le temps réel est multiplié par GAME_SPEED ;
 * `maxSteps` évite la spirale de la mort si une frame dure très longtemps (onglet en veille).
 */
export class FixedStepper {
  private acc = 0;

  constructor(
    readonly h: number,
    readonly maxSteps: number,
  ) {}

  /** Renvoie le nombre de pas à faire et la fraction restante (pour interpoler le rendu). */
  advance(realDt: number, gameSpeed: number): { steps: number; alpha: number } {
    this.acc += Math.max(0, realDt) * gameSpeed;
    let steps = Math.floor(this.acc / this.h);
    if (steps > this.maxSteps) {
      steps = this.maxSteps;
      this.acc = 0; // on lâche le retard plutôt que de geler l'image
    } else {
      this.acc -= steps * this.h;
    }
    return { steps, alpha: this.acc / this.h };
  }
}
