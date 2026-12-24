import { MUSIQUE } from '../../config/valeurs';
import type { EtatMusique } from './musique';
import type { NomTheme } from './partitions';

/** Ce que le jeu sait de la scène, pour choisir la musique. */
export interface Scene {
  corps: string;
  /** Altitude, en rayons du corps. */
  altitudeR: number;
  /** Distance à la place de Claie (m) ; Infinity ailleurs que sur Osier. */
  village_m: number;
  /** Temps depuis l'avertissement, en part de ce qui reste avant la supernova ; négatif avant. */
  fin: number;
  /** De 0 à 1 : sous la roche, ou sous la brume de Soufflet. */
  sousTerre: number;
  /** Heure locale, sur les mondes dont le jour compte : 0 nuit, 0,5 aube, 1 jour. */
  jour: number;
  /** Soufflet : 0 poumon plein, 1 poumon vide. */
  souffle: number;
  /** Distance aux Tours de fil de Lisière (m) : leurs harpes glissent hors de toute gamme. */
  harpes_m: number;
  /** Temps avant la supernova (s). */
  reste_s: number;
  /** Mort ou supernova : la musique se tait jusqu'au réveil. */
  finie: boolean;
}

const borne = (x: number): number => Math.max(0, Math.min(1, x));

/** Un thème par monde ; un monde sans thème garde ses seuls bruits. */
const DU_MONDE: Readonly<Record<string, NomTheme>> = {
  osier: 'osier',
  lisiere: 'lisiere',
  diapason: 'diapason',
  soufflet: 'soufflet',
  reflux: 'reflux',
};

/** `avant` : thème en cours. Il tient un peu au-delà de sa frontière, pour ne pas osciller. */
export function choisirMusique(s: Scene, avant: NomTheme | null): EtatMusique {
  const seuil = avant === 'espace' ? MUSIQUE.solR : MUSIQUE.espaceR;
  let theme: NomTheme | null = s.altitudeR > seuil ? 'espace' : (DU_MONDE[s.corps] ?? null);
  if (s.finie || s.sousTerre > 0.5 || s.reste_s < MUSIQUE.silenceFin_s) theme = null;
  return {
    theme,
    presence:
      theme === 'espace'
        ? 0
        : borne(1 - (s.village_m - MUSIQUE.village_m) / MUSIQUE.villageFondu_m),
    jour: s.jour,
    souffle: s.souffle,
    place: theme === 'lisiere' && s.harpes_m < MUSIQUE.harpes_m ? MUSIQUE.presHarpes : 1,
    tension: s.fin < 0 ? 0 : borne(0.55 + 0.45 * s.fin),
  };
}
