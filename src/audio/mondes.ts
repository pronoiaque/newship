/**
 * Sons des autres mondes (EVO-07), synthétisés comme le reste. Sur Lisière, on doit pouvoir suivre
 * l'aube les yeux fermés : la nuit craque, l'aube goutte puis ruisselle, le jour bourdonne. Sous
 * terre, la roche souffle ; les Tours de fil montent d'une note quand elles chauffent ; sur
 * Escarbille, les bouches sifflent avant de gronder.
 */
export interface Melange {
  /** Volumes de fond, de 0 à 1. */
  ruissellement: number;
  bourdon: number;
  souffleChaud: number;
  harpes: number;
  /** Hauteur des harpes : 1 à froid, plus au chaud. */
  noteHarpes: number;
  sifflement: number;
  grondement: number;
  /** Craquements et gouttes par seconde. */
  craquements: number;
  gouttes: number;
}

export const SILENCE: Melange = {
  ruissellement: 0,
  bourdon: 0,
  souffleChaud: 0,
  harpes: 0,
  noteHarpes: 1,
  sifflement: 0,
  grondement: 0,
  craquements: 0,
  gouttes: 0,
};

const sat = (x: number): number => Math.min(1, Math.max(0, x));

/** `d` : distance aux Tours de fil (m) ; `sousTerre` de 0 à 1. */
export function melangeLisiere(
  m: { phase: 'jour' | 'bande' | 'nuit'; eclaire: boolean; depuis: number; givre: number },
  sousTerre: number,
  d: number,
): Melange {
  const dehors = 1 - 0.9 * sousTerre;
  const fonte = m.eclaire ? 4 * m.givre * (1 - m.givre) : 0;
  const chaud = m.eclaire ? sat(m.depuis / 300) : sat(1 - m.depuis / 300);
  return {
    ...SILENCE,
    craquements: (m.phase === 'nuit' ? 0.35 + 0.9 * sat(1 - m.depuis / 200) : 0) * dehors,
    gouttes: (m.eclaire && m.givre > 0.02 ? 1.5 + 5 * fonte : 0) * dehors,
    ruissellement: fonte * dehors,
    bourdon: (m.phase === 'jour' ? 1 : 0) * dehors,
    souffleChaud: sousTerre,
    harpes: (sat(1 - d / 160) * (0.25 + 0.75 * chaud) * dehors) ** 1.5,
    noteHarpes: 1 + 0.35 * chaud,
  };
}

/** `depuis` : temps depuis le début du dernier jet ; `d` : distance à la bouche la plus proche. */
export function melangeJets(
  depuis: number,
  periode: number,
  duree: number,
  annonce: number,
  d: number,
): Melange {
  const pres = 1 / (1 + (d / 25) ** 2);
  const avant = periode - depuis;
  return {
    ...SILENCE,
    sifflement: avant < annonce ? pres * (1 - avant / annonce) : 0,
    grondement: depuis < duree ? pres * sat((duree - depuis) / 1.5) : 0,
  };
}

const HARPES = [98, 130.8, 146.8, 196, 220];

export class SonMondes {
  private noeuds: Record<
    'bus' | 'ruissellement' | 'bourdon' | 'souffleChaud' | 'harpes' | 'sifflement' | 'grondement',
    GainNode
  > | null = null;
  private cordes: OscillatorNode[] = [];
  private bruit: AudioBuffer | null = null;
  private prochain = { craquements: 0, gouttes: 0 };

  private construire(ctx: AudioContext, maitre: GainNode): NonNullable<SonMondes['noeuds']> {
    const gain = (vers: AudioNode): GainNode => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(vers);
      return g;
    };
    const bus = gain(maitre);
    bus.gain.value = 1;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.bruit = buf;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.start();
    const filtre = (type: BiquadFilterType, f: number, q: number): GainNode => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      const g = gain(bus);
      src.connect(b).connect(g);
      return g;
    };
    const bourdon = gain(bus);
    const doux = ctx.createBiquadFilter();
    doux.type = 'lowpass';
    doux.frequency.value = 180;
    doux.connect(bourdon);
    for (const f of [61, 61.7, 122.9]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(doux);
      o.start();
    }
    const harpes = gain(bus);
    this.cordes = HARPES.map((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.2;
      // Chaque corde respire à son rythme.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07 + 0.031 * i;
      const p = ctx.createGain();
      p.gain.value = 0.16;
      lfo.connect(p).connect(g.gain);
      lfo.start();
      o.connect(g).connect(harpes);
      o.start();
      return o;
    });
    return {
      bus,
      bourdon,
      harpes,
      ruissellement: filtre('bandpass', 1400, 0.8),
      souffleChaud: filtre('lowpass', 210, 0.4),
      sifflement: filtre('bandpass', 3100, 9),
      grondement: filtre('lowpass', 340, 0.6),
    };
  }

  private coup(ctx: AudioContext, vers: GainNode, goutte: boolean): void {
    const t = ctx.currentTime + 0.03;
    const e = ctx.createGain();
    const v = 0.03 + Math.random() * 0.06;
    e.connect(vers);
    if (goutte) {
      const o = ctx.createOscillator();
      const f = 900 + Math.random() * 1500;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.7, t + 0.05);
      e.gain.setValueAtTime(v, t);
      e.gain.exponentialRampToValueAtTime(0.0005, t + 0.09);
      o.connect(e);
      o.start(t);
      o.stop(t + 0.1);
      return;
    }
    const s = ctx.createBufferSource();
    s.buffer = this.bruit;
    const b = ctx.createBiquadFilter();
    b.type = 'bandpass';
    b.frequency.value = 500 + Math.random() * 2200;
    b.Q.value = 7;
    const duree = 0.04 + Math.random() * 0.12;
    e.gain.setValueAtTime(v * 4, t);
    e.gain.exponentialRampToValueAtTime(0.0005, t + duree);
    s.connect(b).connect(e);
    s.start(t, Math.random() * 2, duree);
  }

  /** À chaque image ; `null` : aucun de ces mondes n'est proche. */
  mettreAJour(graphe: { ctx: AudioContext; maitre: GainNode } | null, m: Melange | null): void {
    if (!graphe || (!m && !this.noeuds)) return;
    const { ctx, maitre } = graphe;
    this.noeuds ??= this.construire(ctx, maitre);
    const n = this.noeuds;
    const t = ctx.currentTime;
    const x = m ?? SILENCE;
    const regler = (g: GainNode, v: number, tau = 0.4): void => {
      g.gain.setTargetAtTime(v, t, tau);
    };
    regler(n.ruissellement, x.ruissellement * 0.09);
    regler(n.bourdon, x.bourdon * 0.05);
    regler(n.souffleChaud, x.souffleChaud * 0.22);
    regler(n.harpes, x.harpes * 0.16);
    regler(n.sifflement, x.sifflement * 0.3, 0.1);
    regler(n.grondement, x.grondement * 0.9, 0.08);
    this.cordes.forEach((o, i) => o.frequency.setTargetAtTime(HARPES[i]! * x.noteHarpes, t, 2));
    for (const k of ['craquements', 'gouttes'] as const) {
      if (x[k] <= 0.01) this.prochain[k] = t + 0.3;
      else if (t >= this.prochain[k]) {
        this.coup(ctx, n.bus, k === 'gouttes');
        this.prochain[k] = t - Math.log(1 - Math.random() * 0.98) / x[k];
      }
    }
  }
}
