import type { Action } from '../entrees/entrees';

/**
 * Dessin du clavier et de la souris pour le menu : chaque touche porte sa lettre et ce qu'elle
 * fait. Clavier ISO (celui des AZERTY), touches nommées par leur place (`KeyboardEvent.code`).
 */
export interface Case {
  code: string;
  x: number;
  y: number;
  l: number;
  h: number;
}

const PAS = 50;
/** Rangées : code, ou code et largeur en touches. */
type Rangee = readonly (string | readonly [string, number])[];
const lettres = (s: string): string[] => [...s].map((c) => `Key${c}`);
const chiffres = [...'1234567890'].map((c) => `Digit${c}`);
const fonctions = (a: number): string[] => [0, 1, 2, 3].map((i) => `F${a + i}`);

const RANGEES: readonly Rangee[] = [
  ['Escape', ['', 1], ...fonctions(1), ['', 0.5], ...fonctions(5), ['', 0.5], ...fonctions(9)],
  ['Backquote', ...chiffres, 'Minus', 'Equal', ['Backspace', 2]],
  [['Tab', 1.5], ...lettres('QWERTYUIOP'), 'BracketLeft', 'BracketRight', ['Enter', 1.5]],
  [['CapsLock', 1.75], ...lettres('ASDFGHJKL'), 'Semicolon', 'Quote', 'Backslash', ['Enter2', 1.25]], // prettier-ignore
  [['ShiftLeft', 1.25], 'IntlBackslash', ...lettres('ZXCVBNM'), 'Comma', 'Period', 'Slash', ['ShiftRight', 2.75]], // prettier-ignore
  [['ControlLeft', 1.5], ['MetaLeft', 1.25], ['AltLeft', 1.25], ['Space', 6.5], ['AltRight', 1.25], ['ContextMenu', 1.25], ['ControlRight', 2]], // prettier-ignore
];

/** Toutes les touches, flèches et souris comprises. */
export function cases(): Case[] {
  const out: Case[] = [];
  RANGEES.forEach((r, j) => {
    let x = 0;
    const y = j === 0 ? 0 : 8 + j * PAS;
    for (const t of r) {
      const [code, n] = typeof t === 'string' ? [t, 1] : t;
      if (code && code !== 'Enter2') out.push({ code, x, y, l: n * PAS - 4, h: PAS - 4 });
      x += n * PAS;
    }
  });
  const fx = 15 * PAS + 14;
  const fleche = (code: string, i: number, j: number): void =>
    void out.push({ code, x: fx + i * PAS, y: 8 + j * PAS, l: PAS - 4, h: PAS - 4 });
  fleche('ArrowUp', 1, 4);
  fleche('ArrowLeft', 0, 5);
  fleche('ArrowDown', 1, 5);
  fleche('ArrowRight', 2, 5);
  // La souris, à droite.
  const sx = fx + 3 * PAS + 26;
  out.push(
    { code: 'Mouse0', x: sx, y: 58, l: 62, h: 92 },
    { code: 'WheelUp', x: sx + 66, y: 58, l: 40, h: 28 },
    { code: 'Mouse1', x: sx + 66, y: 90, l: 40, h: 28 },
    { code: 'WheelDown', x: sx + 66, y: 122, l: 40, h: 28 },
    { code: 'Mouse2', x: sx + 110, y: 58, l: 62, h: 92 },
    { code: 'Mouse4', x: sx - 14, y: 160, l: 34, h: 40 },
    { code: 'Mouse3', x: sx - 14, y: 204, l: 34, h: 40 },
  );
  return out;
}

export const LARGEUR = 15 * PAS + 14 + 3 * PAS + 26 + 176;
export const HAUTEUR = 6 * PAS + 8;

/** Noms courts, à graver sous la lettre. */
export const COURTS: Partial<Record<Action, string>> = {
  monter: 'Monter',
  roulisG: 'Roulis G',
  roulisD: 'Roulis D',
  boost: 'Boost',
  interagir: 'Interagir',
  cornet: 'Cornet',
  enregistreur: 'Enregistr.',
  peigne: 'Peigne',
  assistance: 'Assist.',
  verrou: 'Accrocher',
  cibleSuiv: 'Cible +',
  ciblePrec: 'Cible −',
  rejoindre: 'Rejoindre',
  caler: 'Caler',
  commandes: 'Réglages',
  vue: 'Vue',
  bracelet: 'Bracelet',
  modeManche: 'Joystick',
  debug: 'Débogage',
};

const SOURIS: Partial<Record<string, string>> = { WheelUp: '↑', WheelDown: '↓', Mouse1: '●' };
const echapper = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function dessinerClavier(
  nom: (code: string) => string,
  actions: (code: string) => { courts: string[]; longs: string[]; change: boolean },
): string {
  const touches = cases().map((c) => {
    const { courts, longs, change } = actions(c.code);
    const souris = /^(Mouse|Wheel)/.test(c.code);
    const lettre = souris ? (SOURIS[c.code] ?? '') : nom(c.code);
    const texte = courts.map((t, i) => {
      const y = c.y + (souris ? c.h / 2 + 3 : 31) + (i - (souris ? (courts.length - 1) / 2 : 0)) * 10; // prettier-ignore
      return `<text class="a" x="${c.x + c.l / 2}" y="${y}">${echapper(t)}</text>`;
    });
    return `<g class="k${longs.length ? ' prise' : ''}${change ? ' change' : ''}" data-code="${c.code}" tabindex="0" role="button" aria-label="${echapper(nom(c.code))} : ${longs.join(', ') || 'libre'}">
      <title>${echapper(nom(c.code))} : ${longs.join(', ') || 'libre'}</title>
      <rect x="${c.x}" y="${c.y}" width="${c.l}" height="${c.h}" rx="6"/>
      ${lettre && !(souris && courts.length) ? `<text class="c" x="${c.x + (souris ? c.l / 2 - 4 : 7)}" y="${c.y + (souris ? c.h / 2 + 4 : 17)}">${echapper(lettre)}</text>` : ''}${texte.join('')}</g>`;
  });
  const m = cases().find((c) => c.code === 'Mouse0')!;
  return `<svg class="ns-clavier" viewBox="-2 -2 ${LARGEUR + 4} ${HAUTEUR + 4}" role="group" aria-label="Clavier et souris">
    <path class="corps" d="M${m.x - 6} 150 V126 Q${m.x - 6} 50 ${m.x + 86} 50 T${m.x + 178} 126 V218 Q${m.x + 178} 300 ${m.x + 86} 300 T${m.x - 6} 218 Z"/>
    ${touches.join('')}
    <text class="regard" x="${m.x + 98}" y="222">Bouger :</text>
    <text class="regard" x="${m.x + 98}" y="238">regarder, piloter</text>
  </svg>`;
}
