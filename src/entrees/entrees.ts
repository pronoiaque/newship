import { CAMERA, ENTREES } from '../config/valeurs';
import { type NiveauCommandes, estNiveauCommandes, permise } from './niveaux';
import { type Chapeau, decoderChapeau, estT16000M, filtrerAxe, slider } from './filtres';
import {
  type ModeManche,
  type Profil,
  type ReglagesJoystick,
  type RoleAxe,
  joystickDefaut,
  relireJoystick,
  sensNaturel,
  valeurAxe,
} from './joystick';

/** Actions du jeu, indépendantes du périphérique (prompt §10.1). */
export type Action =
  | 'avant'
  | 'arriere'
  | 'gauche'
  | 'droite'
  | 'monter'
  | 'descendre'
  | 'roulisG'
  | 'roulisD'
  | 'boost'
  | 'frein'
  | 'sauter'
  | 'courir'
  | 'interagir'
  | 'carte'
  | 'journal'
  | 'cornet'
  | 'enregistreur'
  | 'peigne'
  | 'assistance'
  | 'verrou'
  | 'cibleSuiv'
  | 'ciblePrec'
  | 'rejoindre'
  | 'caler'
  | 'menu'
  | 'commandes'
  | 'debug'
  | 'lampe'
  | 'vue'
  | 'bracelet'
  | 'modeManche';

/** Dernier périphérique touché : les étiquettes du monde montrent ses commandes. */
export type Peripherique = 'clavier' | 'manette' | 'joystick' | 'tactile';

export type Contexte = 'vaisseau' | 'combinaison' | 'menu';

/**
 * Liaisons clavier par `KeyboardEvent.code` : position physique (ZQSD sur AZERTY = WASD). Souris :
 * `Mouse0` à `Mouse4` (numéro du navigateur), `WheelUp` et `WheelDown` pour la molette.
 */
export const LIAISONS_DEFAUT: Record<Action, string[]> = {
  avant: ['KeyW', 'ArrowUp'],
  arriere: ['KeyS', 'ArrowDown'],
  gauche: ['KeyA', 'ArrowLeft'],
  droite: ['KeyD', 'ArrowRight'],
  monter: ['Space'],
  descendre: ['ControlLeft'],
  roulisG: ['KeyQ'],
  roulisD: ['KeyE'],
  boost: ['ShiftLeft'],
  frein: ['KeyX'],
  sauter: ['Space'],
  courir: ['ShiftLeft'],
  interagir: ['KeyF', 'Mouse0'],
  // « M » n'est pas à la même place sur AZERTY (Semicolon) et sur QWERTY (KeyM).
  carte: ['KeyM', 'Semicolon'],
  journal: ['KeyJ', 'Tab'],
  cornet: ['KeyG'],
  enregistreur: ['KeyL'],
  peigne: ['KeyR'],
  assistance: ['KeyV'],
  // Pilote d'appoint (docs/PILOTAGE.md) : au siège seulement.
  verrou: ['KeyH'],
  cibleSuiv: ['KeyN', 'WheelDown'],
  ciblePrec: ['KeyP', 'WheelUp'],
  rejoindre: ['KeyY'],
  caler: ['KeyU'],
  menu: ['Escape'],
  /** Ouvre tout droit les réglages du joystick, puis du clavier et de la souris. */
  commandes: ['F1'],
  debug: ['F3'],
  lampe: ['KeyT'],
  vue: ['KeyC', 'Mouse1'],
  bracelet: ['KeyB', 'Mouse2'],
  modeManche: ['KeyK'],
};

export const estSouris = (code: string): boolean => /^(Mouse|Wheel)/.test(code);
/** Un cran de molette compte pour un appui ; un pavé tactile en envoie des dizaines (ms). */
const CRAN_MS = 140;

const CLE_STOCKAGE = 'newship.entrees.v1';

