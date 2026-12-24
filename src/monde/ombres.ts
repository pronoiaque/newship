/**
 * Ombres portées entre astres, anneau percé et voile (A-28 / brique B3).
 * Logique pure en double précision, sans dépendance Babylon, pour servir autant
 * au calcul (sas de Maille, chaleur de l'Ombrelle, taches de lumière d'Ourlet)
 * qu'aux shaders et aux tests du lore.
 */
import type { Rails } from './rails';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../physics/vec3';

const DEG = Math.PI / 180;
const DEUX_PI = 2 * Math.PI;
const NB_ECHANTILLONS_DISQUE = 37;
const ANGLE_OR = Math.PI * (3 - Math.sqrt(5));

export interface TrouAnneau {
  /** Angle de début du trou dans le plan de l'anneau (rad, depuis `axeZero`). */
  debut_rad: number;
  /** Largeur angulaire du trou (rad). */
  largeur_rad: number;
}

export type Occulteur =
  | { type: 'sphere'; centre: Vec3; rayon: number }
  | { type: 'disque'; centre: Vec3; normale: Vec3; rayon: number }
  | {
      type: 'anneau';
      centre: Vec3;
      normale: Vec3;
      rayonInterne: number;
      rayonExterne: number;
      axeZero?: Vec3;
      trous?: readonly TrouAnneau[];
    };

/** Paramètres géométriques de l'anneau d'Ourlet (`docs/mondes/ourlet.md`). */
export const ANNEAU_OURLET = {
  rayonInterne: 600,
  rayonExterne: 1172,
  inclinaison_deg: 16,
  periode_s: 377,
  largeurTrou_deg: 30,
} as const;

/** Paramètres géométriques de la voile de l'Ombrelle (`docs/mondes/ombrelle.md`). */
export const VOILE_OMBRELLE = {
  rayon: 120,
  distanceEtoile: 4525,
  decalageNacelle: 156,
} as const;

/** Table statique de 37 points (spirale de Vogel) dans le disque unité. */
const DISQUE_VOGEL: readonly (readonly [number, number])[] = Array.from(
  { length: NB_ECHANTILLONS_DISQUE },
  (_, i) => {
    const r = Math.sqrt((i + 0.5) / NB_ECHANTILLONS_DISQUE);
    const th = i * ANGLE_OR;
    return [r * Math.cos(th), r * Math.sin(th)] as const;
  },
);

const clamp = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));
const mod = (a: number, b: number): number => ((a % b) + b) % b;

function baseOrthonormee(n: Vec3, prefere?: Vec3): [Vec3, Vec3] {
  const ref =
    prefere !== undefined
      ? prefere
      : Math.abs(n.y) < 0.9
        ? { x: 0, y: 1, z: 0 }
        : { x: 1, y: 0, z: 0 };
  const proj = sub(ref, scale(n, dot(ref, n)));
  const l = length(proj);
  const u =
    l > 1e-6
      ? scale(proj, 1 / l)
      : normalize(cross(n, Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }));
  const v = cross(n, u);
  return [u, v];
}

function dansTrou(phi: number, trous: readonly TrouAnneau[] | undefined): boolean {
  if (!trous || trous.length === 0) return false;
  const a = mod(phi, DEUX_PI);
  for (const t of trous) {
    if (t.largeur_rad <= 0) continue;
    if (t.largeur_rad >= DEUX_PI) return true;
    const d = mod(a - t.debut_rad, DEUX_PI);
    if (d < t.largeur_rad) return true;
  }
  return false;
}

/**
 * Aire exacte de l'intersection de deux disques de rayons `r1` et `r2`,
 * dont les centres sont séparés de `d`.
 */
export function aireIntersectionCercles(r1: number, r2: number, d: number): number {
  if (r1 <= 0 || r2 <= 0) return 0;
  const dist = Math.max(0, d);
  if (dist >= r1 + r2) return 0;
  if (dist <= Math.abs(r1 - r2)) {
    const rm = Math.min(r1, r2);
    return Math.PI * rm * rm;
  }
  const c1 = clamp((dist * dist + r1 * r1 - r2 * r2) / (2 * dist * r1), -1, 1);
  const c2 = clamp((dist * dist + r2 * r2 - r1 * r1) / (2 * dist * r2), -1, 1);
  const term = (-dist + r1 + r2) * (dist + r1 - r2) * (dist - r1 + r2) * (dist + r1 + r2);
  return r1 * r1 * Math.acos(c1) + r2 * r2 * Math.acos(c2) - 0.5 * Math.sqrt(Math.max(0, term));
}

