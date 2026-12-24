import {
  type Action,
  type Entrees,
  LIAISONS_DEFAUT,
  type Peripherique,
  type Reglages,
} from '../entrees/entrees';
import {
  MODES_MANCHE,
  type Profil,
  type RoleAxe,
  axesPour,
  boutonsPour,
  profilsDefaut,
} from '../entrees/joystick';
import { permise } from '../entrees/niveaux';

/**
 * Noms des commandes, tels qu'on les lit sur les étiquettes du monde (EVO-06, tout diégétique).
 * Source : les liaisons réelles d'`entrees.ts` pour le clavier ; pour les manettes, la table des
 * boutons ci-dessous (un test vérifie qu'elle dit la même chose que la lecture des manettes).
 */

/** Gestes faits de plusieurs commandes, ou d'un axe. */
export type Geste =
  | Action
  | 'deplacer'
  | 'regarder'
  | 'piloter'
  | 'poussee'
  | 'verticale'
  | 'roulis'
  | 'pages'
  | 'lignes'
  | 'zoom';

/** Boutons des manettes : (numéro, action, nom lisible). */
export const BOUTONS_STANDARD: readonly [number, Action, string][] = [
  [0, 'sauter', 'A'],
  [0, 'verrou', 'A'],
  [1, 'cornet', 'B'],
  [2, 'interagir', 'X'],
  [3, 'carte', 'Y'],
  [8, 'journal', 'Vue'],
  [9, 'menu', 'Menu'],
  [10, 'boost', 'L3'],
  [10, 'courir', 'L3'],
  [11, 'vue', 'R3'],
  [12, 'enregistreur', 'Croix ↑'],
  [13, 'peigne', 'Croix ↓'],
  [14, 'bracelet', 'Croix ←'],
  [15, 'lampe', 'Croix →'],
];
const AXES: Record<'manette' | 'tactile', Partial<Record<Geste, string[]>>> = {
  manette: {
    deplacer: ['Stick G'],
    regarder: ['Stick D'],
    piloter: ['Stick D'],
    poussee: ['Stick G'],
    verticale: ['RT', 'LT'],
    monter: ['RT'],
    descendre: ['LT'],
    roulis: ['LB', 'RB'],
    pages: ['Stick G ↔'],
    lignes: ['Stick G ↕'],
    rejoindre: ['LB', 'RB', 'A'],
    caler: ['LB', 'RB', 'B'],
    ciblePrec: ['LB', 'RB', '←'],
    cibleSuiv: ['LB', 'RB', '→'],
  },
  tactile: {
    deplacer: ['Pouce G'],
    regarder: ['Pouce D'],
    piloter: ['Pouce D'],
    poussee: ['Pouce G'],
    pages: ['Pouce G ↔'],
    lignes: ['Pouce G ↕'],
    interagir: ['F'],
    sauter: ['⤒'],
    monter: ['⤒'],
    menu: ['☰'],
    verrou: ['◇'],
    rejoindre: ['➤'],
  },
};

const NOMS_CODES: Record<string, string> = {
  Space: 'Espace',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl D',
  ShiftLeft: 'Maj',
  ShiftRight: 'Maj D',
  AltLeft: 'Alt',
  AltRight: 'Alt Gr',
  Tab: 'Tab',
  Escape: 'Échap',
  Enter: 'Entrée',
  Backspace: 'Retour',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  CapsLock: 'Verr. maj',
  MetaLeft: 'Sys',
  ContextMenu: 'Menu',
  Mouse0: 'Clic gauche',
  Mouse1: 'Clic molette',
  Mouse2: 'Clic droit',
  Mouse3: 'Souris arrière',
  Mouse4: 'Souris avant',
  WheelUp: 'Molette ↑',
  WheelDown: 'Molette ↓',
};
/** Touches de lettres qui changent de place sur un clavier AZERTY. */
const AZERTY: Record<string, string> = {
  KeyQ: 'A',
  KeyW: 'Z',
  KeyA: 'Q',
  KeyZ: 'W',
  Semicolon: 'M',
  KeyM: ',',
  Comma: ';',
  Period: ':',
  Slash: '!',
  Quote: 'ù',
  Backslash: '*',
  BracketLeft: '^',
  BracketRight: '$',
  Minus: ')',
  Equal: '=',
  Backquote: '²',
  IntlBackslash: '<',
};

export type Disposition = ReadonlyMap<string, string> | null;

/** Nom gravé d'une touche (`KeyboardEvent.code`) selon la disposition du clavier. */
export function nomTouche(code: string, disposition: Disposition, azerty: boolean): string {
  const fixe = NOMS_CODES[code];
  if (fixe) return fixe;
  const lu = disposition?.get(code);
  if (lu) return lu.toUpperCase();
  if (azerty && AZERTY[code]) return AZERTY[code];
  return code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Pavé ');
}

