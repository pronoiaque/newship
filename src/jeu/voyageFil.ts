/**
 * Trajet continu du voyage par fil (J-4) : remplace la téléportation instantanée de
 * `Jeu.voyagerParFil()` par une glisse le long du fil visible à 60 m/s (rampe douce au départ et à
 * l'arrivée, soit ~25 s pour les 1 500 m entre Dévidoir et Rouet). Logique pure float64 sans
 * dépendance Babylon, testable sous Node.
 */
import type { Monde } from '../monde/monde';
import { qConj, qRot } from '../physics/quat';
import { type Vec3, add, length, lerp, normalize, scale, sub, v3 } from '../physics/vec3';

export const VITESSE_FIL_MS = 60;
export const RAMPE_FIL_S = 1.5;
export const MARGE_ANCRE_M = 0.25;

export interface FilReseau {
  id: string;
  a: string;
  b: string;
  disponible(monde: Monde, t: number): boolean;
}

/** Réseau des fils tendus entre astres (extensible). */
export const FILS_RESEAU: readonly FilReseau[] = [
  {
    id: 'devidoir-rouet',
    a: 'devidoir',
    b: 'rouet',
    disponible: (monde, t) => monde.ev.filDevidoir(t) >= 1,
  },
  {
    id: 'carene-derive',
    a: 'carene',
    b: 'derive',
    disponible: () => true,
  },
  {
    id: 'frimas-gresil',
    a: 'frimas',
    b: 'gresil',
    disponible: () => true,
  },
];

export interface InfoFil {
  fil: FilReseau;
  destination: string;
  tendu: boolean;
}

/** Trouve le fil relié à `corps` et indique s'il est tendu à l'instant `t`. */
export function filDepuis(monde: Monde, corps: string, t: number): InfoFil | null {
  for (const fil of FILS_RESEAU) {
    if (fil.a === corps) {
      return { fil, destination: fil.b, tendu: fil.disponible(monde, t) };
    }
    if (fil.b === corps) {
      return { fil, destination: fil.a, tendu: fil.disponible(monde, t) };
    }
  }
  return null;
}

export interface AncresFil {
  departMonde: Vec3;
  arriveeMonde: Vec3;
  arriveeLocal: Vec3;
  hautArriveeLocal: Vec3;
  longueur_m: number;
}

/** Points d'ancrage face à face sur `origine` et `destination` à l'instant `t`. */
export function ancresFil(
  monde: Monde,
  origine: string,
  destination: string,
  t: number,
): AncresFil {
  const po = monde.rails.position(origine, t);
  const pd = monde.rails.position(destination, t);
  const versDest = normalize(sub(pd, po));
  const versOrig = scale(versDest, -1);

  const qO = monde.rails.rotation(origine, t);
  const qD = monde.rails.rotation(destination, t);

  const locO = qRot(qConj(qO), versDest);
  const surfO = monde.formes.poser(origine, locO, t);
  const hautO = normalize(surfO);
  const depLocal = add(surfO, scale(hautO, MARGE_ANCRE_M));
  const departMonde = add(po, qRot(qO, depLocal));

  const locD = qRot(qConj(qD), versOrig);
  const surfD = monde.formes.poser(destination, locD, t);
  const hautArriveeLocal = normalize(surfD);
  const arriveeLocal = add(surfD, scale(hautArriveeLocal, MARGE_ANCRE_M));
  const arriveeMonde = add(pd, qRot(qD, arriveeLocal));

  return {
    departMonde,
    arriveeMonde,
    arriveeLocal,
    hautArriveeLocal,
    longueur_m: length(sub(arriveeMonde, departMonde)),
  };
}

