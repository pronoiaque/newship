/** Secousse de la manette en cours, si elle sait vibrer ; `force` de 0 à 1. Un appel par image. */
let prochaine = 0;
export function vibrer(force: number, t_ms = performance.now()): void {
  if (force < 0.05 || t_ms < prochaine) return;
  prochaine = t_ms + 80;
  for (const m of navigator.getGamepads?.() ?? [])
    void m?.vibrationActuator
      ?.playEffect('dual-rumble', {
        duration: 110,
        strongMagnitude: Math.min(1, force) * 0.5,
        weakMagnitude: Math.min(1, force),
      })
      // Une manette qui ne sait pas vibrer n'empêche pas de jouer.
      .catch(() => undefined);
}
