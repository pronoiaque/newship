import { delaiPrise } from '../gestes/pose';
import { compose, inverse } from '../gestes/squelette';
import type { Repere } from '../gestes/squelette';
import type { Segment } from '../journee';
import { normalize, scale, v3 } from '../../physics/vec3';
import { METIER_PAR_GESTE, OUVRAGES } from './ouvrages';

/** Période de travail datée qui fait avancer un ouvrage. */
export interface TravailOuvrage {
  habitant: string;
  de: number;
  a: number;
}

/** Un ouvrage évolutif suivi dans le monde (établi posé ou panier tenu en main). */
export interface OuvrageSuivi {
  id: string;
  /** Identifiant dans `OUVRAGES`. */
  type: string;
  /** Vrai si l'ouvrage est directement l'outil tenu en main (ex. `ebauche-place`). */
  enMain: boolean;
  /** Si posé au sol : identifiant de l'objet `id` absent ; sinon id de `ObjetSuivi`. */
  objetId?: string;
  /** Place de l'établi dans le repère du corps céleste (absent si `enMain`). */
  place?: Repere;
  echelle: number;
  /** Durée cumulée de travail pour passer de 0 à 1 (s). */
  duree_s: number;
  /** Tranches de travail qui font avancer cet ouvrage, triées par `de`. */
  travaux: TravailOuvrage[];
}

/** Contexte minimal fourni par `Journees` pour bâtir les ouvrages (sans cycle d'import). */
export interface ContexteOuvrages {
  segments: ReadonlyMap<string, readonly Segment[]>;
  habitants: readonly { id: string; echelle: number }[];
  repere(habitantId: string, t: number): Repere;
  solLocal(p: Repere['p']): { monde: Repere['p'] } | null;
}

/**
 * Construit tous les ouvrages évolutifs des métiers présents dans `Journees`.
 * Fonction pure : même journée → mêmes ouvrages, mêmes places.
 */
export function construireOuvrages(ctx: ContexteOuvrages): OuvrageSuivi[] {
  const echelles = new Map(ctx.habitants.map((h) => [h.id, h.echelle]));
  const out: OuvrageSuivi[] = [];
  const parObjet = new Map<string, OuvrageSuivi>();

  for (const [habitant, segs] of ctx.segments) {
    const echelle = echelles.get(habitant) ?? 1;
    for (const s of segs) {
      if (s.source !== 'metier') continue;
      const metier = METIER_PAR_GESTE[s.geste.id];
      if (!metier) continue;
      const def = OUVRAGES[metier.ouvrage];
      if (!def) continue;

      const dPrise = s.objet ? delaiPrise(s.geste) : 0;
      const de = s.de + dPrise;
      const a = Math.max(de, s.a - dPrise);
      if (a <= de) continue;

      if (def.enMain && s.objet) {
        let o = parObjet.get(s.objet.id);
        if (!o) {
          o = {
            id: `ouvrage-${s.objet.id}`,
            type: def.id,
            enMain: true,
            objetId: s.objet.id,
            echelle,
            duree_s: metier.dureeOuvrage_s,
            travaux: [],
          };
          parObjet.set(s.objet.id, o);
          out.push(o);
        }
        o.travaux.push({ habitant, de, a });
        continue;
      }

      if (!def.place) continue;
      // L'établi est posé une fois pour ce couple (habitant, geste, lieu) s'il n'existe pas déjà près.
      const ici = ctx.repere(habitant, s.de + 0.01);
      const [px, py, pz] = def.place.pos;
      let place = compose(ici, {
        p: scale(v3(px, py, pz), echelle),
        q: { x: 0, y: 0, z: 0, w: 1 },
      });
      const calc = ctx.solLocal(place.p);
      if (calc) place = { p: calc.monde, q: place.q };
      const cle = `${habitant}:${def.id}`;
      const existant = out.find(
        (x) => !x.enMain && x.id.startsWith(`ouvrage-${cle}-`) && dist(x.place!.p, place.p) < 0.8,
      );
      if (existant) {
        existant.travaux.push({ habitant, de, a });
        continue;
      }
      out.push({
        id: `ouvrage-${cle}-${Math.round(s.de)}`,
        type: def.id,
        enMain: false,
        place,
        echelle,
        duree_s: metier.dureeOuvrage_s,
        travaux: [{ habitant, de, a }],
      });
    }
  }
  for (const o of out) o.travaux.sort((x, y) => x.de - y.de);
  return out;
}

/**
 * Avancement continu et monotone croissant (`0` → `1`) d'un ouvrage à l'heure `heure(habitant)`.
 * Ne recule jamais tant que l'horloge avance.
 */
export function avancementOuvrage(o: OuvrageSuivi, heure: (habitant: string) => number): number {
  let cumul = 0;
  for (const tr of o.travaux) {
    const t = heure(tr.habitant);
    if (t <= tr.de) continue;
    cumul += Math.min(t, tr.a) - tr.de;
  }
  return Math.max(0, Math.min(1, o.duree_s > 0 ? cumul / o.duree_s : 1));
}

/** Indice de stade discret (`0` à `def.stades`) pour éviter de remailler à chaque image. */
export function stadeOuvrage(type: string, avancement: number): number {
  const n = OUVRAGES[type]?.stades ?? 4;
  return Math.min(n, Math.max(0, Math.floor(avancement * n + 1e-6)));
}

/** Place relative de l'établi dans le repère de l'habitant (utile aux tests). */
export function placeLocaleOuvrage(
  repereHabitant: Repere,
  placeOuvrage: Repere,
  echelle: number,
): Repere {
  const l = compose(inverse(repereHabitant), placeOuvrage);
  return { p: scale(l.p, 1 / echelle), q: l.q };
}

const dist = (a: Repere['p'], b: Repere['p']): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Utilitaire interne de normalisation si un appelant fournit un vecteur brut. */
export const dirOuvrage = normalize;