export interface ReglagesTactile {
  /** Multiplicateur de sensibilité du regard tactile. */
  sensibilite: number;
  /** Inverser le regard haut/bas en tactile. */
  inverserY: boolean;
  /** Zone morte du manche virtuel (0 à 0,35). */
  zoneMorte: number;
  /** Côté de l'écran où se place le manche virtuel. */
  mancheCote: 'gauche' | 'droite';
  /** Échelle des boutons et du manche (0,75 à 1,5). */
  tailleBoutons: number;
  /** Opacité des contrôles tactiles (0,3 à 1). */
  opacite: number;
}

export function tactileDefaut(): ReglagesTactile {
  return {
    sensibilite: 1,
    inverserY: false,
    zoneMorte: 0.08,
    mancheCote: 'gauche',
    tailleBoutons: 1,
    opacite: 0.85,
  };
}

const borner = (v: unknown, min: number, max: number, defaut: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : defaut;

export function relireTactile(sauve?: Partial<ReglagesTactile>): ReglagesTactile {
  const d = tactileDefaut();
  if (!sauve) return d;
  return {
    sensibilite: borner(sauve.sensibilite, 0.3, 3, d.sensibilite),
    inverserY: typeof sauve.inverserY === 'boolean' ? sauve.inverserY : d.inverserY,
    zoneMorte: borner(sauve.zoneMorte, 0, 0.35, d.zoneMorte),
    mancheCote: sauve.mancheCote === 'droite' ? 'droite' : 'gauche',
    tailleBoutons: borner(sauve.tailleBoutons, 0.75, 1.5, d.tailleBoutons),
    opacite: borner(sauve.opacite, 0.3, 1, d.opacite),
  };
}

export interface Reglages {
  /** Combien de commandes sont en service (basique, simple, complet). */
  niveau: NiveauCommandes;
  liaisons: Record<Action, string[]>;
  inverserY: boolean;
  sensibilite: number;
  sliderMode: 'absolu' | 'centre';
  chapeauFormat: 'auto' | 'axe' | 'boutons' | 'deux-axes';
  joystick: ReglagesJoystick;
  tactile: ReglagesTactile;
}

export function reglagesDefaut(): Reglages {
  return {
    niveau: 'basique',
    liaisons: structuredClone(LIAISONS_DEFAUT),
    inverserY: false,
    sensibilite: 1,
    sliderMode: 'centre',
    chapeauFormat: 'auto',
    joystick: joystickDefaut(),
    tactile: tactileDefaut(),
  };
}

/** Réglages sauvegardés complétés par les défauts : une action ajoutée depuis garde sa touche. */
export function fusionnerReglages(sauves: Partial<Reglages>): Reglages {
  const d = reglagesDefaut();
  const liaisons = { ...d.liaisons, ...sauves.liaisons };
  // Le cornet d'écoute portait un autre nom dans les réglages d'avant.
  const ancien = liaisons as Record<string, string[]>;
  if (ancien.signalscope) {
    liaisons.cornet = ancien.signalscope;
    delete ancien.signalscope;
  }
  // C appartenait à « descendre » avant la vue de poursuite.
  if (sauves.liaisons && !sauves.liaisons.vue)
    liaisons.descendre = liaisons.descendre.filter((c) => c !== 'KeyC');
  // Une action nouvelle ne prend pas une touche que le joueur a déjà donnée à une autre.
  if (sauves.liaisons) {
    const prises = new Set(Object.values(sauves.liaisons).flat());
    for (const a of [
      'verrou',
      'cibleSuiv',
      'ciblePrec',
      'rejoindre',
      'caler',
      'modeManche',
      'commandes',
    ] as const)
      if (!sauves.liaisons[a]) liaisons[a] = liaisons[a].filter((c) => !prises.has(c));
  }
  // Réglages d'avant les boutons de souris : ils s'ajoutent aux touches choisies.
  if (sauves.liaisons && !sauves.liaisons.commandes)
    for (const [a, codes] of Object.entries(LIAISONS_DEFAUT) as [Action, string[]][])
      for (const c of codes)
        if (estSouris(c) && !liaisons[a].includes(c)) liaisons[a] = [...liaisons[a], c];
  const joystick = relireJoystick(sauves.joystick, (a) => a in LIAISONS_DEFAUT);
  const tactile = relireTactile(sauves.tactile);
  // Qui jouait avant les niveaux connaît déjà tout.
  const niveau = estNiveauCommandes(sauves.niveau) ? sauves.niveau : 'complet';
  return { ...d, ...sauves, niveau, liaisons, joystick, tactile };
}

/** Axes continus d'une frame, déjà filtrés, dans [-1, 1]. */
export interface Axes {
  tangage: number;
  lacet: number;
  roulis: number;
  avant: number;
  lateral: number;
  vertical: number;
  /** Variation du regard (rad) accumulée depuis la frame précédente (souris, stick droit). */
  regardX: number;
  regardY: number;
  gaz: number;
}

/** Minimum d'une manette lue par le jeu (permet les tests avec une fausse manette). */
export interface ManetteLue {
  id: string;
  mapping: string;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}

/**
 * Couche d'entrées : agrège clavier, souris (pointer lock), manette standard, T.16000M et
 * tactile ; expose des actions (appuyées / tout juste appuyées) et des axes, par contexte.
 */
export class Entrees {
  reglages: Reglages;
  contexte: Contexte = 'combinaison';
  readonly axes: Axes = {
    tangage: 0,
    lacet: 0,
    roulis: 0,
    avant: 0,
    lateral: 0,
    vertical: 0,
    regardX: 0,
    regardY: 0,
    gaz: 0,
  };
  private readonly touches = new Set<string>();
  private readonly appuisFrame = new Set<Action>();
  private readonly actionsManette = new Set<Action>();
  readonly actionsTactiles = new Set<Action>();
  private sourisX = 0;
  private sourisY = 0;
  /** Axes injectés par le tactile. */
  readonly tactile = { x: 0, y: 0, rx: 0, ry: 0, monter: false };
  chapeau: Chapeau = { x: 0, y: 0 };
  manetteActive: string | null = null;
  peripherique: Peripherique = 'clavier';
  /** Dernière manette brute (pour la page de calibration). */
  derniereManette: ManetteLue | null = null;
  /** Action en attente de remappage : la prochaine touche lui est liée. */
  enRemappage: Action | null = null;
  /** Rang de la touche à remplacer pour cette action (0 : principale). */
  rangRemappage = 0;
  private dernierCran = 0;
  private lireManettes: () => readonly (ManetteLue | null)[];
  private boutonsPrec: boolean[] = [];
  /** Mode du joystick qui convient à la situation (posé par `jeu.ts`). */
  situation: ModeManche = 'pied';
  /** Change à chaque réglage enregistré : les étiquettes se refont. */
  revision = 0;
  /** Prévenu à chaque réglage enregistré. */
  surReglage: (() => void) | null = null;
  private derniereLecture = 0;

  /** Mode en vigueur : celui qu'impose le joueur, sinon celui de la situation. */
  get modeManche(): ModeManche {
    return this.reglages.joystick.impose ?? this.situation;
  }

  get profilManche(): Profil {
    return this.reglages.joystick.profils[this.modeManche];
  }

  constructor(
    private readonly cible: HTMLElement | null,
    lireManettes?: () => readonly (ManetteLue | null)[],
  ) {
    this.reglages = this.charger();
    this.lireManettes =
      lireManettes ??
      (() =>
        typeof navigator !== 'undefined' && navigator.getGamepads
          ? (navigator.getGamepads() as unknown as (ManetteLue | null)[])
          : []);
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (e) => this.toucheBas(e));
    window.addEventListener('keyup', (e) => this.touches.delete(e.code));
    window.addEventListener('blur', () => this.touches.clear());
    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== this.cible) return;
      this.sourisX += e.movementX;
      this.sourisY += e.movementY;
    });
    window.addEventListener('mousedown', (e) => this.souris(`Mouse${e.button}`, e));
    window.addEventListener('mouseup', (e) => this.touches.delete(`Mouse${e.button}`));
    window.addEventListener(
      'wheel',
      (e) => {
        if (!e.deltaY || e.timeStamp - this.dernierCran < CRAN_MS) return;
        this.dernierCran = e.timeStamp;
        const code = e.deltaY < 0 ? 'WheelUp' : 'WheelDown';
        this.souris(code, e);
        this.touches.delete(code);
      },
      { passive: false },
    );
    this.cible?.addEventListener('contextmenu', (e) => e.preventDefault());
    this.cible?.addEventListener('click', () => {
      if (this.contexte !== 'menu' && document.pointerLockElement !== this.cible) {
        void this.cible?.requestPointerLock?.()?.catch?.(() => undefined);
      }
    });
  }

  private charger(): Reglages {
    try {
      const brut = typeof localStorage !== 'undefined' ? localStorage.getItem(CLE_STOCKAGE) : null;
      if (brut) return fusionnerReglages(JSON.parse(brut) as Partial<Reglages>);
      // Partie commencée avant les niveaux, sans aucun réglage : on ne retire rien au joueur.
      if (typeof localStorage !== 'undefined') {
        const r = reglagesDefaut();
        if (localStorage.getItem('newship.savoir.v1')) r.niveau = 'complet';
        localStorage.setItem(CLE_STOCKAGE, JSON.stringify(r));
        return r;
      }
    } catch {
      /* réglages corrompus : on repart des défauts */
    }
    return reglagesDefaut();
  }

  sauver(): void {
    this.revision++;
    this.surReglage?.();
    try {
      localStorage.setItem(CLE_STOCKAGE, JSON.stringify(this.reglages));
    } catch {
      /* stockage indisponible */
    }
  }

  private toucheBas(e: KeyboardEvent): void {
    if (this.enRemappage) {
      e.preventDefault();
      if (e.code === 'Escape') this.enRemappage = null;
      else this.lier(['Backspace', 'Delete'].includes(e.code) ? null : e.code);
      return;
    }
    if (['Tab', 'F1', 'F3', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    this.presser(e.code);
  }

  private presser(code: string): void {
    this.peripherique = 'clavier';
    this.touches.add(code);
    for (const [a, codes] of Object.entries(this.reglages.liaisons) as [Action, string[]][])
      if (codes.includes(code)) this.appuisFrame.add(a);
  }

  /** Bouton ou molette. En jeu, seulement souris captée : le clic qui la capte ne fait rien d'autre. */
  private souris(code: string, e: Event): void {
    if (this.enRemappage) {
      // Un clic sur une touche dessinée au menu désigne cette touche-là.
      if ((e.target as Element | null)?.closest?.('[data-code]')) return;
      e.preventDefault();
      this.lier(code);
    } else if (this.contexte !== 'menu' && document.pointerLockElement === this.cible)
      this.presser(code);
  }

  /** Donne `code` à l'action en attente, au rang demandé ; null libère ce rang. */
  lier(code: string | null): void {
    const a = this.enRemappage;
    if (!a) return;
    const codes = this.reglages.liaisons[a].filter((c) => c !== code);
    if (code) codes.splice(this.rangRemappage, 1, code);
    else codes.splice(this.rangRemappage, 1);
    this.reglages.liaisons[a] = codes;
    this.enRemappage = null;
    this.rangRemappage = 0;
    this.sauver();
  }

  /** Touche ou bouton de souris tenu, pour l'allumer dans le menu. */
  tenue(code: string): boolean {
    return this.touches.has(code);
  }

  /** Simule une touche (tactile, tests). */
  appuyer(a: Action): void {
    this.appuisFrame.add(a);
  }

  /** L'action fait partie du niveau de commandes choisi. */
  permise(a: Action): boolean {
    return permise(this.reglages.niveau, a);
  }

  /** Appui sur une commande d'un niveau plus haut, s'il n'a servi à rien d'autre. */
  refusee(): Action | null {
    const v = [...this.appuisFrame];
    return v.some((a) => this.permise(a)) ? null : (v[0] ?? null);
  }

  enfoncee(a: Action): boolean {
    if (!this.permise(a)) return false;
    if (this.actionsManette.has(a) || this.actionsTactiles.has(a)) return true;
    return this.reglages.liaisons[a].some((c) => this.touches.has(c));
  }

  /** Vrai une seule fois par appui (à lire une fois par frame, puis `finFrame`). */
  vient(a: Action): boolean {
    return this.appuisFrame.has(a) && this.permise(a);
  }

  finFrame(): void {
    this.appuisFrame.clear();
    this.axes.regardX = 0;
    this.axes.regardY = 0;
  }

  /** Met à jour les axes à partir de toutes les sources (appelé au début de chaque frame). */
  lire(): void {
    const k = (a: Action, b: Action) => (this.enfoncee(a) ? 1 : 0) - (this.enfoncee(b) ? 1 : 0);
    const ax = this.axes;
    const sens = CAMERA.sensibiliteSouris * this.reglages.sensibilite;
    const inv = this.reglages.inverserY ? -1 : 1;
    const rt = this.reglages.tactile;
    const invT = rt.inverserY ? -1 : 1;
    ax.regardX = this.sourisX * sens + this.tactile.rx * rt.sensibilite;
    ax.regardY = this.sourisY * sens * inv + this.tactile.ry * rt.sensibilite * invT;
    this.sourisX = 0;
    this.sourisY = 0;
    this.tactile.rx = 0;
    this.tactile.ry = 0;
    ax.avant = k('avant', 'arriere') + this.tactile.y;
    ax.lateral = k('droite', 'gauche') + this.tactile.x;
    ax.vertical = k('monter', 'descendre') + (this.tactile.monter ? 1 : 0);
    ax.roulis = k('roulisD', 'roulisG');
    ax.tangage = 0;
    ax.lacet = 0;
    ax.gaz = 0;
    this.actionsManette.clear();
    this.lireManette();
    for (const c of ['avant', 'lateral', 'vertical', 'roulis', 'tangage', 'lacet'] as const)
      ax[c] = Math.max(-1, Math.min(1, ax[c]));
  }

  /** T.16000M : chaque commande suit le profil du mode en vigueur (`joystick.ts`). */
  private lireJoystick(
    pad: ManetteLue,
    appui: (i: number) => boolean,
    vient: (i: number) => boolean,
  ): void {
    const ax = this.axes;
    const p = this.profilManche;
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - this.derniereLecture) / 1000));
    this.derniereLecture = now;
    const verser = (role: RoleAxe, v: number): void => {
      if (role === 'aucun' || !v) return;
      if (role === 'regardX' || role === 'regardY') v *= ENTREES.regardJoystick_rads * dt;
      ax[role] += v;
    };
    const inv = this.reglages.inverserY ? -1 : 1;
    p.axes.forEach((a, i) => {
      const brut = pad.axes[i] ?? 0;
      if (i === 3) {
        // Curseur des gaz : son cran remplace la zone morte.
        ax.gaz = slider(brut, this.reglages.sliderMode);
        verser(a.role, a.inverse ? -ax.gaz : ax.gaz);
      } else
        verser(
          a.role,
          valeurAxe(brut, a) * sensNaturel(i, a.role) * (a.role === 'tangage' ? inv : 1),
        );
    });
    const fmt =
      this.reglages.chapeauFormat === 'auto'
        ? pad.axes.length > 9
          ? 'axe'
          : pad.mapping === 'standard'
            ? 'boutons'
            : 'deux-axes'
        : this.reglages.chapeauFormat;
    this.chapeau = decoderChapeau(fmt, {
      axe: pad.axes[9],
      boutons: [appui(12), appui(13), appui(14), appui(15)],
      x: pad.axes[4],
      y: pad.axes[5],
    });
    verser(p.chapeauX, this.chapeau.x);
    verser(p.chapeauY, this.chapeau.y * (p.chapeauY === 'regardY' ? -1 : 1));

    // Si le chapeau arrive en boutons (12 à 15), ces quatre-là sont à lui.
    const n = Math.min(pad.buttons.length, fmt === 'boutons' ? 12 : p.boutons.length);
    for (let i = 0; i < n; i++) {
      const b = p.boutons[i];
      if (!b) continue;
      if (appui(i)) this.actionsManette.add(b);
      if (vient(i)) this.appuisFrame.add(b);
    }
    // Les actions de déplacement posées sur un bouton valent un axe à fond.
    const tenu = (a: Action): number => (this.actionsManette.has(a) && this.permise(a) ? 1 : 0);
    ax.avant += tenu('avant') - tenu('arriere');
    ax.lateral += tenu('droite') - tenu('gauche');
    ax.vertical += Math.max(tenu('monter'), tenu('sauter')) - tenu('descendre');
    ax.roulis += tenu('roulisD') - tenu('roulisG');
  }

  private lireManette(): void {
    const pads = this.lireManettes();
    const pad = pads.find((p): p is ManetteLue => !!p && p.axes.length > 0);
    this.derniereManette = pad ?? null;
    this.manetteActive = pad?.id ?? null;
    if (!pad) return;
    if (pad.buttons.some((b) => b.pressed) || pad.axes.slice(0, 2).some((v) => Math.abs(v) > 0.5))
      this.peripherique = estT16000M(pad.id) ? 'joystick' : 'manette';
    const ax = this.axes;
    const appui = (i: number) => !!pad.buttons[i]?.pressed;
    const vient = (i: number) => appui(i) && !this.boutonsPrec[i];
    if (estT16000M(pad.id)) {
      this.lireJoystick(pad, appui, vient);
    } else {
      // Manette standard (Xbox / DualSense).
      ax.lateral += filtrerAxe(pad.axes[0] ?? 0);
      ax.avant += -filtrerAxe(pad.axes[1] ?? 0);
      ax.regardX += filtrerAxe(pad.axes[2] ?? 0) * 0.05;
      ax.regardY += filtrerAxe(pad.axes[3] ?? 0) * 0.05 * (this.reglages.inverserY ? -1 : 1);
      ax.lacet += filtrerAxe(pad.axes[2] ?? 0);
      ax.tangage += filtrerAxe(pad.axes[3] ?? 0);
      ax.vertical += (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0);
      ax.roulis += (appui(5) ? 1 : 0) - (appui(4) ? 1 : 0);
      // LB et RB ensemble : le roulis s'annule, et les boutons passent au pilote d'appoint.
      const couche = appui(4) && appui(5) && this.contexte === 'vaisseau';
      if (appui(0)) this.actionsManette.add('sauter');
      if (appui(10)) this.actionsManette.add('boost').add('courir');
      if (appui(2)) this.actionsManette.add('interagir');
      if (vient(0)) this.appuisFrame.add('sauter').add(couche ? 'rejoindre' : 'verrou');
      if (vient(2)) this.appuisFrame.add('interagir');
      if (vient(3)) this.appuisFrame.add('carte');
      if (vient(8)) this.appuisFrame.add('journal');
      if (vient(9)) this.appuisFrame.add('menu');
      if (vient(1)) this.appuisFrame.add(couche ? 'caler' : 'cornet');
      if (vient(12)) this.appuisFrame.add('enregistreur');
      if (vient(13)) this.appuisFrame.add('peigne');
      if (vient(11)) this.appuisFrame.add('vue');
      if (vient(14)) this.appuisFrame.add(couche ? 'ciblePrec' : 'bracelet');
      if (vient(15)) this.appuisFrame.add(couche ? 'cibleSuiv' : 'lampe');
    }
    this.boutonsPrec = pad.buttons.map((b) => b.pressed);
  }
}
