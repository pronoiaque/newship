import type { TeinteEpingle } from '../jeu/epingles';
import type { Modele } from './maillage';
import { Etabli } from './objets/kit';

export type MatiereRepere = 'osier' | 'bois' | 'corde' | 'cuivre' | 'tete';

export const COULEURS_REPERE: Record<Exclude<MatiereRepere, 'tete'>, string> = {
  osier: '#a5793f',
  bois: '#5e4027',
  corde: '#c9ad78',
  cuivre: '#b8693a',
};

/** Teintures des épingles : elles servent aussi aux perles du bracelet. */
export const COULEURS_EPINGLE: Record<TeinteEpingle, string> = {
  ocre: '#e0913a',
  garance: '#d5473a',
  indigo: '#5b78d8',
  gaude: '#e8d04a',
};

/** Épingle tressée d'un mètre : hampe de saule, tête d'osier teint, deux rubans. */
export function modeleEpingle(): Modele<MatiereRepere> {
  const e = new Etabli<MatiereRepere>(7);
  e.tige('bois', [[0, -0.15, 0], [0.01, 0.5, 0], [0, 1, 0]], [0.012, 0.018], 6, 3); // prettier-ignore
  e.cerceau('cuivre', [0, 0.84, 0], 0.024, 0.008);
  e.boule('tete', [0, 1.06, 0], 0.085, 7);
  for (const axe of ['x', 'y', 'z'] as const) e.cerceau('corde', [0, 1.06, 0], 0.088, 0.007, axe);
  for (const s of [-1, 1])
    e.tige('tete', [[0, 0.86, 0], [s * 0.07, 0.78, 0.02], [s * 0.09, 0.62, 0.03]], [0.014, 0.005], 5, 3); // prettier-ignore
  return e.m;
}

/** Nacelle de l'ascenseur : panier à claire-voie, quatre cordes réunies à un anneau. */
export function modeleNacelle(): Modele<MatiereRepere> {
  const e = new Etabli<MatiereRepere>(11);
  const R = 0.66;
  e.tour('bois', [0, -0.06, 0], [[0, 0], [R, 0], [R, 0.06], [0, 0.06]], 18); // prettier-ignore
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    e.tige('osier', [[c * R, 0, s * R], [c * (R + 0.02), 0.55, s * (R + 0.02)]], 0.014, 5); // prettier-ignore
  }
  for (const y of [0.18, 0.36]) e.cerceau('osier', [0, y, 0], R + 0.01, 0.012, 'y', 24);
  e.cerceau('cuivre', [0, 0.56, 0], R + 0.02, 0.024, 'y', 24, 6);
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * Math.PI * 2;
    e.tige('corde', [[Math.cos(a) * R, 0.56, Math.sin(a) * R], [0, 2.1, 0]], 0.014, 5); // prettier-ignore
  }
  e.cerceau('cuivre', [0, 2.14, 0], 0.06, 0.014, 'x');
  e.tige('corde', [[0, 2.18, 0], [0, 3.4, 0]], 0.02, 5); // prettier-ignore
  return e.m;
}
