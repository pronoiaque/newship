/**
 * Moteur logique des trois accords au cornet (J-1) :
 * - `A-CRISTAL` (Diapason) : note tenue (Ré 4, 293,66 Hz) ;
 * - `A-SOUFFLE` (Soufflet / porte de `so3` J-2) : rythme quatre temps, deux longs et deux brefs ;
 * - `A-REBOURS` (Reflux) : mélodie mère jouée inversée.
 * Logique pure sans dépendance Babylon ni Web Audio, avec droit à l'erreur et recommencement.
 */

export type IdAccord = 'A-CRISTAL' | 'A-SOUFFLE' | 'A-REBOURS';

export type EtatAccord = 'en_cours' | 'reussi' | 'faux';

export const FREQUENCE_CRISTAL_HZ = 293.66;
export const TOLERANCE_CRISTAL_CENTS = 45;
export const DUREE_TENUE_CRISTAL_S = 2.0;

/** Quatre temps, deux longs et deux brefs (`docs/mondes/soufflet.md`, `F-RYTHME`). */
export const MOTIF_SOUFFLE_RATIOS: readonly number[] = [85, 35, 85, 35];
export const TOLERANCE_RYTHME = 0.35;

/** Mélodie mère de Claie (`docs/MUSIQUE-TABLES.md §2`, degrés D A B A E D). */
export const MELODIE_ARCHIVE: readonly number[] = [1, 5, 6, 5, 2, 1];
export const MELODIE_REBOURS: readonly number[] = [...MELODIE_ARCHIVE].reverse();

export function ecartCents(freqHz: number, cibleHz: number): number {
  if (freqHz <= 0 || cibleHz <= 0) return Infinity;
  return 1200 * Math.log2(freqHz / cibleHz);
}

/**
 * Évalue une suite de `ratios.length` durées relatives par rapport au motif attendu
 * (indépendant du tempo absolu tant que chaque battement reste plausible).
 */
export function evaluerDureesRythme(
  durees_s: readonly number[],
  ratios: readonly number[] = MOTIF_SOUFFLE_RATIOS,
  tolerance = TOLERANCE_RYTHME,
): { etat: EtatAccord; erreurMax?: number; raison?: string } {
  if (durees_s.length < ratios.length) return { etat: 'en_cours' };
  if (durees_s.length > ratios.length) return { etat: 'faux', raison: 'trop_de_coups' };
  let sommeD = 0;
  for (const d of durees_s) {
    if (!Number.isFinite(d) || d < 0.08 || d > 4) {
      return { etat: 'faux', raison: 'tempo_invalide' };
    }
    sommeD += d;
  }
  const sommeR = ratios.reduce((s, r) => s + r, 0);
  if (sommeD <= 0 || sommeR <= 0) return { etat: 'faux', raison: 'tempo_invalide' };

  let erreurMax = 0;
  for (let i = 0; i < ratios.length; i++) {
    const attendu = ratios[i]! / sommeR;
    const obtenu = durees_s[i]! / sommeD;
    const err = Math.abs(obtenu - attendu) / attendu;
    if (err > erreurMax) erreurMax = err;
  }
  return erreurMax <= tolerance
    ? { etat: 'reussi', erreurMax }
    : { etat: 'faux', erreurMax, raison: 'rythme_incorrect' };
}

/** Évalue une suite de frappes horodatées (`ratios.length + 1` frappes pour `ratios.length` temps). */
export function evaluerRythme(
  frappes_s: readonly number[],
  ratios: readonly number[] = MOTIF_SOUFFLE_RATIOS,
  tolerance = TOLERANCE_RYTHME,
): { etat: EtatAccord; erreurMax?: number; raison?: string } {
  const attendues = ratios.length + 1;
  if (frappes_s.length < attendues) return { etat: 'en_cours' };
  if (frappes_s.length > attendues) return { etat: 'faux', raison: 'trop_de_coups' };
  const durees: number[] = [];
  for (let i = 1; i < frappes_s.length; i++) durees.push(frappes_s[i]! - frappes_s[i - 1]!);
  return evaluerDureesRythme(durees, ratios, tolerance);
}

export interface RetourCristal {
  etat: EtatAccord;
  progression: number;
  ecartCents: number;
  guidage: 'trop_bas' | 'juste' | 'trop_haut' | 'silence';
}

/** Accord de Diapason : maintenir la note cible pendant `dureeTenue_s`. */
export class AccordCristal {
  private tenue_s = 0;
  private horsTol_s = 0;
  etat: EtatAccord = 'en_cours';

  constructor(
    readonly cibleHz = FREQUENCE_CRISTAL_HZ,
    readonly toleranceCents = TOLERANCE_CRISTAL_CENTS,
    readonly dureeTenue_s = DUREE_TENUE_CRISTAL_S,
  ) {}

