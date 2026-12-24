import { MUSIQUE } from '../../config/valeurs';
import { type Joueur, creerInstruments, salle } from './instruments';
import { type Humeur, type Instrument, type NomTheme, THEMES } from './partitions';

/** Ce que joue la musique à un instant : un thème (ou le silence) et une humeur. */
export interface EtatMusique extends Humeur {
  theme: NomTheme | null;
  /** Part de volume gardée, de 0 à 1 : elle laisse la place aux sons du monde. */
  place: number;
}

interface Piste {
  nom: NomTheme;
  gain: GainNode;
  mesure: number;
  /** Heure (contexte audio) de la prochaine mesure à écrire. */
  prochaine: number;
}

/**
 * Musique adaptative : joue les partitions mesure par mesure, juste avant qu'on les entende. Un
 * changement d'humeur s'entend donc à la mesure suivante, un changement de lieu par un fondu.
 */
export class Musique {
  private readonly instruments: Record<Instrument, Joueur>;
  private readonly bus: GainNode;
  private readonly reverb: ConvolverNode;
  private pistes: Piste[] = [];
  private courante: Piste | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    sortie: AudioNode,
  ) {
    this.instruments = creerInstruments(ctx);
    this.bus = ctx.createGain();
    this.bus.connect(sortie);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = salle(ctx, 4.5);
    this.reverb.connect(this.bus);
  }

  get theme(): NomTheme | null {
    return this.courante?.nom ?? null;
  }

  /** Volume de l'ensemble, sans à-coup ; `en_s` : temps pour y aller. */
  regler(volume: number, en_s: number): void {
    this.bus.gain.setTargetAtTime(volume, this.ctx.currentTime, en_s / 3);
  }

  /** À chaque image ; `t` : heure du contexte audio. */
  avancer(t: number, etat: EtatMusique): void {
    if (etat.theme !== (this.courante?.nom ?? null)) this.changer(t, etat.theme);
    const p = this.courante;
    if (!p) return;
    const theme = THEMES[p.nom];
    const temps = 60 / theme.tempo;
    // Onglet resté en veille : on reprend à la mesure d'après, sans rattraper le retard.
    if (p.prochaine < t - 1) p.prochaine = t + 0.1;
    while (p.prochaine < t + MUSIQUE.avance_s) {
      for (const n of theme.jouer(p.mesure, etat))
        this.instruments[n.instrument](
          p.prochaine + n.t * temps,
          n.d * temps,
          n.midi + theme.ton,
          n.v,
          p.gain,
        );
      p.prochaine += theme.temps * temps;
      p.mesure++;
      if (p.mesure % (2 * theme.mesures) === 0 && etat.tension === 0)
        p.prochaine += MUSIQUE.repos_s;
    }
  }

  private changer(t: number, nom: NomTheme | null): void {
    const vieille = this.courante;
    if (vieille) vieille.gain.gain.setTargetAtTime(0, t, MUSIQUE.fondu_s / 4);
    // Les pistes éteintes depuis longtemps quittent le graphe.
    this.pistes = this.pistes.filter((p) => {
      const morte = p !== vieille && p.prochaine < t - 4 * MUSIQUE.fondu_s;
      if (morte) p.gain.disconnect();
      return !morte;
    });
    if (!nom) {
      this.courante = null;
      return;
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.setTargetAtTime(1, t, vieille ? MUSIQUE.fondu_s / 4 : 0.3);
    const envoi = this.ctx.createGain();
    envoi.gain.value = THEMES[nom].espace;
    gain.connect(this.bus);
    gain.connect(envoi).connect(this.reverb);
    this.courante = { nom, gain, mesure: 0, prochaine: t + 0.15 };
    this.pistes.push(this.courante);
  }
}