/** Ce qu'il faut savoir des entrées pour écrire une étiquette. */
export type SourceTouches = Pick<Entrees, 'peripherique'> & {
  reglages: Pick<Reglages, 'liaisons'> & Partial<Pick<Reglages, 'joystick' | 'niveau'>>;
} & Partial<Pick<Entrees, 'modeManche' | 'revision'>>;

/** Rôles d'axe qui font un geste : le joystick peut les porter n'importe où. */
const ROLES_GESTE: Partial<Record<Geste, readonly RoleAxe[]>> = {
  deplacer: ['avant', 'lateral'],
  regarder: ['regardX', 'regardY'],
  piloter: ['tangage', 'lacet'],
  poussee: ['avant'],
  verticale: ['vertical'],
  roulis: ['roulis'],
  pages: ['lateral'],
  lignes: ['avant'],
};

export class Legendes {
  private disposition: Disposition = null;
  private readonly azerty: boolean;

  constructor(
    private readonly entrees: SourceTouches,
    langue = typeof navigator !== 'undefined' ? navigator.language : 'fr',
  ) {
    this.azerty = langue.startsWith('fr');
    // La vraie disposition, quand le navigateur la donne (Chrome).
    const clavier = (
      globalThis.navigator as unknown as {
        keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> };
      }
    )?.keyboard;
    clavier
      ?.getLayoutMap?.()
      .then((d) => (this.disposition = d))
      .catch(() => undefined);
  }

  /** Nom d'une touche telle qu'elle est gravée sur ce clavier. */
  nom(code: string): string {
    return nomTouche(code, this.disposition, this.azerty);
  }

  /** Ce geste existe au niveau de commandes choisi. */
  actif(g: Geste): boolean {
    const n = this.entrees.reglages.niveau;
    const a = g === 'roulis' ? 'roulisG' : g;
    return !n || !(a in LIAISONS_DEFAUT) || permise(n, a as Action);
  }

  /** Change dès qu'une étiquette doit être refaite. */
  get signature(): string {
    const e = this.entrees;
    const manche = e.peripherique === 'joystick' ? `${e.modeManche}${e.revision}` : '';
    return `${e.peripherique}${manche}|${e.reglages.niveau ?? ''}|${this.disposition ? 1 : 0}|${JSON.stringify(this.entrees.reglages.liaisons)}`;
  }

  get peripherique(): Peripherique {
    return this.entrees.peripherique;
  }

  private clavier(a: Action): string {
    const noms = this.entrees.reglages.liaisons[a].map((c) => this.nom(c));
    // Entre deux touches, on grave celle qui porte une lettre.
    return noms.find((n) => /^\p{Lu}$/u.test(n)) ?? noms[0] ?? '—';
  }

  /** Au joystick : le mode en vigueur d'abord, puis les autres (l'étiquette d'à côté reste juste). */
  private manche(g: Geste): string[] | null {
    const profils = this.entrees.reglages.joystick?.profils ?? profilsDefaut();
    const mode = this.entrees.modeManche ?? 'pesanteur';
    const secours: readonly RoleAxe[] = g === 'monter' || g === 'descendre' ? ['vertical'] : [];
    const lire = (p: Profil): string[] | null => {
      const roles = ROLES_GESTE[g];
      if (roles) {
        const a = axesPour(p, roles);
        return a.length ? a : null;
      }
      const b = boutonsPour(p, g as Action);
      if (b) return b;
      const a = axesPour(p, secours);
      return a.length ? a : null;
    };
    for (const m of [mode, ...MODES_MANCHE.filter((x) => x !== mode)]) {
      const n = lire(profils[m]);
      if (n) return n;
    }
    return null;
  }

  /** Touches à presser pour un geste, avec le périphérique en main. */
  touches(g: Geste, p: Peripherique = this.entrees.peripherique): string[] {
    if (p === 'joystick') {
      const n = this.manche(g);
      if (n) return n;
    } else if (p !== 'clavier') {
      const axe = AXES[p][g];
      if (axe) return axe;
      const table = p === 'manette' ? BOUTONS_STANDARD : [];
      const b = table.find(([, a]) => a === g);
      if (b) return [b[2]];
    }
    const k = (a: Action): string => this.clavier(a);
    switch (g) {
      case 'deplacer':
        return [k('avant'), k('gauche'), k('arriere'), k('droite')];
      case 'regarder':
      case 'piloter':
        return ['Souris'];
      case 'poussee':
        return [k('avant'), k('arriere')];
      case 'verticale':
        return [k('monter'), k('descendre')];
      case 'roulis':
        return [k('roulisG'), k('roulisD')];
      case 'pages':
        return [k('gauche'), k('droite')];
      case 'lignes':
        return [k('avant'), k('arriere')];
      case 'zoom':
        return ['Molette'];
      default:
        return [k(g)];
    }
  }
}
