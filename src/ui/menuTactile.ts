import { type Entrees, tactileDefaut } from '../entrees/entrees';

/**
 * Page « Tactile » du menu des commandes : sensibilité du regard, inversion verticale, zone morte
 * du manche virtuel, côté (gauche/droite), taille et opacité des contrôles tactiles.
 */
export class MenuTactile {
  private el: HTMLElement | null = null;

  constructor(private readonly entrees: Entrees) {}

  ouvrir(el: HTMLElement): void {
    this.el = el;
    this.rendre();
  }

  fermer(): void {
    this.el = null;
  }

  private rendre(): void {
    const el = this.el;
    if (!el) return;
    const rt = this.entrees.reglages.tactile;
    el.innerHTML = `
      <div class="ns-colonnes">
        <section>
          <h3>Regard et manche virtuel</h3>
          <label>Sensibilité du regard
            <input type="range" min="0.3" max="3" step="0.1" value="${rt.sensibilite}" data-tact="sensibilite"/>
            <output>${rt.sensibilite.toFixed(1)}</output>
          </label>
          <label>
            <input type="checkbox" data-tact="inverserY" ${rt.inverserY ? 'checked' : ''}/>
            Inverser haut et bas
          </label>
          <label>Zone morte du manche
            <input type="range" min="0" max="0.35" step="0.01" value="${rt.zoneMorte}" data-tact="zoneMorte"/>
            <output>${Math.round(rt.zoneMorte * 100)} %</output>
          </label>
          <label>Côté du manche virtuel
            <select data-tact="mancheCote">
              <option value="gauche" ${rt.mancheCote === 'gauche' ? 'selected' : ''}>Gauche (boutons à droite)</option>
              <option value="droite" ${rt.mancheCote === 'droite' ? 'selected' : ''}>Droite (boutons à gauche)</option>
            </select>
          </label>
          <h3>Affichage des boutons</h3>
          <label>Taille des commandes
            <input type="range" min="0.75" max="1.5" step="0.05" value="${rt.tailleBoutons}" data-tact="tailleBoutons"/>
            <output>${Math.round(rt.tailleBoutons * 100)} %</output>
          </label>
          <label>Opacité
            <input type="range" min="0.3" max="1" step="0.05" value="${rt.opacite}" data-tact="opacite"/>
            <output>${Math.round(rt.opacite * 100)} %</output>
          </label>
          <button data-tact="defauts" class="danger">Tout remettre par défaut</button>
        </section>
        <section>
          <h3>Gestes tactiles</h3>
          <p class="ns-aide">
            Les commandes tactiles s’affichent automatiquement sur téléphone et tablette.
            Les boutons visibles suivent le niveau choisi ci-dessus (Basique, Simple ou Complet).
          </p>
          <ul class="ns-aide">
            <li><b>Manche virtuel</b> : marcher à pied ou pousser en vol.</li>
            <li><b>Glisser de l’autre côté</b> : tourner le regard ou orienter la Nasse.</li>
            <li><b>⤒</b> : appui court pour sauter, maintien en l’air pour le propulseur.</li>
            <li><b>F</b> : interagir, embarquer ou jouer du cornet.</li>
            <li><b>Au siège</b> : les boutons de vol apparaissent automatiquement.</li>
          </ul>
        </section>
      </div>`;

    const maj = (
      sel: string,
      f: (c: HTMLInputElement & HTMLSelectElement, out: HTMLOutputElement | null) => void,
    ): void => {
      const champ = el.querySelector<HTMLInputElement & HTMLSelectElement>(`[data-tact="${sel}"]`);
      if (!champ) return;
      const out = champ.parentElement?.querySelector('output') ?? null;
      const evt =
        champ.tagName === 'SELECT' || champ.getAttribute('type') === 'checkbox'
          ? 'change'
          : 'input';
      champ.addEventListener(evt, () => {
        f(champ, out);
        this.entrees.sauver();
      });
    };

    maj('sensibilite', (c, out) => {
      const v = Number(c.value);
      this.entrees.reglages.tactile.sensibilite = v;
      if (out) out.textContent = v.toFixed(1);
    });
    maj('inverserY', (c) => {
      this.entrees.reglages.tactile.inverserY = c.checked;
    });
    maj('zoneMorte', (c, out) => {
      const v = Number(c.value);
      this.entrees.reglages.tactile.zoneMorte = v;
      if (out) out.textContent = `${Math.round(v * 100)} %`;
    });
    maj('mancheCote', (c) => {
      this.entrees.reglages.tactile.mancheCote = c.value === 'droite' ? 'droite' : 'gauche';
    });
    maj('tailleBoutons', (c, out) => {
      const v = Number(c.value);
      this.entrees.reglages.tactile.tailleBoutons = v;
      if (out) out.textContent = `${Math.round(v * 100)} %`;
    });
    maj('opacite', (c, out) => {
      const v = Number(c.value);
      this.entrees.reglages.tactile.opacite = v;
      if (out) out.textContent = `${Math.round(v * 100)} %`;
    });
    el.querySelector('[data-tact="defauts"]')?.addEventListener('click', () => {
      this.entrees.reglages.tactile = tactileDefaut();
      this.entrees.sauver();
      this.rendre();
    });
  }
}
