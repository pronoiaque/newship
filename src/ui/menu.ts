import { MenuClavier } from './menuClavier';
import { MenuJoystick } from './menuJoystick';
import { MenuTactile } from './menuTactile';
import { GAME_SPEED_PRESETS } from '../config/valeurs';
import type { Action, Entrees } from '../entrees/entrees';
import {
  AIDE_NIVEAUX,
  NIVEAUX_COMMANDES,
  NOMS_NIVEAUX_COMMANDES,
  type NiveauCommandes,
} from '../entrees/niveaux';
import { estT16000M } from '../entrees/filtres';
import type { Interface } from './interface';
import type { Legendes } from './touches';
import { NIVEAUX, NOMS_NIVEAUX, type PreReglages, estNiveau } from '../config/preReglages';

export interface OptionsJeu {
  vitesseIdx: number;
  assistance: boolean;
  /** Le Quêteur et son pilote d'appoint (docs/PILOTAGE.md). */
  pilotage: boolean;
  /** L'œil suit la foulée, les réceptions et le jetpack. */
  balancement: boolean;
  voix: boolean;
  volume: number;
  musique: number;
}

export const NOMS_ACTIONS: Record<Action, string> = {
  avant: 'Avancer',
  arriere: 'Reculer',
  gauche: 'Gauche',
  droite: 'Droite',
  monter: 'Monter / sauter',
  descendre: 'Descendre',
  roulisG: 'Roulis gauche',
  roulisD: 'Roulis droit',
  boost: 'Boost / courir',
  frein: 'Stabiliser',
  sauter: 'Sauter',
  courir: 'Courir',
  interagir: 'Interagir / embarquer',
  carte: 'Carte',
  journal: 'Carnet',
  cornet: 'Cornet d’écoute',
  enregistreur: 'Enregistreur',
  peigne: 'Peigne (voyage par fil)',
  assistance: 'Atterrissage assisté',
  verrou: 'Quêteur : accrocher la cible',
  cibleSuiv: 'Quêteur : cible suivante',
  ciblePrec: 'Quêteur : cible précédente',
  rejoindre: 'Quêteur : rejoindre la cible',
  caler: 'Quêteur : caler la vitesse',
  menu: 'Menu',
  commandes: 'Réglage des commandes',
  debug: 'Débogage',
  lampe: 'Lampe',
  vue: 'Vue en vol (cabine / verrière / externe)',
  bracelet: 'Lever le bracelet',
  modeManche: 'Joystick : mode suivant',
};

/**
 * Menu Échap : reprise, vitesse du jeu, accessibilité (taille du texte, flashs, compteur de
 * boucle, voix), réglage complet du joystick (`menuJoystick.ts`), du clavier et de la souris
 * (`menuClavier.ts`), axes de la manette en direct, nouvelle partie. F1 mène droit aux commandes.
 */
export class Menu {
  private readonly el: HTMLElement;
  visible = false;
  private calib: HTMLElement | null = null;
  private page: 'general' | 'joystick' | 'clavier' | 'tactile' = 'general';
  private readonly manche: MenuJoystick;
  private readonly clavier: MenuClavier;
  private readonly tactile: MenuTactile;
  /** Pages déjà montrées par F1 : il passe de l'une à l'autre, puis ferme. */
  private tour = 0;

  constructor(
    parent: HTMLElement,
    private readonly entrees: Entrees,
    legendes: Legendes,
    private readonly ui: Interface,
    private readonly options: OptionsJeu,
    private readonly preReglages: PreReglages,
    private readonly actions: {
      nouvellePartie: () => void;
      appliquer: () => void;
      /** Entrer dans l'apprentissage, ou revenir à la partie. */
      apprentissage: (oui: boolean) => void;
      /** Leçon suivante (1) ou précédente (−1) ; null hors de l'apprentissage. */
      lecon: ((sens: 1 | -1) => void) | null;
    },
  ) {
    this.manche = new MenuJoystick(entrees, NOMS_ACTIONS);
    this.clavier = new MenuClavier(entrees, NOMS_ACTIONS, legendes);
    this.tactile = new MenuTactile(entrees);
    this.el = document.createElement('div');
    this.el.className = 'ns-menu';
    this.el.hidden = true;
    parent.appendChild(this.el);
  }

  basculer(): boolean {
    this.visible = !this.visible;
    this.el.hidden = !this.visible;
    if (this.visible) {
      document.exitPointerLock?.();
      this.rendre();
    } else {
      this.manche.fermer();
      this.clavier.fermer();
      this.tactile.fermer();
      this.tour = 0;
      this.page = 'general';
    }
    return this.visible;
  }

