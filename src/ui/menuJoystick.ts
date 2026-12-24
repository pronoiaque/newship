import type { Action, Entrees, Reglages } from '../entrees/entrees';
import { estT16000M } from '../entrees/filtres';
import {
  type Bouton,
  MODES_MANCHE,
  type ModeManche,
  NB_BOUTONS,
  NOMS_AXES,
  NOMS_MODES,
  NOMS_ROLES,
  type Profil,
  ROLES_AXE,
  type RoleAxe,
  joystickDefaut,
  profilsDefaut,
} from '../entrees/joystick';
import { Joystick3d, VUE } from './joystick3d';
import { animerMiniature, dessinerMiniature, suivreVolume } from './miniatureJoystick';

/** Où se trouve chaque bouton sur le T.16000M. */
const PLACES = ['gâchette', 'pouce, bas', 'pouce, gauche', 'pouce, droite'];
const place = (i: number, echange: boolean): string =>
  PLACES[i] ?? (i < 10 !== echange ? 'socle, gauche' : 'socle, droite');

const options = (valeurs: readonly (readonly [string, string])[], choisi: string): string =>
  valeurs
    .map(([v, n]) => `<option value="${v}" ${v === choisi ? 'selected' : ''}>${n}</option>`)
    .join('');

/** Copie un profil : aucun tableau partagé entre deux modes. */
export const copierProfil = (p: Profil): Profil => structuredClone(p);

/** Page « Joystick » du menu : un onglet par mode, tous les boutons et tous les axes. */
export class MenuJoystick {
  private mode: ModeManche = 'pied';
  private el: HTMLElement | null = null;
  /** Rang du bouton attendu par « Écouter », ou null. */
  private ecoute = false;
  private avant: boolean[] = [];
  private vise = -1;
  private volume: { v: Joystick3d; toile: HTMLCanvasElement } | null = null;

  constructor(
    private readonly entrees: Entrees,
    private readonly noms: Record<Action, string>,
  ) {}

  private get profil(): Profil {
    return this.entrees.reglages.joystick.profils[this.mode];
  }

  /** Ouvre sur le mode en vigueur. */
  ouvrir(el: HTMLElement): void {
    this.el = el;
    this.mode = this.entrees.modeManche;
    this.rendre();
  }

  fermer(): void {
    this.el = null;
    this.ecoute = false;
  }

  /** Onglet suivant (touche séquentielle). */
  suivant(): void {
    this.mode = MODES_MANCHE[(MODES_MANCHE.indexOf(this.mode) + 1) % MODES_MANCHE.length]!;
    this.rendre();
  }

