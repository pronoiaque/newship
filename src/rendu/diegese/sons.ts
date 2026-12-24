/** Petits sons des objets portés, synthétisés sur le graphe audio du jeu. */
type Graphe = { ctx: AudioContext; maitre: GainNode };

export class Sons {
  private prochain = 0;

  constructor(private readonly graphe: () => Graphe | null) {}

  private note(f: number, duree: number, volume: number, retard = 0): void {
    const g = this.graphe();
    if (!g) return;
    const t = g.ctx.currentTime + retard;
    const o = g.ctx.createOscillator();
    o.frequency.value = f;
    const v = g.ctx.createGain();
    v.gain.setValueAtTime(volume, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + duree);
    o.connect(v).connect(g.maitre);
    o.start(t);
    o.stop(t + duree);
  }

  private souffle(f: number, duree: number, volume: number, retard = 0): void {
    const g = this.graphe();
    if (!g) return;
    const n = Math.ceil(g.ctx.sampleRate * duree);
    const b = g.ctx.createBuffer(1, n, g.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / n) * Math.PI);
    const s = g.ctx.createBufferSource();
    s.buffer = b;
    const q = g.ctx.createBiquadFilter();
    q.type = 'bandpass';
    q.frequency.value = f;
    const v = g.ctx.createGain();
    v.gain.value = volume;
    s.connect(q).connect(v).connect(g.maitre);
    s.start(g.ctx.currentTime + retard);
  }

  /** La plume court sur la page. */
  plume(): void {
    for (let i = 0; i < 7; i++)
      this.souffle(3200 + (i % 3) * 500, 0.12, 0.1, i * 0.19 + (i % 2) * 0.05);
  }

  /** Perle du bracelet : un message. */
  perle(): void {
    this.note(1175, 0.5, 0.06);
  }

  /** Alerte d'air : tintement et souffle court, de plus en plus serrés. */
  alerteAir(niveau: 0 | 1 | 2, t_ms: number): void {
    if (!niveau || t_ms < this.prochain) return;
    this.prochain = t_ms + (niveau === 2 ? 1100 : 3200);
    this.note(740, 0.7, 0.1);
    this.note(622, 0.8, 0.08, 0.16);
    this.souffle(900, 0.45, 0.16, 0.3);
  }

  /** Le verre travaille sous la pression : un craquement sec, plus grave à mesure qu'il cède. */
  verre(pression: number): void {
    this.souffle(5200 - 2600 * pression, 0.05, 0.3);
    this.souffle(2400 - 1500 * pression, 0.09, 0.25, 0.05);
    this.note(150 - 70 * pression, 0.4, 0.12, 0.03);
  }

  /** Le tambour du Quêteur tombe dans son cran. */
  cran(): void {
    this.souffle(1700, 0.035, 0.3);
    this.souffle(850, 0.06, 0.32, 0.045);
    this.note(196, 0.09, 0.05, 0.045);
  }

  /** La griffe se referme sur la cible, ou la lâche. */
  griffe(fermee: boolean): void {
    this.souffle(fermee ? 2600 : 1500, 0.03, 0.3);
    this.note(fermee ? 1568 : 784, 0.22, 0.06, 0.02);
    if (fermee) this.note(2349, 0.3, 0.03, 0.05);
  }

  /** Grelot du pupitre : on descend trop vite. */
  alerteVol(actif: boolean, t_ms: number): void {
    if (!actif || t_ms < this.prochain) return;
    this.prochain = t_ms + 520;
    this.note(988, 0.25, 0.1);
    this.note(1319, 0.2, 0.06, 0.09);
  }
}
