/** Outils de dessin des textes portés par des objets (toile, papier, émail). Sans Babylon. */
export type Ctx = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'globalAlpha'
  | 'fillRect'
  | 'clearRect'
  | 'strokeRect'
  | 'fillText'
  | 'measureText'
  | 'beginPath'
  | 'closePath'
  | 'moveTo'
  | 'lineTo'
  | 'arc'
  | 'fill'
  | 'stroke'
  | 'setLineDash'
  | 'save'
  | 'restore'
  | 'translate'
  | 'rotate'
  | 'rect'
  | 'clip'
>;

export const TEINTES = {
  encre: '#2a1c11',
  encrePale: '#7a6144',
  lin: '#e9dcbc',
  linSombre: '#d3c199',
  papier: '#ecdfc0',
  bleu: '#23566e',
  rouge: '#a3331c',
  ambre: '#a86a12',
  nuit: '#17110b',
  lueur: '#ffd79a',
  cyan: '#8fd8f2',
  alerte: '#ff6a3c',
} as const;

export const police = (px: number, style = ''): string =>
  `${style} ${Math.round(px)}px Georgia, "DejaVu Serif", serif`.trim();
export const policeTouche = (px: number): string =>
  `bold ${Math.round(px)}px system-ui, "DejaVu Sans", sans-serif`;

/** Coupe un texte en lignes qui tiennent dans `largeur` (une espace insécable ne coupe pas). */
export function couper(ctx: Ctx, texte: string, largeur: number): string[] {
  const out: string[] = [];
  let ligne = '';
  for (const mot of texte.split(/[ \n]+/)) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (ligne && ctx.measureText(essai).width > largeur) {
      out.push(ligne);
      ligne = mot;
    } else ligne = essai;
  }
  if (ligne) out.push(ligne);
  return out;
}

/**
 * Plus grande taille ≤ `px` pour laquelle le texte tient dans le cadre. La police reste posée sur
 * le contexte. Interligne : 1,25.
 */
export function ajuster(
  ctx: Ctx,
  texte: string,
  px: number,
  largeur: number,
  hauteur: number,
  style = '',
): { px: number; lignes: string[] } {
  for (let t = px; ; t *= 0.92) {
    ctx.font = police(t, style);
    const lignes = couper(ctx, texte, largeur);
    const large = Math.max(0, ...lignes.map((l) => ctx.measureText(l).width));
    if ((large <= largeur && lignes.length * t * 1.25 <= hauteur) || t < 9)
      return { px: t, lignes };
  }
}

/** Écrit des lignes ; `y` est la ligne de base de la première. Rend la suivante. */
export function ecrire(ctx: Ctx, lignes: readonly string[], x: number, y: number, px: number) {
  for (const l of lignes) {
    ctx.fillText(l, x, y);
    y += px * 1.25;
  }
  return y;
}

export function largeurTouche(ctx: Ctx, nom: string, h: number): number {
  ctx.font = policeTouche(h * 0.62);
  return Math.max(h, ctx.measureText(nom).width + h * 0.5);
}

/** Touche brodée : carré de cuir, lettre claire. Rend sa largeur. */
export function toucheBrodee(ctx: Ctx, nom: string, x: number, yMilieu: number, h: number): number {
  const l = largeurTouche(ctx, nom, h);
  ctx.fillStyle = '#4a2c18';
  ctx.fillRect(x, yMilieu - h / 2, l, h);
  ctx.strokeStyle = '#c99a4c';
  ctx.lineWidth = Math.max(1.5, h * 0.06);
  ctx.strokeRect(x + h * 0.06, yMilieu - h * 0.44, l - h * 0.12, h * 0.88);
  ctx.fillStyle = '#ffe9bf';
  const [a, b] = [ctx.textAlign, ctx.textBaseline];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nom, x + l / 2, yMilieu + h * 0.04);
  ctx.textAlign = a;
  ctx.textBaseline = b;
  return l;
}

/** Fond de toile tissée : trame fine, liseré cousu. */
export function toile(ctx: Ctx, x: number, y: number, l: number, h: number, fond: string): void {
  ctx.fillStyle = fond;
  ctx.fillRect(x, y, l, h);
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = '#3a2410';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 3; k < h; k += 5) {
    ctx.moveTo(x, y + k);
    ctx.lineTo(x + l, y + k);
  }
  for (let k = 3; k < l; k += 5) {
    ctx.moveTo(x + k, y);
    ctx.lineTo(x + k, y + h);
  }
  ctx.stroke();
  ctx.restore();
}

export const mmss = (s: number): string =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Distance à trois chiffres utiles : le texte ne change que quand la lecture change. */
export function distance(m: number): string {
  if (m >= 10000) return `${Math.round(m / 1000)} km`;
  if (m >= 1000) return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  if (m >= 100) return `${Math.round(m / 10) * 10} m`;
  return `${Math.round(m)} m`;
}