  private rendre(): void {
    const el = this.el;
    if (!el) return;
    const r = this.entrees.reglages;
    const p = this.profil;
    const actions: [string, string][] = [
      ['', '—'],
      ...(Object.entries(this.noms) as [Action, string][]).filter(([a]) => this.entrees.permise(a)),
    ];
    // Au-dessus du niveau choisi : le bouton garde son réglage, mais n'est pas dans la liste.
    const montre = (i: number): boolean => {
      const b = p.boutons[i]!;
      return b ? this.entrees.permise(b) : r.niveau === 'complet';
    };
    const roles = ROLES_AXE.map((x) => [x, NOMS_ROLES[x]] as const);
    const numeros = Array.from({ length: NB_BOUTONS }, (_, i) => i).filter(montre);
    const lignes = numeros
      .map(
        (
          i,
        ) => `<tr data-bouton="${i}"><td><b>B${i + 1}</b> <small>${place(i, r.joystick.baseEchangee)}</small></td>
        <td><select data-i="${i}" aria-label="Bouton ${i + 1}">${options(actions, p.boutons[i]!)}</select></td></tr>`,
      )
      .join('');
    const axes = p.axes
      .map(
        (a, i) => `<tr><td><b>${NOMS_AXES[i]}</b></td>
        <td><select data-axe="${i}" data-champ="role" aria-label="${NOMS_AXES[i]}">${options(roles, a.role)}</select></td>
        <td><input type="checkbox" data-axe="${i}" data-champ="inverse" ${a.inverse ? 'checked' : ''} aria-label="Inverser"/></td>
        ${
          i === 3
            ? '<td colspan="2"><small>cran réglé plus bas</small></td>'
            : `<td><input type="range" min="0" max="0.5" step="0.01" value="${a.zoneMorte}" data-axe="${i}" data-champ="zoneMorte" aria-label="Zone morte"/></td>
        <td><input type="range" min="0" max="1" step="0.05" value="${a.courbe}" data-axe="${i}" data-champ="courbe" aria-label="Courbe"/></td>`
        }
        <td><span class="ns-barre centre"><i data-jauge="${i}"></i></span></td></tr>`,
      )
      .join('');
    el.dataset.niveau = r.niveau;
    el.innerHTML = `
      <p class="ns-etat-manche"></p>
      <label class="fin">Mode en jeu
        <select data-j="impose">${options(
          [
            ['', 'Automatique, selon la situation'],
            ...MODES_MANCHE.map((m) => [m, NOMS_MODES[m]] as const),
          ],
          r.joystick.impose ?? '',
        )}</select></label>
      <div class="ns-onglets" role="tablist">${MODES_MANCHE.map(
        (m) =>
          `<button role="tab" data-mode="${m}" aria-selected="${m === this.mode}">${NOMS_MODES[m]}</button>`,
      ).join('')}</div>
      <div class="ns-cadre-mini"></div>
      <p class="ns-aide">Clique un bouton du joystick pour le changer. Fais-le glisser pour le tourner, double-clic pour le remettre droit. En orange : ce que tu as modifié.</p>
      <div class="ns-colonnes">
        <section>
          <h3>Boutons</h3>
          <button data-j="ecouter">Trouver un bouton : appuyer dessus</button>
          <table class="ns-boutons-j">${lignes}</table>
        </section>
        <section>
          <h3>Axes</h3>
          <div class="ns-axes-j"><table><tr><th></th><th>Rôle</th><th>Inverser</th><th>Zone morte</th><th>Courbe</th><th></th></tr>${axes}
          <tr><td><b>Chapeau ↔</b></td><td><select data-j="chapeauX" aria-label="Chapeau horizontal">${options(roles, p.chapeauX)}</select></td></tr>
          <tr><td><b>Chapeau ↕</b></td><td><select data-j="chapeauY" aria-label="Chapeau vertical">${options(roles, p.chapeauY)}</select></td></tr></table></div>
          <div class="fin"><h3>Pour les quatre modes</h3>
          <label>Curseur des gaz
            <select data-j="slider">${options(
              [
                ['centre', 'centré : avant et arrière'],
                ['absolu', 'absolu : de zéro à plein gaz'],
              ],
              r.sliderMode,
            )}</select></label>
          <label>Boutons du socle
            <select data-j="base">${options(
              [
                ['', '5 à 10 à gauche'],
                ['1', '5 à 10 à droite'],
              ],
              r.joystick.baseEchangee ? '1' : '',
            )}</select></label>
          <p class="ns-aide">Cela dépend de l’interrupteur sous le socle.</p>
          <label>Lecture du chapeau
            <select data-j="format">${options(
              [
                ['auto', 'automatique'],
                ['axe', 'un axe'],
                ['deux-axes', 'deux axes'],
                ['boutons', 'boutons 13 à 16'],
              ],
              r.chapeauFormat,
            )}</select></label>
          <h3>Ce mode</h3>
          <label>Recopier dans
            <select data-j="copier">${options(
              [
                ['', 'choisir…'],
                ...MODES_MANCHE.filter((m) => m !== this.mode).map(
                  (m) => [m, NOMS_MODES[m]] as const,
                ),
                ['tous', 'les trois autres'],
              ],
              '',
            )}</select></label>
          </div><button data-j="defaut">Remettre ce mode par défaut</button>
          <button data-j="defauts" class="danger">Remettre tout le joystick par défaut</button>
        </section>
      </div>`;
    this.brancher(el, r);
    this.redessiner();
  }

