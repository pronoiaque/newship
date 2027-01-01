import { FAUNE } from '../config/valeurs';
import type { Cri, NomCri } from '../monde/faune/cris';
import { type Vec3, dot, length, sub } from '../physics/vec3';

/**
 * La voix des bêtes (EVO-19), synthétisée comme le reste : aucun fichier. Chaque cri est un son bref,
 * placé dans l'espace, qui se débranche seul. Rien ne tourne quand aucune bête n'est proche.
 */

/** Portée (m), volume et durée (s) de chaque cri. */
const CRIS: Record<NomCri, { portee_m: number; volume: number; duree_s: number }> = {
  meugle: { portee_m: 90, volume: 0.5, duree_s: 1.5 },
  mache: { portee_m: 16, volume: 0.25, duree_s: 0.34 },
  ailes: { portee_m: 150, volume: 0.2, duree_s: 1 },
  trille: { portee_m: 180, volume: 0.07, duree_s: 0.34 },
  trilleEnvers: { portee_m: 180, volume: 0.07, duree_s: 0.34 },
  jaillit: { portee_m: 50, volume: 0.24, duree_s: 0.32 },
  plonge: { portee_m: 55, volume: 0.16, duree_s: 0.3 },
  question: { portee_m: 40, volume: 0.07, duree_s: 0.95 },
  alarme: { portee_m: 50, volume: 0.07, duree_s: 0.55 },
  bond: { portee_m: 14, volume: 0.05, duree_s: 0.09 },
};

export interface Oreille {
  /** Place de l'œil et direction de sa droite, dans le repère du corps. */
  p: Vec3;
  droite: Vec3;
}

/** Volume, côté (−1 gauche, 1 droite) et coupure d'un cri pour cette oreille ; null : inaudible. */
export function placer(c: Cri, o: Oreille): { gain: number; pan: number; coupure: number } | null {
  const v = sub(c.p, o.p);
  const d = length(v);
  const { portee_m, volume } = CRIS[c.nom];
  const loin = d / portee_m;
  if (loin >= 1) return null;
  return {
    // S'éteint tout à fait au bord de la portée : rien n'apparaît d'un coup.
    gain: (volume * c.force * (1 - loin * loin)) / (1 + (loin / 0.35) ** 2),
    pan: 0.8 * (dot(v, o.droite) / (d || 1)) * Math.min(1, d / 2),
    coupure: 16000 / (1 + 3 * loin),
  };
}

const bruits = new WeakMap<BaseAudioContext, AudioBuffer>();
function bruit(ctx: BaseAudioContext): AudioBuffer {
  let b = bruits.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    bruits.set(ctx, b);
  }
  return b;
}

