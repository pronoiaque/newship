/**
 * Trajet continu du voyage par fil (J-4) : remplace la téléportation instantanée de
 * `Jeu.voyagerParFil()` par une glisse le long du fil visible à 60 m/s (rampe douce au départ et à
 * l'arrivée, soit ~25 s pour les 1 500 m entre Dévidoir et Rouet). Logique pure float64 sans
 * dépendance Babylon, testable sous Node.
 */
import type { Monde } from '../monde/monde';
import { qConj, qRot } from '../physics/quat';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  lerp,
  normalize,
  scale,
  sub,
  v3,
} from '../physics/vec3';

export const VITESSE_FIL_MS = 60;
export const RAMPE_FIL_S = 1.5;
export const MARGE_ANCRE_M = 0.25;
/** Avant de monter, le fil tire le voyageur au ras du sol jusqu'à son pied (m/s, hauteur en m). */
export const VITESSE_APPROCHE_MS = 40;
const HAUTEUR_APPROCHE_M = 4;

export interface FilReseau {
  id: string;
  a: string;
  b: string;
  disponible(monde: Monde, t: number): boolean;
  /** Dessiné : on ne monte qu'à un fil que l'on voit. */
  visible?: boolean;
  /** Depuis `a`, on ne l'attrape qu'à cette distance de son pied (m) : la coque tourne dessous. */
  portee_m?: number;
}

