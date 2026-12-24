import { MenuJoystick } from './menuJoystick';
import { GAME_SPEED_PRESETS } from '../config/valeurs';
import { type Action, type Entrees, LIAISONS_DEFAUT } from '../entrees/entrees';
import type { Interface } from './interface';
import { NIVEAUX, NOMS_NIVEAUX, type PreReglages, estNiveau } from '../config/preReglages';

export interface OptionsJeu {
  vitesseIdx: number;
  assistance: boolean;
  /** Le Quêteur et son pilote d'appoint (docs/PILOTAGE.md). */
  pilotage: boolean;
  voix: boolean;
  volume: number;
}

const NOMS: Record<Action, string> = {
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
  debug: 'Débogage',
  lampe: 'Lampe',
  vue: 'Vue de poursuite',
  bracelet: 'Lever le bracelet',
  modeManche: 'Joystick : mode suivant',
};

/**
 * Menu Échap : reprise, vitesse du jeu, accessibilité (taille du texte, flashs, compteur de
 * boucle, voix), remappage des touches, réglage complet du joystick (`menuJoystick.ts`), axes de la
 * manette en direct, nouvelle partie.
 */
export class Menu {
  private readonly el: HTMLElement;
  visible = false;
  private calib: HTMLElement | null = null;
  private page: 'general' | 'joystick' = 'general';
  private readonly manche: MenuJoystick;

