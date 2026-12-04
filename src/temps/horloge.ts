/**
 * Horloge unique de la boucle (EVO-04 §3.1) : t ∈ [0, durée[, en secondes de jeu.
 * Tout ce qui est daté (rails, champs, formes, événements) lit cette horloge et rien d'autre.
 */
export class Horloge {
  t = 0;
  /** Nombre de boucles achevées (supernova ou mort) depuis le début de la partie. */
  boucle = 0;
  /** Le journal ne s'écoule que quand le joueur le lit hors de son vaisseau posé. */
  gele = false;

  constructor(
    readonly duree: number,
    readonly avertissement: number,
  ) {}

  /** Avance de dt ; renvoie vrai si la supernova est atteinte (la boucle doit être relancée). */
  avancer(dt: number): boolean {
    if (this.gele) return false;
    this.t += dt;
    return this.t >= this.duree;
  }

  reinitialiser(): void {
    this.t = 0;
    this.boucle++;
  }

  /** Heure « de l'horloge du monde » : 22 minutes = de 0:00 à 22:00, affichée hh:mm. */
  heure(): string {
    const m = Math.floor(this.t / 60);
    const s = Math.floor(this.t % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  restant(): number {
    return Math.max(0, this.duree - this.t);
  }

  enAvertissement(): boolean {
    return this.t >= this.avertissement;
  }
}