  /** Miniature à jour ; un clic sur un de ses boutons mène à son réglage. */
  private redessiner(): void {
    const cadre = this.el?.querySelector<HTMLElement>('.ns-cadre-mini');
    if (!cadre) return;
    const j = this.entrees.reglages.joystick;
    const nom = (b: Bouton): string => (b && this.entrees.permise(b) ? this.noms[b] : '—');
    cadre.innerHTML = `<div class="ns-scene-mini">${dessinerMiniature(this.profil, profilsDefaut()[this.mode], j, nom)}</div>`;
    this.profil.boutons.forEach((b, i) => {
      if (b ? !this.entrees.permise(b) : this.entrees.reglages.niveau !== 'complet')
        cadre.querySelectorAll(`[data-mini="${i}"]`).forEach((x) => x.classList.add('eteint'));
    });
    this.placerVolume(cadre.firstElementChild as HTMLElement);
    cadre.querySelectorAll<SVGElement>('[data-mini]').forEach((g) => {
      const i = Number(g.dataset.mini);
      g.addEventListener('click', () => this.montrer(i));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.montrer(i);
      });
      g.addEventListener('pointerenter', () => this.survoler(i, true));
      g.addEventListener('pointerleave', () => this.survoler(i, false));
    });
  }

  /** Glisse le joystick en volume sous les étiquettes. Sans lui, le dessin à plat reste. */
  private placerVolume(scene: HTMLElement): void {
    if (!this.volume) {
      const toile = document.createElement('canvas');
      const v = new Joystick3d(toile);
      this.volume = { v, toile };
      void v.charger(`${import.meta.env.BASE_URL}assets/ui/t16000m.glb`);
    }
    const { v, toile } = this.volume;
    scene.prepend(toile);
    v.oublier();
    scene.addEventListener('pointermove', (e) => {
      if (!(e.buttons & 1) || !v.pret) return;
      v.tour -= e.movementX * 0.008;
      v.haut = Math.max(0.1, Math.min(1.5, v.haut + e.movementY * 0.006));
    });
    scene.addEventListener('dblclick', () => Object.assign(v, VUE));
  }

  /** Relie le dessin et la liste : le bouton survolé s'éclaire des deux côtés. */
  private survoler(i: number, oui: boolean): void {
    this.vise = oui ? i : -1;
    this.el
      ?.querySelectorAll(`[data-mini="${i}"], [data-bouton="${i}"]`)
      .forEach((x) => x.classList.toggle('vise', oui));
  }

  /** Amène au réglage du bouton `i`. */
  private montrer(i: number): void {
    const s = this.el?.querySelector<HTMLElement>(`[data-i="${i}"]`);
    s?.scrollIntoView({ block: 'center' });
    s?.focus();
  }

  private brancher(el: HTMLElement, r: Reglages): void {
    const e = this.entrees;
    const change = <T extends Element>(sel: string, f: (x: T) => void): void =>
      el.querySelectorAll<T & HTMLElement>(sel).forEach((x) =>
        x.addEventListener('input', () => {
          f(x);
          e.sauver();
        }),
      );
    const clic = (sel: string, f: (b: HTMLElement) => void): void =>
      el.querySelectorAll<HTMLElement>(sel).forEach((b) => b.addEventListener('click', () => f(b)));
    change<HTMLSelectElement>('[data-i]', (x) => {
      this.profil.boutons[Number(x.dataset.i)] = x.value as Bouton;
      this.redessiner();
    });
    change<HTMLInputElement>('[data-axe]', (x) => {
      const a = this.profil.axes[Number(x.dataset.axe)]!;
      const champ = x.dataset.champ;
      if (champ === 'role') {
        a.role = x.value as RoleAxe;
        this.redessiner();
      } else if (champ === 'inverse') a.inverse = x.checked;
      else if (champ === 'zoneMorte') a.zoneMorte = Number(x.value);
      else a.courbe = Number(x.value);
    });
    for (const c of ['chapeauX', 'chapeauY'] as const)
      change<HTMLSelectElement>(`[data-j="${c}"]`, (x) => {
        this.profil[c] = x.value as RoleAxe;
        this.redessiner();
      });
    change<HTMLSelectElement>(
      '[data-j="impose"]',
      (x) => (r.joystick.impose = (x.value || null) as ModeManche | null),
    );
    change<HTMLSelectElement>(
      '[data-j="slider"]',
      (x) => (r.sliderMode = x.value as Reglages['sliderMode']),
    );
    change<HTMLSelectElement>(
      '[data-j="format"]',
      (x) => (r.chapeauFormat = x.value as Reglages['chapeauFormat']),
    );
    change<HTMLSelectElement>('[data-j="base"]', (x) => {
      r.joystick.baseEchangee = x.value === '1';
      this.redessiner();
    });
    el.querySelectorAll<HTMLElement>('[data-bouton]').forEach((l) => {
      const i = Number(l.dataset.bouton);
      l.addEventListener('pointerenter', () => this.survoler(i, true));
      l.addEventListener('pointerleave', () => this.survoler(i, false));
    });
    change<HTMLSelectElement>('[data-j="copier"]', (x) => {
      for (const m of MODES_MANCHE)
        if (m !== this.mode && (x.value === 'tous' || x.value === m))
          r.joystick.profils[m] = copierProfil(this.profil);
      x.selectedOptions[0]!.textContent = 'fait';
    });
    clic('[data-mode]', (b) => {
      this.mode = b.dataset.mode as ModeManche;
      this.rendre();
    });
    clic('[data-j="ecouter"]', (b) => {
      this.ecoute = true;
      b.textContent = 'Appuie sur un bouton du joystick…';
    });
    clic('[data-j="defaut"]', () => {
      r.joystick.profils[this.mode] = profilsDefaut()[this.mode];
      e.sauver();
      this.rendre();
    });
    clic('[data-j="defauts"]', () => {
      if (!confirm('Remettre les quatre modes du joystick par défaut ?')) return;
      r.joystick = joystickDefaut();
      e.sauver();
      this.rendre();
    });
  }

  /** Vrai quand un appui du joystick ne doit rien déclencher d'autre (« Trouver un bouton »). */
  get occupe(): boolean {
    return this.ecoute;
  }

  /** À chaque image : boutons allumés, jauges des axes. */
  mettreAJour(): void {
    const el = this.el;
    if (!el) return;
    const pad = this.entrees.derniereManette;
    const manche = !!pad && estT16000M(pad.id);
    const etat = el.querySelector('.ns-etat-manche');
    const texte = manche
      ? `${pad.id} · mode en jeu : ${NOMS_MODES[this.entrees.modeManche]}`
      : 'Aucun T.16000M détecté : branche-le et appuie sur un bouton. Les réglages restent modifiables.';
    if (etat && etat.textContent !== texte) etat.textContent = texte;
    const boutons = manche ? pad.buttons.map((b) => b.pressed) : [];
    el.querySelectorAll<HTMLElement>('[data-bouton]').forEach((l) =>
      l.classList.toggle('presse', !!boutons[Number(l.dataset.bouton)]),
    );
    if (manche)
      el.querySelectorAll<HTMLElement>('[data-jauge]').forEach((j) => {
        j.style.left = `${50 + (pad.axes[Number(j.dataset.jauge)] ?? 0) * 50}%`;
      });
    const mini = el.querySelector('.ns-mini');
    const axes = manche ? pad.axes : [];
    if (mini) {
      animerMiniature(mini, boutons, axes, this.entrees.chapeau);
      this.animerVolume(mini, boutons, axes);
    }
    const neuf = boutons.findIndex((b, i) => b && !this.avant[i]);
    this.avant = boutons;
    if (this.ecoute && neuf >= 0 && neuf < NB_BOUTONS) {
      this.ecoute = false;
      const b = el.querySelector('[data-j="ecouter"]');
      if (b) b.textContent = `C’est le bouton B${neuf + 1}`;
      this.montrer(neuf);
    }
  }

  private animerVolume(mini: Element, boutons: readonly boolean[], axes: readonly number[]): void {
    const v = this.volume?.v;
    if (!v) return;
    mini.parentElement?.classList.toggle('volume', v.pret);
    const d = profilsDefaut()[this.mode].boutons;
    const change = this.profil.boutons.map((b, i) => b !== d[i]);
    const { baseEchangee } = this.entrees.reglages.joystick;
    const pose = { axes, chapeau: this.entrees.chapeau, boutons };
    const points = v.dessiner(pose, change, this.vise, baseEchangee);
    if (points) suivreVolume(mini, points);
  }
}