  constructor(
    parent: HTMLElement,
    private readonly entrees: Entrees,
    private readonly ui: Interface,
    private readonly options: OptionsJeu,
    private readonly preReglages: PreReglages,
    private readonly actions: { nouvellePartie: () => void; appliquer: () => void },
  ) {
    this.manche = new MenuJoystick(entrees, NOMS);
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
    } else this.manche.fermer();
    return this.visible;
  }

  private rendre(): void {
    const o = this.options;
    const r = this.entrees.reglages;
    const lignesTouches = (Object.keys(NOMS) as Action[])
      .map(
        (a) =>
          `<tr><td>${NOMS[a]}</td><td><button data-remap="${a}">${r.liaisons[a].join(', ') || '—'}</button></td></tr>`,
      )
      .join('');
    this.el.innerHTML = `
      <h2>NewShip</h2>
      <div class="ns-onglets" role="tablist">
        <button role="tab" data-page="general" aria-selected="${this.page === 'general'}">Général</button>
        <button role="tab" data-page="joystick" aria-selected="${this.page === 'joystick'}">Joystick T.16000M</button>
      </div>
      <div class="ns-page"></div>`;
    this.el.querySelectorAll<HTMLButtonElement>('[data-page]').forEach((b) =>
      b.addEventListener('click', () => {
        this.page = b.dataset.page as typeof this.page;
        this.rendre();
      }),
    );
    const page = this.el.querySelector<HTMLElement>('.ns-page')!;
    this.calib = null;
    this.manche.fermer();
    if (this.page === 'joystick') {
      this.manche.ouvrir(page);
      return;
    }
    page.innerHTML = `
      <div class="ns-colonnes">
        <section>
          <h3>Partie</h3>
          <button data-act="reprendre">Reprendre</button>
          <label>Vitesse du jeu
            <select data-opt="vitesse">${GAME_SPEED_PRESETS.map((p, i) => `<option value="${i}" ${i === o.vitesseIdx ? 'selected' : ''}>${p.nom} ×${p.valeur}</option>`).join('')}</select>
          </label>
          <label><input type="checkbox" data-opt="assistance" ${o.assistance ? 'checked' : ''}/> Atterrissage assisté</label>
          <label><input type="checkbox" data-opt="pilotage" ${o.pilotage ? 'checked' : ''}/> Quêteur (pilote d’appoint)</label>
          <label>Qualité graphique
            <select data-opt="qualite">${NIVEAUX.map((n) => `<option value="${n}" ${n === this.preReglages.niveau ? 'selected' : ''}>${NOMS_NIVEAUX[n]}</option>`).join('')}</select>
          </label>
          <h3>Accessibilité</h3>
          <label>Taille du texte <input type="range" min="0.8" max="1.6" step="0.1" value="${this.ui.echelleTexte}" data-opt="texte"/></label>
          <label><input type="checkbox" data-opt="flash" ${this.ui.reduireFlash ? 'checked' : ''}/> Réduire les flashs</label>
          <label><input type="checkbox" data-opt="compteur" ${this.ui.montrerCompteur ? 'checked' : ''}/> Compteur de boucle sur le bracelet</label>
          <label><input type="checkbox" data-opt="soustitres" ${this.ui.sousTitresEcran ? 'checked' : ''}/> Sous-titres à l'écran</label>
          <label><input type="checkbox" data-opt="voix" ${o.voix ? 'checked' : ''}/> Voix synthétique de secours (Web Speech)</label>
          <label>Volume <input type="range" min="0" max="1" step="0.05" value="${o.volume}" data-opt="volume"/></label>
          <label><input type="checkbox" data-opt="inverser" ${r.inverserY ? 'checked' : ''}/> Inverser l'axe vertical</label>
          <label>Sensibilité <input type="range" min="0.3" max="3" step="0.1" value="${r.sensibilite}" data-opt="sensibilite"/></label>
          <h3>Manette</h3>
          <div class="ns-calib"></div>
          <button data-act="nouvelle" class="danger">Nouvelle partie (efface le journal)</button>
        </section>
        <section>
          <h3>Touches <small>(cliquer puis appuyer)</small></h3>
          <table>${lignesTouches}</table>
          <button data-act="defauts">Touches par défaut</button>
        </section>
      </div>`;
    this.calib = this.el.querySelector('.ns-calib');
    this.el.querySelectorAll<HTMLButtonElement>('[data-remap]').forEach((b) =>
      b.addEventListener('click', () => {
        this.entrees.enRemappage = b.dataset.remap as Action;
        b.textContent = '…';
        const attendre = () => {
          if (this.entrees.enRemappage) requestAnimationFrame(attendre);
          else this.rendre();
        };
        requestAnimationFrame(attendre);
      }),
    );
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
    on('qualite', (e) => {
      if (estNiveau(e.value)) this.preReglages.definir(e.value);
    });
    on('texte', (e) => (this.ui.echelleTexte = Number(e.value)));
    on('flash', (e) => (this.ui.reduireFlash = e.checked));
    on('compteur', (e) => (this.ui.montrerCompteur = e.checked));
    on('soustitres', (e) => (this.ui.sousTitresEcran = e.checked));
    on('voix', (e) => (o.voix = e.checked));
    on('volume', (e) => (o.volume = Number(e.value)));
    on('inverser', (e) => (r.inverserY = e.checked));
    on('sensibilite', (e) => (r.sensibilite = Number(e.value)));
    this.el
      .querySelector('[data-act="reprendre"]')
      ?.addEventListener('click', () => this.basculer());
    this.el.querySelector('[data-act="defauts"]')?.addEventListener('click', () => {
      this.entrees.reglages.liaisons = structuredClone(LIAISONS_DEFAUT);
      this.entrees.sauver();
      this.rendre();
    });
    this.el.querySelector('[data-act="nouvelle"]')?.addEventListener('click', () => {
      if (confirm('Effacer tout le journal et recommencer ?')) {
        this.actions.nouvellePartie();
        this.basculer();
      }
    });
  }

  /** « Trouver un bouton » attend un appui : il ne doit pas fermer le menu. */
  get occupe(): boolean {
    return this.visible && this.manche.occupe;
  }

  /** Page de calibration : axes bruts, filtrés, chapeau (rafraîchie tant que le menu est ouvert). */
  mettreAJour(): void {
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
