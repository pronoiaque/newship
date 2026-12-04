import type { Monde } from '../monde/monde';
import type { Vec3 } from '../physics/vec3';

/**
 * Carte du système (touche M) : vue de dessus, orbites tracées depuis les rails (donc exactes),
 * position du joueur, trajectoire prédite, horloge et prochains rendez-vous du lore.
 */
export class Carte {
  private readonly el: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly liste: HTMLElement;
  visible = false;
  zoom = 1;
  private orbites: Map<string, { x: number; z: number }[]> | null = null;

  constructor(
    parent: HTMLElement,
    private readonly monde: Monde,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'ns-carte';
    this.el.hidden = true;
    this.canvas = document.createElement('canvas');
    this.liste = document.createElement('div');
    this.liste.className = 'ns-rdv';
    this.el.append(this.canvas, this.liste);
    parent.appendChild(this.el);
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = Math.min(40, Math.max(0.5, this.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
    });
  }

  basculer(): boolean {
    this.visible = !this.visible;
    this.el.hidden = !this.visible;
    return this.visible;
  }

  private tracerOrbites(): Map<string, { x: number; z: number }[]> {
    const r = this.monde.rails;
    const m = new Map<string, { x: number; z: number }[]>();
    for (const id of r.ids) {
      const pts: { x: number; z: number }[] = [];
      for (let t = 0; t <= r.duree; t += 6) {
        const p = r.position(id, t);
        pts.push({ x: p.x, z: p.z });
      }
      m.set(id, pts);
    }
    return m;
  }

  dessiner(t: number, joueur: Vec3, trajectoire: Vec3[], connus: (id: string) => boolean): void {
    if (!this.visible) return;
    this.orbites ??= this.tracerOrbites();
    const W = (this.canvas.width = this.canvas.clientWidth || 800);
    const H = (this.canvas.height = this.canvas.clientHeight || 600);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#05060c';
    ctx.fillRect(0, 0, W, H);
    // Centrage : sur le joueur quand on zoome, sinon sur l'étoile.
    const echelle = (Math.min(W, H) / 2 / 46000) * this.zoom;
    const cx = this.zoom > 2 ? joueur.x : 0;
    const cz = this.zoom > 2 ? joueur.z : 0;
    const X = (x: number) => W / 2 + (x - cx) * echelle;
    const Y = (z: number) => H / 2 - (z - cz) * echelle;
    const r = this.monde.rails;
    ctx.lineWidth = 1;
    for (const [id, pts] of this.orbites) {
      const d = r.def(id);
      if (d.type === 'etoile') continue;
      ctx.strokeStyle =
        d.parents[0] === 'veilleuse' ? 'rgba(201,166,107,0.28)' : 'rgba(201,166,107,0.12)';
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.z)) : ctx.moveTo(X(p.x), Y(p.z))));
      ctx.stroke();
    }
    // Étoile.
    const rE = r.rayon('veilleuse', t) * echelle;
    ctx.fillStyle = '#ffc27a';
    ctx.beginPath();
    ctx.arc(X(0), Y(0), Math.max(4, rE), 0, Math.PI * 2);
    ctx.fill();
    // Corps.
    ctx.font = `${12 * (Number(getComputedStyle(document.documentElement).getPropertyValue('--ns-texte')) || 1)}px system-ui`;
    for (const id of r.ids) {
      const d = r.def(id);
      if (d.type === 'etoile' || !r.visible(id, t)) continue;
      const p = r.position(id, t);
      const rad = Math.max(2.5, d.rayon * echelle);
      ctx.fillStyle = d.palette[0] ?? '#ccc';
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.z), rad, 0, Math.PI * 2);
      ctx.fill();
      if (d.parents[0] === 'veilleuse' || this.zoom > 4) {
        ctx.fillStyle = connus(`K-${id}`) ? '#e9e2d4' : '#a89a80';
        ctx.fillText(d.nom, X(p.x) + rad + 3, Y(p.z) + 4);
      }
    }
    // Trajectoire prédite.
    ctx.strokeStyle = '#7fd0ff';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    trajectoire.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.z)) : ctx.moveTo(X(p.x), Y(p.z))));
    ctx.stroke();
    ctx.setLineDash([]);
    // Joueur.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(X(joueur.x), Y(joueur.z) - 7);
    ctx.lineTo(X(joueur.x) + 5, Y(joueur.z) + 5);
    ctx.lineTo(X(joueur.x) - 5, Y(joueur.z) + 5);
    ctx.fill();
    // Horloge + prochains rendez-vous.
    const rdv = this.monde.ev
      .rendezVous()
      .filter((x) => x.t >= t)
      .slice(0, 7);
    const mmss = (s: number) =>
      `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    this.liste.innerHTML =
      `<div class="ns-titre">${mmss(t)} — boucle de 22:00</div>` +
      rdv.map((x) => `<div>${mmss(x.t)} · ${x.texte}</div>`).join('') +
      '<div class="ns-aide">molette : zoom · M : fermer</div>';
  }
}
