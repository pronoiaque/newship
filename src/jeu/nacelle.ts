import { NACELLE } from '../config/valeurs';
import type { Ascenseur } from '../monde/chemins/passages';
import { type Vec3, add, length, scale, sub } from '../physics/vec3';

export type Bout = 'bas' | 'haut';
export type Offre = 'monter' | 'descendre' | 'appeler';

const doux = (k: number): number => k * k * (3 - 2 * k);
const entre = (a: Vec3, b: Vec3, k: number): Vec3 => add(a, scale(sub(b, a), k));

/**
 * Nacelle d'un ascenseur à contrepoids : elle attend à un bout, vient quand on l'appelle de
 * l'autre, et porte son passager dans l'axe du puits, sans coupure. Logique seule.
 */
export class Nacelle {
  /** Hauteur dans le puits : 0 en bas, 1 en haut. */
  private k = 0;
  private vers: Bout | null = null;
  private t = 0;
  /** Où se tenait le passager en montant ; null si la nacelle roule à vide. */
  private depart: Vec3 | null = null;

  constructor(readonly acces: Ascenseur) {}

  get enRoute(): boolean {
    return this.vers !== null;
  }

  get occupee(): boolean {
    return this.depart !== null;
  }

  /** Plancher de la nacelle (repère du corps). */
  get plancher(): Vec3 {
    const [a, b] = this.acces.axe;
    return entre(a, b, this.k);
  }

  /** Bout à portée de main. */
  bout(corps: string, p: Vec3): Bout | null {
    if (corps !== this.acces.corps) return null;
    if (length(sub(this.acces.bas, p)) < NACELLE.portee_m) return 'bas';
    return length(sub(this.acces.haut, p)) < NACELLE.portee_m ? 'haut' : null;
  }

  /** Ce que la touche d'action propose ici, ou null. */
  offre(corps: string, p: Vec3): Offre | null {
    const b = this.bout(corps, p);
    if (!b || this.vers) return null;
    if (b !== (this.k > 0.5 ? 'haut' : 'bas')) return 'appeler';
    return b === 'bas' ? 'monter' : 'descendre';
  }

  /** Accepte l'offre : appelle la nacelle, ou part avec le passager. */
  agir(corps: string, p: Vec3): Offre | null {
    const o = this.offre(corps, p);
    if (!o) return null;
    this.vers = this.k > 0.5 ? 'bas' : 'haut';
    this.t = 0;
    this.depart = o === 'appeler' ? null : { ...p };
    return o;
  }

  /** Avance ; rend la position du passager s'il y en a un. `arrivee` : il vient de descendre. */
  pas(h: number): { p: Vec3; arrivee: boolean } | null {
    if (!this.vers) return null;
    this.t += h;
    const seuil = this.depart ? NACELLE.seuil_s : 0;
    const f = Math.max(0, Math.min(1, (this.t - seuil) / NACELLE.trajet_s));
    this.k = this.vers === 'haut' ? doux(f) : 1 - doux(f);
    const fini = this.t >= NACELLE.trajet_s + 2 * seuil;
    const passager = this.depart;
    const porte = this.acces[this.vers];
    if (fini) {
      this.vers = null;
      this.depart = null;
    }
    if (!passager) return null;
    if (fini) return { p: { ...porte }, arrivee: true };
    if (this.t < seuil)
      return { p: entre(passager, this.plancher, doux(this.t / seuil)), arrivee: false };
    const sortie = Math.max(0, (this.t - seuil - NACELLE.trajet_s) / seuil);
    return { p: entre(this.plancher, porte, doux(sortie)), arrivee: false };
  }

  /** Nouveau réveil : la nacelle attend en bas. */
  reinitialiser(): void {
    this.k = 0;
    this.vers = null;
    this.depart = null;
  }
}
