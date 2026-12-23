/**
 * Ce qui reste en HTML pendant le jeu (règle d'Olivier : toute information est diégétique) :
 * les paupières et l'éclair, qui figurent la vue du joueur, et les sous-titres à l'écran, une
 * option d'accessibilité désactivée par défaut. Annonces et paroles sont confiées au `relais`,
 * qui les porte sur des objets du monde (carnet, bracelet, ardoise, ruban).
 */
export interface Relais {
  annoncer(texte: string, classe: string): void;
  sousTitrer(texte: string, duree_ms: number): void;
}

const div = (cls: string, parent: HTMLElement): HTMLElement => {
  const e = document.createElement('div');
  e.className = cls;
  parent.appendChild(e);
  return e;
};

export class Interface {
  readonly racine: HTMLElement;
  private readonly sousTitre: HTMLElement;
  private readonly paupieres: HTMLElement[];
  private readonly flash: HTMLElement;
  private finSousTitre = 0;
  relais: Relais | null = null;
  /** Options d'accessibilité. La taille agit sur le menu et sur tous les textes du monde. */
  echelleTexte = 1;
  reduireFlash = false;
  montrerCompteur = false;
  sousTitresEcran = false;

  constructor(parent: HTMLElement) {
    this.racine = div('ns-interface', parent);
    this.sousTitre = div('ns-soustitre', this.racine);
    this.sousTitre.hidden = true;
    this.paupieres = [div('ns-paupiere haut', this.racine), div('ns-paupiere bas', this.racine)];
    this.flash = div('ns-flash', this.racine);
  }

  mettreAJour(): void {
    document.documentElement.style.setProperty('--ns-texte', String(this.echelleTexte));
    if (!this.sousTitre.hidden && (performance.now() > this.finSousTitre || !this.sousTitresEcran))
      this.sousTitre.hidden = true;
  }

  /** Annonce brève (connaissance apprise, lieu, événement). */
  annoncer(texte: string, classe = ''): void {
    this.relais?.annoncer(texte, classe);
    if (classe) this.afficher(texte, 5000);
  }

  /** Parole d'un personnage. */
  sousTitrer(texte: string, duree_ms = 6000): void {
    this.relais?.sousTitrer(texte, duree_ms);
    this.afficher(texte, duree_ms);
  }

  private afficher(texte: string, duree_ms: number): void {
    if (!this.sousTitresEcran) return;
    this.sousTitre.textContent = texte;
    this.sousTitre.hidden = false;
    this.finSousTitre = performance.now() + duree_ms;
  }

  /** Réveil : les paupières s'ouvrent en deux battements. */
  reveil(): void {
    for (const p of this.paupieres) {
      p.classList.remove('ouvre');
      void p.offsetWidth;
      p.classList.add('ouvre');
    }
  }

  /** Supernova : flash blanc (atténué si « réduire les flashs »). */
  eclair(): void {
    this.flash.classList.remove('actif');
    this.flash.classList.toggle('doux', this.reduireFlash);
    void this.flash.offsetWidth;
    this.flash.classList.add('actif');
  }
}
