import { DIEGESE } from '../config/valeurs';
import { type Ctx, TEINTES, ajuster, couper, ecrire, police, toile, toucheBrodee } from './dessin';

/** Ce que porte le ruban de parole. */
export interface TexteRuban {
  nom: string;
  texte: string;
  /** Invite : touches à presser au lieu d'une réplique. */
  touches?: readonly string[];
}

export const RUBAN_PX = { l: 1024, h: 320 } as const;

/** Découpe une réplique en rubans lisibles : quatre lignes au plus, à la taille choisie. */
export function paginer(ctx: Ctx, texte: string, echelle: number): string[] {
  ctx.font = police(DIEGESE.rubanPolice_px * echelle);
  const lignes = couper(ctx, texte, RUBAN_PX.l - 150);
  const parPage = Math.max(2, Math.floor(205 / (DIEGESE.rubanPolice_px * echelle * 1.25)));
  const pages: string[] = [];
  // Lignes réparties également : jamais un mot seul sur le dernier ruban.
  const n = Math.ceil(lignes.length / parPage);
  const debut = (i: number): number => Math.ceil((i * lignes.length) / n);
  for (let i = 0; i < n; i++) pages.push(lignes.slice(debut(i), debut(i + 1)).join(' '));
  return pages.length ? pages : [''];
}

/** Durée d'affichage d'une page (s) : le temps de la lire, au moins `min`. */
export const dureePage = (texte: string, min: number): number =>
  Math.max(min, 1.5 + texte.length / DIEGESE.lecture_cps);

export function dessinerRuban(ctx: Ctx, r: TexteRuban, echelle: number): void {
  const { l, h } = RUBAN_PX;
  toile(ctx, 0, 0, l, h, TEINTES.lin);
  ctx.strokeStyle = '#a3472c';
  ctx.lineWidth = 7;
  for (const y of [14, h - 14]) {
    ctx.beginPath();
    ctx.setLineDash([26, 12]);
    ctx.moveTo(0, y);
    ctx.lineTo(l, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.textBaseline = 'alphabetic';
  if (r.touches) {
    ctx.textAlign = 'left';
    ctx.fillStyle = TEINTES.rouge;
    const n = ajuster(ctx, r.nom, 92 * echelle, l - 120, 120, 'bold');
    ctx.fillText(n.lignes[0] ?? '', 60, 122);
    let x = 60;
    for (const t of r.touches) x += toucheBrodee(ctx, t, x, 218, 104) + 14;
    ctx.fillStyle = TEINTES.encre;
    const a = ajuster(ctx, r.texte, 80 * echelle, l - x - 70, 110);
    ctx.fillText(a.lignes[0] ?? '', x + 18, 246);
    return;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = TEINTES.rouge;
  const n = ajuster(ctx, r.nom, 42 * Math.min(1.2, echelle), l - 160, 54, 'bold');
  ctx.fillText(n.lignes[0] ?? '', l / 2, 66);
  ctx.fillStyle = TEINTES.encre;
  const a = ajuster(ctx, r.texte, DIEGESE.rubanPolice_px * echelle, l - 130, 210);
  ecrire(ctx, a.lignes, l / 2, 90 + (210 - a.lignes.length * a.px * 1.25) / 2 + a.px * 0.95, a.px);
}
