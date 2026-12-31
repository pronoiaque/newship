/**
 * Le fil d'une Souvenance : un seul trait, qui sort du mur, tourne autour du corps, passe par ce que
 * les mains tiennent, dessine la couronne et finit défait, au sol. Aucune matière pleine : on voit au
 * travers. Fonction pure du squelette, du tissage et de l'heure.
 */
import { qRot } from '../../physics/quat';
import { type Vec3, add, cross, normalize, scale, sub, v3 } from '../../physics/vec3';
import { CORPS, type Cibles, NB_TENU, type Squelette, lisse, mix, mixV, poser } from './squelette';

const TAU = 2 * Math.PI;
const FILAMENTS = 13;
const PAR_FILAMENT = 10;
/** Points de chaque partie, dans l'ordre où le fil les parcourt. */
const PARTIES = {
  attache: 36,
  torse: 170,
  brasG: 80,
  tenu: NB_TENU,
  brasD: 80,
  tete: 84,
  couronne: FILAMENTS * PAR_FILAMENT,
  dos: 14,
  jambeG: 120,
  jambeD: 76,
  traine: 34,
} as const;
export const NB_POINTS = Object.values(PARTIES).reduce((a, b) => a + b, 0);

/** Part du fil qui se met en place en même temps, au tissage. */
const FRONT = 0.18;

export interface FilTrace {
  /** Position dans le repère de la figure (m), trois nombres par point. */
  p: Float32Array;
  /** Largeur, de 0 (absent) à 1. */
  k: Float32Array;
  /** Teinte, de 0 (ivoire) à 1 (cyan pâle). */
  c: Float32Array;
}

export const filVide = (): FilTrace => ({
  p: new Float32Array(3 * NB_POINTS),
  k: new Float32Array(NB_POINTS),
  c: new Float32Array(NB_POINTS),
});

/** Bruit lisse et fixe le long du fil, de 0 à 1. */
const flou = (i: number, graine: number): number =>
  0.5 + 0.25 * Math.sin(i * 0.081 + graine) + 0.25 * Math.sin(i * 0.037 + 2.1 * graine + 1);

export interface EtatFil {
  /** Part tissée, de 0 à 1. */
  tisse: number;
  /** Part défaite, de 0 à 1. */
  defait: number;
  /** Heure (s) : la lueur qui court le long du fil. */
  t: number;
  /** Une silhouette n'est pas défaite aux mêmes endroits qu'une autre. */
  graine: number;
  /** D'où sort le fil, dans le repère de la figure. */
  ancre: Vec3;
  /** Taille de la figure (m). */
  taille: number;
}

/** Trace le fil dans `out`. */
export function tracer(c: Cibles, e: EtatFil, out: FilTrace): FilTrace {
  const s = poser(c);
  const ech = e.taille / CORPS.taille;
  let i = 0;
  const mettre = (q: Vec3, plein = 1): void => {
    // Dans l'ordre pour naître, au hasard pour s'effilocher.
    const ne = lisse((e.tisse * (1 + FRONT) - i / NB_POINTS) / FRONT);
    const tient = 1 - lisse((e.defait * 1.35 - 0.8 * flou(i, e.graine + 5) - 0.02) / 0.3);
    const f = ne * tient;
    // Les brins lâchés flottent à peine : ils ne vont pas dans les murs.
    const g = 0.09 * (1 - f) * Math.min(1, i / PARTIES.attache);
    out.p[3 * i] = (q.x + g * Math.sin(i * 0.21 + e.graine)) * ech;
    out.p[3 * i + 1] = (q.y + g * Math.abs(Math.sin(i * 0.13))) * ech;
    out.p[3 * i + 2] = (q.z + g * Math.cos(i * 0.17 + e.graine)) * ech;
    out.k[i] = f < 0.02 ? 0 : f * plein;
    const lueur = 0.5 + 0.5 * Math.sin(i * 0.045 - e.t * 0.9);
    out.c[i] = lisse(0.15 + 0.85 * flou(i, e.graine) * lueur + 0.2 * (1 - f));
    i++;
  };
  /** Spires autour d'un membre à deux os. */
  const membre = (n: number, pts: readonly [Vec3, Vec3, Vec3], travers: Vec3, r: (u: number) => number, tours: number, sens: 1 | -1, phase = 0): void => {
    const os = [0, 1].map((k) => {
      const [a, b] = [pts[k]!, pts[k + 1]!];
      return { a, b, w: cross(normalize(sub(b, a)), travers) };
    });
    for (let j = 0; j < n; j++) {
      const v = j / (n - 1);
      const u = sens > 0 ? v : 1 - v;
      const { a, b, w } = os[u < 0.5 ? 0 : 1]!;
      const o = mixV(a, b, u < 0.5 ? 2 * u : 2 * u - 1);
      const lx = 1 + 0.55 * Math.max(0, 2 * flou(i, e.graine) - 1);
      const an = u * tours * TAU * sens + phase;
      const R = r(u) * lx;
      mettre(add(o, add(scale(travers, R * Math.cos(an)), scale(w, R * Math.sin(an)))));
    }
  }; // prettier-ignore

  corpsDuFil(c, s, e, ech, mettre, membre);
  return out;
}

type Mettre = (q: Vec3, plein?: number) => void;
type Membre = (n: number, pts: readonly [Vec3, Vec3, Vec3], travers: Vec3, r: (u: number) => number, tours: number, sens: 1 | -1, phase?: number) => void; // prettier-ignore

const RAYON_BRAS = (u: number): number => mix(0.05, 0.022, u);
const RAYON_JAMBE = (u: number): number => mix(0.075, 0.03, u);

