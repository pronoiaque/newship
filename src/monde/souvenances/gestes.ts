/**
 * Les gestes des Souvenances, écrits par formules : à la même seconde, la même pose. Trois se
 * reconnaissent sans texte (`docs/LORE.md` §3.3) : Ourdisse tend un fil à bout de bras et vise ; Trame
 * en tient deux et n'ose pas les nouer ; Lisse enroule le sien sans fin autour de sa main.
 */
import { type Vec3, add, scale, v3 } from '../../physics/vec3';
import { type Cibles, NB_TENU, lisse, mix, mixV } from './squelette';

export const GESTES_SOUVENANCE = [
  'tendre',
  'hesiter',
  'enrouler',
  'nouer',
  'bercer',
  'mettre_table',
  'assis',
  'attendre',
  'detourner',
  'marcher',
  'couper',
  'partager',
] as const;
export type GesteSouvenance = (typeof GESTES_SOUVENANCE)[number];

export interface Phase {
  /** Secondes depuis le début du geste. */
  t: number;
  /** Part du geste accomplie, de 0 à 1. */
  u: number;
  /** Chemin parcouru en marchant (m, pour une taille de 2,8 m). */
  pas: number;
  /** Buste tourné (rad), pour qui est assis de côté. */
  tourne: number;
  /** Main de l'autre bout du fil partagé, dans le repère de la figure. */
  vers?: Vec3 | undefined;
}

const TAU = 2 * Math.PI;
const PLEIN: readonly number[] = Array.from({ length: NB_TENU }, () => 1);
const RANGS = Array.from({ length: NB_TENU }, (_, i) => i / (NB_TENU - 1));
/** Longueur d'une foulée, deux pas (m). */
const FOULEE = 1.7;

/** Fil lâche d'un point à l'autre, creusé de `creux` mètres. */
const lache = (a: Vec3, b: Vec3, creux: number): Vec3[] =>
  RANGS.map((u) => add(mixV(a, b, u), v3(0, -creux * 4 * u * (1 - u))));

/** Bout libre qui pend d'une main : `u` de 0 (la main) à 1 (le bout). */
const pend = (main: Vec3, l: number, u: number, t: number): Vec3 =>
  add(main, v3(0.025 * u * Math.sin(1.3 * t + 3 * u), -l * u, 0.05 * u * Math.sin(3 * u)));

/** Debout, les bras le long du corps ; le poids passe lentement d'un pied à l'autre. */
function debout(t: number): Cibles {
  const b = Math.sin(t * 0.7);
  const souffle = 0.006 * Math.sin(t * 1.5);
  const mains: [Vec3, Vec3] = [v3(-0.27, 1.02 + souffle, 0.1), v3(0.27, 1.02 + souffle, 0.1)];
  return {
    bassin: v3(0.025 * b, 1.42 + souffle, 0),
    torse: { lacet: 0, tangage: 0.04, roulis: -0.02 * b },
    tete: { lacet: 0, tangage: 0.05, roulis: 0 },
    mains,
    pieds: [v3(-0.12, 0.08, 0.05), v3(0.12, 0.08, -0.04)],
    tenu: lache(mains[0], mains[1], 0.22),
    plein: [...PLEIN],
  };
}

