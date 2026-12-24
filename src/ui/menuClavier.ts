import {
  type Action,
  type Entrees,
  LIAISONS_DEFAUT,
  type Reglages,
  reglagesDefaut,
} from '../entrees/entrees';
import { COURTS, dessinerClavier } from './clavierSouris';
import type { Legendes } from './touches';

const FAMILLES: readonly (readonly [string, readonly Action[]])[] = [
  ['Se déplacer', ['avant', 'arriere', 'gauche', 'droite', 'monter', 'descendre', 'sauter', 'courir']], // prettier-ignore
  ['Piloter', ['roulisG', 'roulisD', 'boost', 'frein', 'assistance', 'vue']],
  ['Quêteur', ['verrou', 'cibleSuiv', 'ciblePrec', 'rejoindre', 'caler']],
  ['Agir', ['interagir', 'lampe', 'bracelet', 'carte', 'journal', 'cornet', 'enregistreur', 'peigne']], // prettier-ignore
  ['Réglages', ['menu', 'commandes', 'modeManche', 'debug']],
];
/** Deux touches par action. */
const RANGS = [0, 1] as const;

/**
 * Page « Clavier + Souris » : clavier et souris dessinés, touches allumées quand on les presse,
 * liste des actions avec deux touches chacune, sensibilité et sens de la souris.
 */
export class MenuClavier {
  private el: HTMLElement | null = null;
  private attente: Action | null = null;
  private signature = '';

  constructor(
    private readonly entrees: Entrees,
    private readonly noms: Record<Action, string>,
    private readonly legendes: Legendes,
  ) {}

  private get reglages(): Reglages {
    return this.entrees.reglages;
  }

  /** Une touche est attendue : Échap et F1 lui appartiennent. */
  get occupe(): boolean {
    return !!this.el && !!this.attente;
  }

  ouvrir(el: HTMLElement): void {
    this.el = el;
    this.rendre();
  }

  fermer(): void {
    if (this.el) this.entrees.enRemappage = null;
    this.el = null;
    this.attente = null;
  }

  private actionsDe(code: string): Action[] {
    return (Object.keys(this.noms) as Action[]).filter(
      (a) => this.entrees.permise(a) && this.reglages.liaisons[a].includes(code),
    );
  }

  private change(a: Action): boolean {
    return this.reglages.liaisons[a].join() !== LIAISONS_DEFAUT[a].join();
  }

