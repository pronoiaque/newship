export interface InfosDebug {
  rendu: string;
  fps: number;
  drawCalls: number;
  scaling: number;
  scalingAuto: boolean;
  vitesse: string;
  enPause: boolean;
  temps_s: number;
  cible: string;
  distanceCible: number;
  recentrages: number;
}

const mmss = (s: number): string => {
  const t = Math.max(0, Math.floor(s));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

const km = (m: number): string => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m.toFixed(0)} m`);

/** Overlay de debug (§4.1) : fps, draw calls, scaling courant, LOD actif. Basculé par F3. */
export class DebugOverlay {
  private readonly el: HTMLElement;
  visible = true;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('pre');
    this.el.id = 'debug';
    parent.appendChild(this.el);
  }

  basculer(): void {
    this.visible = !this.visible;
    this.el.style.display = this.visible ? '' : 'none';
  }

  update(i: InfosDebug): void {
    if (!this.visible) return;
    this.el.textContent =
      `${i.rendu} · ${i.fps.toFixed(0)} i/s · ${i.drawCalls} draw calls\n` +
      `scaling ${i.scaling.toFixed(2)}${i.scalingAuto ? ' (auto)' : ''} · LOD — (M1)\n` +
      `T+ ${mmss(i.temps_s)} · ${i.vitesse}${i.enPause ? ' · PAUSE' : ''}\n` +
      `cible : ${i.cible} · ${km(i.distanceCible)} · recentrages ${i.recentrages}`;
  }
}