const FAIRE: Record<GesteSouvenance, (c: Cibles, f: Phase) => void> = {
  /** Un fil à plomb à bout de bras : la main haute cherche l'aplomb, l'œil le suit. */
  tendre(c, { t }) {
    const cherche = 0.05 * Math.sin(t * 0.9) + 0.025 * Math.sin(t * 2.3);
    const haut = v3(0.02 + cherche, 2.5, 0.92);
    const bas = v3(0.02 - 0.6 * cherche, 1.12, 0.78);
    c.torse = { lacet: 0.12, tangage: 0.05, roulis: 0.06 };
    c.tete = { lacet: -0.1, tangage: 0.02, roulis: 0.26 };
    c.pieds = [v3(-0.13, 0.08, 0.24), v3(0.13, 0.08, -0.22)];
    c.mains = [haut, bas];
    c.tenu = lache(haut, bas, 0);
  },

  /** Deux bouts qui s'approchent, se frôlent, et s'écartent. */
  hesiter(c, { t }) {
    const cycle = (t % 7) / 7;
    const pres = lisse(cycle / 0.4) * (1 - lisse((cycle - 0.62) / 0.2));
    const doute = 0.012 * pres * Math.sin(t * 9);
    const e = mix(0.36, 0.055, pres);
    const y = mix(1.62, 1.8, pres);
    c.mains = [v3(-e, y + doute, 0.42), v3(e, y - doute, 0.42)];
    c.torse = { lacet: 0, tangage: 0.08 + 0.06 * pres, roulis: 0 };
    c.tete = { lacet: 0.18 * (1 - pres), tangage: 0.42, roulis: -0.08 };
    // Chaque main garde son bout ; rien ne les joint.
    c.tenu = RANGS.map((u) =>
      u < 0.5 ? pend(c.mains[0], 0.62, 2 * u, t) : pend(c.mains[1], 0.5, 2 - 2 * u, t + 2),
    );
    c.plein = RANGS.map((u) => (Math.abs(u - 0.5) < 0.05 ? 0 : 1));
  },

  /** La main droite tourne autour de la gauche ; les spires s'y serrent. */
  enrouler(c, { t }) {
    const a = (t / 1.5) * TAU;
    const g = v3(-0.06, 1.72, 0.46);
    c.mains = [g, add(g, v3(0.1, 0.17 * Math.cos(a), 0.17 * Math.sin(a)))];
    c.torse.tangage = 0.07;
    c.tete = { lacet: -0.06, tangage: 0.38, roulis: 0.1 };
    c.tenu = RANGS.map((u) => {
      const b = a - (1 - u) * 4 * TAU;
      const r = u < 0.85 ? 0.075 + 0.012 * Math.sin(40 * u) : mix(0.075, 0.17, (u - 0.85) / 0.15);
      return add(g, v3(mix(-0.05, 0.1, u), r * Math.cos(b), r * Math.sin(b)));
    });
    c.tenu[0] = g;
  },

  /** Une boucle, passer dedans, serrer. */
  nouer(c, { t }) {
    const k = (t % 4) / 4;
    const serre = lisse((k - 0.55) / 0.25) * (1 - lisse((k - 0.88) / 0.12));
    const a = k * TAU;
    const e = 0.07 + 0.16 * serre;
    c.mains = [
      v3(-e, 1.7 + 0.03 * Math.sin(a), 0.42),
      v3(e, 1.7 + 0.07 * Math.sin(2 * a) * (1 - serre), 0.42 + 0.06 * Math.cos(a) * (1 - serre)),
    ];
    c.torse.tangage = 0.1;
    c.tete = { lacet: 0, tangage: 0.45, roulis: 0.05 };
    const r = mix(0.09, 0.02, serre);
    c.tenu = RANGS.map((u) => {
      const b = u * TAU * 1.5;
      const m = Math.sin(Math.PI * u);
      return add(mixV(c.mains[0], c.mains[1], u), v3(0, r * m * Math.sin(b), r * m * Math.cos(b)));
    });
  },

  /** Un paquet de fil contre la poitrine, et tout le corps qui balance. */
  bercer(c, { t }) {
    const b = Math.sin((t / 3.4) * TAU);
    const o = v3(0.05 * b, 0, 0);
    c.bassin = add(c.bassin, scale(o, 0.6));
    c.torse = { lacet: 0.1 * b, tangage: 0.04, roulis: 0.05 * b };
    c.tete = { lacet: -0.35, tangage: 0.45, roulis: -0.12 };
    const nid = add(v3(-0.02, 1.68, 0.3), o);
    c.mains = [add(nid, v3(-0.2, -0.02, 0.1)), add(nid, v3(0.18, -0.14, 0.12))];
    // L'enfant n'est qu'un nœud plus serré : quelques tours, couchés.
    c.tenu = RANGS.map((u) => {
      const s = Math.sin(Math.PI * u);
      const a = u * TAU * 5;
      return add(nid, v3(mix(-0.2, 0.18, u), 0.09 * s * Math.cos(a) - 0.05 * u, 0.09 * s * Math.sin(a) + 0.05)); // prettier-ignore
    });
    c.tenu[0] = c.mains[0];
    c.tenu[NB_TENU - 1] = c.mains[1];
  },

  /** Un couvert après l'autre, de la hanche à la table. */
  mettre_table(c, { t }) {
    const rang = Math.floor(t / 3);
    const k = (t % 3) / 3;
    const tend = lisse(k / 0.35) * (1 - lisse((k - 0.6) / 0.3));
    const cote = [0.2, -0.05, 0.32, 0.05][rang % 4]!;
    c.torse = { lacet: 0.15 * tend, tangage: 0.1 + 0.2 * tend, roulis: 0 };
    c.tete = { lacet: 0.1, tangage: 0.4, roulis: 0 };
    c.mains = [v3(-0.16, 1.55, 0.3), mixV(v3(0.12, 1.6, 0.34), v3(cote, 1.46, 0.86), tend)];
    // La pile au creux du bras gauche, un bol au bout de la main droite.
    c.tenu = RANGS.map((u) => {
      const a = u * TAU * 5;
      if (u < 0.55) return add(c.mains[0], v3(0.08 * Math.cos(a), 0.2 * u, 0.08 * Math.sin(a)));
      if (u < 0.68) return mixV(c.mains[0], c.mains[1], (u - 0.55) / 0.13);
      return add(c.mains[1], v3(0.07 * Math.cos(a), 0, 0.07 * Math.sin(a)));
    });
    c.plein = RANGS.map((u) => (u > 0.55 && u < 0.68 ? 0 : 1));
  },

  /** Assis sur un siège haut, un demi-mètre derrière les pieds. */
  assis(c, { t, tourne }) {
    c.bassin = v3(0.01 * Math.sin(t * 0.6), 1.13, -0.5);
    c.pieds = [v3(-0.11, 0.08, 0.06), v3(0.11, 0.08, 0)];
    c.torse = { lacet: tourne, tangage: 0.1 + 0.02 * Math.sin(t * 0.8), roulis: 0 };
    c.tete = { lacet: 0.3 * tourne + 0.12 * Math.sin(t * 0.5), tangage: 0.18, roulis: 0 };
    const [s, k] = [Math.sin(tourne), Math.cos(tourne)];
    const autour = (x: number, y: number, z: number): Vec3 =>
      v3(x * k + z * s, y, -0.5 - x * s + z * k);
    const geste = 0.05 * Math.sin(t * 1.1);
    c.mains = [autour(-0.14, 1.42, 0.36), autour(0.16, 1.44 + geste, 0.4)];
    c.tenu = lache(c.mains[0], c.mains[1], 0.05);
  },

  /** Debout, un bras tenu dans l'autre main. */
  attendre(c, { t }) {
    c.mains = [v3(0.13, 1.42, 0.26), v3(-0.02, 1.3, 0.3)];
    c.torse.tangage = 0.02;
    // Un coup d'œil plus haut, de loin en loin.
    const leve = lisse(((t % 11) - 6) / 2) * (1 - lisse(((t % 11) - 9) / 2));
    c.tete = { lacet: 0.08 * Math.sin(t * 0.3), tangage: 0.12 - 0.3 * leve, roulis: 0.03 };
    c.tenu = lache(c.mains[0], c.mains[1], 0.3);
  },

  /** Le buste s'en va d'un côté, une main vient devant le front. */
  detourner(c, { t }) {
    const k = lisse(t / 1.6);
    c.torse = { lacet: 0.9 * k, tangage: 0.12 * k, roulis: 0.04 };
    c.tete = { lacet: 0.5 * k, tangage: 0.5 * k, roulis: 0.1 * k };
    c.mains = [mixV(c.mains[0], v3(0.24, 2.18, 0.34), k), mixV(c.mains[1], v3(0.3, 1.45, -0.02), k)];
    c.tenu = lache(c.mains[0], c.mains[1], 0.16);
  }, // prettier-ignore

  /** Un long pas lent, les bras à peine balancés. */
  marcher(c, { pas, t }) {
    const pied = (dephase: number, x: number): Vec3 => {
      const f = (((pas / FOULEE + dephase) % 1) + 1) % 1;
      const a = FOULEE / 4;
      // Au sol les trois cinquièmes du temps ; le pied revient en l'air.
      if (f < 0.6) return v3(x, 0.08, mix(a, -a, f / 0.6) * 1.2);
      const k = (f - 0.6) / 0.4;
      return v3(x, 0.08 + 0.13 * Math.sin(Math.PI * k), mix(-a, a, lisse(k)) * 1.2);
    };
    const a = (pas / FOULEE) * TAU;
    c.pieds = [pied(0, -0.09), pied(0.5, 0.09)];
    c.bassin = v3(0, 1.36 + 0.02 * Math.cos(2 * a), 0);
    c.torse = { lacet: 0.08 * Math.cos(a), tangage: 0.09, roulis: 0 };
    c.tete = { lacet: -0.05, tangage: 0.12, roulis: 0 };
    const bras = 0.16 * Math.cos(a);
    c.mains = [v3(-0.24, 1.06, 0.08 - bras), v3(0.24, 1.06, 0.08 + bras)];
    c.tenu = lache(c.mains[0], c.mains[1], 0.2 + 0.02 * Math.sin(t));
  },

  /** Le fil tendu, coupé d'un coup ; puis le bout gardé dans la main, contre soi. */
  couper(c, { t, u }) {
    const coupe = lisse((u - 0.42) / 0.03);
    const garde = lisse((u - 0.55) / 0.2);
    const tremble = 0.008 * Math.sin(t * 8) * (1 - coupe) * lisse(u / 0.4);
    const g0 = v3(-0.3, 1.78 + tremble, 0.46);
    const d0 = v3(0.28, 1.76, 0.46);
    c.mains = [
      mixV(g0, v3(-0.03, 1.86, 0.2), garde),
      mixV(mixV(d0, v3(0.36, 1.6, 0.42), coupe), v3(0.26, 1.08, 0.12), garde),
    ];
    c.torse.tangage = mix(0.06, 0.14, garde);
    c.tete = { lacet: mix(0.05, -0.1, garde), tangage: mix(0.32, 0.62, garde), roulis: 0.08 * garde };
    const tombe = lisse((u - 0.43) / 0.1);
    const droit = lache(c.mains[0], c.mains[1], 0);
    c.tenu = RANGS.map((x, i) => {
      const bout = x < 0.5 ? pend(c.mains[0], 0.4, 2 * x, t) : pend(c.mains[1], 0.35, 2 - 2 * x, t);
      return mixV(droit[i]!, bout, tombe);
    });
    c.plein = RANGS.map((x) => (Math.abs(x - 0.5) < 0.05 ? 1 - coupe : 1));
  }, // prettier-ignore

  /** Le même fil dans les mains de deux enfants : l'autre bout est chez l'autre. */
  partager(c, { t, vers }) {
    const b = 0.05 * Math.sin(t * 1.9);
    c.mains = [v3(-0.12, 1.75 + b, 0.55), v3(0.12, 1.7 - b, 0.55)];
    c.torse.tangage = -0.04 + 0.05 * Math.sin(t * 1.9);
    c.tete = { lacet: 0, tangage: 0.05, roulis: 0.12 * Math.sin(t * 0.9) };
    const bout = vers ?? v3(0, 1.7, 1.5);
    c.tenu = RANGS.map((u) =>
      u < 0.5 ? mixV(c.mains[0], bout, 2 * u) : mixV(bout, c.mains[1], 2 * u - 1),
    );
  },
};

/** Ce que veut un geste à cette seconde. */
export function cibles(geste: GesteSouvenance, f: Phase): Cibles {
  const c = debout(f.t);
  FAIRE[geste](c, f);
  return c;
}
