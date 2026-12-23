import type { Ctx } from '../../src/ui/dessin';

/** Faux contexte 2D : retient les textes écrits et leur corps, mesure à 0,5 em par caractère. */
export function fauxCtx(): { ctx: Ctx; textes: { t: string; x: number; y: number; px: number }[] } {
  const textes: { t: string; x: number; y: number; px: number }[] = [];
  const rien = (): void => undefined;
  const ctx = {
    font: '10px serif',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    measureText: (t: string) => ({ width: t.length * corps() * 0.5 }),
    fillText: (t: string, x: number, y: number) => textes.push({ t, x, y, px: corps() }),
  } as unknown as Ctx;
  const corps = (): number => Number(/(\d+)px/.exec(ctx.font)?.[1] ?? 10);
  for (const k of [
    'fillRect',
    'clearRect',
    'strokeRect',
    'beginPath',
    'closePath',
    'moveTo',
    'lineTo',
    'arc',
    'fill',
    'stroke',
    'setLineDash',
    'save',
    'restore',
    'translate',
    'rotate',
    'rect',
    'clip',
  ])
    (ctx as unknown as Record<string, unknown>)[k] = rien;
  return { ctx, textes };
}
