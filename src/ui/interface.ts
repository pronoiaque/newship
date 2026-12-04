/**
 * Interface diégétique en surimpression (EVO-04 §6) : HUD de vol (réticule, vecteur vitesse,
 * cible, alerte), visière du casque (boussole en bandeau ▲/▼, mini-globe, jauges O₂ / jetpack,
 * gravité, atmosphère), annonces sous-titrées, paupières du réveil, signalscope.
 */

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  parent: HTMLElement,
  html = '',
): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  if (html) e.innerHTML = html;
  parent.appendChild(e);
  return e;
};

export interface InfosHud {
  mode: 'vaisseau' | 'combinaison';
  /** Projection écran (px) du vecteur vitesse relative, ou null s'il est derrière. */
  vecteurVitesse: { x: number; y: number } | null;
  cible: {
    nom: string;
    x: number;
    y: number;
    distance: number;
    eta: number | null;
    derriere: boolean;
  } | null;
  alerte: string | null;
  /** Combinaison. */
  cap_deg: number;
  site_deg: number;
  balisesBoussole: { nom: string; azimut_deg: number; dessus: boolean }[];
  o2: number;
  jetpack: number;
  gravite: number;
  atmosphere: string;
  corps: string;
  /** Mini-globe : position (lat, lon) du joueur et des lieux proches. */
  globe: {
    lat: number;
    lon: number;
    lieux: { lat: number; lon: number; visite: boolean }[];
  } | null;
  interaction: string | null;
  boucle: number | null;
  temps: string;
  avertissement: boolean;
}

export class Interface {
  readonly racine: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly reticule: HTMLElement;
  private readonly vv: HTMLElement;
  private readonly cible: HTMLElement;
  private readonly alerte: HTMLElement;
  private readonly casque: HTMLElement;
  private readonly bande: HTMLElement;
  private readonly jauges: HTMLElement;
  private readonly globe: HTMLCanvasElement;
  private readonly interaction: HTMLElement;
  private readonly annonces: HTMLElement;
  private readonly sousTitre: HTMLElement;
  private readonly paupiereH: HTMLElement;
  private readonly paupiereB: HTMLElement;
  private readonly flash: HTMLElement;
  private readonly compteur: HTMLElement;
  private readonly signal: HTMLElement;
  private finSousTitre = 0;
  /** Option d'accessibilité : taille du texte. */
  echelleTexte = 1;
  reduireFlash = false;
  montrerCompteur = false;

  constructor(parent: HTMLElement) {
    this.racine = el('div', 'ns-interface', parent);
    this.hud = el('div', 'ns-hud', this.racine);
    this.reticule = el('div', 'ns-reticule', this.hud);
    this.vv = el('div', 'ns-vv', this.hud, '⊕');
    this.cible = el('div', 'ns-cible', this.hud);
    this.alerte = el('div', 'ns-alerte', this.hud);
    this.casque = el('div', 'ns-casque', this.racine);
    this.bande = el('div', 'ns-boussole', this.casque);
    this.jauges = el('div', 'ns-jauges', this.casque);
    this.globe = el('canvas', 'ns-globe', this.casque);
    this.globe.width = 120;
    this.globe.height = 120;
    this.interaction = el('div', 'ns-interaction', this.racine);
    this.annonces = el('div', 'ns-annonces', this.racine);
    this.sousTitre = el('div', 'ns-soustitre', this.racine);
    this.compteur = el('div', 'ns-compteur', this.racine);
    this.signal = el('div', 'ns-signal', this.racine);
    this.paupiereH = el('div', 'ns-paupiere haut', this.racine);
    this.paupiereB = el('div', 'ns-paupiere bas', this.racine);
    this.flash = el('div', 'ns-flash', this.racine);
  }