/**
 * Rayon du cône d'ombre pleine à la distance `distDerriere` derrière un disque ou une sphère
 * de rayon `rayonOcculteur`, placé à `distEtoile` du centre d'une étoile de rayon `rayonEtoile`.
 * Négatif au-delà de la pointe du cône.
 */
export function rayonOmbrePleine(
  rayonOcculteur: number,
  rayonEtoile: number,
  distEtoile: number,
  distDerriere: number,
): number {
  return rayonOcculteur - (distDerriere * (rayonEtoile - rayonOcculteur)) / distEtoile;
}

/** Fraction [0, 1] du disque solaire masquée par une sphère. */
export function occultationSphere(
  p: Vec3,
  etoile: Vec3,
  rayonEtoile: number,
  occ: Extract<Occulteur, { type: 'sphere' }>,
): number {
  const versEtoile = sub(etoile, p);
  const dS = length(versEtoile);
  if (dS <= rayonEtoile || dS < 1e-9) return 0;
  const versOcc = sub(occ.centre, p);
  const dO = length(versOcc);
  if (dO <= occ.rayon) return 1;
  const dirS = scale(versEtoile, 1 / dS);
  const proj = dot(versOcc, dirS);
  if (proj <= 0 || proj >= dS) return 0;
  const aS = Math.asin(Math.min(1, rayonEtoile / dS));
  const aO = Math.asin(Math.min(1, occ.rayon / dO));
  const delta = Math.acos(clamp(dot(dirS, scale(versOcc, 1 / dO)), -1, 1));
  return clamp(aireIntersectionCercles(aS, aO, delta) / (Math.PI * aS * aS), 0, 1);
}

/** Rayon `u, v` vers un point du disque solaire : est-il bloqué par `occ` ? */
function rayonBloque(
  p: Vec3,
  cible: Vec3,
  occ: Occulteur,
  cacheBase?: readonly [Vec3, Vec3],
): boolean {
  const v = sub(cible, p);
  const dS = length(v);
  if (dS < 1e-9) return false;
  const dir = scale(v, 1 / dS);
  if (occ.type === 'sphere') {
    const oc = sub(occ.centre, p);
    const t = dot(oc, dir);
    if (t <= 0 || t >= dS) return false;
    const perp2 = dot(oc, oc) - t * t;
    return perp2 <= occ.rayon * occ.rayon;
  }
  const n = normalize(occ.normale);
  const denom = dot(dir, n);
  if (Math.abs(denom) < 1e-6) return false;
  const s = dot(sub(occ.centre, p), n) / denom;
  if (s <= 0 || s >= dS) return false;
  const rel = sub(add(p, scale(dir, s)), occ.centre);
  const r = length(rel);
  if (occ.type === 'disque') return r <= occ.rayon;
  if (r < occ.rayonInterne || r > occ.rayonExterne) return false;
  if (!occ.trous || occ.trous.length === 0) return true;
  const [u, w] = cacheBase ?? baseOrthonormee(n, occ.axeZero);
  const phi = Math.atan2(dot(rel, w), dot(rel, u));
  return !dansTrou(phi, occ.trous);
}

function echantillonnerDisque(
  p: Vec3,
  etoile: Vec3,
  rayonEtoile: number,
  predicat: (cible: Vec3) => boolean,
): number {
  const versEtoile = sub(etoile, p);
  const dS = length(versEtoile);
  if (dS <= rayonEtoile || dS < 1e-9) return 0;
  const dirS = scale(versEtoile, 1 / dS);
  const [e1, e2] = baseOrthonormee(dirS);
  let bloques = 0;
  for (const [cx, cy] of DISQUE_VOGEL) {
    const cible = add(etoile, add(scale(e1, cx * rayonEtoile), scale(e2, cy * rayonEtoile)));
    if (predicat(cible)) bloques++;
  }
  return bloques / DISQUE_VOGEL.length;
}