function corpsDuFil(c: Cibles, s: Squelette, e: EtatFil, ech: number, mettre: Mettre, membre: Membre): void {
  // --- Du mur au creux des reins : un fil un peu lâche ---
  const reins = add(s.bassin, qRot(s.qTorse, v3(0, 0.02, -0.1)));
  const ancre = scale(e.ancre, 1 / ech);
  const creux = 0.045 * Math.hypot(ancre.x - reins.x, ancre.z - reins.z);
  for (let j = 0; j < PARTIES.attache; j++) {
    const u = j / PARTIES.attache;
    mettre(add(mixV(ancre, reins, u), v3(0, -creux * 4 * u * (1 - u))));
  }
  // --- Le torse : fin à la taille, ouvert aux épaules, lâche par endroits ---
  for (let j = 0; j < PARTIES.torse; j++) {
    const u = j / (PARTIES.torse - 1);
    const a = -Math.PI / 2 + u * TAU * 9;
    const taille = Math.sin(Math.PI * Math.min(1, u * 1.25));
    const rx = mix(0.12, CORPS.epaule + 0.01, lisse(u * 1.1)) - 0.045 * taille;
    const rz = mix(0.085, 0.095, u) - 0.015 * taille;
    const ferme = 1 - 0.55 * lisse((u - 0.93) / 0.07);
    const lx = ferme * (1 + 0.35 * Math.max(0, 2 * flou(j * 2.3, e.graine) - 1));
    mettre(add(s.bassin, qRot(s.qTorse, v3(rx * lx * Math.cos(a), u * CORPS.tronc, rz * lx * Math.sin(a))))); // prettier-ignore
  }
  // --- Un bras, ce que les mains tiennent, l'autre bras ---
  membre(PARTIES.brasG, [s.epaules[0], s.coudes[0], s.mains[0]], s.travers.bras[0], RAYON_BRAS, 8, 1); // prettier-ignore
  const [ecG, ecD] = [sub(s.mains[0], c.mains[0]), sub(s.mains[1], c.mains[1])];
  c.tenu.forEach((q, j) => mettre(add(q, mixV(ecG, ecD, j / (NB_TENU - 1))), c.plein[j]!));
  membre(PARTIES.brasD, [s.epaules[1], s.coudes[1], s.mains[1]], s.travers.bras[1], RAYON_BRAS, 8, -1); // prettier-ignore
  // --- La tête : un ovale de spires, sans visage ---
  const { x, y, z } = CORPS.tete;
  for (let j = 0; j < PARTIES.tete; j++) {
    const u = j / (PARTIES.tete - 1);
    const h = -Math.cos(Math.PI * mix(0.04, 0.97, u));
    const r = Math.sqrt(1 - h * h);
    const a = u * TAU * 6;
    mettre(add(s.tete, qRot(s.qTete, v3(x * r * Math.cos(a), y * h, z * r * Math.sin(a)))));
  }
  // --- La couronne : le fil s'en va et revient, filament après filament ---
  for (let f = 0; f < FILAMENTS; f++) {
    const a = mix(-1.95, 1.95, f / (FILAMENTS - 1));
    const l = 0.2 + 0.24 * Math.abs(Math.sin(f * 2.39 + e.graine)) - 0.04 * Math.abs(a);
    for (let j = 0; j < PAR_FILAMENT; j++) {
      const u = 1 - Math.abs((2 * j) / (PAR_FILAMENT - 1) - 1);
      // Des cheveux de fil : plus fins que le reste, et de plus en plus.
      const b = a * (1 + 0.22 * u * u) + (j < PAR_FILAMENT / 2 ? -0.03 : 0.03) * (1 - 0.6 * u);
      const onde = 0.02 * u * Math.sin(e.t * 0.8 + f * 0.9);
      const [r, h] = [x + l * u, y + l * u];
      // Rejetée en arrière : elle dit vers où la tête regarde.
      mettre(add(s.tete, qRot(s.qTete, v3(r * Math.sin(b) + onde, h * Math.cos(b), -0.03 - 0.34 * u * u))), 0.75 - 0.4 * u); // prettier-ignore
    }
  }
  // --- Le dos, puis les jambes : l'une descend et remonte, l'autre descend ---
  for (let j = 0; j < PARTIES.dos; j++) {
    const u = 1 - j / (PARTIES.dos - 1);
    mettre(add(s.bassin, qRot(s.qTorse, v3(0, u * (CORPS.tronc + 0.08), -0.075 - 0.02 * Math.sin(Math.PI * u))))); // prettier-ignore
  }
  const g: [Vec3, Vec3, Vec3] = [s.hanches[0], s.genoux[0], s.pieds[0]];
  const n = PARTIES.jambeG / 2;
  membre(n, g, s.travers.jambes[0], RAYON_JAMBE, 5, 1);
  membre(n, g, s.travers.jambes[0], RAYON_JAMBE, 5, -1, Math.PI);
  membre(PARTIES.jambeD, [s.hanches[1], s.genoux[1], s.pieds[1]], s.travers.jambes[1], RAYON_JAMBE, 7, 1); // prettier-ignore
  // --- Le bout défait, en boucles au sol ---
  const pied = s.pieds[1];
  for (let j = 0; j < PARTIES.traine; j++) {
    const u = j / (PARTIES.traine - 1);
    const a = u * TAU * 1.6 + e.graine;
    const r = 0.05 + 0.13 * u;
    const y = mix(pied.y, 0.035, lisse(u * 6));
    mettre(add(v3(pied.x, y, pied.z), scale(v3(0.35 * u + r * Math.cos(a) - r * Math.cos(e.graine), 0, -0.3 * u + r * Math.sin(a) - r * Math.sin(e.graine)), lisse(u * 3)))); // prettier-ignore
  }
} // prettier-ignore
