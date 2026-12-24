import { type Ctx, TEINTES, ajuster, largeurTouche, toile, toucheBrodee } from './dessin';
import type { Geste, Legendes } from './touches';

/**
 * Étiquettes tissées cousues sur les objets : elles disent le geste et la touche réellement
 * configurée. Toutes tiennent dans un seul atlas, refait quand une touche, le périphérique ou la
 * taille du texte change.
 */
export interface Etiquette {
  texte: string;
  gestes: readonly Geste[];
  /** Plaque de voyant : fond sombre. */
  voyant?: boolean;
}

export interface Pancarte {
  titre: string;
  lignes: readonly Etiquette[];
}

export const ETIQUETTES = {
  poussee: { texte: 'Poussée', gestes: ['poussee'] },
  verticale: { texte: 'Haut · bas', gestes: ['verticale'] },
  cap: { texte: 'Cap', gestes: ['piloter'] },
  roulis: { texte: 'Roulis', gestes: ['roulis'] },
  boost: { texte: 'Plein gaz', gestes: ['boost'] },
  frein: { texte: 'Stabiliser', gestes: ['frein'] },
  assistance: { texte: 'Pose aidée', gestes: ['assistance'] },
  griffe: { texte: 'Accrocher', gestes: ['verrou'] },
  autre: { texte: 'Autre', gestes: ['ciblePrec', 'cibleSuiv'] },
  rejoindre: { texte: 'Rejoindre', gestes: ['rejoindre'] },
  caler: { texte: 'Caler', gestes: ['caler'] },
  selever: { texte: 'Se lever', gestes: ['interagir'] },
  decoller: { texte: 'Décoller', gestes: ['monter'] },
  asseoir: { texte: 'S’asseoir', gestes: ['interagir'] },
  carte: { texte: 'Carte', gestes: ['carte'] },
  carnet: { texte: 'Carnet', gestes: ['journal'] },
  cornet: { texte: 'Cornet', gestes: ['cornet'] },
  repere: { texte: 'Repère', gestes: ['enregistreur'] },
  monter: { texte: 'La Nasse : monte à bord', gestes: [] },
  siege: { texte: 'Au siège', gestes: ['interagir'] },
  approche: { texte: 'TROP VITE', gestes: [], voyant: true },
  essence: { texte: 'ESSENCE', gestes: [], voyant: true },
  air: { texte: 'AIR', gestes: [], voyant: true },
  jet: { texte: 'JET', gestes: [], voyant: true },
} as const satisfies Record<string, Etiquette>;
export type NomEtiquette = keyof typeof ETIQUETTES;

/** Pancartes plantées près du Hamac : tout s'apprend là. */
export const PANCARTES: readonly Pancarte[] = [
  {
    titre: 'Aller',
    lignes: [
      { texte: 'Marcher', gestes: ['deplacer'] },
      { texte: 'Regarder', gestes: ['regarder'] },
      { texte: 'Sauter, puis jet', gestes: ['sauter'] },
      { texte: 'Courir', gestes: ['courir'] },
    ],
  },
  {
    titre: 'Ce que tu portes',
    lignes: [
      { texte: 'Bracelet', gestes: ['bracelet'] },
      { texte: 'Carnet', gestes: ['journal'] },
      { texte: 'Carte', gestes: ['carte'] },
      { texte: 'Cornet d’écoute', gestes: ['cornet'] },
      { texte: 'Lampe', gestes: ['lampe'] },
    ],
  },
  {
    titre: 'Et aussi',
    lignes: [
      { texte: 'Parler, s’asseoir', gestes: ['interagir'] },
      { texte: 'Noter un repère', gestes: ['enregistreur'] },
      { texte: 'Peigne', gestes: ['peigne'] },
      { texte: 'Suivre la Nasse', gestes: ['vue'] },
      { texte: 'Pause · commandes', gestes: ['menu', 'commandes'] },
    ],
  },
];

export const ATLAS_PX = 1024;
const CELLULE = { l: 256, h: 64 } as const;
export interface Case {
  x: number;
  y: number;
  l: number;
  h: number;
}

/** Place d'une pancarte dans l'atlas (512 × 384). */
export const casePancarte = (i: number): Case => ({
  x: (i % 2) * 512,
  y: Math.floor(i / 2) * 384,
  l: 512,
  h: 384,
});

