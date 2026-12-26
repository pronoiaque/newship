import { BORD, MUSIQUE } from '../config/valeurs';
import { SonCabine } from './cabine';
import { LecteurVoix } from './lecteurVoix';
import { type Scene, choisirMusique } from './musique/choix';
import { Musique } from './musique/musique';
import { VOIX_JOURNAL } from './repliques';

/** Accord de cloches du Chant, à la note la plus grave : ré, la, ré, fa dièse. */
const CHANT_HZ = [293.66, 440, 587.33, 739.99];

/**
 * Audio procédural (Web Audio ; seuls fichiers : les voix enregistrées, si elles existent) : drone d'ambiance qui s'assombrit avec la boucle,
 * souffle des réacteurs, Chant de Diapason, babil des personnages (formants aléatoires mais
 * déterministes par personnage), repli Web Speech pour les textes, grondement de supernova.
 * Le contexte ne démarre qu'au premier geste du joueur (règle des navigateurs).
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private maitre: GainNode | null = null;
  private drone: { osc: OscillatorNode[]; gain: GainNode; filtre: BiquadFilterNode } | null = null;
  private souffle: { gain: GainNode; filtre: BiquadFilterNode } | null = null;
  private chant: { gain: GainNode; osc: OscillatorNode[] } | null = null;
  /** Tout ce qui sonne dehors (vent, drone, chant, ambiances) : la coque l'étouffe. */
  private dehors: { entree: GainNode; filtre: BiquadFilterNode } | null = null;
  private cabine: SonCabine | null = null;
  private readonly lecteur = new LecteurVoix(`${import.meta.env.BASE_URL}voix/`);
  private musique: Musique | null = null;
  /** Fin du babil en cours (heure du contexte). */
  private babilJusqua = 0;
  volume = 0.7;
  volumeMusique = 0.7;
  voix = false;

  /** Charge l'index des voix dès le lancement, avant le premier geste utilisateur. */
  precharger(): void {
    void this.lecteur.charger();
  }

  /** À appeler sur un geste utilisateur (crée le contexte ou le réveille s'il est suspendu). */
  demarrer(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    try {
      const ctx = new AudioContext();
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      this.ctx = ctx;
      const maitre = ctx.createGain();
      maitre.gain.value = this.volume;
      maitre.connect(ctx.destination);
      this.maitre = maitre;
      const entree = ctx.createGain();
      const mur = ctx.createBiquadFilter();
      mur.type = 'lowpass';
      mur.frequency.value = 20000;
      entree.connect(mur).connect(maitre);
      this.dehors = { entree, filtre: mur };
      this.cabine = new SonCabine(ctx, maitre);
      // La musique n'est pas dans le monde : ni la coque ni la distance ne l'étouffent.
      this.musique = new Musique(ctx, maitre);
      void this.lecteur.charger();
      // Drone : trois sinus désaccordés, filtrés.
      const filtre = ctx.createBiquadFilter();
      filtre.type = 'lowpass';
      filtre.frequency.value = 600;
      const gd = ctx.createGain();
      gd.gain.value = 0.05;
      filtre.connect(gd).connect(entree);
      const osc = [55, 82.4, 110.3].map((f) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.connect(filtre);
        o.start();
        return o;
      });
      this.drone = { osc, gain: gd, filtre };
      // Souffle : bruit blanc filtré.
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const bruit = ctx.createBufferSource();
      bruit.buffer = buf;
      bruit.loop = true;
      const fs = ctx.createBiquadFilter();
      fs.type = 'bandpass';
      fs.frequency.value = 300;
      fs.Q.value = 0.7;
      const gs = ctx.createGain();
      gs.gain.value = 0;
      bruit.connect(fs).connect(gs).connect(entree);
      bruit.start();
      this.souffle = { gain: gs, filtre: fs };
      // Chant de Diapason : accord de cloches.
      const gc = ctx.createGain();
      gc.gain.value = 0;
      gc.connect(entree);
      const voix = CHANT_HZ.map((f) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = 0.25;
        o.connect(g).connect(gc);
        o.start();
        return o;
      });
      this.chant = { gain: gc, osc: voix };
    } catch (e) {
      console.warn('[audio] indisponible :', e);
      this.ctx = null;
    }
  }

  /** Graphe audio (contexte et bus des bruits du dehors) une fois démarré : pour les ambiances. */
  get graphe(): { ctx: AudioContext; maitre: GainNode } | null {
    return this.ctx && this.dehors ? { ctx: this.ctx, maitre: this.dehors.entree } : null;
  }

  /** `k` : 0 dehors, 1 dans la cabine de la Nasse. */
  interieur(k: number): void {
    if (!this.ctx || !this.dehors) return;
    const t = this.ctx.currentTime;
    this.dehors.filtre.frequency.setTargetAtTime(20000 * (BORD.coupure_hz / 20000) ** k, t, 0.1);
    this.dehors.entree.gain.setTargetAtTime(1 - (1 - BORD.dehors_volume) * k, t, 0.1);
    this.cabine?.mettreAJour(k);
  }

  regler(volume: number, voix: boolean, volumeMusique: number): void {
    this.volume = volume;
    this.volumeMusique = volumeMusique;
    this.voix = voix;
    if (this.maitre && this.ctx)
      this.maitre.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.1);
  }

  /**
   * Frame : `fin` ∈ [0, 1] (avancée de la boucle), `poussee` ∈ [0, 1], `chant` ∈ [0, 1]
   * (proximité de Diapason pendant le Chant), `vent` ∈ [0, 1] (atmosphère), `note` : hauteur du
   * Chant, propre à chaque figure (l'oreille connaît la porte avant l'œil).
   */
  mettreAJour(fin: number, poussee: number, chant: number, vent: number, note = 1): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    if (this.drone) {
      this.drone.filtre.frequency.setTargetAtTime(600 - fin * 380, t, 0.5);
      const place = this.musique?.theme && this.volumeMusique > 0 ? MUSIQUE.bourdon : 1;
      this.drone.gain.gain.setTargetAtTime((0.04 + fin * fin * 0.08) * place, t, 0.5);
      this.drone.osc[2]!.detune.setTargetAtTime(fin * -60, t, 1);
    }
    if (this.souffle) {
      this.souffle.gain.gain.setTargetAtTime(poussee * 0.25 + vent * 0.08, t, 0.08);
      this.souffle.filtre.frequency.setTargetAtTime(200 + poussee * 500, t, 0.1);
    }
    if (this.chant) {
      this.chant.gain.gain.setTargetAtTime(chant * 0.06, t, 0.3);
      this.chant.osc.forEach((o, i) => o.frequency.setTargetAtTime(CHANT_HZ[i]! * note, t, 0.08));
    }
  }

  /**
   * Musique, à chaque image : elle s'efface sous les voix, et devant le Chant de Diapason
   * (`chant` ∈ [0, 1]), qui est un indice.
   */
  jouerMusique(scene: Scene, chant: number): void {
    const { ctx, musique } = this;
    if (!ctx || !musique) return;
    const etat = choisirMusique(scene, musique.theme);
    // Musique coupée : on n'écrit plus de notes.
    if (this.volumeMusique === 0) etat.theme = null;
    const parle =
      this.lecteur.parle ||
      ctx.currentTime < this.babilJusqua ||
      (this.voix && typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking);
    const place =
      etat.place *
      (parle ? MUSIQUE.parole : 1) *
      (1 - (1 - MUSIQUE.chant) * Math.min(1, chant * 3));
    musique.regler(MUSIQUE.niveau * this.volumeMusique * place, parle ? 0.3 : 1.2);
    musique.avancer(ctx.currentTime, etat);
  }

  /**
   * Un personnage parle : sa voix enregistrée si elle existe, sinon le babil. Renvoie la durée (s)
   * de l'enregistrement, 0 sans lui.
   */
  parler(graine: string, voix: string, textes: readonly string[]): number {
    const secours = (): void => this.babil(graine, textes.join(' '));
    if (this.enregistre(voix, textes, secours)) return this.lecteur.duree(voix, textes);
    this.taire();
    secours();
    return 0;
  }

  /** La voix du journal lit : enregistrement, sinon Web Speech (option). */
  dire(textes: readonly string[]): void {
    const secours = (): void => this.synthese(textes.join('. '));
    if (this.enregistre(VOIX_JOURNAL, textes, secours)) return;
    this.taire();
    secours();
  }

  /** Coupe la parole en cours. */
  taire(): void {
    this.lecteur.taire();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  private enregistre(voix: string, textes: readonly string[], secours: () => void): boolean {
    if (!this.ctx || !this.maitre) return false;
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    if (!this.lecteur.jouer(this.ctx, this.maitre, voix, textes, secours)) return false;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    return true;
  }

  /** Babil procédural d'un personnage (syllabes formantées, hauteur propre à la graine). */
  private babil(graine: string, texte: string): void {
    const ctx = this.ctx;
    if (ctx && this.maitre) {
      let h = 0;
      for (const c of graine) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const base = 140 + (h % 140);
      const syll = Math.min(28, Math.ceil(texte.length / 6));
      let t = ctx.currentTime + 0.05;
      for (let i = 0; i < syll; i++) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        const f = base * (1 + (((h >> (i % 16)) & 7) - 3) * 0.06);
        o.frequency.setValueAtTime(f, t);
        o.frequency.linearRampToValueAtTime(f * 0.93, t + 0.11);
        const formant = ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.value = [700, 1100, 1700, 2400][(h + i) % 4]!;
        formant.Q.value = 6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.02);
        g.gain.linearRampToValueAtTime(0, t + 0.12);
        o.connect(formant).connect(g).connect(this.maitre);
        o.start(t);
        o.stop(t + 0.14);
        t += 0.13 + ((h >> i) & 3) * 0.015;
      }
      this.babilJusqua = t;
    }
    this.synthese(texte);
  }

  /** Repli Web Speech (option « voix synthétique »). */
  private synthese(texte: string): void {
    if (!this.voix || typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texte);
    u.lang = 'fr-FR';
    u.rate = 1;
    u.volume = this.volume;
    speechSynthesis.speak(u);
  }

  /** Grondement de la supernova. */
  supernova(): void {
    const ctx = this.ctx;
    if (!ctx || !this.maitre) return;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(18, ctx.currentTime + 4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 4.5);
    o.connect(g).connect(this.maitre);
    o.start();
    o.stop(ctx.currentTime + 4.6);
  }

  /** Petit carillon (connaissance apprise). */
  carillon(): void {
    const ctx = this.ctx;
    if (!ctx || !this.maitre) return;
    [880, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      const t = ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      o.connect(g).connect(this.maitre!);
      o.start(t);
      o.stop(t + 1.3);
    });
  }
}
