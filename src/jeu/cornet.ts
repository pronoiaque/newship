/**
 * Jouer du cornet d'écoute (J-1). `Cornet` : l'instrument, son souffle et sa hauteur. `Ecoute` : un lieu
 * qui attend des accords et les reconnaît tous à la fois, dans n'importe quel ordre. Logique pure : le
 * Seuil de la Graine s'en sert, la porte so3 de Soufflet peut s'en servir avec `['A-SOUFFLE']`.
 */
import { CORNET } from '../config/valeurs';
import {
  type IdAccord,
  MELODIE_REBOURS,
  SeuilAccords,
  ecartCents,
  evaluerDureesRythme,
} from './accords';

/** Les six notes du cornet : le mode des Tisserands, sans quarte (`docs/MUSIQUE-TABLES.md`). */
export const GAMME: readonly { degre: number; hz: number }[] = [
  { degre: 1, hz: 293.66 },
  { degre: 2, hz: 329.63 },
  { degre: 3, hz: 369.99 },
  { degre: 5, hz: 440 },
  { degre: 6, hz: 493.88 },
  { degre: 7, hz: 554.37 },
];
const HAUT = GAMME.length - 1;

/** Fréquence d'une hauteur continue, de 0 (note 1) à 5 (note 7). */
export function frequence(h: number): number {
  const i = Math.min(HAUT - 1, Math.floor(h));
  return GAMME[i]!.hz * (GAMME[i + 1]!.hz / GAMME[i]!.hz) ** (h - i);
}

export interface GesteCornet {
  /** Bouton de souffle tenu. */
  souffle: boolean;
  /** Regard vers le haut depuis la dernière image (rad) : souris ou manche droit. */
  regard: number;
  /** Avant et arrière, de −1 à 1 : une poussée, une note. */
  pousse: number;
}

export class Cornet {
  /** Hauteur, de 0 à 5. Il se réveille entre deux notes. */
  h: number = CORNET.repos;
  /** Fréquence soufflée (Hz), ou null en silence. */
  hz: number | null = null;
  private silence_s = Infinity;
  private immobile_s = 0;
  private pousse = 0;
  /** Note visée par une poussée, ou null. */
  private vise: number | null = null;

  /** Aux lèvres : on joue, ou l'on vient de jouer. Le corps ne marche plus, le regard règle la note. */
  get auxLevres(): boolean {
    return this.silence_s < CORNET.levres_s;
  }

  /** Écart à la note la plus proche (centièmes de demi-ton). */
  get ecart(): number {
    return ecartCents(frequence(this.h), GAMME[Math.round(this.h)]!.hz);
  }

  pas(dt: number, g: GesteCornet): void {
    if (g.souffle) this.silence_s = 0;
    else this.silence_s += dt;
    if (this.auxLevres) {
      // Une poussée franche monte ou descend d'une note.
      const cran = Math.abs(g.pousse) > 0.6 ? Math.sign(g.pousse) : 0;
      if (cran && cran !== this.pousse) {
        const de = this.vise ?? this.h;
        this.vise = borner(cran > 0 ? Math.floor(de + 0.3) + 1 : Math.ceil(de - 0.3) - 1);
      }
      if (Math.abs(g.pousse) < 0.3) this.pousse = 0;
      else if (cran) this.pousse = cran;
      if (Math.abs(g.regard) > 1e-5) {
        this.h = borner(this.h + g.regard / CORNET.regardParNote_rad);
        this.vise = null;
        this.immobile_s = 0;
      } else this.immobile_s += dt;
      // Main immobile : la note se cale d'elle-même sur la plus proche.
      const but = this.vise ?? (this.immobile_s > CORNET.calage_s ? Math.round(this.h) : this.h);
      const v = this.vise === null ? CORNET.calage_parS : CORNET.glisse_parS;
      this.h += Math.max(-v * dt, Math.min(v * dt, but - this.h));
    } else this.vise = null;
    this.hz = g.souffle ? frequence(this.h) : null;
  }

  /** On le baisse. */
  poser(): void {
    this.hz = null;
    this.silence_s = Infinity;
    this.vise = null;
  }
}

const borner = (h: number): number => Math.max(0, Math.min(HAUT, h));

export type EvenementEcoute =
  | { type: 'reussi'; accord: IdAccord }
  /** La mélodie ne suit plus : `endroit` si elle a été jouée dans le mauvais sens. */
  | { type: 'rompu'; endroit: boolean };

/** Un lieu qui attend des accords. */
export class Ecoute {
  private readonly seuil: SeuilAccords;
  /** Durée du souffle en cours, puis les derniers souffles, du plus ancien au plus récent (s). */
  private souffle_s = 0;
  private durees: number[] = [];
  private silence_s = 0;
  /** Note tenue en ce moment : son degré, depuis quand, et si la mélodie l'a comptée. */
  private note = { degre: 0, tenue_s: 0, comptee: false };
  private suivies = 0;
  private cristal = 0;

