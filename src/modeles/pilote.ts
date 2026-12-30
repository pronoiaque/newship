import { type Quat, qAxeAngle, qConj, qMul, qRegard, qRot } from '../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import { ECRU, LAINE, contour, plan } from './main';
import { MANCHES, NASSE, type PoseManche } from './nasse';
import { type Rgb, Sculpture, cone, ellipse, fondre, lisse, rgb } from './personnage';

/**
 * Le pilote vu par ses propres yeux : un Vannier assis, manches en main. Géométrie et cinématique
 * sans Babylon. Le bras droit est modelé, le gauche est son miroir.
 */
export const PILOTE = {
  epaule: v3(0.19, -0.2, 0.98),
  bras: 0.25,
  avantBras: 0.25,
  /** Le buste accompagne le geste, au plus (m). */
  penche: 0.09,
} as const;

/** Poignet dans le repère de la main (origine : axe de la poignée ; y le long du manche). */
const POIGNET = v3(0.036, -0.014, -0.088);
/** Le coude pend vers le bas et l'extérieur. */
const POLE = v3(0.42, -0.9, -0.15);
const miroir = (p: Vec3, c: number): Vec3 => v3(p.x * c, p.y, p.z);

export interface Segment {
  p: Vec3;
  q: Quat;
}

export interface PoseBras {
  bras: Segment;
  avantBras: Segment;
  main: Segment;
}

/** Orientation d'un manche : tangage puis roulis, lacet autour de la tige (appliqué en premier). */
export const orientationManche = (m: PoseManche): Quat =>
  qMul(qMul(qAxeAngle(v3(1, 0, 0), m.x), qAxeAngle(v3(0, 0, 1), m.z)), qAxeAngle(v3(0, 1, 0), m.y));

/** Milieu de la poignée, repère du vaisseau. */
export const prise = (m: PoseManche): Vec3 =>
  add(m.p, qRot(orientationManche(m), v3(0, MANCHES.prise, 0)));

/** Manches fictifs que tiennent les mains : k = 0, les vrais ; k = 1, posées sur les genoux. */
export function lacherManches(
  m: readonly [PoseManche, PoseManche],
  k: number,
): [PoseManche, PoseManche] {
  const f = (a: PoseManche): PoseManche => ({
    p: add(a.p, scale(v3(0, -0.2, -0.2), k)),
    x: a.x * (1 - k) + 0.5 * k,
    y: a.y * (1 - k),
    z: a.z * (1 - k),
  });
  return k < 1e-3 ? [m[0], m[1]] : [f(m[0]), f(m[1])];
}

/** Cinématique inverse à deux os. `c` = −1 (gauche) ou 1 (droite). */
export function poserBras(c: 1 | -1, m: PoseManche): PoseBras {
  const { bras: L1, avantBras: L2 } = PILOTE;
  const q = orientationManche(m);
  const poignet = add(prise(m), qRot(q, miroir(POIGNET, c)));
  let s = miroir(PILOTE.epaule, c);
  // Trop loin : l'épaule avance avec le buste.
  const portee = L1 + L2 - 0.004;
  const ecart = sub(poignet, s);
  const trop = Math.min(PILOTE.penche, length(ecart) - portee);
  if (trop > 0) s = add(s, scale(normalize(ecart), trop));
  const d = sub(poignet, s);
  const D = Math.min(portee, length(d));
  const u = normalize(d);
  const a = (D * D + L1 * L1 - L2 * L2) / (2 * D);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pole = miroir(POLE, c);
  const w = normalize(sub(pole, scale(u, dot(pole, u))));
  const coude = add(s, add(scale(u, a), scale(w, h)));
  const dir1 = normalize(sub(coude, s));
  const dir2 = normalize(sub(poignet, coude));
  const ref = cross(dir2, v3(c, 0, 0));
  // La main se déduit de la chaîne d'os (et non du manche) : si le bras est trop court, elle lâche.
  const fin = add(coude, scale(dir2, L2));
  return {
    bras: { p: s, q: qRegard(dir1, ref) },
    avantBras: { p: coude, q: qRegard(dir2, ref) },
    main: { p: sub(fin, qRot(q, miroir(POIGNET, c))), q },
  };
}

/** Os du maillage : corps assis, puis bras, avant-bras, main (droite, gauche). */
export const OS_PILOTE = ['corps', 'brasD', 'avantD', 'mainD', 'brasG', 'avantG', 'mainG'] as const;

export interface MaillagePilote {
  positions: number[];
  normales: number[];
  couleurs: number[];
  indices: number[];
  os: number[];
}

const PEAU = rgb('#b98a5c');
const PAUME = rgb('#d0a578');
/** Mitaine : la même qu'à pied (tissu crème teinté d'écru), son osier et son fil rouge. */
const MITAINE = rgb('#e2d3b0').map((c, i) => c * ECRU[i]!) as Rgb;
const OSIER = rgb('#6b4526');
const FIL = rgb('#a2402f');
/** Tunique bleue à ourlet d'osier, comme à pied (`tissu_bleu`, `osier_fonce`). */
const TUNIQUE = rgb('#3f6076');
const LISERE = OSIER;
const PANTALON = rgb('#4a4033');
const BOTTE = rgb('#38281c');
const mel = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

