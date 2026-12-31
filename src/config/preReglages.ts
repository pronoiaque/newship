import { type NiveauPreReglage, PREREGLAGES } from './valeurs';

/** Préréglages graphiques (EVO-06 §6) : Bas, Moyen, Haut, Ultra. */
export const NIVEAUX: readonly NiveauPreReglage[] = ['bas', 'moyen', 'haut', 'ultra'];
export const NOMS_NIVEAUX: Record<NiveauPreReglage, string> = {
  bas: 'Bas',
  moyen: 'Moyen (mobile)',
  haut: 'Haut (GTX 960)',
  ultra: 'Ultra',
};

const CLE = 'newship.preReglage.v1';
const CLE_RESOLUTION = 'newship.resolution.v1';

export const estNiveau = (v: unknown): v is NiveauPreReglage =>
  typeof v === 'string' && (NIVEAUX as readonly string[]).includes(v);

/** Détection initiale : écran tactile → Moyen (S25 Ultra) ; sinon Haut (GTX 960). */
export function niveauDetecte(tactile: boolean): NiveauPreReglage {
  return tactile ? 'moyen' : 'haut';
}

interface StockageMinimal {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

/**
 * Préréglage courant : ?preset=… (forcé, non sauvegardé) > choix sauvegardé > détection.
 * Les modules de rendu s'abonnent pour se reconfigurer quand le joueur change de niveau.
 */
export class PreReglages {
  private niveauCourant: NiveauPreReglage;
  private readonly abonnes: ((n: NiveauPreReglage) => void)[] = [];
  private fixe: boolean;
  private readonly abonnesResolution: (() => void)[] = [];

  constructor(
    private readonly stockage: StockageMinimal | null,
    tactile: boolean,
    force?: string | null,
  ) {
    const sauve = stockage?.getItem(CLE);
    this.niveauCourant = estNiveau(force)
      ? force
      : estNiveau(sauve)
        ? sauve
        : niveauDetecte(tactile);
    this.fixe = stockage?.getItem(CLE_RESOLUTION) !== 'auto';
  }

  get niveau(): NiveauPreReglage {
    return this.niveauCourant;
  }

  get valeurs(): (typeof PREREGLAGES)[NiveauPreReglage] {
    return PREREGLAGES[this.niveauCourant];
  }

  definir(n: NiveauPreReglage): void {
    if (n === this.niveauCourant) return;
    this.niveauCourant = n;
    try {
      this.stockage?.setItem(CLE, n);
    } catch {
      // stockage indisponible (navigation privée) : le choix vaut pour la session
    }
    for (const f of this.abonnes) f(n);
  }

  /** Résolution verrouillée à l'échelle 1 (par défaut), ou adaptée à la fluidité. */
  get resolutionFixe(): boolean {
    return this.fixe;
  }

  fixerResolution(oui: boolean): void {
    if (oui === this.fixe) return;
    this.fixe = oui;
    try {
      this.stockage?.setItem(CLE_RESOLUTION, oui ? 'fixe' : 'auto');
    } catch {
      // stockage indisponible : le choix vaut pour la session
    }
    for (const f of this.abonnesResolution) f();
  }

  surResolution(f: () => void): void {
    this.abonnesResolution.push(f);
  }

  surChangement(f: (n: NiveauPreReglage) => void): void {
    this.abonnes.push(f);
  }
}