  /** F1 : la page du périphérique en main, puis l'autre, puis retour au jeu. */
  commandes(): void {
    if (this.tour >= 2) {
      this.basculer();
      return;
    }
    const pad = this.entrees.derniereManette;
    const premiere =
      this.entrees.peripherique === 'tactile'
        ? 'tactile'
        : pad && estT16000M(pad.id)
          ? 'joystick'
          : 'clavier';
    const autre = premiere === 'joystick' ? 'clavier' : 'joystick';
    // Déjà sur l'une des deux par les onglets : on passe à l'autre.
    const suivante =
      this.tour === 0 && this.page === 'general'
        ? premiere
        : this.page === premiere
          ? autre
          : premiere;
    this.tour = this.page === 'general' ? 1 : 2;
    this.page = suivante;
    if (this.visible) this.rendre();
    else this.basculer();
  }

  /** Basique, simple, complet : vaut pour le joystick, le clavier et la souris. */
  private choixNiveau(): string {
    const n = this.entrees.reglages.niveau;
    return `<fieldset class="ns-niveaux"><legend>Commandes</legend>${NIVEAUX_COMMANDES.map(
      (x) =>
        `<label><input type="radio" name="niveau" value="${x}" ${x === n ? 'checked' : ''}/> ${NOMS_NIVEAUX_COMMANDES[x]}</label>`,
    ).join('')}<span>${AIDE_NIVEAUX[n]}</span></fieldset>`;
  }

  private rendre(): void {
    const o = this.options;
    this.el.innerHTML = `
      <h2>NewShip</h2>
      <div class="ns-onglets" role="tablist">
        <button role="tab" data-page="general" aria-selected="${this.page === 'general'}">Général</button>
        <button role="tab" data-page="joystick" aria-selected="${this.page === 'joystick'}">Joystick T.16000M</button>
        <button role="tab" data-page="clavier" aria-selected="${this.page === 'clavier'}">Clavier + Souris</button>
        <button role="tab" data-page="tactile" aria-selected="${this.page === 'tactile'}">Tactile</button>
        <small class="ns-raccourci">F1 : commandes</small>
      </div>
      ${this.page === 'general' ? '' : this.choixNiveau()}
      <div class="ns-page"></div>`;
    this.el.querySelectorAll<HTMLInputElement>('[name="niveau"]').forEach((x) =>
      x.addEventListener('change', () => {
        this.entrees.reglages.niveau = x.value as NiveauCommandes;
        this.entrees.sauver();
        this.rendre();
        this.el.querySelector<HTMLElement>('[name="niveau"]:checked')?.focus();
      }),
    );
    this.el.querySelectorAll<HTMLButtonElement>('[data-page]').forEach((b) =>
      b.addEventListener('click', () => {
        this.page = b.dataset.page as typeof this.page;
        this.tour = 0;
        this.rendre();
      }),
    );
    const page = this.el.querySelector<HTMLElement>('.ns-page')!;
    this.calib = null;
    this.manche.fermer();
    this.clavier.fermer();
    this.tactile.fermer();
    if (this.page === 'clavier') {
      this.clavier.ouvrir(page);
      return;
    }
    if (this.page === 'joystick') {
      this.manche.ouvrir(page);
      return;
    }
    if (this.page === 'tactile') {
      this.tactile.ouvrir(page);
      return;
    }
    page.innerHTML = `
      <div class="ns-colonnes">
        <section>
          <h3>Partie</h3>
          <button data-act="reprendre">Reprendre</button>
          ${
            this.actions.lecon
              ? `<button data-act="quitter">Revenir à ma partie</button>
          <button data-act="precedente">Leçon précédente</button><button data-act="suivante">Passer la leçon</button>`
              : `<button data-act="apprendre">Apprentissage</button>
          <p class="ns-aide">Marcher, voler, se poser : 16 leçons courtes, sans la boucle. Ta partie n’est pas touchée.</p>`
          }
          <label>Vitesse du jeu
            <select data-opt="vitesse">${GAME_SPEED_PRESETS.map((p, i) => `<option value="${i}" ${i === o.vitesseIdx ? 'selected' : ''}>${p.nom} ×${p.valeur}</option>`).join('')}</select>
          </label>
          <label><input type="checkbox" data-opt="assistance" ${o.assistance ? 'checked' : ''}/> Atterrissage assisté</label>
          <label><input type="checkbox" data-opt="pilotage" ${o.pilotage ? 'checked' : ''}/> Quêteur (pilote d’appoint)</label>
          <label>Qualité graphique
            <select data-opt="qualite">${NIVEAUX.map((n) => `<option value="${n}" ${n === this.preReglages.niveau ? 'selected' : ''}>${NOMS_NIVEAUX[n]}</option>`).join('')}</select>
          </label>
          <label><input type="checkbox" data-opt="resolution" ${this.preReglages.resolutionFixe ? 'checked' : ''}/> Résolution verrouillée (à décocher si l’image saccade)</label>
          <h3>Accessibilité</h3>
          <label>Taille du texte <input type="range" min="0.8" max="1.6" step="0.1" value="${this.ui.echelleTexte}" data-opt="texte"/></label>
          <label><input type="checkbox" data-opt="flash" ${this.ui.reduireFlash ? 'checked' : ''}/> Réduire les flashs</label>
          <label><input type="checkbox" data-opt="balancement" ${o.balancement ? 'checked' : ''}/> Balancement de la vue à pied (à couper si la tête tourne)</label>
          <label><input type="checkbox" data-opt="compteur" ${this.ui.montrerCompteur ? 'checked' : ''}/> Compteur de boucle sur le bracelet</label>
          <label><input type="checkbox" data-opt="soustitres" ${this.ui.sousTitresEcran ? 'checked' : ''}/> Sous-titres à l'écran</label>
          <label><input type="checkbox" data-opt="voix" ${o.voix ? 'checked' : ''}/> Voix synthétique de secours (Web Speech)</label>
          <label>Volume <input type="range" min="0" max="1" step="0.05" value="${o.volume}" data-opt="volume"/></label>
          <label>Musique <input type="range" min="0" max="1" step="0.05" value="${o.musique}" data-opt="musique"/></label>
        </section>
        <section>
          <h3>Manette</h3>
          <div class="ns-calib"></div>
          ${this.actions.lecon ? '' : '<button data-act="nouvelle" class="danger">Nouvelle partie (efface le journal)</button>'}
        </section>
      </div>`;
    this.calib = this.el.querySelector('.ns-calib');
    const on = (sel: string, f: (e: HTMLInputElement & HTMLSelectElement) => void) =>
      this.el
        .querySelector<HTMLInputElement & HTMLSelectElement>(`[data-opt="${sel}"]`)
        ?.addEventListener('input', (e) => {
          f(e.target as HTMLInputElement & HTMLSelectElement);
          this.entrees.sauver();
          this.actions.appliquer();
        });
    on('vitesse', (e) => (o.vitesseIdx = Number(e.value)));
    on('assistance', (e) => (o.assistance = e.checked));
    on('pilotage', (e) => (o.pilotage = e.checked));
    on('balancement', (e) => (o.balancement = e.checked));
    on('qualite', (e) => {
      if (estNiveau(e.value)) this.preReglages.definir(e.value);
    });
    on('resolution', (e) => this.preReglages.fixerResolution(e.checked));
    on('texte', (e) => (this.ui.echelleTexte = Number(e.value)));
    on('flash', (e) => (this.ui.reduireFlash = e.checked));
    on('compteur', (e) => (this.ui.montrerCompteur = e.checked));
    on('soustitres', (e) => (this.ui.sousTitresEcran = e.checked));
    on('voix', (e) => (o.voix = e.checked));
    on('volume', (e) => (o.volume = Number(e.value)));
    on('musique', (e) => (o.musique = Number(e.value)));
    this.el
      .querySelector('[data-act="reprendre"]')
      ?.addEventListener('click', () => this.basculer());
    const clic = (act: string, f: () => void): void =>
      this.el.querySelector(`[data-act="${act}"]`)?.addEventListener('click', f);
    clic('apprendre', () => this.actions.apprentissage(true));
    clic('quitter', () => this.actions.apprentissage(false));
    clic('precedente', () => (this.actions.lecon?.(-1), this.basculer()));
    clic('suivante', () => (this.actions.lecon?.(1), this.basculer()));
    this.el.querySelector('[data-act="nouvelle"]')?.addEventListener('click', () => {
      if (confirm('Effacer tout le journal et recommencer ?')) {
        this.actions.nouvellePartie();
        this.basculer();
      }
    });
  }

