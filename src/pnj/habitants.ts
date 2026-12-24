import pnjJson from '../../content/pnj.json';
import { PNJ } from '../config/valeurs';
import { NB_VILLAGEOIS_TYPES, apparenceVillageois } from '../modeles/apparences';
import { alea } from '../monde/forme/bruit';

/** Gestes tenus à l'arrivée ; « regarder » = attente, tête levée vers le ciel. */
export const ACTES = [
  'attente',
  'parole',
  'accroupi',
  'designer',
  'appeler',
  'saluer',
  'regarder',
] as const;
export type Acte = (typeof ACTES)[number];

export interface Profil {
  /** Vitesse des gestes et de la marche (1 = normal). */
  tempo: number;
  /** Ampleur des mouvements ajoutés (tête, buste). */
  amplitude: number;
  /** Dos voûté (rad, + vers l'avant) et port de tête (rad, + vers le haut). */
  voute: number;
  tete: number;
  /** Envie de suivre le joueur du regard (0 à 1). */
  curiosite: number;
  /** Rebond de la démarche (0 à 1). */
  sautille: number;
}

export type Etape = [t: number, point: string, acte: Acte];
export type PointInteret =
  | { x: number; z: number }
  | { ancre: string; porte?: boolean }
  | { liaison: number; cote: 'de' | 'vers' };

export interface DonneesPnj {
  points: Record<string, PointInteret>;
  nommes: {
    id: string;
    nom: string;
    echelle: number;
    profil: Profil;
    routine: Etape[];
    repliques: string[];
    /** Rumeurs dites de vive voix, par identifiant (le journal garde son propre texte). */
    paroles: Record<string, string>;
    /** Hors de Claie : reste à un lieu de l'univers. */
    fixe?: { lieu: string };
  }[];
  villageois: {
    nombre: number;
    seed: number;
    lieux: string[];
    repliques: string[];
    repliquesSoir: string[];
  };
}

export interface Habitant {
  id: string;
  nom: string;
  nomme: boolean;
  /** Voix du casting (`content/voices/casting.json`). */
  voix: string;
  /** Fichier du modèle (`personnages/habitants/<modele>.glb`). */
  modele: string;
  echelle: number;
  profil: Profil;
  routine: Etape[];
  repliques: string[];
  paroles: Record<string, string>;
  fixe?: string | undefined;
  /** Décalage de phase (0 à 1) : animations et place autour d'un point partagé. */
  phase: number;
}

/** Voix partagées par les villageois anonymes. */
export const VOIX_VILLAGE = {
  enfant: 'village-enfant',
  ancien: 'village-ancien',
  adultes: ['village-a', 'village-b'],
} as const;

export const donneesPnj = (): DonneesPnj => pnjJson as unknown as DonneesPnj;

/** Vitesse de marche (m/s) d'un habitant. */
export const vitesseMarche = (h: Habitant): number =>
  (h.profil.sautille > 0.5 ? PNJ.course_ms : PNJ.marche_ms) * h.profil.tempo;

/**
 * Les 9 personnages nommés, puis les villageois tirés par seed : même seed, même population et
 * même journée. `longueur(de, vers)` = trajet (m), pour laisser le temps d'arriver.
 */
export function peupler(longueur: (de: string, vers: string) => number): Habitant[] {
  const d = donneesPnj();
  const out: Habitant[] = d.nommes.map((n, i) => ({
    ...n,
    nomme: true,
    voix: n.id,
    modele: n.id,
    fixe: n.fixe?.lieu,
    phase: (i * 0.37) % 1,
  }));
  const r = alea(d.villageois.seed);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
  const maisons = Object.keys(d.points).filter((k) => k.startsWith('maison_'));
  for (let i = 0; i < d.villageois.nombre; i++) {
    const maison = maisons[i % maisons.length]!;
    const type = i % NB_VILLAGEOIS_TYPES;
    const ancien = apparenceVillageois(type).accessoires.includes('lichen');
    const enfant = !ancien && r() < 0.2;
    const h: Habitant = {
      id: `villageois_${i + 1}`,
      nom: enfant ? 'Enfant de Claie' : ancien ? 'Ancien de Claie' : 'Habitant de Claie',
      nomme: false,
      voix: enfant
        ? VOIX_VILLAGE.enfant
        : ancien
          ? VOIX_VILLAGE.ancien
          : VOIX_VILLAGE.adultes[i % 2]!,
      modele: `villageois_${String(type + 1).padStart(2, '0')}`,
      echelle: enfant ? 0.66 + r() * 0.12 : 0.9 + r() * 0.16,
      profil: {
        tempo: (enfant ? 1.2 : ancien ? 0.8 : 1) * (0.85 + r() * 0.3),
        amplitude: 0.7 + r() * 0.6,
        voute: ancien ? 0.16 + r() * 0.12 : -0.05 + r() * 0.1,
        tete: -0.08 + r() * 0.16,
        curiosite: r(),
        sautille: enfant ? 0.6 : 0,
      },
      routine: [],
      repliques: d.villageois.repliques,
      paroles: {},
      phase: r(),
    };
    // La journée : d'un lieu à l'autre, toujours avec le temps d'arriver ; à la maison le soir.
    let t = 0;
    let ici = r() < 0.4 ? maison : pick(d.villageois.lieux);
    h.routine.push([0, ici, 'attente']);
    const v = vitesseMarche(h);
    for (;;) {
      const debut = t + 40 + r() * 150;
      let la = pick(d.villageois.lieux);
      if (la === ici) la = maison;
      if (la === ici) la = 'place_1';
      const arrivee = debut + longueur(ici, la) / v;
      if (arrivee + 20 > PNJ.retour_s) break;
      h.routine.push([debut, la, pick(['attente', 'parole', 'parole', 'accroupi', 'designer'])]);
      ici = la;
      t = arrivee;
    }
    if (ici !== maison) h.routine.push([PNJ.retour_s + r() * 60, maison, 'regarder']);
    out.push(h);
  }
  return out;
}