/** Profil trapézoïdal normalisé : position ∈ [0, 1] à l'instant `tau ∈ [0, duree]`. */
function progressionTrapeze(tau: number, duree: number, rampe: number): number {
  if (duree <= 0) return 1;
  if (tau <= 0) return 0;
  if (tau >= duree) return 1;
  const r = Math.min(rampe, 0.5 * duree);
  const aireTotale = Math.max(1e-9, duree - r);
  if (tau < r) {
    return (0.5 * (tau * tau)) / (r * aireTotale);
  }
  if (tau <= duree - r) {
    return (0.5 * r + (tau - r)) / aireTotale;
  }
  const reste = duree - tau;
  return 1 - (0.5 * (reste * reste)) / (r * aireTotale);
}

export type ResultatDepartFil =
  | { ok: true; destination: string; duree_s: number }
  | { ok: false; raison: 'aucun_fil' | 'non_tendu' };

export interface EtatPasFil {
  actif: boolean;
  termine: boolean;
  positionMonde: Vec3;
  directionMonde: Vec3;
  progression: number;
  arrivee?: { corps: string; pLocal: Vec3; hautLocal: Vec3 };
}

/** État d'une traversée en cours le long d'un fil entre deux corps. */
export class VoyageFil {
  actif = false;
  origine = '';
  destination = '';
  progression = 0;
  duree_s = 0;
  positionMonde: Vec3 = v3();
  directionMonde: Vec3 = v3(0, 0, 1);
  private ecoule_s = 0;

  demarrer(
    monde: Monde,
    origine: string,
    t: number,
    vitesse_ms = VITESSE_FIL_MS,
  ): ResultatDepartFil {
    const info = filDepuis(monde, origine, t);
    if (!info) return { ok: false, raison: 'aucun_fil' };
    if (!info.tendu) return { ok: false, raison: 'non_tendu' };
    const ancres = ancresFil(monde, origine, info.destination, t);
    const vMax = Math.max(1, vitesse_ms);
    const rampe = RAMPE_FIL_S;
    const dCroisiere = Math.max(0, ancres.longueur_m - vMax * rampe);
    const duree =
      ancres.longueur_m < vMax * rampe
        ? 2 * Math.sqrt((ancres.longueur_m * rampe) / vMax)
        : 2 * rampe + dCroisiere / vMax;

    this.actif = true;
    this.origine = origine;
    this.destination = info.destination;
    this.progression = 0;
    this.ecoule_s = 0;
    this.duree_s = Math.max(0.1, duree);
    this.positionMonde = ancres.departMonde;
    this.directionMonde = normalize(sub(ancres.arriveeMonde, ancres.departMonde));
    return { ok: true, destination: info.destination, duree_s: this.duree_s };
  }

  pas(monde: Monde, dt: number, t: number): EtatPasFil {
    if (!this.actif) {
      return {
        actif: false,
        termine: false,
        positionMonde: this.positionMonde,
        directionMonde: this.directionMonde,
        progression: this.progression,
      };
    }
    this.ecoule_s += Math.max(0, dt);
    const u = progressionTrapeze(this.ecoule_s, this.duree_s, RAMPE_FIL_S);
    const ancres = ancresFil(monde, this.origine, this.destination, t);
    this.progression = u;
    this.positionMonde = lerp(ancres.departMonde, ancres.arriveeMonde, u);
    const dir = sub(ancres.arriveeMonde, ancres.departMonde);
    if (length(dir) > 1e-6) this.directionMonde = normalize(dir);

    if (u >= 1) {
      this.actif = false;
      return {
        actif: false,
        termine: true,
        positionMonde: ancres.arriveeMonde,
        directionMonde: this.directionMonde,
        progression: 1,
        arrivee: {
          corps: this.destination,
          pLocal: ancres.arriveeLocal,
          hautLocal: ancres.hautArriveeLocal,
        },
      };
    }
    return {
      actif: true,
      termine: false,
      positionMonde: this.positionMonde,
      directionMonde: this.directionMonde,
      progression: u,
    };
  }

  annuler(): void {
    this.actif = false;
    this.progression = 0;
    this.ecoule_s = 0;
  }
}