  /** Un réglage attend un appui (bouton ou touche) : il ne doit pas fermer le menu. */
  get occupe(): boolean {
    return this.visible && (this.manche.occupe || this.clavier.occupe);
  }

  /** Page de calibration : axes bruts, filtrés, chapeau (rafraîchie tant que le menu est ouvert). */
  mettreAJour(): void {
    if (this.visible && this.page === 'clavier') {
      this.clavier.mettreAJour();
      return;
    }
    if (this.visible && this.page === 'joystick') {
      // La touche séquentielle passe d'un onglet à l'autre.
      if (this.entrees.vient('modeManche') && !this.manche.occupe) this.manche.suivant();
      this.manche.mettreAJour();
      return;
    }
    if (!this.visible || !this.calib) return;
    const p = this.entrees.derniereManette;
    const ax = this.entrees.axes;
    if (!p) {
      this.calib.textContent = 'Aucune manette détectée (appuyer sur un bouton).';
      return;
    }
    const barres = p.axes
      .map(
        (v, i) =>
          `<div>axe ${i} <span class="ns-barre centre"><i style="left:${50 + v * 50}%"></i></span> ${v.toFixed(2)}</div>`,
      )
      .join('');
    this.calib.innerHTML = `<div><b>${p.id}</b></div>${barres}
      <div>roulis ${ax.roulis.toFixed(2)} · tangage ${ax.tangage.toFixed(2)} · lacet ${ax.lacet.toFixed(2)} · gaz ${ax.gaz.toFixed(2)}</div>
      <div>chapeau ${this.entrees.chapeau.x}, ${this.entrees.chapeau.y} · boutons ${p.buttons
        .map((b, i) => (b.pressed ? i : ''))
        .filter(String)
        .join(' ')}</div>`;
  }
}