  private rendre(): void {
    const { el, reglages: r } = this;
    if (!el) return;
    this.signature = this.legendes.signature;
    const dessin = dessinerClavier(
      (c) => this.legendes.nom(c),
      (c) => {
        const a = this.actionsDe(c);
        return {
          courts: a.slice(0, 2).map((x) => COURTS[x] ?? this.noms[x]),
          longs: a.map((x) => this.noms[x]),
          change: a.some((x) => !LIAISONS_DEFAUT[x].includes(c)),
        };
      },
    );
    const ligne = (a: Action): string => {
      const codes = r.liaisons[a];
      const boutons = RANGS.map((i) => {
        const c = codes[i];
        return `<td><button data-remap="${a}" data-rang="${i}" aria-label="${this.noms[a]}, touche ${i + 1}">${c ? this.legendes.nom(c) : '+'}</button></td>`;
      });
      return `<tr data-action="${a}" class="${this.change(a) ? 'change' : ''}"><td>${this.noms[a]}</td>${boutons.join('')}</tr>`;
    };
    el.innerHTML = `
      <div class="ns-cadre-clavier">${dessin}</div>
      <p class="ns-aide ns-consigne" aria-live="polite"></p>
      <div class="ns-familles">
        ${FAMILLES.map(([t, a]) => [t, a.filter((x) => this.entrees.permise(x))] as const)
          .filter(([, a]) => a.length)
          .map(
            ([titre, actions]) =>
              `<section><h3>${titre}</h3><table class="ns-touches">${actions.map(ligne).join('')}</table></section>`,
          )
          .join('')}
        <section>
          <h3>Souris</h3>
          <label>Sensibilité <input type="range" min="0.3" max="3" step="0.1" value="${r.sensibilite}" data-souris="sensibilite"/> <output>${r.sensibilite.toFixed(1)}</output></label>
          <label><input type="checkbox" data-souris="inverser" ${r.inverserY ? 'checked' : ''}/> Inverser haut et bas</label>
          <button data-souris="defauts" class="danger">Tout remettre par défaut</button>
        </section>
      </div>`;
    this.consigne();
    el.querySelectorAll<HTMLButtonElement>('[data-remap]').forEach(
      (b) =>
      b.addEventListener('click', () => this.attendre(b.dataset.remap as Action, Number(b.dataset.rang), b)), // prettier-ignore
    );
    el.querySelectorAll<SVGElement>('[data-code]').forEach((k) => {
      const code = k.dataset.code!;
      const choisir = (): void => {
        if (this.attente) this.entrees.lier(code);
        else this.montrer(code);
      };
      k.addEventListener('click', choisir);
      k.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !this.attente) choisir();
      });
      const survoler = (oui: boolean) => (): void =>
        this.actionsDe(code).forEach((a) =>
          el.querySelector(`[data-action="${a}"]`)?.classList.toggle('vise', oui),
        );
      k.addEventListener('pointerenter', survoler(true));
      k.addEventListener('pointerleave', survoler(false));
    });
    el.querySelectorAll<HTMLElement>('[data-action]').forEach((l) => {
      const survoler = (oui: boolean) => (): void =>
        this.reglages.liaisons[l.dataset.action as Action].forEach((c) =>
          el.querySelector(`[data-code="${c}"]`)?.classList.toggle('vise', oui),
        );
      l.addEventListener('pointerenter', survoler(true));
      l.addEventListener('pointerleave', survoler(false));
    });
    const s = el.querySelector<HTMLInputElement>('[data-souris="sensibilite"]')!;
    s.addEventListener('input', () => {
      r.sensibilite = Number(s.value);
      s.parentElement!.querySelector('output')!.textContent = r.sensibilite.toFixed(1);
      this.entrees.sauver();
    });
    const inv = el.querySelector<HTMLInputElement>('[data-souris="inverser"]')!;
    inv.addEventListener('input', () => {
      r.inverserY = inv.checked;
      this.entrees.sauver();
    });
    el.querySelector('[data-souris="defauts"]')!.addEventListener('click', () => {
      const { liaisons, sensibilite, inverserY } = reglagesDefaut();
      Object.assign(r, { liaisons, sensibilite, inverserY });
      this.entrees.sauver();
      this.rendre();
    });
  }

  private consigne(): void {
    const p = this.el?.querySelector('.ns-consigne');
    if (!p) return;
    p.textContent = this.attente
      ? `« ${this.noms[this.attente]} » : presse une touche ou un bouton de souris, ou clique-le sur le dessin. Retour arrière : libérer. Échap : annuler.`
      : 'Clique une touche de la liste pour la changer. En orange : ce que tu as modifié.';
    this.el!.classList.toggle('attente', !!this.attente);
  }

  private attendre(a: Action, rang: number, b: HTMLElement): void {
    this.attente = a;
    this.entrees.rangRemappage = rang;
    this.entrees.enRemappage = a;
    b.blur();
    b.textContent = '…';
    this.consigne();
  }

  /** Amène à la première action d'une touche ; une touche libre le dit. */
  private montrer(code: string): void {
    const a = this.actionsDe(code)[0];
    if (a) {
      const b = this.el?.querySelector<HTMLElement>(`[data-action="${a}"] button`);
      b?.scrollIntoView({ block: 'center' });
      b?.focus();
      return;
    }
    const p = this.el?.querySelector('.ns-consigne');
    if (p)
      p.textContent = `${this.legendes.nom(code)} est libre : clique une action dans la liste, puis cette touche.`;
  }

  /** À chaque image : touches tenues allumées ; la page se refait quand un réglage a changé. */
  mettreAJour(): void {
    const { el } = this;
    if (!el) return;
    if (this.attente && !this.entrees.enRemappage) {
      const a = this.attente;
      this.attente = null;
      this.rendre();
      this.el?.querySelector<HTMLElement>(`[data-action="${a}"] button`)?.focus();
      return;
    }
    // La disposition du clavier peut arriver après coup.
    if (!this.attente && this.signature !== this.legendes.signature) this.rendre();
    el.querySelectorAll<SVGElement>('[data-code]').forEach((k) =>
      k.classList.toggle('presse', this.entrees.tenue(k.dataset.code!)),
    );
  }
}
