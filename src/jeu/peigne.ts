/**
 * Lecture à rebours du Peigne (J-3) : sur Reflux, certains nœuds sont tissés à l'envers.
 * Tant que `F-REFLUX-SENS` n'est pas connu, le Peigne ne lit qu'à l'endroit ; une fois ce savoir
 * acquis, le joueur peut basculer le sens de lecture pour déchiffrer l'Archive inversée.
 * Logique pure sans dépendance Babylon.
 */

export const SAVOIR_LECTURE_REBOURS = 'F-REFLUX-SENS';

export const CORPS_TEXTES_INVERSES: ReadonlySet<string> = new Set(['reflux']);

export type SensLecture = 'endroit' | 'rebours';

export interface ResultatLecturePeigne {
  texte: string;
  lisible: boolean;
  sens: SensLecture;
  peutBasculer: boolean;
}

/**
 * Inversion strictement involutive d'un texte Unicode (accents, ponctuation, sauts de ligne) :
 * `inverserTexte(inverserTexte(s)) === s`.
 */
export function inverserTexte(texte: string): string {
  return texte
    .split('\n')
    .reverse()
    .map((ligne) => Array.from(ligne).reverse().join(''))
    .join('\n');
}

export function estNoeudInverse(corps: string): boolean {
  return CORPS_TEXTES_INVERSES.has(corps);
}

export function peutLireARebours(connait: (id: string) => boolean): boolean {
  return connait(SAVOIR_LECTURE_REBOURS);
}

/** Lit un texte avec le Peigne dans le sens demandé (ramène à l'endroit si le savoir manque). */
export function lireAvecPeigne(
  texteClair: string,
  noeudInverse: boolean,
  sens: SensLecture,
  saitRebours: boolean,
): ResultatLecturePeigne {
  const sensEffectif: SensLecture = sens === 'rebours' && saitRebours ? 'rebours' : 'endroit';
  const lisible = noeudInverse ? sensEffectif === 'rebours' : sensEffectif === 'endroit';
  return {
    texte: lisible ? texteClair : inverserTexte(texteClair),
    lisible,
    sens: sensEffectif,
    peutBasculer: saitRebours,
  };
}

/** État du Peigne tenu par le joueur (se réinitialise au début d'une partie si besoin). */
export class Peigne {
  sens: SensLecture = 'endroit';

  basculer(saitRebours: boolean): boolean {
    if (!saitRebours) {
      this.sens = 'endroit';
      return false;
    }
    this.sens = this.sens === 'endroit' ? 'rebours' : 'endroit';
    return true;
  }

  reinitialiser(): void {
    this.sens = 'endroit';
  }

  lire(texteClair: string, corps: string, saitRebours: boolean): ResultatLecturePeigne {
    return lireAvecPeigne(texteClair, estNoeudInverse(corps), this.sens, saitRebours);
  }
}
