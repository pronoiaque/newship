import type { Monde } from '../monde/monde';
import type { Vec3 } from '../physics/vec3';
import { type Ctx, TEINTES, ajuster, ecrire, mmss, police, toile } from './dessin';

export const CARTE_PX = { l: 1024, h: 768 } as const;
/** Largeur de la toile du système ; le reste porte l'heure et les rendez-vous. */
const L = 724;

/**
 * La carte de toile (touche M), tenue à deux mains : vue de dessus, orbites brodées depuis les
 * rails (donc exactes), position du joueur, trajectoire prédite, horloge et prochains rendez-vous.
 */
export class Carte {
  visible = false;
  zoom = 1;
  private orbites: Map<string, { x: number; z: number }[]> | null = null;

  constructor(private readonly monde: Monde) {
    if (typeof window === 'undefined') return;
    window.addEventListener('wheel', (e) => {
      if (this.visible) this.zoomer(e.deltaY < 0 ? 1.2 : 1 / 1.2);
    });
  }

  zoomer(k: number): void {
    this.zoom = Math.min(40, Math.max(0.5, this.zoom * k));
  }

  basculer(): boolean {
    this.visible = !this.visible;
    return this.visible;
  }

  /** La carte bouge lentement : deux images par seconde de jeu suffisent. */
  cle(t: number, echelle: number): string {
    return `${Math.floor(t * 2)}|${this.zoom.toFixed(2)}|${echelle}`;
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

  dessiner(
    ctx: Ctx,
    t: number,
    joueur: Vec3,
    trajectoire: readonly Vec3[],
    connus: (id: string) => boolean,
    echelleTexte: number,
    molette: readonly string[],
  ): void {
    this.orbites ??= this.tracerOrbites();
    const H = CARTE_PX.h;
    toile(ctx, 0, 0, L, H, '#22384c');
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, L, H);
    ctx.clip();
    // Centrage : sur le joueur quand on zoome, sinon sur l'étoile.
    const echelle = (Math.min(L, H) / 2 / 46000) * this.zoom;
    const cx = this.zoom > 2 ? joueur.x : 0;
    const cz = this.zoom > 2 ? joueur.z : 0;
    const X = (x: number): number => L / 2 + (x - cx) * echelle;
    const Y = (z: number): number => H / 2 - (z - cz) * echelle;
    const r = this.monde.rails;
    const chemin = (pts: readonly { x: number; z: number }[]): void => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.z)) : ctx.moveTo(X(p.x), Y(p.z))));
      ctx.stroke();
    };
    ctx.lineWidth = 2;
    for (const [id, pts] of this.orbites) {
      const d = r.def(id);
      if (d.type === 'etoile') continue;
      ctx.strokeStyle =
        d.parents[0] === 'veilleuse' ? 'rgba(240,205,140,0.6)' : 'rgba(240,205,140,0.24)';
      chemin(pts);
    }
    ctx.fillStyle = '#ffc27a';
    ctx.beginPath();
    ctx.arc(X(0), Y(0), Math.max(7, r.rayon('veilleuse', t) * echelle), 0, Math.PI * 2);
    ctx.fill();
    // Corps.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = police(24 * echelleTexte);
    for (const id of r.ids) {
      const d = r.def(id);
      if (d.type === 'etoile' || !r.visible(id, t)) continue;
      const p = r.position(id, t);
      const rad = Math.max(4, d.rayon * echelle);
      ctx.fillStyle = d.palette[0] ?? '#ccc';
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.z), rad, 0, Math.PI * 2);
      ctx.fill();
      if (d.parents[0] === 'veilleuse' || this.zoom > 4) {
        ctx.fillStyle = connus(`K-${id}`) ? '#fff6df' : '#e6d3a6';
        ctx.fillText(d.nom, X(p.x) + rad + 5, Y(p.z) + 6);
      }
    }
    // Trajectoire prédite : un fil clair, en pointillé.
    ctx.strokeStyle = '#8fd8f2';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    chemin(trajectoire);
    ctx.setLineDash([]);
    // Joueur : une épingle.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(X(joueur.x), Y(joueur.z) - 14);
    ctx.lineTo(X(joueur.x) + 9, Y(joueur.z) + 9);
    ctx.lineTo(X(joueur.x) - 9, Y(joueur.z) + 9);
    ctx.fill();
    ctx.restore();
    this.rendezVous(ctx, t, echelleTexte, molette);
  }

  private rendezVous(ctx: Ctx, t: number, echelle: number, molette: readonly string[]): void {
    const l = CARTE_PX.l - L;
    toile(ctx, L, 0, l, CARTE_PX.h, TEINTES.lin);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEINTES.rouge;
    ctx.font = police(52, 'bold');
    ctx.fillText(mmss(t), L + 24, 66);
    ctx.fillStyle = TEINTES.encrePale;
    ctx.font = police(17, 'italic');
    ctx.fillText(`sur ${mmss(this.monde.rails.duree)}`, L + 190, 62);
    let y = 98;
    for (const x of this.monde.ev.rendezVous().filter((v) => v.t >= t)) {
      const f = ajuster(ctx, `${mmss(x.t)} · ${x.texte}`, 23 * echelle, l - 44, 130);
      if (y + f.lignes.length * f.px * 1.25 > CARTE_PX.h - 60) break;
      ctx.fillStyle = TEINTES.encre;
      y = ecrire(ctx, f.lignes, L + 24, y + f.px, f.px) - f.px * 0.55;
    }
    ctx.fillStyle = TEINTES.encrePale;
    ctx.font = police(20, 'italic');
    ctx.fillText(`${molette.join(' ')} : rapprocher`, L + 24, CARTE_PX.h - 26);
  }
}
