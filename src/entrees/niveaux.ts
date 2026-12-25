import type { Action } from './entrees';

/**
 * Niveaux de commandes : on apprend peu de gestes à la fois. Ce qui est au-dessus du niveau choisi
 * ne se montre pas (menu, pancartes, étiquettes) et ne se déclenche pas par erreur.
 */
export const NIVEAUX_COMMANDES = ['basique', 'simple', 'complet'] as const;
export type NiveauCommandes = (typeof NIVEAUX_COMMANDES)[number];

export const NOMS_NIVEAUX_COMMANDES: Record<NiveauCommandes, string> = {
  basique: 'Basique',
  simple: 'Simple',
  complet: 'Complet',
};

export const AIDE_NIVEAUX: Record<NiveauCommandes, string> = {
  basique: 'Marcher, agir, écouter au cornet, piloter : de quoi aller au bout.',
  simple: 'En plus : carte, carnet, repères, roulis, pose aidée, vue du dehors.',
  complet: 'Tout, avec le Quêteur, le Peigne et les réglages fins.',
};

/**
 * Actions qui arrivent avec chaque niveau ; les autres sont là dès le début. Le cornet en est : on ne
 * finit pas le jeu sans lui (les trois accords du Seuil).
 */
const ARRIVEES: Record<Exclude<NiveauCommandes, 'basique'>, readonly Action[]> = {
  simple: ['carte', 'journal', 'enregistreur', 'roulisG', 'roulisD', 'assistance', 'vue'],
  complet: [
    'peigne',
    'verrou',
    'cibleSuiv',
    'ciblePrec',
    'rejoindre',
    'caler',
    'modeManche',
    'debug',
  ],
};

/** Niveau à partir duquel une action existe. */
export const niveauDe = (a: Action): NiveauCommandes =>
  ARRIVEES.simple.includes(a) ? 'simple' : ARRIVEES.complet.includes(a) ? 'complet' : 'basique';

export const permise = (n: NiveauCommandes, a: Action): boolean =>
  NIVEAUX_COMMANDES.indexOf(niveauDe(a)) <= NIVEAUX_COMMANDES.indexOf(n);

export const estNiveauCommandes = (x: unknown): x is NiveauCommandes =>
  (NIVEAUX_COMMANDES as readonly unknown[]).includes(x);