export function sculpterPilote(maille = 0.008): MaillagePilote {
  const out: MaillagePilote = { positions: [], normales: [], couleurs: [], indices: [], os: [] };
  /** Verse une sculpture ; repère glTF → Babylon : les faces se retournent, sauf en miroir. */
  const verser = (s: Sculpture, os: number, mir: boolean): void => {
    const base = out.positions.length / 3;
    for (let i = 0; i < s.pos.length; i += 3) {
      const k = mir ? -1 : 1;
      out.positions.push(s.pos[i]! * k, s.pos[i + 1]!, s.pos[i + 2]!);
      out.normales.push(s.nor[i]! * k, s.nor[i + 1]!, s.nor[i + 2]!);
      out.couleurs.push(s.col[i]!, s.col[i + 1]!, s.col[i + 2]!, 1);
      out.os.push(os);
    }
    for (let i = 0; i < s.ind.length; i += 3) {
      const [a, b, c] = [s.ind[i]!, s.ind[i + 1]!, s.ind[i + 2]!];
      if (mir) out.indices.push(base + a, base + b, base + c);
      else out.indices.push(base + a, base + c, base + b);
    }
  };

  // --- Main droite, refermée sur la poignée : paume, deux doigts, pouce ---
  const autour = (deg: number, y: number, r = 0.037): Vec3 => {
    const a = (deg * Math.PI) / 180;
    return v3(r * Math.cos(a), y, r * Math.sin(a));
  };
  const doigt = (y: number, dy: number) =>
    fondre(
      0.008,
      cone(autour(15, y, 0.04), autour(68, y + dy * 0.3), 0.0145, 0.0135),
      cone(autour(68, y + dy * 0.3), autour(122, y + dy * 0.7), 0.0135, 0.0125),
      cone(autour(122, y + dy * 0.7), autour(172, y + dy, 0.036), 0.0125, 0.0112),
    );
  const paume = fondre(
    0.014,
    ellipse(v3(0.041, 0, -0.018), v3(0.02, 0.04, 0.04)),
    cone(POIGNET, v3(0.04, -0.003, -0.03), 0.0215, 0.024),
  );
  const doigts = [doigt(0.021, 0.004), doigt(-0.017, -0.004)] as const;
  const pouce = fondre(
    0.006,
    cone(autour(-48, 0.012, 0.044), autour(-108, 0.032, 0.038), 0.0155, 0.013),
    cone(autour(-108, 0.032, 0.038), autour(-168, 0.036, 0.036), 0.013, 0.0112),
  );
  const mainF = fondre(0.014, paume, ...doigts, pouce);
  // Mitaine : la laine s'arrête au poignet, aux premières phalanges et au milieu du pouce.
  const coupe = (deg: number, y: number, sens: 1 | -1): { p: Vec3; n: Vec3 } => {
    const a = (deg * Math.PI) / 180;
    return { p: autour(deg, y), n: v3(-Math.sin(a) * sens, 0, Math.cos(a) * sens) };
  };
  const auDela = ({ p: o, n }: { p: Vec3; n: Vec3 }, p: Vec3): number => dot(sub(p, o), n);
  const bord = coupe(44, 0.002, 1);
  const bordPouce = coupe(-88, 0.026, -1);
  const versBras = normalize(sub(POIGNET, v3(0.04, -0.003, -0.03)));
  const poignet = { p: add(POIGNET, scale(versBras, 0.002)), n: versBras };
  const mainNue = fondre(0.014, paume, ...doigts);
  const laine = fondre(
    0.01,
    (p) => Math.max(mainNue(p) - LAINE, auDela(bord, p), auDela(poignet, p)),
    (p) => Math.max(pouce(p) - LAINE, auDela(bordPouce, p)),
  );
  const main = new Sculpture();
  main.champ(mainF, v3(-0.07, -0.07, -0.125), v3(0.08, 0.07, 0.07), maille, (p, n) => {
    // Paume claire vers le manche.
    const r = Math.hypot(p.x, p.z);
    const vers = -(n.x * p.x + n.z * p.z) / Math.max(r, 1e-4);
    return mel(PEAU, PAUME, 0.8 * lisse(0.1, 0.7, vers));
  });
  main.retirer((p) => laine(p) + LAINE * 0.8);
  main.champ(laine, v3(-0.07, -0.07, -0.125), v3(0.08, 0.075, 0.07), maille * 0.85, (p, n) => {
    const libre = lisse(0, 1, laine(add(p, scale(n, 0.012))) / 0.012);
    return mel([0, 0, 0], MITAINE, 0.6 + 0.4 * libre);
  });
  /** Cordon cousu sur la laine, à `recul` du bord. */
  const cordon = (
    b: { p: Vec3; n: Vec3 },
    recul: number,
    f: (p: Vec3) => number,
    c: Rgb,
    r: number,
    max?: number,
  ): void => {
    const pts = contour(f, sub(b.p, scale(b.n, recul)), ...plan(b.n), 24, max);
    const N = pts.length;
    const at = (u: number): Vec3 => {
      const x = (((u * N) % N) + N) % N;
      const i = Math.floor(x);
      return add(scale(pts[i]!, 1 - x + i), scale(pts[(i + 1) % N]!, x - i));
    };
    const centre = scale(pts.reduce(add), 1 / N);
    main.nappe(
      N,
      5,
      (u, v) => {
        const p = at(u);
        const d = normalize(sub(p, centre));
        const a = v * 2 * Math.PI;
        return add(p, add(scale(d, r * Math.cos(a)), scale(b.n, r * Math.sin(a))));
      },
      () => c,
      -1,
      undefined,
      at(0.5),
    );
  };
  const dehors = (p: Vec3): number => mainNue(p) - LAINE;
  cordon(poignet, 0.001, dehors, OSIER, 0.0028);
  cordon(poignet, 0.01, dehors, FIL, 0.0019);
  cordon(bord, 0.002, dehors, OSIER, 0.0026);
  cordon(bordPouce, 0.002, laine, OSIER, 0.0024, 0.0215);

  // --- Bras et avant-bras (os le long de z) : manche de tunique, liseré, poignet nu ---
  const { bras: L1, avantBras: L2 } = PILOTE;
  const plis = (p: Vec3): number => 0.0018 * Math.sin(p.z * 95 + Math.sin(p.x * 60) * 1.4);
  const haut = new Sculpture();
  haut.champ(
    (p) => cone(v3(), v3(0, 0, L1), 0.052, 0.041)(p) - plis(p),
    v3(-0.07, -0.07, -0.07),
    v3(0.07, 0.07, L1 + 0.06),
    maille * 2,
    () => TUNIQUE,
  );
  const bout = L2 - 0.05;
  const avant = new Sculpture();
  avant.champ(
    (p) => {
      const manche = cone(v3(), v3(0, 0, bout), 0.0405, 0.034)(p) - plis(p);
      const ourlet = Math.max(Math.hypot(p.x, p.y) - 0.0365, Math.abs(p.z - bout + 0.006) - 0.0075);
      return Math.max(Math.min(manche, ourlet), p.z - bout - 0.002);
    },
    v3(-0.06, -0.06, -0.06),
    v3(0.06, 0.06, bout + 0.02),
    maille * 1.4,
    (p) => (p.z > bout - 0.0145 ? LISERE : TUNIQUE),
  );
  avant.champ(
    cone(v3(0, 0, bout - 0.04), v3(0, 0, L2), 0.024, 0.0215),
    v3(-0.04, -0.04, bout - 0.08),
    v3(0.04, 0.04, L2 + 0.03),
    maille,
    () => PEAU,
  );

  // --- Corps assis (repère du vaisseau) : on le voit en baissant les yeux ---
  const corps = new Sculpture();
  const y0 = NASSE.plancher;
  const E = PILOTE.epaule;
  const cote = (f: (c: number) => (p: Vec3) => number) => (p: Vec3) => f(p.x < 0 ? -1 : 1)(p);
  const buste = fondre(
    0.05,
    ellipse(v3(0, -0.29, 0.9), v3(0.125, 0.12, 0.085)),
    ellipse(v3(0, -0.41, 0.93), v3(0.12, 0.13, 0.1)),
    cone(v3(0, -0.2, 0.92), v3(0, -0.155, 0.935), 0.055, 0.045),
    cote((c) => cone(v3(c * 0.08, -0.2, 0.93), v3(c * E.x, E.y, E.z - 0.02), 0.05, 0.05)),
  );
  corps.champ(buste, v3(-0.27, -0.58, 0.76), v3(0.27, -0.07, 1.08), 0.03, (p) =>
    p.y > -0.155 ? LISERE : TUNIQUE,
  );
  const jambe = cote((c) =>
    fondre(
      0.03,
      cone(v3(c * 0.07, -0.455, 0.95), v3(c * 0.105, -0.43, 1.25), 0.072, 0.054),
      cone(v3(c * 0.105, -0.43, 1.25), v3(c * 0.11, y0 + 0.09, 1.29), 0.052, 0.04),
      ellipse(v3(c * 0.112, y0 + 0.04, 1.34), v3(0.047, 0.042, 0.1)),
    ),
  );
  corps.champ(jambe, v3(-0.2, y0 - 0.01, 0.82), v3(0.2, -0.34, 1.47), 0.03, (p) =>
    p.y < y0 + 0.14 ? BOTTE : PANTALON,
  );

  verser(corps, 0, false);
  [haut, avant, main].forEach((s, i) => {
    verser(s, 1 + i, false);
    verser(s, 4 + i, true);
  });
  return out;
}

/** Écart (m) entre la paume, au bout de la chaîne d'os, et la poignée. */
export const ecartMain = (c: 1 | -1, m: PoseManche): number =>
  length(sub(poserBras(c, m).main.p, prise(m)));

/** Point d'une main ramené dans le repère du manche (tests). */
export const dansMain = (b: PoseBras, p: Vec3): Vec3 => qRot(qConj(b.main.q), sub(p, b.main.p));
