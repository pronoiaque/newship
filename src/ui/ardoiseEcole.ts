import { type Ctx, TEINTES, ajuster, largeurTouche, police, toucheBrodee } from './dessin';

/** Ardoise d'apprentissage pendue à la ceinture : la leçon, écrite à la craie. */
export const ARDOISE_PX = { l: 768, h: 512 } as const;
const PERLES = 10;

export interface TexteLecon {
  numero: number;
  total: number;
  titre: string;
  consigne: string;
  touches: readonly string[];
  part: number;
  reussie: boolean;
  /** Angle de l'aiguille (rad, 0 : devant soi, positif à droite), ou null. */
  aiguille: number | null;
}

export function dessinerArdoise(ctx: Ctx, t: TexteLecon, echelle: number): void {
  const { l, h } = ARDOISE_PX;
  ctx.fillStyle = '#23282b';
  ctx.fillRect(0, 0, l, h);
  // Traces de chiffon.
  ctx.fillStyle = '#2b3134';
  for (let i = 0; i < 5; i++) ctx.fillRect(30 + i * 40, 60 + i * 88, l - 160 - i * 50, 26);
  const craie = '#eef0e6';
  const k = Math.min(1.25, echelle);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = TEINTES.lueur;
  const ti = ajuster(ctx, t.titre, 68 * k, l - 230, 76, 'bold');
  ctx.fillText(ti.lignes[0] ?? '', 36, 58);
  ctx.textAlign = 'right';
  ctx.font = police(40);
  ctx.fillStyle = '#a9b0a6';
  ctx.fillText(t.total ? `${t.numero} / ${t.total}` : '', l - 36, 58);
  const large = t.aiguille === null ? l - 72 : l - 230;
  ctx.textAlign = 'left';
  ctx.fillStyle = craie;
  const c = ajuster(ctx, t.reussie ? 'Bien !' : t.consigne, 58 * k, large, 250);
  c.lignes.forEach((x, i) => ctx.fillText(x, 36, 138 + i * c.px * 1.18));
  if (t.aiguille !== null && !t.reussie) aiguille(ctx, l - 110, 210, 74, t.aiguille);
  // Touches.
  const ht = 66;
  let x = 36;
  if (!t.reussie)
    for (const n of t.touches) {
      if (x + largeurTouche(ctx, n, ht) > l - 30) break;
      x += toucheBrodee(ctx, n, x, 392, ht) + 10;
    }
  // Boulier : une perle poussée par part de la leçon.
  if (!t.total) return;
  const y = 464;
  ctx.strokeStyle = '#8a7a58';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(30, y);
  ctx.lineTo(l - 30, y);
  ctx.stroke();
  const n = Math.round(t.part * PERLES);
  for (let i = 0; i < PERLES; i++) {
    ctx.beginPath();
    ctx.arc(i < n ? 56 + i * 44 : l - 56 - (PERLES - 1 - i) * 26, y, i < n ? 19 : 12, 0, 7);
    ctx.fillStyle = i < n ? TEINTES.lueur : '#5d6462';
    ctx.fill();
  }
}

function aiguille(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  ctx.strokeStyle = '#8a7a58';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.stroke();
  const [dx, dy] = [Math.sin(a), -Math.cos(a)];
  ctx.fillStyle = TEINTES.alerte;
  ctx.beginPath();
  ctx.moveTo(x + dx * r * 0.86, y + dy * r * 0.86);
  ctx.lineTo(x - dy * 16 - dx * 22, y + dx * 16 - dy * 22);
  ctx.lineTo(x + dy * 16 - dx * 22, y - dx * 16 - dy * 22);
  ctx.fill();
}
