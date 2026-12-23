import { type Ctx, TEINTES, ajuster, toile } from './dessin';

export interface Signal {
  nom: string;
  /** Écart avec la direction du regard (°), et force de 0 à 1. */
  relatif_deg: number;
  force: number;
}

/** Lecture du cornet d'écoute : six voix au plus, arrondies pour ne redessiner qu'au besoin. */
export const lireSignaux = (s: readonly Signal[]): { nom: string; cran: number; force: number }[] =>
  s.slice(0, 6).map((x) => ({
    nom: x.nom,
    cran: Math.max(-6, Math.min(6, Math.round(x.relatif_deg / 15))),
    force: Math.round(x.force * 20) / 20,
  }));

/** Ardoise du cornet : un éventail où chaque voix est un trait, dans sa direction. */
export function dessinerCornet(
  ctx: Ctx,
  s: ReturnType<typeof lireSignaux>,
  echelle: number,
  l: number,
  h: number,
): void {
  toile(ctx, 0, 0, l, h, '#2a2018');
  const [cx, cy, R] = [l * 0.3, h * 0.72, h * 0.6];
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 4;
  for (const k of [0.4, 0.7, 1]) {
    ctx.beginPath();
    ctx.arc(cx, cy, R * k, Math.PI * 1.02, Math.PI * 1.98);
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (!s.length) {
    ctx.fillStyle = TEINTES.lin;
    const a = ajuster(ctx, 'Rien que le vent.', 52 * echelle, l * 0.4, 200, 'italic');
    a.lignes.forEach((t, i) => ctx.fillText(t, l * 0.58, h * 0.4 + i * a.px * 1.25));
    return;
  }
  s.forEach((x, i) => {
    const a = (x.cran * 15 * Math.PI) / 180;
    const c = ['#ffd79a', '#8fd8f2', '#f2a07b', '#b9d98a', '#d9b3ec', '#e9dcbc'][i]!;
    const r = R * (0.25 + 0.75 * x.force);
    ctx.strokeStyle = c;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r);
    ctx.stroke();
    ctx.fillStyle = c;
    const y = h * (0.12 + i * 0.145);
    ctx.fillRect(l * 0.6, y - 16, 32, 32);
    const f = ajuster(ctx, x.nom, 50 * echelle, l * 0.32, h * 0.14);
    ctx.fillText(f.lignes[0] ?? '', l * 0.65, y + 2);
  });
}