/** Fraction [0, 1] du disque solaire masquée par un disque mince. */
export function occultationDisque(
  p: Vec3,
  etoile: Vec3,
  rayonEtoile: number,
  occ: Extract<Occulteur, { type: 'disque' }>,
): number {
  const versEtoile = sub(etoile, p);
  const dS = length(versEtoile);
  if (dS <= rayonEtoile || dS < 1e-9) return 0;
  const dirS = scale(versEtoile, 1 / dS);
  const n = normalize(occ.normale);
  const denom = dot(dirS, n);
  if (Math.abs(denom) < 1e-6) return 0;
  const s = dot(sub(occ.centre, p), n) / denom;
  if (s <= 0 || s >= dS) return 0;
  const q = add(p, scale(dirS, s));
  const rho = length(sub(q, occ.centre));
  const rS = rayonEtoile * (s / dS);
  // Disque pratiquement face à l'étoile (ex. Ombrelle) : formule analytique exacte.
  if (Math.abs(denom) > 0.999) {
    return clamp(aireIntersectionCercles(rS, occ.rayon, rho) / (Math.PI * rS * rS), 0, 1);
  }
  // Garde-fou rapide avant échantillonnage.
  if (rho > occ.rayon + rS / Math.max(Math.abs(denom), 0.1)) return 0;
  return echantillonnerDisque(p, etoile, rayonEtoile, (cible) => rayonBloque(p, cible, occ));
}

/** Fraction [0, 1] du disque solaire masquée par un anneau (avec trous éventuels). */
export function occultationAnneau(
  p: Vec3,
  etoile: Vec3,
  rayonEtoile: number,
  occ: Extract<Occulteur, { type: 'anneau' }>,
): number {
  const versEtoile = sub(etoile, p);
  const dS = length(versEtoile);
  if (dS <= rayonEtoile || dS < 1e-9) return 0;
  const dirS = scale(versEtoile, 1 / dS);
  const n = normalize(occ.normale);
  const denom = dot(dirS, n);
  if (Math.abs(denom) < 1e-4) return 0;
  const s = dot(sub(occ.centre, p), n) / denom;
  if (s <= 0 || s >= dS) return 0;
  const q = add(p, scale(dirS, s));
  const rho = length(sub(q, occ.centre));
  const rSPlan = (rayonEtoile * (s / dS)) / Math.max(Math.abs(denom), 0.08);
  if (rho > occ.rayonExterne + rSPlan || rho < occ.rayonInterne - rSPlan) return 0;
  const base = baseOrthonormee(n, occ.axeZero);
  return echantillonnerDisque(p, etoile, rayonEtoile, (cible) => rayonBloque(p, cible, occ, base));
}

function occultationUnique(p: Vec3, etoile: Vec3, rayonEtoile: number, occ: Occulteur): number {
  switch (occ.type) {
    case 'sphere':
      return occultationSphere(p, etoile, rayonEtoile, occ);
    case 'disque':
      return occultationDisque(p, etoile, rayonEtoile, occ);
    case 'anneau':
      return occultationAnneau(p, etoile, rayonEtoile, occ);
  }
}

/**
 * Fraction visible du disque solaire en `p` ∈ [0, 1] (`1` = plein soleil, `0` = ombre pleine).
 * Lorsque plusieurs occulteurs couvrent partiellement le soleil en même temps, l'union est
 * échantillonnée pour éviter tout double comptage.
 */
export function eclairement(
  p: Vec3,
  etoile: Vec3,
  rayonEtoile: number,
  occulteurs: readonly Occulteur[],
): number {
  if (occulteurs.length === 0) return 1;
  if (occulteurs.length === 1) {
    return clamp(1 - occultationUnique(p, etoile, rayonEtoile, occulteurs[0]!), 0, 1);
  }
  const actifs: Occulteur[] = [];
  let derniere = 0;
  for (const occ of occulteurs) {
    const f = occultationUnique(p, etoile, rayonEtoile, occ);
    if (f >= 1) return 0;
    if (f > 0) {
      actifs.push(occ);
      derniere = f;
    }
  }
  if (actifs.length === 0) return 1;
  if (actifs.length === 1) return clamp(1 - derniere, 0, 1);
  const bases = actifs.map((o) =>
    o.type === 'anneau' ? baseOrthonormee(normalize(o.normale), o.axeZero) : undefined,
  );
  const masque = echantillonnerDisque(p, etoile, rayonEtoile, (cible) => {
    for (let i = 0; i < actifs.length; i++) {
      if (rayonBloque(p, cible, actifs[i]!, bases[i])) return true;
    }
    return false;
  });
  return clamp(1 - masque, 0, 1);
}