/** Réseau des fils tendus entre astres (extensible). */
export const FILS_RESEAU: readonly FilReseau[] = [
  {
    id: 'devidoir-rouet',
    a: 'devidoir',
    b: 'rouet',
    disponible: (monde, t) => monde.ev.filDevidoir(t) >= 1,
    visible: true,
  },
  {
    id: 'carene-derive',
    a: 'carene',
    b: 'derive',
    disponible: () => true,
    visible: true,
    portee_m: 16,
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
  const surfO = piedDuFil(monde, origine, locO, t);
  const hautO = normalize(surfO);
  const depLocal = add(surfO, scale(hautO, MARGE_ANCRE_M));
  const departMonde = add(po, qRot(qO, depLocal));

  const locD = qRot(qConj(qD), versOrig);
  const surfD = piedDuFil(monde, destination, locD, t);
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

/** Distance (m) de `p`, sur l'astre `origine`, au pied de son fil ; nulle là où le fil attend. */
export function ecartAuPied(monde: Monde, origine: string, p: Vec3, t: number): number {
  const info = filDepuis(monde, origine, t);
  if (!info || info.fil.a !== origine) return 0;
  const { departMonde } = ancresFil(monde, origine, info.destination, t);
  const pied = qRot(
    qConj(monde.rails.rotation(origine, t)),
    sub(departMonde, monde.rails.position(origine, t)),
  );
  return length(sub(p, pied));
}

/** Point du monde → repère d'un corps. */
function versRepere(monde: Monde, corps: string, w: Vec3, t: number): Vec3 {
  return qRot(qConj(monde.rails.rotation(corps, t)), sub(w, monde.rails.position(corps, t)));
}

/** Là où le fil venu de la direction `dir` touche le corps. */
function piedDuFil(monde: Monde, corps: string, dir: Vec3, t: number): Vec3 {
  return (
    monde.formes.get(corps)?.outil?.options.attache?.(dir) ?? monde.formes.poser(corps, dir, t)
  );
}

/** Descente vers le pied du fil, sur un outil de la Bourre (m d'arc). */
const DESCENTE_M = 12;

/**
 * Rayon du sol à suivre jusqu'au pied du fil. Un outil de la Bourre a des joues et des rails : on en
 * survole l'enveloppe, sans à-coup, et l'on ne descend qu'en arrivant au fil.
 */
function survol(monde: Monde, corps: string, dir: Vec3, pied: Vec3, t: number): number {
  const enveloppe = monde.formes.get(corps)?.outil?.options.survol(dir);
  if (enveloppe === undefined) return length(monde.formes.poser(corps, dir, t));
  const bas = length(piedDuFil(monde, corps, pied, t));
  const x = Math.min(1, (Math.acos(Math.min(1, Math.max(-1, dot(dir, pied)))) * bas) / DESCENTE_M);
  return bas + (enveloppe - bas) * x * x * (3 - 2 * x);
}

/** Direction à la part `k` du grand cercle qui va de `de` à `pied`. */
function surLArc(de: Vec3, pied: Vec3, k: number): Vec3 {
  const angle = Math.acos(Math.min(1, Math.max(-1, dot(de, pied))));
  // Aux antipodes, tous les chemins se valent : on en prend un.
  let cote = sub(pied, scale(de, dot(de, pied)));
  if (length(cote) < 1e-4) cote = Math.abs(de.y) < 0.9 ? cross(de, v3(0, 1, 0)) : v3(1, 0, 0);
  const u = normalize(cote);
  return normalize(add(scale(de, Math.cos(k * angle)), scale(u, Math.sin(k * angle))));
}

/** Longueur à compter pour l'approche (m) : autour d'un outil, celle du tronçon le plus étiré. */
function longueurApproche(
  monde: Monde,
  corps: string,
  dir: Vec3,
  pied: Vec3,
  r: number,
  t: number,
): number {
  if (!monde.formes.get(corps)?.outil) {
    return Math.acos(Math.min(1, Math.max(-1, dot(dir, pied)))) * r;
  }
  const n = 32;
  const place = (i: number): Vec3 => {
    const d = surLArc(dir, pied, i / n);
    return scale(d, survol(monde, corps, d, pied, t));
  };
  let pire = 0;
  for (let i = 0; i < n; i++) pire = Math.max(pire, length(sub(place(i + 1), place(i))));
  return pire * n;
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
  | { ok: false; raison: 'aucun_fil' | 'non_tendu' | 'dedans' };

export interface EtatPasFil {
  actif: boolean;
  termine: boolean;
  positionMonde: Vec3;
  directionMonde: Vec3;
  progression: number;
  /** Verticale du voyageur (monde) : l'astre quitté sous les pieds, puis l'astre rejoint. */
  hautMonde: Vec3;
  /** Encore au ras du sol, tiré vers le pied du fil. */
  approche: boolean;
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
  hautMonde: Vec3 = v3(0, 1, 0);
  /** Axe autour duquel le corps bascule à mi-chemin : vers le fil, pour qu'il reste devant. */
  axe: Vec3 | null = null;
  private ecoule_s = 0;
  private approche: { dir: Vec3; altitude: number; duree_s: number; ecoule_s: number } | null =
    null;

  demarrer(
    monde: Monde,
    origine: string,
    t: number,
    vitesse_ms = VITESSE_FIL_MS,
    depuis?: Vec3,
  ): ResultatDepartFil {
    const info = filDepuis(monde, origine, t);
    if (!info) return { ok: false, raison: 'aucun_fil' };
    if (!info.tendu) return { ok: false, raison: 'non_tendu' };
    const ici = depuis && versRepere(monde, origine, depuis, t);
    if (ici && monde.formes.get(origine)?.outil?.options.dedans(ici)) {
      return { ok: false, raison: 'dedans' };
    }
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
    this.hautMonde = this.directionMonde;
    this.axe = null;
    this.approche = null;
    if (depuis && ici) {
      const local = ici;
      const dir = normalize(local);
      const pied = this.versPied(monde, t);
      const arc = longueurApproche(monde, origine, dir, pied, length(local), t);
      this.approche = {
        dir,
        altitude: length(local) - survol(monde, origine, dir, pied, t),
        duree_s: Math.max(0.8, arc / VITESSE_APPROCHE_MS),
        ecoule_s: 0,
      };
      this.positionMonde = depuis;
    }
    return { ok: true, destination: info.destination, duree_s: this.duree_s };
  }

  /** Direction du pied du fil, dans le repère de l'astre quitté. */
  private versPied(monde: Monde, t: number): Vec3 {
    const { rails } = monde;
    const d = sub(rails.position(this.destination, t), rails.position(this.origine, t));
    return normalize(qRot(qConj(rails.rotation(this.origine, t)), d));
  }

  /** Au ras du sol, le long d'un grand cercle, jusqu'au pied du fil. */
  private approcher(monde: Monde, dt: number, t: number): EtatPasFil {
    const a = this.approche!;
    a.ecoule_s += Math.max(0, dt);
    const x = Math.min(1, a.ecoule_s / a.duree_s);
    const k = x * x * (3 - 2 * x);
    const pied = this.versPied(monde, t);
    const dir = surLArc(a.dir, pied, k);
    const sol = survol(monde, this.origine, dir, pied, t);
    const saut = HAUTEUR_APPROCHE_M * Math.sin(Math.PI * k);
    const r = sol + a.altitude * (1 - k) + MARGE_ANCRE_M * k + saut;
    const q = monde.rails.rotation(this.origine, t);
    this.positionMonde = add(monde.rails.position(this.origine, t), qRot(q, scale(dir, r)));
    this.hautMonde = qRot(q, dir);
    if (x >= 1) this.approche = null;
    return {
      actif: true,
      termine: false,
      positionMonde: this.positionMonde,
      directionMonde: this.directionMonde,
      progression: 0,
      hautMonde: this.hautMonde,
      approche: true,
    };
  }

  /** De « vers l'astre rejoint » à « vers l'astre quitté » : un demi-tour lent, à mi-chemin. */
  private basculer(u: number): Vec3 {
    const d = this.directionMonde;
    const x = Math.min(1, Math.max(0, (u - 0.38) / 0.24));
    const angle = Math.PI * x * x * (3 - 2 * x);
    const brut = this.axe ?? (Math.abs(d.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0));
    const axe = normalize(sub(brut, scale(d, dot(brut, d))));
    return add(scale(d, Math.cos(angle)), scale(cross(axe, d), Math.sin(angle)));
  }

  pas(monde: Monde, dt: number, t: number): EtatPasFil {
    if (this.actif && this.approche) return this.approcher(monde, dt, t);
    if (!this.actif) {
      return {
        actif: false,
        termine: false,
        hautMonde: this.hautMonde,
        approche: false,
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
    this.hautMonde = this.basculer(u);

    if (u >= 1) {
      this.actif = false;
      return {
        actif: false,
        termine: true,
        positionMonde: ancres.arriveeMonde,
        directionMonde: this.directionMonde,
        progression: 1,
        hautMonde: this.hautMonde,
        approche: false,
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
      hautMonde: this.hautMonde,
      approche: false,
    };
  }

  annuler(): void {
    this.actif = false;
    this.approche = null;
    this.progression = 0;
    this.ecoule_s = 0;
  }
}
