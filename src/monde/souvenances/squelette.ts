/**
 * Le corps d'une Souvenance (EVO-17f, `docs/LORE.md` §3.3) : une vingtaine de points, posés d'après
 * ce que veut le geste (bassin, mains, pieds, tête). Coudes et genoux s'en déduisent, si bien que les
 * membres gardent leur longueur. Sans moteur, sans état.
 *
 * Repère d'une figure : mètres pour une taille de 2,8 m, x à droite, y en haut, z devant, l'origine au
 * sol entre les pieds. Les angles sont en radians ; un lacet positif tourne vers la droite.
 */
import { type Quat, qAxeAngle, qMul, qRot } from '../../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';

/** Longueurs du corps (m). */
export const CORPS = {
  taille: 2.8,
  cheville: 0.08,
  tibia: 0.7,
  cuisse: 0.7,
  hanche: 0.1,
  tronc: 0.72,
  cou: 0.12,
  epaule: 0.19,
  bras: 0.62,
  avantBras: 0.6,
  tete: { x: 0.095, y: 0.15, z: 0.115 },
} as const;

export interface Angles {
  lacet: number;
  /** Vers l'avant. */
  tangage: number;
  /** Vers la droite. */
  roulis: number;
}

/** Points du fil tenu entre les deux mains. */
export const NB_TENU = 32;

/** Ce que veut un geste. Gauche d'abord, dans les paires. */
export interface Cibles {
  bassin: Vec3;
  torse: Angles;
  tete: Angles;
  mains: [Vec3, Vec3];
  pieds: [Vec3, Vec3];
  /** Du poing gauche au poing droit. */
  tenu: Vec3[];
  /** Largeur du fil tenu à chaque point, de 0 (coupé) à 1. */
  plein: number[];
}

export interface Squelette {
  bassin: Vec3;
  hanches: [Vec3, Vec3];
  genoux: [Vec3, Vec3];
  pieds: [Vec3, Vec3];
  /** Milieu des épaules. */
  nuque: Vec3;
  epaules: [Vec3, Vec3];
  coudes: [Vec3, Vec3];
  mains: [Vec3, Vec3];
  tete: Vec3;
  /** Orientation du torse et de la tête. */
  qTorse: Quat;
  qTete: Quat;
  /** Travers de chaque membre : les spires tournent autour de lui. */
  travers: { bras: [Vec3, Vec3]; jambes: [Vec3, Vec3] };
}

const X = v3(1);
const Y = v3(0, 1);
const Z = v3(0, 0, 1);

export const orienter = (a: Angles): Quat =>
  qMul(qAxeAngle(Y, a.lacet), qMul(qAxeAngle(X, a.tangage), qAxeAngle(Z, -a.roulis)));

export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export const mixV = (a: Vec3, b: Vec3, k: number): Vec3 => add(a, scale(sub(b, a), k));
export const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Articulation du milieu, pliée du côté de `pli` ; rend aussi le bout, ramené à portée. */
function plier(a: Vec3, but: Vec3, l1: number, l2: number, pli: Vec3): { milieu: Vec3; bout: Vec3; travers: Vec3 } {
  const v = sub(but, a);
  const d = Math.max(1e-4, length(v));
  const u = scale(v, 1 / d);
  const L = Math.min(d, (l1 + l2) * 0.999);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const cote = normalize(sub(pli, scale(u, dot(pli, u))));
  return {
    milieu: add(a, add(scale(u, x), scale(cote, h))),
    bout: add(a, scale(u, L)),
    travers: normalize(cross(u, cote)),
  };
} // prettier-ignore

/** Du geste voulu au corps entier. */
export function poser(c: Cibles): Squelette {
  const qTorse = orienter(c.torse);
  const qBassin = qAxeAngle(Y, c.torse.lacet * 0.4);
  // La tête suit le buste, sauf son inclinaison : elle garde l'horizon.
  const qTete = qMul(qAxeAngle(Y, c.torse.lacet), orienter(c.tete));
  const nuque = add(c.bassin, qRot(qTorse, v3(0, CORPS.tronc)));
  const cou = add(nuque, qRot(qTorse, v3(0, CORPS.cou)));
  const tete = add(cou, qRot(qTete, v3(0, 0.18, 0.02)));
  const paire = <T>(f: (cote: -1 | 1, i: 0 | 1) => T): [T, T] => [f(-1, 0), f(1, 1)];
  const hanches = paire((s) => add(c.bassin, qRot(qBassin, v3(s * CORPS.hanche))));
  const epaules = paire((s) => add(nuque, qRot(qTorse, v3(s * CORPS.epaule))));
  const jambes = paire((s, i) =>
    plier(hanches[i], c.pieds[i], CORPS.cuisse, CORPS.tibia, qRot(qBassin, v3(s * 0.12, 0.35, 1))),
  );
  // Les coudes tombent, un peu en dehors.
  const bras = paire((s, i) =>
    plier(
      epaules[i],
      c.mains[i],
      CORPS.bras,
      CORPS.avantBras,
      qRot(qTorse, v3(s * 0.55, -1, -0.3)),
    ),
  );
  return {
    bassin: c.bassin,
    hanches,
    genoux: [jambes[0].milieu, jambes[1].milieu],
    pieds: [jambes[0].bout, jambes[1].bout],
    nuque,
    epaules,
    coudes: [bras[0].milieu, bras[1].milieu],
    mains: [bras[0].bout, bras[1].bout],
    tete,
    qTorse,
    qTete,
    travers: {
      bras: [bras[0].travers, bras[1].travers],
      jambes: [jambes[0].travers, jambes[1].travers],
    },
  };
}

const mixA = (a: Angles, b: Angles, k: number): Angles => ({
  lacet: mix(a.lacet, b.lacet, k),
  tangage: mix(a.tangage, b.tangage, k),
  roulis: mix(a.roulis, b.roulis, k),
});

/** D'un geste à l'autre, sans à-coup. */
export function melanger(a: Cibles, b: Cibles, k: number): Cibles {
  if (k <= 0) return a;
  if (k >= 1) return b;
  return {
    bassin: mixV(a.bassin, b.bassin, k),
    torse: mixA(a.torse, b.torse, k),
    tete: mixA(a.tete, b.tete, k),
    mains: [mixV(a.mains[0], b.mains[0], k), mixV(a.mains[1], b.mains[1], k)],
    pieds: [mixV(a.pieds[0], b.pieds[0], k), mixV(a.pieds[1], b.pieds[1], k)],
    tenu: a.tenu.map((p, i) => mixV(p, b.tenu[i]!, k)),
    plein: a.plein.map((p, i) => mix(p, b.plein[i]!, k)),
  };
}
