/**
 * Récits des lieux (M5) : ce qu'on voit en arrivant, et ce que porte l'objet du lieu. Les textes sont
 * dans `content/recits/<arc>.json`, contrôlés par `npm run check:recits`. Logique pure, sans Babylon.
 */
export const VOIX_RECIT = ['vannier', 'tisserand', 'vime', 'carnet'] as const;
export type VoixRecit = (typeof VOIX_RECIT)[number];

export interface TexteRecit {
  description: string;
  fragment: string;
}

export interface Recit extends TexteRecit {
  id: string;
  voix: VoixRecit;
  /** Nom de l'objet lu. */
  titre: string;
  /** Savoirs que le texte fait comprendre : le `revele` du lieu. */
  porte: string[];
  variantes: TexteRecit[];
}

export interface FichierArc {
  arc: string;
  lieux: Recit[];
}

/** Un temps d'une fin : ce que dit le carnet, et ce que fera le monde (scène à venir, EVO-14). */
export interface TempsFin {
  objet: string;
  indication: string;
  texte: string;
}

export interface SceneFin {
  id: string;
  titre: string;
  temps: TempsFin[];
}

/**
 * Le texte d'un lieu pour cette boucle. Première boucle : la version principale ; puis les
 * versions se suivent, si bien que deux boucles voisines ne disent jamais la même chose.
 */
export function varianteDe(r: Recit, boucle: number): TexteRecit {
  const versions: TexteRecit[] = [r, ...r.variantes];
  const n = versions.length;
  const { description, fragment } = versions[((Math.trunc(boucle) % n) + n) % n]!;
  return { description, fragment };
}

/** Tout ce qui se lit, une fois les fichiers chargés. */
export class Recits {
  private readonly lieux = new Map<string, Recit>();
  private readonly fins = new Map<string, SceneFin>();

  ajouterArc(f: FichierArc): void {
    for (const r of f.lieux) this.lieux.set(r.id, r);
  }

  ajouterFins(l: readonly SceneFin[]): void {
    for (const s of l) this.fins.set(s.id, s);
  }

  /** Null si le lieu n'est pas écrit (ou pas encore chargé) : le jeu garde l'indice. */
  lieu(id: string, boucle: number): (TexteRecit & Pick<Recit, 'titre' | 'voix'>) | null {
    const r = this.lieux.get(id);
    return r ? { titre: r.titre, voix: r.voix, ...varianteDe(r, boucle) } : null;
  }

  fin(id: string): SceneFin | null {
    return this.fins.get(id) ?? null;
  }
}
