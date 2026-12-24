/**
 * Lisière, l'aube que l'on suit à pied (EVO-07). Tout le sol se déduit d'une seule chose : l'angle
 * horaire du lieu, c'est-à-dire sa longitude comptée depuis celle de la Veilleuse. La même formule
 * est écrite dans le shader (`src/rendu/materiaux/lisiere.ts`) : l'image et le contact ne peuvent
 * pas se contredire. Fonctions pures de l'horloge.
 */
import { LISIERE } from '../../config/valeurs';
import { type Vec3, dot, length, sub } from '../../physics/vec3';
import type { Rails } from '../rails';
import { dirLatLon } from '../forme/repereCorps';

const TOUR = 2 * Math.PI;
const lisse = (a: number, b: number, x: number): number => {
  const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return c * c * (3 - 2 * c);
};

/** Ce que le ciel de Lisière est à un instant : quatre nombres, envoyés tels quels au shader. */
export interface Ciel {
  /** Longitude (rad) où la Veilleuse est au zénith. */
  lon: number;
  /** Sinus du demi-angle du disque de la Veilleuse. */
  sinus: number;
  /** Vitesse de l'angle horaire (rad/s), positive. */
  omega: number;
}

export interface Moment {
  /** Disque entier au-dessus, coupé par l'horizon, ou entier dessous. */
  phase: 'jour' | 'bande' | 'nuit';
  /** Le bord du disque est visible. */
  eclaire: boolean;
  /** Temps écoulé (s) depuis le premier rayon (si éclairé) ou depuis le dernier. */
  depuis: number;
  /** Part du manteau de givre encore en place (0 à 1). */
  givre: number;
}

export class SolLisiere {
  private readonly cite = dirLatLon(LISIERE.cite.lat, LISIERE.cite.lon);
  private memo: { t: number; ciel: Ciel } | null = null;

  constructor(
    private readonly rails: Rails,
    private readonly rayon: number,
    /** Lieux gardés à nu : les fils tisserands retiennent la chaleur. */
    private readonly nus: readonly Vec3[],
  ) {}

  ciel(t: number): Ciel {
    if (this.memo?.t === t) return this.memo.ciel;
    const m = this.rails.def('lisiere').mecanique;
    const vit = ((Number(m.vitesse_deg_min) / 60) * Math.PI) / 180;
    const d = length(sub(this.rails.position('veilleuse', t), this.rails.position('lisiere', t)));
    const ciel = {
      lon: (Number(m.phase_deg) * Math.PI) / 180 + vit * t,
      sinus: this.rails.rayon('veilleuse', t) / d,
      omega: -vit,
    };
    this.memo = { t, ciel };
    return ciel;
  }

  moment(d: Vec3, t: number): Moment {
    const { lon, sinus, omega } = this.ciel(t);
    const c = Math.hypot(d.x, d.z);
    let h = (((Math.atan2(d.z, d.x) - lon) % TOUR) + TOUR) % TOUR;
    if (h > Math.PI) h -= TOUR;
    const ha = Math.acos(Math.max(-1, Math.min(1, -sinus / Math.max(c, 1e-4))));
    const elevation = c * Math.cos(h);
    const eclaire = Math.abs(h) <= ha;
    const depuis = (eclaire ? h + ha : h > 0 ? h - ha : h + TOUR - ha) / omega;
    return {
      phase: elevation > sinus ? 'jour' : eclaire ? 'bande' : 'nuit',
      eclaire,
      depuis,
      givre: eclaire ? 1 - lisse(0, LISIERE.fonte_s, depuis) : lisse(0, LISIERE.gel_s, depuis),
    };
  }

  /** Cuvette de la Cité : 0 dehors, 1 au fond. */
  private cuvette(d: Vec3): number {
    const arc = Math.acos(Math.min(1, Math.max(-1, dot(d, this.cite)))) * this.rayon;
    return 1 - lisse(LISIERE.cite.fond_m, LISIERE.cite.bord_m, arc);
  }

  /** Relief sec : le relief brut, plus la cuvette de la Cité. */
  relief(d: Vec3, h: number): number {
    return h - LISIERE.cite.profondeur_m * this.cuvette(d);
  }

  /** Épaisseur (m) du manteau de givre quand il est entier ; `h` : relief sec. */
  epaisseur(d: Vec3, h: number): number {
    // Près des pôles le disque ne se couche jamais tout à fait : pas de givre.
    let e =
      LISIERE.givreMin_m + (LISIERE.givreMax_m - LISIERE.givreMin_m) * (1 - lisse(-14, 10, h));
    for (const s of this.nus) {
      const arc = Math.acos(Math.min(1, Math.max(-1, dot(d, s)))) * this.rayon;
      e *= lisse(LISIERE.nu_m, LISIERE.nu_m * 3, arc);
    }
    const cuv = this.cuvette(d);
    e = Math.max(e * (1 - cuv), LISIERE.cite.glace_m * cuv);
    return e * lisse(0.56, 0.68, Math.hypot(d.x, d.z));
  }

  hauteur(d: Vec3, sec: number, t: number): number {
    const g = this.moment(d, t).givre;
    return g > 0 ? sec + g * this.epaisseur(d, sec) : sec;
  }
}