/** Vrai si le point est suffisamment masqué (éclairement strictement sous `seuil`). */
export function aLOmbre(
  p: Vec3,
  etoile: Vec3,
  rayonEtoile: number,
  occulteurs: readonly Occulteur[],
  seuil = 0.5,
): boolean {
  return eclairement(p, etoile, rayonEtoile, occulteurs) < seuil;
}

/**
 * Construit l'occulteur de l'anneau d'Ourlet : incliné de 16°, tournant en 377 s,
 * avec `chutes` trous de 30° espacés de 120° dans le repère de l'anneau.
 */
export function anneauOurlet(
  centre: Vec3,
  t: number,
  chutes: number,
): Extract<Occulteur, { type: 'anneau' }> {
  const incl = ANNEAU_OURLET.inclinaison_deg * DEG;
  const normale: Vec3 = { x: 0, y: Math.cos(incl), z: Math.sin(incl) };
  const phase = (DEUX_PI * t) / ANNEAU_OURLET.periode_s;
  const u0: Vec3 = { x: 1, y: 0, z: 0 };
  const v0: Vec3 = { x: 0, y: -Math.sin(incl), z: Math.cos(incl) };
  const axeZero = add(scale(u0, Math.cos(phase)), scale(v0, Math.sin(phase)));
  const largeur = ANNEAU_OURLET.largeurTrou_deg * DEG;
  const n = Math.max(0, Math.floor(chutes));
  const trous: TrouAnneau[] = Array.from({ length: n }, (_, i) => ({
    debut_rad: i * ((2 * Math.PI) / 3),
    largeur_rad: largeur,
  }));
  return {
    type: 'anneau',
    centre,
    normale,
    rayonInterne: ANNEAU_OURLET.rayonInterne,
    rayonExterne: ANNEAU_OURLET.rayonExterne,
    axeZero,
    trous,
  };
}

/**
 * Hystérésis pour un sas commandé par l'ombre (ex. Maille) :
 * s'ouvre dès que le point passe à l'ombre et attend `delaiFermeture_s` secondes
 * de soleil continu avant de se refermer (évite tout battement entre l'ombre
 * de l'anneau et celle de la planète).
 */
export class SasOmbre {
  ouvert = false;
  private soleilContinu_s = 0;

  constructor(readonly delaiFermeture_s = 5) {}

  mettreAJour(enOmbre: boolean, dt: number): boolean {
    if (enOmbre) {
      this.ouvert = true;
      this.soleilContinu_s = 0;
      return true;
    }
    if (!this.ouvert) return false;
    this.soleilContinu_s += Math.max(0, dt);
    if (this.soleilContinu_s >= this.delaiFermeture_s) {
      this.ouvert = false;
      this.soleilContinu_s = 0;
    }
    return this.ouvert;
  }

  reinitialiser(): void {
    this.ouvert = false;
    this.soleilContinu_s = 0;
  }
}

/**
 * Rassemble jusqu'à 4 occulteurs pertinents pour un corps cible : la sphère de
 * sa planète parente (si elle existe et n'est pas l'étoile), puis les éventuels
 * occulteurs supplémentaires (anneau, voile).
 */
export function occulteursDe(
  rails: Rails,
  cible: string,
  t: number,
  extras: readonly Occulteur[] = [],
): Occulteur[] {
  const out: Occulteur[] = [];
  const d = rails.def(cible);
  const parent = d.parents[0];
  if (parent && parent !== 'veilleuse' && rails.visible(parent, t)) {
    const dp = rails.def(parent);
    if (dp.type !== 'etoile') {
      out.push({
        type: 'sphere',
        centre: rails.position(parent, t),
        rayon: rails.rayon(parent, t),
      });
    }
  }
  for (const e of extras) {
    if (out.length >= 4) break;
    out.push(e);
  }
  return out;
}
