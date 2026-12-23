import { BORD } from '../config/valeurs';

/**
 * Le son de la cabine : le poêle qui ronfle et crépite, l'osier qui craque. Synthétisé, comme le
 * reste. Monte quand on est dedans ; les bruits du dehors passent, eux, par `Audio.dehors`.
 */
export class SonCabine {
  private readonly gain: GainNode;
  private readonly bruit: AudioBuffer;
  private prochain = 0;

  constructor(
    private readonly ctx: AudioContext,
    sortie: AudioNode,
  ) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(sortie);
    this.bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.bruit.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      b = 0.985 * b + (Math.random() * 2 - 1) * 0.12;
      d[i] = b;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.bruit;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 210;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(f).connect(g).connect(this.gain);
    src.start();
  }

  /** Un claquement bref (braise) ou un craquement grave (bois, osier). */
  private bruiter(bois: boolean): void {
    const { ctx } = this;
    const t = ctx.currentTime + 0.02;
    const src = ctx.createBufferSource();
    src.buffer = this.bruit;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = bois ? 160 + Math.random() * 120 : 1400 + Math.random() * 2200;
    f.Q.value = bois ? 9 : 3;
    const e = ctx.createGain();
    const duree = bois ? 0.22 : 0.03;
    e.gain.setValueAtTime(bois ? 0.9 : 1.6, t);
    e.gain.exponentialRampToValueAtTime(0.001, t + duree);
    src.connect(f).connect(e).connect(this.gain);
    src.start(t, Math.random() * 1.5, duree + 0.02);
  }

  /** `k` : 0 dehors, 1 dans la cabine. */
  mettreAJour(k: number): void {
    const t = this.ctx.currentTime;
    this.gain.gain.setTargetAtTime(k * 0.16, t, BORD.fondu_s / 3);
    if (k < 0.1 || t < this.prochain) return;
    this.bruiter(Math.random() < 0.18);
    this.prochain = t + 0.08 + Math.random() ** 2 * 1.4;
  }
}
