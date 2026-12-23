import { PNJ } from '../config/valeurs';
import type { Village } from '../monde/village/village';
import { type Acte, type Habitant, donneesPnj, vitesseMarche } from './habitants';
import { type PointSentier, type Reseau, surTrajet, versPoint } from './reseau';

export interface EtatHabitant {
  p: PointSentier;
  /** Direction du corps dans la combe (x, z), non normée. */
  dir: [number, number];
  /** Vitesse au sol (m/s) ; 0 à l'arrêt ou dans l'ascenseur. */
  vitesse: number;
  acte: Acte;
  /** Point de destination ou de séjour. */
  lieu: string;
}

/**
 * Routine sur l'horloge de 22 min (EVO-06 S4) : la position est une **fonction pure** du temps.
 * À chaque boucle, chacun refait donc la même journée, quoi que fasse le rendu.
 */
export class Routines {
  private readonly places = new Map<string, PointSentier>();

  constructor(
    readonly reseau: Reseau,
    private readonly village: Village,
    habitants: readonly Habitant[],
  ) {
    // Les places se donnent dans l'ordre de la liste : les nommés d'abord, au plus près du point.
    const prises = new Map<string, Set<number>>();
    for (const h of habitants) {
      if (h.fixe) continue;
      for (const [, id] of h.routine) {
        if (this.places.has(`${h.id}@${id}`)) continue;
        let deja = prises.get(id);
        if (!deja) prises.set(id, (deja = new Set()));
        this.places.set(`${h.id}@${id}`, this.attribuer(id, deja));
      }
    }
  }

  /** Première place libre et praticable d'une spirale autour du point : jamais deux au même endroit. */
  private attribuer(id: string, deja: Set<number>): PointSentier {
    const c = this.reseau.point(id);
    const def = donneesPnj().points[id];
    const terrain = !!def && 'x' in def;
    const v = this.village;
    for (let k = 0; k < PNJ.placesMax; k++) {
      if (deja.has(k)) continue;
      deja.add(k);
      if (k === 0) return c;
      const r = PNJ.ecartPlaces_m * Math.sqrt(k);
      const x: number = c[0] + r * Math.cos(k * 2.39996);
      const z: number = c[1] + r * Math.sin(k * 2.39996);
      // Sur le terrain, on suit le sol ; sur un plancher, on garde sa hauteur.
      const s: number = terrain ? v.sol(x, z) : c[2];
      // Le composite ne contient que le bâti : il dit si le corps passe, et s'il y a un plancher.
      const bati = (h: number): number => v.composite.sdf(versPoint(v, [x, z, s + h]));
      if (bati(0.6) < 0.35) continue;
      if (terrain ? Math.abs(s - c[2]) > 1 || v.combe.surRiviere(x, z).d < 5 : bati(0) > 0.15)
        continue;
      return [x, z, s];
    }
    return c;
  }

  private place(h: Habitant, id: string): PointSentier {
    return this.places.get(`${h.id}@${id}`) ?? this.reseau.point(id);
  }

  a(h: Habitant, t: number): EtatHabitant {
    let k = 0;
    while (k + 1 < h.routine.length && h.routine[k + 1]![0] <= t) k++;
    const [debut, lieu, acte] = h.routine[k]!;
    const arrivee = this.place(h, lieu);
    if (k > 0) {
      const depuis = h.routine[k - 1]![1];
      const tr = this.reseau.trajet(depuis, lieu);
      const v = vitesseMarche(h);
      const s = v * (t - debut);
      if (s < tr.longueur) {
        const r = surTrajet(tr, s);
        // On quitte sa place et on rejoint la suivante en glissant sur les premiers et derniers mètres.
        const dep = this.place(h, depuis);
        const o = this.reseau.point(depuis);
        const f = this.reseau.point(lieu);
        const L = PNJ.fonduPlace_m;
        const a = Math.max(0, 1 - s / L);
        const b = Math.max(0, 1 - (tr.longueur - s) / L);
        const p: PointSentier = [0, 1, 2].map(
          (i) => r.p[i]! + a * (dep[i]! - o[i]!) + b * (arrivee[i]! - f[i]!),
        ) as PointSentier;
        return {
          p,
          dir: r.ascenseur ? [0, 1] : r.dir,
          vitesse: r.ascenseur ? 0 : v,
          acte: 'attente',
          lieu,
        };
      }
    }
    // À l'arrêt : les bavards se tournent vers le centre du groupe, les autres selon leur phase.
    const c = this.reseau.point(lieu);
    const versCentre: [number, number] = [c[0] - arrivee[0], c[1] - arrivee[1]];
    const an = h.phase * 2 * Math.PI;
    const dir: [number, number] =
      acte === 'parole' && Math.hypot(...versCentre) > 0.3
        ? versCentre
        : [Math.cos(an), Math.sin(an)];
    return { p: arrivee, dir, vitesse: 0, acte, lieu };
  }
}