  pas(freqHz: number | null, dt: number): RetourCristal {
    if (this.etat === 'reussi') {
      return { etat: 'reussi', progression: 1, ecartCents: 0, guidage: 'juste' };
    }
    const step = Math.max(0, dt);
    if (freqHz === null || freqHz <= 0) {
      if (this.tenue_s > 0) {
        this.horsTol_s += step;
        this.tenue_s = Math.max(0, this.tenue_s - step * 0.5);
        if (this.horsTol_s >= 0.75) {
          this.etat = 'faux';
          return { etat: 'faux', progression: 0, ecartCents: Infinity, guidage: 'silence' };
        }
      }
      return {
        etat: this.etat,
        progression: Math.min(1, this.tenue_s / this.dureeTenue_s),
        ecartCents: Infinity,
        guidage: 'silence',
      };
    }

    const ecart = ecartCents(freqHz, this.cibleHz);
    if (Math.abs(ecart) <= this.toleranceCents) {
      this.etat = 'en_cours';
      this.horsTol_s = 0;
      this.tenue_s = Math.min(this.dureeTenue_s, this.tenue_s + step);
      if (this.tenue_s >= this.dureeTenue_s) this.etat = 'reussi';
      return {
        etat: this.etat,
        progression: Math.min(1, this.tenue_s / this.dureeTenue_s),
        ecartCents: ecart,
        guidage: 'juste',
      };
    }

    this.horsTol_s += step;
    this.tenue_s = Math.max(0, this.tenue_s - step * 0.6);
    if (this.horsTol_s >= 0.75) this.etat = 'faux';
    return {
      etat: this.etat,
      progression: Math.min(1, this.tenue_s / this.dureeTenue_s),
      ecartCents: ecart,
      guidage: ecart < 0 ? 'trop_bas' : 'trop_haut',
    };
  }

  recommencer(): void {
    this.tenue_s = 0;
    this.horsTol_s = 0;
    this.etat = 'en_cours';
  }
}

export interface RetourSouffle {
  etat: EtatAccord;
  coups: number;
  attendus: number;
  raison?: string;
}

/** Accord de Soufflet : battre le rythme `long - bref - long - bref` (utilisé aussi par `so3`). */
export class AccordSouffle {
  private frappes: number[] = [];
  etat: EtatAccord = 'en_cours';

  constructor(
    readonly ratios: readonly number[] = MOTIF_SOUFFLE_RATIOS,
    readonly tolerance = TOLERANCE_RYTHME,
  ) {}

  frapper(t_s: number): RetourSouffle {
    const attendus = this.ratios.length + 1;
    if (this.etat === 'reussi') {
      return { etat: 'reussi', coups: this.frappes.length, attendus };
    }
    if (this.etat === 'faux') this.recommencer();
    this.frappes.push(t_s);
    const res = evaluerRythme(this.frappes, this.ratios, this.tolerance);
    this.etat = res.etat;
    return res.raison !== undefined
      ? { etat: res.etat, coups: this.frappes.length, attendus, raison: res.raison }
      : { etat: res.etat, coups: this.frappes.length, attendus };
  }

  recommencer(): void {
    this.frappes = [];
    this.etat = 'en_cours';
  }
}

export interface RetourRebours {
  etat: EtatAccord;
  progression: number;
  raison?: 'sens_endroit' | 'fausse_note';
}

/**
 * Accord de Reflux : rejouer la mélodie de l'Archive à l'envers.
 * Détecte explicitement si le joueur la joue dans le sens normal (`sens_endroit`).
 */
export class AccordRebours {
  private jouees: number[] = [];
  etat: EtatAccord = 'en_cours';

  constructor(readonly melodieArchive: readonly number[] = MELODIE_ARCHIVE) {}

  get attendue(): readonly number[] {
    return [...this.melodieArchive].reverse();
  }

  jouerNote(degre: number): RetourRebours {
    const cible = this.attendue;
    if (this.etat === 'reussi') return { etat: 'reussi', progression: 1 };
    if (this.etat === 'faux') this.recommencer();
    this.jouees.push(degre);

    const n = this.jouees.length;
    const suitRebours = this.jouees.every((d, i) => d === cible[i]);
    if (suitRebours) {
      if (n === cible.length) {
        this.etat = 'reussi';
        return { etat: 'reussi', progression: 1 };
      }
      return { etat: 'en_cours', progression: n / cible.length };
    }

    // Laisse finir la phrase si elle correspond exactement au sens endroit afin de donner l'indice.
    const suitEndroit = this.jouees.every((d, i) => d === this.melodieArchive[i]);
    if (suitEndroit && n < this.melodieArchive.length) {
      return { etat: 'en_cours', progression: 0 };
    }
    this.etat = 'faux';
    return {
      etat: 'faux',
      progression: 0,
      raison: suitEndroit ? 'sens_endroit' : 'fausse_note',
    };
  }

  recommencer(): void {
    this.jouees = [];
    this.etat = 'en_cours';
  }
}

/** État combiné au Seuil de la Graine : il s'ouvre quand les trois accords ont été joués. */
export class SeuilAccords {
  private readonly valides = new Set<IdAccord>();

  /** `requis` : les accords attendus ici (la porte so3 de Soufflet n'en attend qu'un). */
  constructor(readonly requis: readonly IdAccord[] = ['A-CRISTAL', 'A-SOUFFLE', 'A-REBOURS']) {}

  readonly cristal = new AccordCristal();
  readonly souffle = new AccordSouffle();
  readonly rebours = new AccordRebours();

  valider(id: IdAccord): void {
    this.valides.add(id);
  }

  estValide(id: IdAccord): boolean {
    return this.valides.has(id);
  }

  get tousJoues(): boolean {
    return this.requis.every((id) => this.valides.has(id));
  }

  manquants(): IdAccord[] {
    return this.requis.filter((id) => !this.valides.has(id));
  }

  reinitialiser(): void {
    this.valides.clear();
    this.cristal.recommencer();
    this.souffle.recommencer();
    this.rebours.recommencer();
  }
}
