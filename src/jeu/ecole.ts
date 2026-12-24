/**
 * Apprentissage : une partie à part, sans boucle ni supernova, où l'on apprend un geste à la fois,
 * du premier regard jusqu'à l'atterrissage sur la Bille, une lune lisse faite pour cela. Logique
 * pure (testée sous Node) ; l'ardoise qui montre la leçon est dans `src/rendu/diegese/ardoise.ts`.
 */
import { ECOLE } from '../config/valeurs';
import type { Corps, Universe } from '../content/schema';
import type { Action } from '../entrees/entrees';
import type { Geste } from '../ui/touches';

export const ID_BILLE = 'bille';

/** L'univers du jeu, plus la Bille en orbite basse autour d'Osier. Le fichier d'origine est intact. */
export function universEcole(u: Universe): Universe {
  const bille = {
    id: ID_BILLE,
    nom: 'La Bille',
    type: 'lune',
    parent: 'osier',
    gravite: '1/r',
    taille: 'petite',
    arc: 'envol',
    mecanique: { nom: 'Lune d’école' },
    palette: ['#d9d2bf', '#f1ead8'],
    nb_lieux: 0,
  } as unknown as Corps;
  return { ...u, corps: [...u.corps, bille] };
}

/** Ce que la leçon regarde, à chaque image. */
export interface Situation {
  /** Durée de l'image (s). */
  dt: number;
  mode: 'combinaison' | 'vaisseau';
  corps: string;
  auSol: boolean;
  aBord: boolean;
  /** Chemin parcouru à pied et angle balayé du regard pendant l'image. */
  marche_m: number;
  regard_rad: number;
  court: boolean;
  /** Actions tout juste demandées. */
  gestes: ReadonlySet<Action>;
  /** Le geste « interagir » a touché quelqu'un ou quelque chose. */
  agi: boolean;
  vol: string;
  altitude_m: number;
  /** Vitesse par rapport à l'astre proche (m/s). */
  vitesse: number;
  freine: boolean;
  /** Angle entre le nez de la Nasse et la Bille (rad). */
  ecartBille_rad: number;
}

export interface Lecon {
  titre: string;
  consigne: string;
  gestes: readonly Geste[];
  /** Vers quoi l'aiguille de l'ardoise pointe. */
  vers?: 'nasse' | 'bille';
  /** Part de la leçon faite pendant cette image ; elle s'ajoute, jusqu'à 1. `null` : on repart de 0. */
  avance(s: Situation): number | null;
}

const a = (s: Situation, g: Action): number => (s.gestes.has(g) ? 1 : 0);
const pied = (s: Situation): boolean => s.mode === 'combinaison';

