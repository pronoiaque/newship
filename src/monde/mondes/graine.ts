/**
 * Logique pure de la Graine et du Métier (EVO-14, `docs/mondes/graine.md`) :
 * - éclairement réel reçu en multiples d'Osier au réveil ;
 * - pose des 60 anneaux du cocon, brin par brin, entre 19:00 et 21:30 ;
 * - pesanteur interne dirigée vers la paroi (≤ 2,5 m/s², nulle au centre) ;
 * - projection des 30 astres de `Rails` dans le cadre du Métier.
 * Sans dépendance Babylon, testable sous Node.
 */
import { GRAINE } from '../../config/valeurs';
import type { Rails } from '../rails';
import { type Vec3, length, scale, v3 } from '../../physics/vec3';

/**
 * Anneau plat vu en coupe : (ρ, y) autour de l'axe du Seuil (+y), sa largeur le long de (ux, uy),
 * demi-largeur `w`, demi-épaisseur `e`.
 */
export interface Sangle {
  rho: number;
  y: number;
  ux: number;
  uy: number;
  w: number;
  e: number;
}

/** Corde nouée par-dessus : un tore, de normale `n`. */
export interface Corde {
  n: Vec3;
  rayon_m: number;
}

const ANGLE_OR = Math.PI * (3 - Math.sqrt(5));
const { sangles: NS, paroi_m: PAROI } = GRAINE;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const lisse = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const vers = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Heures d'ouverture et de fermeture du cocon, telles que le contenu les donne. */
export function creneauCocon(rails: Rails): [number, number] {
  const c = rails.def('graine').mecanique.cocon_ouvert_s;
  return Array.isArray(c) ? [Number(c[0]), Number(c[1])] : [1140, 1290];
}

/** Éclairement reçu par la Graine à l'instant `t`, en multiples de celui d'Osier à `t = 0`. */
export function eclairementGraine(rails: Rails, t: number): number {
  const dOsier0 = length(rails.position('osier', 0));
  const dGraine = Math.max(1, length(rails.position('graine', t)));
  const rEtoile = rails.rayon('veilleuse', t);
  const r0 = Math.max(1, rails.R0);
  return (dOsier0 / dGraine) ** 2 * (rEtoile / r0) ** 2;
}

/** Part que la chaleur donne à l'ouverture : 0,78 à 19:00, 1 au plus près de l'étoile. */
export function chaleurCocon(rails: Rails, t: number): number {
  const [o, f] = creneauCocon(rails);
  const e = eclairementGraine(rails, Math.min(f, Math.max(o, t)));
  const eOuv = eclairementGraine(rails, o);
  const eMax = Math.max(eOuv + 0.5, eclairementGraine(rails, 0.5 * (o + f)));
  return 0.78 + 0.22 * clamp01((e - eOuv) / (eMax - eOuv));
}

/**
 * Desserrage ∈ [0, 1] du brin placé à `f` (0 : au Seuil, 1 : à l'opposé). L'ouverture part du Seuil,
 * chaque anneau poussant le suivant ; la fermeture vient du fond et finit par l'iris. Les anneaux se
 * chevauchent en route, ils ne laissent jamais de trou.
 */
export function desserrage(rails: Rails, t: number, f: number): number {
  const [o, fin] = creneauCocon(rails);
  if (t <= o || t >= fin) return 0;
  const { detente_s, serrage_s, vague } = GRAINE;
  const monte = lisse(((t - o) / detente_s - vague * f) / (1 - vague));
  const tombe = lisse(((t - fin) / serrage_s + 1 - vague * (1 - f)) / (1 - vague));
  return monte * (1 - tombe);
}

/** Facteur d'ouverture du Seuil ∈ [0, 1], chaleur comprise. */
export const ouvertureCocon = (rails: Rails, t: number): number =>
  desserrage(rails, t, 0) * chaleurCocon(rails, t);

/** Diamètre (m) du passage au Seuil : moins de 1 m noué, 6 à 8 m ouvert. */
export const largeurPassageSeuil = (rails: Rails, t: number): number =>
  vers(GRAINE.passageFerme_m, GRAINE.passageOuvert_m, ouvertureCocon(rails, t));

