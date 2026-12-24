import type { Instrument } from './partitions';

/** Les instruments, synthétisés : aucun fichier. Chacun joue une note à l'heure dite. */
export type Joueur = (
  t: number,
  duree: number,
  midi: number,
  force: number,
  sortie: AudioNode,
) => void;

export const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Corde pincée (Karplus-Strong) : un souffle de bruit qui tourne dans une boucle amortie. */
export function cordePincee(hz: number, echantillonnage: number, duree = 3): Float32Array {
  const periode = echantillonnage / hz - 0.5;
  const n = Math.floor(periode);
  const frac = periode - n;
  const x = new Float32Array(Math.floor(duree * echantillonnage));
  let graine = 1 + Math.round(hz * 100);
  let doux = 0;
  for (let i = 0; i <= n; i++) {
    graine = (graine * 16807) % 2147483647;
    // Attaque au doigt : le bruit de départ est déjà adouci.
    doux += 0.45 * ((graine / 2147483647) * 2 - 1 - doux);
    x[i] = doux;
  }
  const moyenne = x.subarray(0, n + 1).reduce((s, v) => s + v, 0) / (n + 1);
  for (let i = 0; i <= n; i++) x[i]! -= moyenne;
  // Même durée de résonance (environ 2 s) à toutes les hauteurs.
  const perte = 10 ** (-3 / (hz * 2.2));
  const lire = (i: number): number => (i < 0 ? 0 : x[i]!);
  for (let i = n + 1; i < x.length; i++) {
    const a = lire(i - n) * (1 - frac) + lire(i - n - 1) * frac;
    const b = lire(i - n - 1) * (1 - frac) + lire(i - n - 2) * frac;
    x[i] = perte * 0.5 * (a + b);
  }
  let max = 0;
  for (const v of x) max = Math.max(max, Math.abs(v));
  const fin = Math.floor(0.05 * echantillonnage);
  for (let i = 0; i < x.length; i++) x[i]! *= Math.min(1, (x.length - i) / fin) / (max || 1);
  return x;
}

