import type { Universe } from '../content/schema';
import type { Savoir } from '../jeu/savoir';

/**
 * Journal en graphe par arc (touche J) : une colonne par arc, un nœud par lieu (visité ou
 * pressenti par un indice), une arête quand un lieu requiert une connaissance révélée ailleurs.
 * Les lieux inconnus restent des silhouettes « ? » : le graphe dit où chercher, pas quoi.
 */
export class Journal {
  private readonly el: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly detail: HTMLElement;
  visible = false;
  private noeuds: { id: string; x: number; y: number; r: number }[] = [];
  private selection: string | null = null;

  constructor(
    parent: HTMLElement,
    private readonly u: Universe,
    private readonly savoir: Savoir,
    private readonly lire: (texte: string) => void,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'ns-journal';
    this.el.hidden = true;
    this.canvas = document.createElement('canvas');
    this.detail = document.createElement('div');
    this.detail.className = 'ns-detail';
    this.el.append(this.canvas, this.detail);
    parent.appendChild(this.el);
    this.canvas.addEventListener('click', (e) => {
      const b = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - b.left) / b.width) * this.canvas.width;
      const y = ((e.clientY - b.top) / b.height) * this.canvas.height;
      const n = this.noeuds.find((k) => Math.hypot(k.x - x, k.y - y) < k.r + 4);
      this.selection = n?.id ?? null;
      this.dessiner();
    });
  }

  basculer(): boolean {
    this.visible = !this.visible;
    this.el.hidden = !this.visible;
    if (this.visible) this.dessiner();
    return this.visible;
  }

  dessiner(): void {
    if (!this.visible) return;
    const W = (this.canvas.width = this.canvas.clientWidth || 900);
    const H = (this.canvas.height = this.canvas.clientHeight || 600);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#120d08';
    ctx.fillRect(0, 0, W, H);
    const arcs = this.u.arcs;
    const col = W / arcs.length;
    const pos = new Map<string, { x: number; y: number }>();
    const revelePar = new Map<string, string>();
    for (const l of this.u.lieux) for (const r of l.revele) revelePar.set(r, l.id);
    this.noeuds = [];
    const prog = this.savoir.progression();
    arcs.forEach((a, i) => {
      const lieux = this.u.lieux.filter((l) => l.arc === a.id);
      const pas = (H - 110) / Math.max(1, lieux.length);
      // En-têtes étagés sur deux rangs (11 colonnes ne tiennent pas sur une ligne).
      const y0 = i % 2 === 0 ? 20 : 40;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c9a66b';
      ctx.font = '12px system-ui';
      ctx.fillText(a.nom, col * (i + 0.5), y0, col * 1.8);
      const p = prog[i];
      if (p) {
        ctx.fillStyle = '#8a7650';
        ctx.font = '10px system-ui';
        ctx.fillText(`${p.connu}/${p.total}`, col * (i + 0.5), y0 + 12);
      }
      ctx.strokeStyle = 'rgba(201,166,107,0.08)';
      ctx.beginPath();
      ctx.moveTo(col * (i + 1), 60);
      ctx.lineTo(col * (i + 1), H - 10);
      ctx.stroke();
      lieux.forEach((l, j) =>
        pos.set(l.id, { x: col * (i + 0.5) + ((j % 2) - 0.5) * col * 0.35, y: 70 + j * pas }),
      );
    });
    // Arêtes : connaissance requise -> lieu.
    ctx.lineWidth = 1;
    for (const l of this.u.lieux) {
      const b = pos.get(l.id)!;
      for (const r of l.requis) {
        const src = revelePar.get(r) ?? (r.startsWith('K-') ? r.slice(2) : null);
        const a = src ? pos.get(src) : undefined;
        if (!a) continue;
        const connu = this.savoir.connait(r);
        if (!connu && !this.savoir.aVisite(l.id)) continue;
        ctx.strokeStyle = connu ? 'rgba(143,211,255,0.45)' : 'rgba(201,166,107,0.18)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    for (const l of this.u.lieux) {
      const p = pos.get(l.id)!;
      const visite = this.savoir.aVisite(l.id);
      const pressenti = !visite && l.requis.some((r) => this.savoir.connait(r));
      if (!visite && !pressenti) continue;
      const r = l.critique ? 6 : 4;
      ctx.fillStyle = visite
        ? l.revele.every((x) => this.savoir.connait(x))
          ? '#8fd3ff'
          : '#ffcf7a'
        : '#4b3b28';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (this.selection === l.id) {
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
      this.noeuds.push({ id: l.id, x: p.x, y: p.y, r });
    }
    const n = this.savoir.connus().filter((x) => !x.startsWith('K-')).length;
    if (this.noeuds.length === 0) {
      ctx.fillStyle = '#8a7650';
      ctx.font = 'italic 16px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Pages blanches. Ce que tu découvriras ici survivra à la boucle.', W / 2, H / 2);
    }
    const sel = this.u.lieux.find((l) => l.id === this.selection);
    if (sel) {
      const textes = sel.revele
        .filter((x) => this.savoir.connait(x))
        .map((x) => `<p>${this.savoir.texte(x)}</p>`);
      this.detail.innerHTML = `<div class="ns-titre">${this.savoir.aVisite(sel.id) ? sel.nom : '?'}</div><p><i>${sel.indice}</i></p>${textes.join('')}`;
      this.lire(
        [
          sel.nom,
          ...sel.revele.filter((x) => this.savoir.connait(x)).map((x) => this.savoir.texte(x)),
        ].join('. '),
      );
    } else {
      this.detail.innerHTML = `<div class="ns-titre">Journal — ${n} connaissances · boucle ${this.savoir.boucles + 1}</div><p>Cliquer un nœud pour relire. Bleu : compris. Ambre : il manque quelque chose. J : fermer.</p>`;
    }
  }
}