/** Place d'une étiquette : le quart laissé par les pancartes, puis le bas de l'atlas. */
export function caseEtiquette(nom: NomEtiquette): Case {
  const i = Object.keys(ETIQUETTES).indexOf(nom);
  const [x, y] =
    i < 12
      ? [512 + (i % 2) * CELLULE.l, 384 + Math.floor(i / 2) * CELLULE.h]
      : [((i - 12) % 4) * CELLULE.l, 768 + Math.floor((i - 12) / 4) * CELLULE.h];
  return { x, y, ...CELLULE };
}

function touches(ctx: Ctx, t: readonly string[], droite: number, y: number, h: number): number {
  const large = t.reduce((s, n) => s + largeurTouche(ctx, n, h) + 5, -5);
  let x = droite - Math.max(0, large);
  const debut = x;
  for (const n of t) x += toucheBrodee(ctx, n, x, y, h) + 5;
  return debut;
}

export function dessinerEtiquette(
  ctx: Ctx,
  e: Etiquette,
  c: Case,
  leg: Pick<Legendes, 'touches' | 'actif'>,
  echelle: number,
): void {
  toile(ctx, c.x, c.y, c.l, c.h, e.voyant ? '#3a1c10' : TEINTES.lin);
  ctx.strokeStyle = '#a3472c';
  ctx.lineWidth = 3;
  ctx.strokeRect(c.x + 4, c.y + 4, c.l - 8, c.h - 8);
  // Commande d'un niveau plus haut : le lin reste nu.
  if (e.gestes.length && !e.gestes.some((g) => leg.actif(g))) return;
  const t = e.gestes.flatMap((g) => leg.touches(g));
  const h = Math.min(46, 38 * echelle);
  const fin = t.length ? touches(ctx, t, c.x + c.l - 12, c.y + c.h / 2, h) : c.x + c.l - 6;
  ctx.fillStyle = e.voyant ? '#ffcf9a' : TEINTES.encre;
  ctx.textAlign = e.gestes.length ? 'left' : 'center';
  ctx.textBaseline = 'middle';
  const px = (e.voyant ? 44 : 33) * echelle;
  // Une seule ligne : un texte long rapetisse au lieu de se couper.
  const a = ajuster(ctx, e.texte.replace(/ /g, '\u00a0'), px, fin - c.x - 24, px * 1.3, 'bold');
  const x = e.gestes.length ? c.x + 14 : c.x + c.l / 2;
  a.lignes.forEach((l, i) =>
    ctx.fillText(l, x, c.y + c.h / 2 + 2 + (i - (a.lignes.length - 1) / 2) * a.px * 1.1),
  );
}

export function dessinerPancarte(
  ctx: Ctx,
  p: Pancarte,
  c: Case,
  leg: Pick<Legendes, 'touches' | 'actif'>,
  echelle: number,
): void {
  toile(ctx, c.x, c.y, c.l, c.h, TEINTES.lin);
  ctx.strokeStyle = '#a3472c';
  ctx.lineWidth = 6;
  ctx.strokeRect(c.x + 8, c.y + 8, c.l - 16, c.h - 16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEINTES.rouge;
  const ti = ajuster(ctx, p.titre, 48 * Math.min(1.2, echelle), c.l - 60, 70, 'bold');
  ctx.fillText(ti.lignes[0] ?? '', c.x + c.l / 2, c.y + 50);
  const lignes = p.lignes.filter((e) => e.gestes.some((g) => leg.actif(g)));
  const pas = (c.h - 100) / Math.max(3, lignes.length);
  lignes.forEach((e, i) => {
    const y = c.y + 88 + pas * (i + 0.5);
    const t = e.gestes.flatMap((g) => leg.touches(g));
    const fin = touches(ctx, t, c.x + c.l - 26, y, Math.min(pas * 0.86, 46 * echelle));
    ctx.fillStyle = TEINTES.encre;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const a = ajuster(ctx, e.texte, 38 * echelle, fin - c.x - 44, pas);
    a.lignes.forEach((l, k) =>
      ctx.fillText(l, c.x + 28, y + 2 + (k - (a.lignes.length - 1) / 2) * a.px * 1.1),
    );
  });
}

/** Tout l'atlas. */
export function dessinerAtlas(
  ctx: Ctx,
  leg: Pick<Legendes, 'touches' | 'actif'>,
  echelle: number,
): void {
  ctx.clearRect(0, 0, ATLAS_PX, ATLAS_PX);
  PANCARTES.forEach((p, i) => dessinerPancarte(ctx, p, casePancarte(i), leg, echelle));
  for (const n of Object.keys(ETIQUETTES) as NomEtiquette[])
    dessinerEtiquette(ctx, ETIQUETTES[n], caseEtiquette(n), leg, echelle);
}