const bruitBlanc = (ctx: BaseAudioContext, duree: number): AudioBuffer => {
  const b = ctx.createBuffer(1, Math.ceil(duree * ctx.sampleRate), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
};

/** Salle : un bruit stéréo qui s'éteint et s'assourdit. */
export function salle(ctx: BaseAudioContext, duree: number): AudioBuffer {
  const b = ctx.createBuffer(2, Math.ceil(duree * ctx.sampleRate), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let y = 0;
    for (let i = 0; i < d.length; i++) {
      const k = i / d.length;
      y += (0.5 - 0.42 * k) * (Math.random() * 2 - 1 - y);
      d[i] = y * (1 - k) ** 2.6;
    }
  }
  return b;
}

export function creerInstruments(ctx: BaseAudioContext): Record<Instrument, Joueur> {
  const cordes = new Map<number, AudioBuffer>();
  const cordesEnvers = new Map<number, AudioBuffer>();
  const pincer = (midi: number, envers: boolean): AudioBuffer => {
    const table = envers ? cordesEnvers : cordes;
    let b = table.get(midi);
    if (!b) {
      const x = cordePincee(hertz(midi), ctx.sampleRate);
      b = ctx.createBuffer(1, x.length, ctx.sampleRate);
      b.getChannelData(0).set(envers ? x.reverse() : x);
      table.set(midi, b);
    }
    return b;
  };
  const souffle = bruitBlanc(ctx, 2);
  const enveloppe = (t: number, monte: number, tient: number, tombe: number, v: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + monte);
    g.gain.setValueAtTime(v, Math.max(t + monte, t + tient));
    g.gain.setTargetAtTime(0, Math.max(t + monte, t + tient), tombe / 4);
    return g;
  };
  const oscillateur = (type: OscillatorType, hz: number, t: number, fin: number, desaccord = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.detune.value = desaccord;
    o.start(t);
    o.stop(fin);
    return o;
  };
  const filtre = (type: BiquadFilterType, hz: number, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  };

  return {
    corde(t, _d, midi, v, sortie) {
      const s = ctx.createBufferSource();
      s.buffer = pincer(midi, false);
      const g = ctx.createGain();
      g.gain.value = v * 0.72;
      // Plus on joue fort, plus c'est brillant ; un peu de place dans la stéréo selon la hauteur.
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.5, Math.min(0.5, (midi - 62) / 40));
      s.connect(filtre('lowpass', 1400 + 5000 * v))
        .connect(g)
        .connect(p)
        .connect(sortie);
      s.start(t);
    },

    flute(t, d, midi, v, sortie) {
      const hz = hertz(midi);
      const fin = t + d + 0.6;
      const g = enveloppe(t, 0.09, d * 0.92, 0.35, v * 0.15);
      const corps = oscillateur('sine', hz, t, fin);
      const octave = oscillateur('sine', hz * 2, t, fin);
      const go = ctx.createGain();
      go.gain.value = 0.16;
      // Le vibrato n'arrive qu'une fois la note posée.
      const vib = oscillateur('sine', 4.8, t, fin);
      const gv = ctx.createGain();
      gv.gain.setValueAtTime(0, t);
      gv.gain.linearRampToValueAtTime(hz * 0.005, t + Math.min(0.9, d));
      vib.connect(gv);
      gv.connect(corps.frequency);
      corps.connect(g);
      octave.connect(go).connect(g);
      const air = ctx.createBufferSource();
      air.buffer = souffle;
      air.loop = true;
      const ga = ctx.createGain();
      ga.gain.setValueAtTime(0.5, t);
      ga.gain.setTargetAtTime(0.13, t + 0.04, 0.05);
      air
        .connect(filtre('bandpass', hz * 2, 3))
        .connect(ga)
        .connect(g);
      air.start(t);
      air.stop(fin);
      g.connect(sortie);
    },

    cloche(t, d, midi, v, sortie) {
      const hz = hertz(midi);
      // Partiels d'une petite cloche : l'aigu s'éteint d'abord.
      for (const [k, force, tenue] of [
        [1, 1, 1],
        [2.0, 0.35, 0.6],
        [2.76, 0.3, 0.4],
        [5.4, 0.12, 0.15],
      ] as const) {
        if (hz * k > 12000) continue;
        const long = d * tenue;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v * force * 0.3, t + 0.004);
        g.gain.exponentialRampToValueAtTime(1e-4, t + long);
        oscillateur('sine', hz * k, t, t + long)
          .connect(g)
          .connect(sortie);
      }
    },

    envers(t, d, midi, v, sortie) {
      // La corde lue à l'envers : elle enfle pendant toute la note et se coupe sur son attaque.
      const s = ctx.createBufferSource();
      s.buffer = pincer(midi, true);
      const long = Math.min(d, s.buffer.duration);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * 0.75, t + Math.min(0.2, long / 3));
      s.connect(filtre('lowpass', 1600 + 3500 * v))
        .connect(g)
        .connect(sortie);
      s.start(t, s.buffer.duration - long);
    },

    souffle(t, d, midi, v, sortie) {
      // Une bouffée d'air : un bruit filtré dont la hauteur retombe.
      const s = ctx.createBufferSource();
      s.buffer = souffle;
      s.loop = true;
      const f = filtre('bandpass', hertz(midi) * 3, 1.4);
      f.frequency.setValueAtTime(hertz(midi) * 3, t);
      f.frequency.exponentialRampToValueAtTime(hertz(midi) * 1.5, t + d);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * 0.3, t + 0.05);
      g.gain.exponentialRampToValueAtTime(1e-3, t + d);
      s.connect(f).connect(g).connect(sortie);
      s.start(t, (midi * 0.13) % 1.5);
      s.stop(t + d);
    },

    nappe(t, d, midi, v, sortie) {
      const hz = hertz(midi);
      const monte = Math.min(1.6, d * 0.4);
      const g = enveloppe(t, monte, d, 2.2, v * 0.1);
      const f = filtre('lowpass', 500, 0.5);
      f.frequency.setValueAtTime(350, t);
      f.frequency.linearRampToValueAtTime(900, t + d * 0.55);
      f.frequency.linearRampToValueAtTime(450, t + d);
      for (const [cote, desaccord] of [
        [-0.6, -7],
        [0.6, 7],
      ] as const) {
        const p = ctx.createStereoPanner();
        p.pan.value = cote;
        oscillateur('sawtooth', hz, t, t + d + 2.4, desaccord)
          .connect(p)
          .connect(f);
      }
      f.connect(g).connect(sortie);
    },

    basse(t, d, midi, v, sortie) {
      const g = enveloppe(t, Math.min(0.03 + d * 0.04, 0.4), d * 0.8, 0.8, v * 0.3);
      const fin = t + d + 1;
      oscillateur('sine', hertz(midi), t, fin).connect(g);
      // Une octave au-dessus, pour les petits haut-parleurs.
      const h = ctx.createGain();
      h.gain.value = 0.22;
      oscillateur('triangle', hertz(midi) * 2, t, fin)
        .connect(h)
        .connect(g);
      g.connect(sortie);
    },

    verre(t, d, midi, v, sortie) {
      // Verre frotté : l'attaque est lente, le son presque pur, et il tremble un peu.
      const hz = hertz(midi);
      const fin = t + d + 1.4;
      const g = enveloppe(t, Math.min(0.35, d * 0.4), d * 0.9, 1.3, v * 0.16);
      const tremble = ctx.createGain();
      tremble.gain.value = 0.88;
      const lfo = oscillateur('sine', 5.3, t, fin);
      const profondeur = ctx.createGain();
      profondeur.gain.value = 0.12;
      lfo.connect(profondeur).connect(tremble.gain);
      for (const [k, force, cents] of [
        [1, 0.75, -3],
        [1, 0.75, 3],
        [3, 0.05, 0],
      ] as const) {
        const f = ctx.createGain();
        f.gain.value = force;
        oscillateur('sine', hz * k, t, fin, cents)
          .connect(f)
          .connect(tremble);
      }
      tremble.connect(g).connect(sortie);
    },

    bois(t, _d, midi, v, sortie) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(v * 0.6, t);
      g.gain.exponentialRampToValueAtTime(1e-4, t + 0.12);
      const o = oscillateur('triangle', hertz(midi), t, t + 0.14);
      o.frequency.setValueAtTime(hertz(midi) * 1.5, t);
      o.frequency.exponentialRampToValueAtTime(hertz(midi), t + 0.02);
      o.connect(filtre('bandpass', hertz(midi), 1.5))
        .connect(g)
        .connect(sortie);
    },
  };
}
