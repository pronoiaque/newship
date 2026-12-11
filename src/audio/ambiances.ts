import { VILLAGE } from '../config/valeurs';

/**
 * Ambiances sonores de Claie par quartier (EVO-06 S3). Comme le reste de l'audio du jeu, elles
 * sont **synthétisées** (Web Audio, aucun fichier) : rivière (bruit filtré qui gargouille),
 * atelier (coups de maillet et de poinçon), carillons (coquilles accordées en pentatonique),
 * ruches (bourdonnement battant). Chaque source a des positions dans la combe ; son volume suit
 * la distance de l'auditeur à la plus proche. Le jour et la nuit changent le mélange (l'atelier
 * et les ruches se taisent la nuit).
 */
export type TypeAmbiance = 'riviere' | 'atelier' | 'carillons' | 'ruches';

export interface SourceAmbiance {
  type: TypeAmbiance;
  /** Points (x, z) de la combe ; pour la rivière, les points de son tracé. */
  points: [number, number][];
}

interface Voix {
  type: TypeAmbiance;
  points: [number, number][];
  gain: GainNode;
  prochain: number;
}

/** Distance d'un point à un ensemble de points (ou à une polyligne pour la rivière). */
export function distanceSource(s: SourceAmbiance, x: number, z: number): number {
  let d = Infinity;
  if (s.type === 'riviere') {
    for (let i = 0; i + 1 < s.points.length; i++) {
      const [ax, az] = s.points[i]!;
      const [bx, bz] = s.points[i + 1]!;
      const vx = bx - ax;
      const vz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
      d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t));
    }
  } else for (const [px, pz] of s.points) d = Math.min(d, Math.hypot(x - px, z - pz));
  return d;
}

/** Gain d'une source à la distance d (m), en [0, 1]. */
export function gainDistance(d: number, portee = VILLAGE.ambiancePortee_m): number {
  return 1 / (1 + (d / (portee * 0.35)) ** 2);
}

export class Ambiances {
  private voix: Voix[] = [];
  private bus: GainNode | null = null;
  private bruit: AudioBuffer | null = null;

  constructor(private readonly sources: SourceAmbiance[]) {}

  private construire(ctx: AudioContext, maitre: GainNode): void {
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(maitre);
    this.bus = bus;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = buf.getChannelData(0);
    // Bruit rose approché (filtre de Paul Kellet, version courte).
    let b0 = 0,
      b1 = 0,
      b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029591;
      b1 = 0.985 * b1 + w * 0.032534;
      b2 = 0.95 * b2 + w * 0.048056;
      d[i] = (b0 + b1 + b2 + w * 0.05) * 0.8;
    }
    this.bruit = buf;
    for (const s of this.sources) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(bus);
      const v: Voix = { type: s.type, points: s.points, gain: g, prochain: 0 };
      if (s.type === 'riviere') {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 900;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 520;
        bp.Q.value = 3;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.31;
        const lfoG = ctx.createGain();
        lfoG.gain.value = 260;
        lfo.connect(lfoG).connect(bp.frequency);
        src.connect(lp).connect(g);
        src.connect(bp).connect(g);
        src.start();
        lfo.start();
      } else if (s.type === 'ruches') {
        const filtre = ctx.createBiquadFilter();
        filtre.type = 'bandpass';
        filtre.frequency.value = 420;
        filtre.Q.value = 2;
        const trem = ctx.createGain();
        trem.gain.value = 0.25;
        for (const f of [186, 193, 372]) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = f;
          o.connect(filtre);
          o.start();
        }
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 3.3;
        const lg = ctx.createGain();
        lg.gain.value = 0.12;
        lfo.connect(lg).connect(trem.gain);
        lfo.start();
        filtre.connect(trem).connect(g);
      }
      this.voix.push(v);
    }
  }

  /** Coups ponctuels (atelier, carillons), programmés un peu en avance. */
  private evenement(ctx: AudioContext, v: Voix): void {
    const t = ctx.currentTime + 0.05;
    if (v.type === 'atelier') {
      const src = ctx.createBufferSource();
      src.buffer = this.bruit;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900 + Math.random() * 1600;
      bp.Q.value = 4;
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.9, t);
      e.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      src.connect(bp).connect(e).connect(v.gain);
      src.start(t, Math.random() * 2, 0.12);
      if (Math.random() < 0.4) {
        const o = ctx.createOscillator();
        o.frequency.value = 180 + Math.random() * 80;
        const eo = ctx.createGain();
        eo.gain.setValueAtTime(0.5, t);
        eo.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        o.connect(eo).connect(v.gain);
        o.start(t);
        o.stop(t + 0.16);
      }
      v.prochain = ctx.currentTime + 0.35 + Math.random() * (Math.random() < 0.2 ? 3 : 0.8);
    } else if (v.type === 'carillons') {
      const notes = [1046.5, 1174.7, 1318.5, 1568, 1760];
      const n = 1 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = notes[Math.floor(Math.random() * notes.length)]!;
        const e = ctx.createGain();
        const tk = t + k * (0.08 + Math.random() * 0.15);
        e.gain.setValueAtTime(0.0001, tk);
        e.gain.exponentialRampToValueAtTime(0.25, tk + 0.01);
        e.gain.exponentialRampToValueAtTime(0.001, tk + 2.4);
        o.connect(e).connect(v.gain);
        o.start(tk);
        o.stop(tk + 2.5);
      }
      v.prochain = ctx.currentTime + 1.5 + Math.random() * 4;
    }
  }

  /**
   * À chaque image. `graphe` : celui de l'audio du jeu (null tant qu'il n'a pas démarré) ;
   * (x, z) : auditeur dans la combe ; `actif` : sur Osier et près du village ; `nuit` ∈ [0, 1].
   */
  mettreAJour(
    graphe: { ctx: AudioContext; maitre: GainNode } | null,
    x: number,
    z: number,
    actif: boolean,
    nuit: number,
  ): void {
    if (!graphe) return;
    const { ctx, maitre } = graphe;
    if (!this.bus) this.construire(ctx, maitre);
    const t = ctx.currentTime;
    this.bus!.gain.setTargetAtTime(actif ? VILLAGE.ambianceVolume : 0, t, 0.6);
    if (!actif) return;
    for (const v of this.voix) {
      const g = gainDistance(distanceSource(v, x, z));
      const jour = v.type === 'atelier' || v.type === 'ruches' ? 1 - 0.85 * nuit : 1;
      const niveau = { riviere: 0.5, atelier: 0.35, carillons: 0.3, ruches: 0.12 }[v.type];
      v.gain.gain.setTargetAtTime(g * jour * niveau, t, 0.3);
      if ((v.type === 'atelier' || v.type === 'carillons') && t >= v.prochain && g * jour > 0.02)
        this.evenement(ctx, v);
    }
  }
}
