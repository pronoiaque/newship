/**
 * Classement et agrégation des draw calls par famille pour `?banc` (T-1 étape 1).
 * Logique pure sans dépendance Babylon, testable sous Node.
 */

export type FamilleDrawCall =
  | 'tuiles'
  | 'grottes'
  | 'volumes'
  | 'village'
  | 'vegetation'
  | 'decors'
  | 'eau'
  | 'habitants'
  | 'ouvrages'
  | 'machines'
  | 'supports'
  | 'nasse_diegese'
  | 'ciel_systeme'
  | 'faune_effets'
  | 'ombres'
  | 'post_autres'
  | 'autre';

export interface ReleveFamilles {
  parFamille: Partial<Record<FamilleDrawCall, number>>;
  inconnus: string[];
}

export interface StatsFamille {
  moyenne: number;
  max: number;
}

const RE_TUILES = /^tuile-/;
const RE_GROTTES = /^grotte-/;
const RE_VOLUMES = /^vol-/;
const RE_VILLAGE = /^(?:vil|imp-vil)-/;
const RE_VEGETATION = /^veg-/;
const RE_DECORS = /^imp-decor-/;
const RE_EAU = /^(?:eau-|lit-riviere)/;
const RE_OUVRAGES = /^(?:ouvrage-|balises-ouvrage-|jet-)/;
const RE_MACHINES = /^(?:machine|mecanisme|monument)-/;
const RE_SUPPORTS = /^(?:supports-|balises-signes-)/;
const RE_NASSE_DIEGESE = /^(?:v-|repere)/;
const RE_CIEL_SYSTEME =
  /^(?:ciel|fond-etoiles|nuages-|veilleuse|halo|atm-|anneau-|fil$|queue-fil|imp-(?!decor-|vil-|faune-))/;
const RE_FAUNE_EFFETS = /^(?:(?:imp-)?faune-|brise-|lanternes-|balises-|(?:o|il|pp|pr|rp|ec)$)/;
const RE_HABITANTS = /^habitant/i;

/**
 * Classe un maillage Babylon dans sa famille de rendu.
 * `materiau` sert à reconnaître les glTF clonés dont les sous-maillages gardent des noms internes
 * (habitants, mécanismes, monuments).
 */
export function classerMaillage(nom: string, materiau?: string): FamilleDrawCall {
  if (RE_TUILES.test(nom)) return 'tuiles';
  if (RE_GROTTES.test(nom)) return 'grottes';
  if (RE_VOLUMES.test(nom)) return 'volumes';
  if (RE_VILLAGE.test(nom)) return 'village';
  if (RE_VEGETATION.test(nom)) return 'vegetation';
  if (RE_DECORS.test(nom)) return 'decors';
  if (RE_EAU.test(nom)) return 'eau';
  if (materiau === 'habitants' || RE_HABITANTS.test(nom)) return 'habitants';
  if (
    materiau?.startsWith('mecanisme') ||
    materiau?.startsWith('monument') ||
    RE_MACHINES.test(nom)
  ) {
    return 'machines';
  }
  if (RE_OUVRAGES.test(nom)) return 'ouvrages';
  if (RE_SUPPORTS.test(nom)) return 'supports';
  if (RE_NASSE_DIEGESE.test(nom)) return 'nasse_diegese';
  if (RE_CIEL_SYSTEME.test(nom)) return 'ciel_systeme';
  if (RE_FAUNE_EFFETS.test(nom)) return 'faune_effets';
  return 'autre';
}

/**
 * Agrège une série de relevés par frame : moyenne (arrondie à 1 décimale) et max par famille,
 * triés par moyenne décroissante. Les familles nulles sont omises.
 */
export function agregerFamilles(
  releves: readonly Partial<Record<FamilleDrawCall, number>>[],
): Record<string, StatsFamille> {
  if (releves.length === 0) return {};
  const sommes = new Map<string, number>();
  const maxs = new Map<string, number>();
  for (const r of releves) {
    for (const [famille, valeur] of Object.entries(r)) {
      if (valeur === undefined || !Number.isFinite(valeur) || valeur <= 0) continue;
      sommes.set(famille, (sommes.get(famille) ?? 0) + valeur);
      const prec = maxs.get(famille) ?? 0;
      if (valeur > prec) maxs.set(famille, valeur);
    }
  }
  const n = releves.length;
  const entries = [...sommes.entries()]
    .map(
      ([famille, somme]) =>
        [
          famille,
          {
            moyenne: Math.round((somme / n) * 10) / 10,
            max: maxs.get(famille) ?? 0,
          },
        ] as const,
    )
    .sort((a, b) => b[1].moyenne - a[1].moyenne || b[1].max - a[1].max);
  return Object.fromEntries(entries);
}

/** Résumé compact d'une ligne pour l'affichage console ou écran. */
export function formaterFamilles(
  familles: Readonly<Record<string, StatsFamille>>,
  limite = 8,
): string {
  return Object.entries(familles)
    .slice(0, limite)
    .map(([nom, s]) => `${nom} ${s.moyenne}`)
    .join(' · ');
}