export const LECONS: readonly Lecon[] = [
  {
    titre: 'Regarder',
    consigne: 'Tourne la tête, lentement. Fais un tour sur toi-même.',
    gestes: ['regarder'],
    avance: (s) => s.regard_rad / (1.6 * Math.PI),
  },
  {
    titre: 'Marcher',
    consigne: 'Fais quelques pas dans l’herbe.',
    gestes: ['deplacer'],
    avance: (s) => s.marche_m / 12,
  },
  {
    titre: 'Courir',
    consigne: 'Garde la touche tenue en avançant.',
    gestes: ['courir'],
    avance: (s) => (s.court ? s.marche_m / 20 : 0),
  },
  {
    titre: 'Sauter',
    consigne: 'Saute trois fois.',
    gestes: ['sauter'],
    avance: (s) => (pied(s) ? a(s, 'sauter') / 3 : 0),
  },
  {
    titre: 'Le jet',
    consigne: 'Saute, puis garde la touche tenue : le jet te porte.',
    gestes: ['sauter'],
    avance: (s) => (!s.auSol && pied(s) && s.altitude_m > 2.5 ? s.dt / 1.2 : 0),
  },
  {
    titre: 'Le bracelet',
    consigne: 'Lève le poignet : air, jet, boussole. La Nasse y est marquée.',
    gestes: ['bracelet'],
    avance: (s) => a(s, 'bracelet'),
  },
  {
    titre: 'Agir',
    consigne: 'Approche-toi d’un Vannier ou d’un carnet, puis agis.',
    gestes: ['interagir'],
    avance: (s) => (s.agi ? 1 : 0),
  },
  {
    titre: 'La Nasse',
    consigne: 'Suis l’aiguille jusqu’à ton vaisseau et monte par la passerelle.',
    gestes: ['deplacer'],
    vers: 'nasse',
    avance: (s) => (s.aBord || s.mode === 'vaisseau' ? 1 : 0),
  },
  {
    titre: 'Le siège',
    consigne: 'Avance jusqu’au siège et assieds-toi.',
    gestes: ['interagir'],
    avance: (s) => (s.mode === 'vaisseau' ? 1 : 0),
  },
  {
    titre: 'Décoller',
    consigne: 'Garde « monter » tenu jusqu’à dépasser les saules.',
    gestes: ['monter'],
    avance: (s) => (s.mode === 'vaisseau' && s.vol !== 'POSE' && s.altitude_m > 40 ? 1 : 0),
  },
  {
    titre: 'Stabiliser',
    consigne: 'Tiens la touche : la Nasse s’arrête toute seule. C’est ton meilleur réflexe.',
    gestes: ['frein'],
    avance: (s) =>
      s.mode !== 'vaisseau' || !s.freine ? 0 : s.vitesse < 3 ? s.dt / ECOLE.arret_s : 0,
  },
  {
    titre: 'Prendre de la hauteur',
    consigne: 'Monte encore, jusqu’à voir Osier devenir rond.',
    gestes: ['monter', 'boost'],
    avance: (s) => (s.mode === 'vaisseau' && s.altitude_m > ECOLE.espace_m ? 1 : 0),
  },
  {
    titre: 'Viser la Bille',
    consigne: 'Suis l’aiguille : place la petite lune crème au milieu de la vitre.',
    gestes: ['piloter'],
    vers: 'bille',
    avance: (s) =>
      s.mode === 'vaisseau' && s.ecartBille_rad < ECOLE.visee_rad ? s.dt / ECOLE.visee_s : null,
  },
  {
    titre: 'Y aller',
    consigne: 'Pousse vers elle sans courir. Trop vite ? Stabilise, puis repars.',
    gestes: ['poussee', 'frein'],
    vers: 'bille',
    avance: (s) => (s.corps === ID_BILLE ? 1 : 0),
  },
  {
    titre: 'Se poser',
    consigne: 'Lâche tout : elle descend seule, en douceur. Stabilise si elle glisse.',
    gestes: ['descendre', 'frein'],
    vers: 'bille',
    avance: (s) => (s.corps === ID_BILLE && s.vol === 'POSE' ? 1 : 0),
  },
  {
    titre: 'Un petit pas',
    consigne: 'Lève-toi, sors, et marche sur ta première lune.',
    gestes: ['interagir'],
    avance: (s) =>
      s.corps === ID_BILLE && pied(s) && !s.aBord && s.auSol ? 0.1 + s.marche_m / 4 : 0,
  },
];

/** Avancement dans les leçons. Une leçon finie laisse un instant pour souffler. */
export class Ecole {
  rang = 0;
  part = 0;
  private pause_s = 0;

  /** Leçon en cours, ou null : tout est appris. */
  get lecon(): Lecon | null {
    return LECONS[this.rang] ?? null;
  }

  get finie(): boolean {
    return this.rang >= LECONS.length;
  }

  /** La leçon vient d'être réussie ; la suivante arrive dans un instant. */
  get reussie(): boolean {
    return this.pause_s > 0;
  }

  /** Vrai à l'image où une leçon se termine. */
  pas(s: Situation): boolean {
    if (this.pause_s > 0) {
      this.pause_s -= s.dt;
      if (this.pause_s <= 0) {
        this.rang++;
        this.part = 0;
      }
      return false;
    }
    const l = this.lecon;
    if (!l) return false;
    const v = l.avance(s);
    this.part = v === null ? 0 : Math.min(1, this.part + v);
    if (this.part < 1) return false;
    this.pause_s = ECOLE.souffle_s;
    return true;
  }

  /** Passe la leçon (bouton du menu), ou revient à la précédente. */
  aller(rang: number): void {
    this.rang = Math.max(0, Math.min(LECONS.length, rang));
    this.part = 0;
    this.pause_s = 0;
  }
}