  mettreAJour(i: InfosHud): void {
    document.documentElement.style.setProperty('--ns-texte', String(this.echelleTexte));
    this.hud.style.display = i.mode === 'vaisseau' ? '' : 'none';
    this.casque.style.display = i.mode === 'combinaison' ? '' : 'none';
    this.reticule.style.display = '';
    if (i.mode === 'vaisseau') {
      if (i.vecteurVitesse) {
        this.vv.style.display = '';
        this.vv.style.transform = `translate(${i.vecteurVitesse.x}px, ${i.vecteurVitesse.y}px)`;
      } else this.vv.style.display = 'none';
      if (i.cible) {
        this.cible.style.display = '';
        this.cible.style.transform = `translate(${i.cible.x}px, ${i.cible.y}px)`;
        this.cible.classList.toggle('derriere', i.cible.derriere);
        const eta =
          i.cible.eta !== null && i.cible.eta < 3600 ? ` · ${Math.round(i.cible.eta)} s` : '';
        this.cible.textContent = `${i.cible.nom} · ${km(i.cible.distance)}${eta}`;
      } else this.cible.style.display = 'none';
    }
    this.alerte.textContent = i.alerte ?? '';
    this.alerte.style.display = i.alerte ? '' : 'none';
    if (i.mode === 'combinaison') {
      // Boussole en bandeau : ±60° autour du cap, ▲ / ▼ pour les repères au-dessus / dessous.
      const items: string[] = [];
      for (const [nom, az] of [
        ['N', 0],
        ['E', 90],
        ['S', 180],
        ['O', 270],
      ] as const)
        items.push(marque(nom, az, i.cap_deg, 'cardinal'));
      for (const b of i.balisesBoussole)
        items.push(marque(`${b.dessus ? '▲' : '▼'} ${b.nom}`, b.azimut_deg, i.cap_deg, 'balise'));
      this.bande.innerHTML = items.join('');
      this.jauges.innerHTML =
        jauge('O₂', i.o2, i.o2 < 0.2) +
        jauge('Jetpack', i.jetpack, i.jetpack < 0.15) +
        `<div class="ns-ligne">Gravité <b>${i.gravite.toFixed(1)} m/s²</b></div>` +
        `<div class="ns-ligne">${i.atmosphere}</div>` +
        `<div class="ns-ligne">${i.corps} · ${i.temps}</div>`;
      this.dessinerGlobe(i.globe);
    }
    this.interaction.textContent = i.interaction ?? '';
    this.interaction.style.display = i.interaction ? '' : 'none';
    this.compteur.textContent =
      i.boucle !== null && this.montrerCompteur ? `Boucle ${i.boucle + 1}` : '';
    this.racine.classList.toggle('avertissement', i.avertissement);
    if (performance.now() > this.finSousTitre) this.sousTitre.textContent = '';
  }

  private dessinerGlobe(g: InfosHud['globe']): void {
    const ctx = this.globe.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 120, 120);
    if (!g) return;
    ctx.strokeStyle = 'rgba(200,225,255,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(60, 60, 54, 0, Math.PI * 2);
    ctx.stroke();
    // Projection orthographique centrée sur le joueur.
    const proj = (lat: number, lon: number): { x: number; y: number; vis: boolean } => {
      const la = (lat * Math.PI) / 180;
      const lo = ((lon - g.lon) * Math.PI) / 180;
      const l0 = (g.lat * Math.PI) / 180;
      const cosc = Math.sin(l0) * Math.sin(la) + Math.cos(l0) * Math.cos(la) * Math.cos(lo);
      return {
        x: 60 + 54 * Math.cos(la) * Math.sin(lo),
        y: 60 - 54 * (Math.cos(l0) * Math.sin(la) - Math.sin(l0) * Math.cos(la) * Math.cos(lo)),
        vis: cosc > 0,
      };
    };
    ctx.strokeStyle = 'rgba(200,225,255,0.18)';
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      for (let lon = -180; lon <= 180; lon += 10) {
        const p = proj(lat, lon);
        if (p.vis) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      }
      ctx.stroke();
    }
    for (const l of g.lieux) {
      const p = proj(l.lat, l.lon);
      if (!p.vis) continue;
      ctx.fillStyle = l.visite ? '#8fd3ff' : '#ffcf7a';
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(60, 60, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Annonce brève (connaissance apprise, événement). */
  annoncer(texte: string, classe = ''): void {
    const a = el('div', `ns-annonce ${classe}`, this.annonces);
    a.textContent = texte;
    setTimeout(() => a.classList.add('sortie'), 5200);
    setTimeout(() => a.remove(), 6200);
    while (this.annonces.childElementCount > 5) this.annonces.firstElementChild?.remove();
  }

  /** Sous-titre (dialogue d'un personnage, journal lu). */
  sousTitrer(texte: string, duree_ms = 6000): void {
    this.sousTitre.textContent = texte;
    this.finSousTitre = performance.now() + duree_ms;
  }

  /** Réveil : les paupières s'ouvrent en deux battements. */
  reveil(): void {
    for (const p of [this.paupiereH, this.paupiereB]) {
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

  /** Signalscope : force des signaux par direction (azimut relatif, intensité 0..1). */
  signalscope(
    actif: boolean,
    signaux: { nom: string; relatif_deg: number; force: number }[],
  ): void {
    this.signal.style.display = actif ? '' : 'none';
    if (!actif) return;
    this.signal.innerHTML =
      '<div class="ns-titre">SIGNALSCOPE</div>' +
      signaux
        .slice(0, 6)
        .map((s) => {
          const fl = s.relatif_deg > 15 ? '→' : s.relatif_deg < -15 ? '←' : '↑';
          return `<div class="ns-ligne">${fl} ${s.nom} <span class="ns-barre"><i style="width:${Math.round(s.force * 100)}%"></i></span></div>`;
        })
        .join('');
  }
}

function km(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m.toFixed(0)} m`;
}

function marque(nom: string, az: number, cap: number, cls: string): string {
  let d = ((az - cap + 540) % 360) - 180;
  if (Math.abs(d) > 60) return '';
  d = (d / 60) * 50;
  return `<span class="${cls}" style="left:${50 + d}%">${nom}</span>`;
}

function jauge(nom: string, v: number, bas: boolean): string {
  return `<div class="ns-ligne">${nom} <span class="ns-barre ${bas ? 'bas' : ''}"><i style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></i></span></div>`;
}