/** Fait sonner un cri à l'instant `t` ; rend la source qui s'arrête la dernière. */
export function crier(
  ctx: BaseAudioContext,
  vers: AudioNode,
  c: Pick<Cri, 'nom' | 'hauteur'>,
  t: number,
): AudioScheduledSourceNode {
  const { duree_s: D } = CRIS[c.nom];
  const h = c.hauteur;
  /** Enveloppe : de zéro à `v` en `monte` secondes, puis retour. */
  const forme = (v: number, t0: number, monte: number, duree: number): GainNode => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + monte);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    g.connect(vers);
    return g;
  };
  const filtre = (type: BiquadFilterType, f0: number, q: number, f1 = f0, duree = D, t0 = t) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f0, t0);
    b.frequency.exponentialRampToValueAtTime(f1, t0 + duree);
    return b;
  };
  const souffle = (vers2: AudioNode, t0: number, duree: number): AudioBufferSourceNode => {
    const s = ctx.createBufferSource();
    s.buffer = bruit(ctx);
    s.connect(vers2);
    s.start(t0, Math.random() * (1.9 - duree), duree);
    return s;
  };
  const onde = (type: OscillatorType, t0: number, duree: number, ...hz: number[]) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz[0]!, t0);
    hz.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t0 + (duree * (i + 1)) / (hz.length - 1))); // prettier-ignore
    o.start(t0);
    o.stop(t0 + duree);
    return o;
  };
  switch (c.nom) {
    case 'meugle': {
      // « Trrr-ouuu-vh » : un roulement, une voyelle qui descend, un souffle.
      const voix = onde('sawtooth', t, 1.25, 104 * h, 128 * h, 112 * h, 84 * h);
      const roule = ctx.createGain();
      roule.gain.value = 0.6;
      const langue = onde('square', t, 0.24, 26);
      const prof = ctx.createGain();
      prof.gain.value = 0.4;
      langue.connect(prof).connect(roule.gain);
      const e = forme(1, t, 0.09, 1.25);
      voix.connect(roule);
      for (const [f, q, v] of [[300, 4, 1.5], [720, 7, 0.7], [2200, 5, 0.12]] as const) {
        const g = ctx.createGain();
        g.gain.value = v;
        roule.connect(filtre('bandpass', f * Math.sqrt(h), q)).connect(g).connect(e);
      } // prettier-ignore
      const fin = filtre('bandpass', 900, 0.8, 500, 0.45, t + 1.05);
      fin.connect(forme(0.22, t + 1.05, 0.12, 0.45));
      return souffle(fin, t + 1.05, 0.45);
    }
    case 'mache': {
      // Du lichen sec : trois craquements serrés.
      let s!: AudioBufferSourceNode;
      [0, 0.07, 0.17].forEach((x, i) => {
        const f = filtre('bandpass', (1900 - 350 * i) * h, 2.5);
        f.connect(forme(1.4 - 0.3 * i, t + x, 0.006, 0.07));
        s = souffle(f, t + x, 0.08);
      });
      return s;
    }
    case 'ailes': {
      const f = filtre('bandpass', 750 * h, 0.7, 1250 * h);
      f.connect(forme(0.8, t, 0.45, D));
      return souffle(f, t, D);
    }
    case 'trille':
    case 'trilleEnvers': {
      // Trois notes glissées. À rebours, chacune enfle puis se coupe net, et monte au lieu de descendre.
      const envers = c.nom === 'trilleEnvers';
      let o!: OscillatorNode;
      for (let i = 0; i < 3; i++) {
        const t0 = t + 0.1 * i;
        const hz = 2349 * h * [1, 1.125, 0.944][envers ? 2 - i : i]!;
        o = onde('sine', t0, 0.1, ...(envers ? [hz * 0.84, hz] : [hz, hz * 0.84]));
        o.connect(forme(0.8, t0, envers ? 0.088 : 0.012, 0.1));
      }
      return o;
    }
    case 'jaillit': {
      // L'étoffe s'ouvre : un froissement qui monte.
      const f = filtre('bandpass', 500 * h, 1.6, 2800 * h);
      f.connect(forme(1.2, t, 0.1, D));
      return souffle(f, t, D);
    }
    case 'plonge': {
      // Le coup sourd d'une main sur un édredon.
      const o = onde('sine', t, 0.26, 130 * h, 48 * h);
      o.connect(forme(1, t, 0.008, 0.26));
      const f = filtre('lowpass', 900, 0.5, 200);
      f.connect(forme(0.5, t, 0.01, D));
      return souffle(f, t, D);
    }
    case 'question': {
      // Deux coups de diapason, le second plus haut : « hein ? »
      onde('sine', t, 0.5, 587.3 * h).connect(forme(0.8, t, 0.006, 0.5));
      const o = onde('sine', t + 0.16, 0.79, 783.1 * h, 881 * h, 881 * h);
      o.connect(forme(1, t + 0.16, 0.006, 0.79));
      return o;
    }
    case 'alarme': {
      let o!: OscillatorNode;
      [1.5, 1.25, 1, 0.75].forEach((r, i) => {
        o = onde('triangle', t + 0.07 * i, 0.3, 1174.7 * h * r);
        o.connect(forme(0.7, t + 0.07 * i, 0.004, 0.3));
      });
      return o;
    }
    case 'bond': {
      // Une patte sur le cristal.
      const o = onde('sine', t, D, 2349 * h, 2100 * h);
      o.connect(forme(0.8, t, 0.003, D));
      return o;
    }
  }
}

export class SonFaune {
  private enCours = 0;

  /** À chaque image. `etouffe` : 1 quand le joueur est sous terre. */
  jouer(graphe: { ctx: AudioContext; maitre: GainNode } | null, cris: readonly Cri[], o: Oreille, etouffe = 0): void {
    // Contexte suspendu : son horloge est arrêtée, tout partirait ensemble au retour.
    if (!graphe || graphe.ctx.state !== 'running') return;
    const { ctx, maitre } = graphe;
    for (const c of cris) {
      const x = placer(c, o);
      const gain = x ? x.gain * (1 - 0.9 * etouffe) : 0;
      if (!x || gain < 0.0008 || this.enCours >= FAUNE.sons.max) continue;
      const entree = ctx.createBiquadFilter();
      entree.type = 'lowpass';
      entree.frequency.value = x.coupure;
      const g = ctx.createGain();
      g.gain.value = gain;
      const cote = ctx.createStereoPanner();
      cote.pan.value = x.pan;
      entree.connect(g).connect(cote).connect(maitre);
      this.enCours++;
      crier(ctx, entree, c, ctx.currentTime + 0.05).onended = () => {
        this.enCours--;
        cote.disconnect();
      };
    }
  } // prettier-ignore
}
