export interface InfosDebug {
  rendu: string;
  fps: number;
  drawCalls: number;
  scaling: number;
  scalingAuto: boolean;
  /** Lignes fournies par le jeu (horloge, mode, corps, tuiles…). */
  lignes: string[];
}

/** Overlay de debug (§4.1) : fps, draw calls, scaling courant, état du jeu. Basculé par F3. */
export class DebugOverlay {
  private readonly el: HTMLElement;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('pre');
    this.el.id = 'debug';
    // Caché par défaut pour le joueur ; visible avec ?debug ou sous automatisation (tests).
    const voir = new URLSearchParams(location.search).has('debug') || navigator.webdriver;
    if (!voir) this.el.classList.add('cache');
    parent.appendChild(this.el);
  }

  update(i: InfosDebug): void {
    this.el.textContent =
      `${i.rendu} · ${i.fps.toFixed(0)} i/s · ${i.drawCalls} draw calls · scaling ${i.scaling.toFixed(2)}${i.scalingAuto ? ' (auto)' : ''}\n` +
      i.lignes.join('\n');
  }
}
