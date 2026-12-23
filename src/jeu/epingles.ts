import { type Vec3, dot, length, normalize, scale, sub } from '../physics/vec3';
import type { Stockage } from './savoir';

/**
 * Épingles tressées du joueur (MONDE-VIVANT §6) : le seul marqueur du jeu, et c'est lui qui le
 * plante, dans le monde ou sur la carte. Logique seule : position sur un corps, sauvegarde (elles
 * survivent à la boucle, comme le journal), relèvement pour la boussole du casque.
 */
export const TEINTES_EPINGLE = ['ocre', 'garance', 'indigo', 'gaude'] as const;
export type TeinteEpingle = (typeof TEINTES_EPINGLE)[number];

export interface Epingle {
  id: number;
  corps: string;
  /** Position dans le repère du corps (elle tourne avec lui). */
  p: Vec3;
  teinte: TeinteEpingle;
}

/** Où regarder pour trouver une épingle. */
export interface Relevement {
  epingle: Epingle;
  distance: number;
  /** Angle depuis le regard, vers la droite (rad, −π à π). */
  angle: number;
  dessus: boolean;
}

const CLE = 'newship.epingles.v1';
export const EPINGLES_MAX = 12;
/** Planter à moins de cette distance (m) d'une épingle la reprend. */
export const REPRISE_M = 2;

const valide = (e: Epingle): boolean =>
  Number.isInteger(e.id) &&
  typeof e.corps === 'string' &&
  [e.p?.x, e.p?.y, e.p?.z].every((v) => Number.isFinite(v)) &&
  TEINTES_EPINGLE.includes(e.teinte);

export class Epingles {
  private liste: Epingle[] = [];

  constructor(private readonly stockage: Stockage | null) {
    try {
      const brut = JSON.parse(stockage?.getItem(CLE) ?? '[]') as Epingle[];
      if (Array.isArray(brut)) this.liste = brut.filter(valide).slice(-EPINGLES_MAX);
    } catch {
      /* sauvegarde illisible : aucune épingle */
    }
  }

  toutes(): readonly Epingle[] {
    return this.liste;
  }

  /** Plante une épingle ; au-delà du maximum, la plus ancienne est reprise. */
  planter(corps: string, p: Vec3): Epingle {
    const id = this.liste.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    const teinte = TEINTES_EPINGLE[(id - 1) % TEINTES_EPINGLE.length]!;
    const e: Epingle = { id, corps, p: { ...p }, teinte };
    this.liste = [...this.liste, e].slice(-EPINGLES_MAX);
    this.sauver();
    return e;
  }

  retirer(id: number): boolean {
    const n = this.liste.length;
    this.liste = this.liste.filter((e) => e.id !== id);
    if (this.liste.length === n) return false;
    this.sauver();
    return true;
  }

  /** Un seul geste : reprend l'épingle à portée de main, sinon en plante une. */
  basculer(corps: string, p: Vec3): { geste: 'plantee' | 'reprise'; epingle: Epingle } {
    const e = this.proche(corps, p, REPRISE_M);
    if (e) {
      this.retirer(e.id);
      return { geste: 'reprise', epingle: e };
    }
    return { geste: 'plantee', epingle: this.planter(corps, p) };
  }

  proche(corps: string, p: Vec3, rayon: number): Epingle | null {
    let best: Epingle | null = null;
    let bd = rayon;
    for (const e of this.liste) {
      const d = length(sub(e.p, p));
      if (e.corps === corps && d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  /** Relèvements des épingles du corps, de la plus proche à la plus lointaine. */
  relever(corps: string, j: { p: Vec3; haut: Vec3; cap: Vec3; droite: Vec3 }): Relevement[] {
    return this.liste
      .filter((e) => e.corps === corps)
      .map((epingle) => {
        const v = sub(epingle.p, j.p);
        const monte = dot(v, j.haut);
        const plat = sub(v, scale(j.haut, monte));
        const d = length(plat) > 1e-6 ? normalize(plat) : j.cap;
        return {
          epingle,
          distance: length(v),
          angle: Math.atan2(dot(d, j.droite), dot(d, j.cap)),
          dessus: monte > 2,
        };
      })
      .sort((a, b) => a.distance - b.distance);
  }

  effacer(): void {
    this.liste = [];
    this.stockage?.removeItem(CLE);
  }

  private sauver(): void {
    try {
      this.stockage?.setItem(CLE, JSON.stringify(this.liste));
    } catch {
      /* stockage plein ou interdit */
    }
  }
}