  constructor(readonly requis: readonly IdAccord[] = ['A-CRISTAL', 'A-SOUFFLE', 'A-REBOURS']) {
    this.seuil = new SeuilAccords(requis);
  }

  get ouvert(): boolean {
    return this.seuil.tousJoues;
  }

  entendu(a: IdAccord): boolean {
    return this.seuil.estValide(a);
  }

  /** Part de l'accord déjà jouée, de 0 à 1. */
  progression(a: IdAccord): number {
    if (this.entendu(a)) return 1;
    if (a === 'A-CRISTAL') return this.cristal;
    if (a === 'A-REBOURS') return this.suivies / MELODIE_REBOURS.length;
    return this.alternance() / 4;
  }

  /** La note soufflée sert-elle un accord attendu ? Le pavillon s'éclaire alors. */
  sert(hz: number | null): boolean {
    const d = degre(hz);
    if (!d) return false;
    if (this.attend('A-CRISTAL') && d === 1) return true;
    if (!this.attend('A-REBOURS')) return this.attend('A-SOUFFLE');
    const { comptee, degre: tenu } = this.note;
    return d === MELODIE_REBOURS[this.suivies] || (comptee && tenu === d && this.suivies > 0);
  }

  pas(dt: number, hz: number | null): EvenementEcoute[] {
    const out: EvenementEcoute[] = [];
    const reussir = (accord: IdAccord): void => {
      this.seuil.valider(accord);
      out.push({ type: 'reussi', accord });
    };
    if (this.attend('A-CRISTAL')) {
      const r = this.seuil.cristal.pas(hz, dt);
      this.cristal = r.progression;
      if (r.etat === 'reussi') reussir('A-CRISTAL');
      else if (r.etat === 'faux') this.seuil.cristal.recommencer();
    }
    if (this.attend('A-SOUFFLE') && this.rythmer(dt, hz !== null)) reussir('A-SOUFFLE');
    if (this.attend('A-REBOURS')) this.suivre(dt, hz, out, reussir);
    if (hz === null) this.silence_s += dt;
    else this.silence_s = 0;
    return out;
  }

  recommencer(): void {
    this.seuil.reinitialiser();
    this.souffle_s = this.silence_s = this.suivies = this.cristal = 0;
    this.durees = [];
    this.note = { degre: 0, tenue_s: 0, comptee: false };
  }

  private attend(a: IdAccord): boolean {
    return this.requis.includes(a) && !this.entendu(a);
  }

  /** Quatre souffles : long, bref, long, bref. Seuls comptent les quatre derniers. */
  private rythmer(dt: number, sonne: boolean): boolean {
    if (sonne) {
      this.souffle_s += dt;
      return false;
    }
    if (this.silence_s > CORNET.oubliRythme_s) this.durees = [];
    const d = this.souffle_s;
    this.souffle_s = 0;
    if (d < CORNET.breve_s) return false;
    this.durees = [...this.durees, d].slice(-4);
    return evaluerDureesRythme(this.durees).etat === 'reussi';
  }

  /** Combien des derniers souffles suivent déjà l'alternance. */
  private alternance(): number {
    for (let k = Math.min(3, this.durees.length); k > 1; k--) {
      const fin = this.durees.slice(-k);
      if (fin.every((d, i) => !i || (i % 2 ? d < 0.7 * fin[i - 1]! : d > 1.4 * fin[i - 1]!)))
        return k;
    }
    return 0;
  }

  private suivre(
    dt: number,
    hz: number | null,
    out: EvenementEcoute[],
    reussir: (a: IdAccord) => void,
  ): void {
    // prettier-ignore
    const n = this.note;
    const d = degre(hz);
    if (!d || d !== n.degre) {
      if (hz === null || d) this.note = { degre: d, tenue_s: 0, comptee: false };
      if (hz === null && this.silence_s > CORNET.oubliMelodie_s) {
        this.seuil.rebours.recommencer();
        this.suivies = 0;
      }
      return;
    }
    n.tenue_s += dt;
    if (n.comptee || n.tenue_s < CORNET.note_s) return;
    n.comptee = true;
    const { rebours } = this.seuil;
    let r = rebours.jouerNote(d);
    if (r.etat === 'faux') {
      const endroit = r.raison === 'sens_endroit';
      if (this.suivies > 1 || endroit) out.push({ type: 'rompu', endroit });
      // Droit à l'erreur : cette note peut déjà être la première de la phrase suivante.
      rebours.recommencer();
      if (d === MELODIE_REBOURS[0]) r = rebours.jouerNote(d);
    }
    this.suivies = r.etat === 'faux' ? 0 : Math.round(r.progression * MELODIE_REBOURS.length);
    if (r.etat === 'reussi') reussir('A-REBOURS');
  }
}

/** Degré joué si la note est juste, 0 sinon. */
function degre(hz: number | null): number {
  if (hz === null) return 0;
  return GAMME.find((g) => Math.abs(ecartCents(hz, g.hz)) <= CORNET.justesse_cents)?.degre ?? 0;
}