/** Les 48 sangles du cocon, du Seuil au pôle opposé, à l'instant `t`. */
export function sanglesCocon(rails: Rails, t: number): Sangle[] {
  const chaud = chaleurCocon(rails, t);
  const bord = (largeur: number): number => largeur / 2 / PAROI;
  const [a0, a1] = [
    bord(GRAINE.passageFerme_m),
    bord(vers(GRAINE.passageFerme_m, GRAINE.passageOuvert_m, chaud)),
  ];
  const [p0, p1] = [(Math.PI - a0) / NS, (Math.PI - a1) / NS];
  const out: Sangle[] = [];
  for (let i = 0; i < NS; i++) {
    const k = desserrage(rails, t, i / (NS - 1));
    const th = vers(a0 + (i + 0.5) * p0, a1 + (i + 0.5) * p1, k);
    // Le premier anneau borde le passage : il ne rétrécit que de l'autre côté.
    const fente = GRAINE.fente_m * chaud;
    const bordure = i ? 0 : fente / 4;
    const w = vers((p0 * PAROI) / 2 + 0.02, (p1 * PAROI - fente) / 2 + bordure, k);
    const a = th - (bordure * k) / PAROI;
    const e = vers(GRAINE.epaisseurFermee_m, GRAINE.epaisseurOuverte_m, k * chaud) / 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    out.push({ rho: (PAROI + e) * s, y: (PAROI + e) * c, ux: c, uy: -s, w, e });
  }
  return out;
}

/** Les 12 cordes qui complètent les 60 anneaux : elles croisent les sangles, loin du Seuil. */
export function cordesCocon(rails: Rails, t: number): Corde[] {
  const nb = GRAINE.anneaux - NS;
  const chaud = chaleurCocon(rails, t);
  return Array.from({ length: nb }, (_, i) => {
    const f = (i + 0.5) / nb;
    const incl = ((30 + 45 * ((i * 0.618) % 1)) * Math.PI) / 180;
    const az = i * ANGLE_OR;
    const k = desserrage(rails, t, f) * chaud;
    return {
      n: v3(Math.sin(incl) * Math.cos(az), Math.cos(incl), Math.sin(incl) * Math.sin(az)),
      rayon_m:
        PAROI +
        vers(GRAINE.epaisseurFermee_m, GRAINE.epaisseurOuverte_m, k) -
        0.1 +
        k * GRAINE.lacheCorde_m,
    };
  });
}

/** Distance signée, en coupe, à un anneau plat aux bords arrondis. */
export function sdSangle(rho: number, y: number, s: Sangle): number {
  const dx = rho - s.rho;
  const dy = y - s.y;
  const r = GRAINE.arrondi_m;
  const a = Math.abs(dx * s.ux + dy * s.uy) - s.w + r;
  const b = Math.abs(dx * s.uy - dy * s.ux) - s.e + r;
  if (a > 0 && b > 0) return Math.sqrt(a * a + b * b) - r;
  return Math.max(a, b) - r;
}

/**
 * Pesanteur de la Graine (repère du corps). Dedans, elle tire vers la paroi et s'annule au centre ;
 * dehors, elle attire comme n'importe quel astre. Elle se retourne dans l'épaisseur des sangles.
 */
export function graviteGraine(p: Vec3, mu: number): Vec3 {
  const r = length(p);
  if (r < 1e-6) return v3();
  const dedans = GRAINE.gravite_ms2 * Math.min(1, r / PAROI);
  const k = lisse((r - PAROI - 0.1) / (GRAINE.epaisseurFermee_m - 0.2));
  return scale(p, vers(dedans, -mu / (r * r), k) / r);
}

/**
 * Projette une position monde issue de `Rails` dans le cadre du Métier (20 m de rayon) : même
 * azimut, distances toutes réduites pareil.
 */
export function projeterSurMetier(posMonde: Vec3, rayonMaxSysteme_m = 46000): Vec3 {
  const r = Math.hypot(posMonde.x, posMonde.z);
  const k = GRAINE.metier.rayon_m / Math.max(rayonMaxSysteme_m, r);
  return v3(posMonde.x * k, 0, posMonde.z * k);
}

/** Hauteur du peigne dans le cadre : le tissu avance de 1 cm par seconde (13,2 m par boucle). */
export const hauteurPeigne = (t: number, duree = 1320): number =>
  (t - duree / 2) * GRAINE.metier.avance_ms;
