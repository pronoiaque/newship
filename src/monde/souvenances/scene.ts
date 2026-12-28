/**
 * Une scène muette, à une seconde donnée : où se tient chacun, vers où, et ce que veut son geste.
 * Fonction pure de l'heure, dans le repère de la scène (x, z au sol, y en haut).
 */
import { type Vec3, v3 } from '../../physics/vec3';
import { SOUVENANCES } from '../../config/valeurs';
import { cibles } from './gestes';
import { CORPS, type Cibles, lisse, melanger, mix } from './squelette';
import type { FigureScene, SceneMuette } from './types';

const RAD = Math.PI / 180;

export interface PoseScene {
  /** Pieds, dans le repère de la scène. */
  p: Vec3;
  /** Direction de face (rad) : 0 vers +x, π/2 vers +z. */
  cap: number;
  cibles: Cibles;
}

/** Du plus court côté. */
const mixAngle = (a: number, b: number, k: number): number =>
  a + (((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * k;

/** Place et cap d'une figure pendant sa `i`-ième étape. */
function placer(
  f: FigureScene,
  i: number,
  s: number,
): { x: number; z: number; cap: number; pas: number; u: number } {
  // prettier-ignore
  const e = f.etapes[i]!;
  const suite = f.etapes[i + 1];
  const u = suite ? Math.min(1, Math.max(0, (s - e.t) / (suite.t - e.t))) : 0;
  const [x, z] = e.p;
  if (e.geste !== 'marcher' || !suite) return { x, z, cap: (e.cap ?? 0) * RAD, pas: 0, u };
  const [dx, dz] = [suite.p[0] - x, suite.p[1] - z];
  const cap = e.cap === undefined ? Math.atan2(dz, dx) : e.cap * RAD;
  const pas = (u * Math.hypot(dx, dz) * CORPS.taille) / f.taille_m;
  return { x: x + dx * u, z: z + dz * u, cap, pas, u };
}

const duree = (sc: SceneMuette, f: FigureScene, i: number): number =>
  (f.etapes[i + 1]?.t ?? sc.duree_s) - f.etapes[i]!.t;

/** L'étape `i`, seule, à la seconde `s`. */
function etape(sc: SceneMuette, f: FigureScene, i: number, s: number): PoseScene {
  const e = f.etapes[i]!;
  const { x, z, cap, pas } = placer(f, i, s);
  const t = s - e.t;
  const autre = f.avec ? sc.figures.find((g) => g.id === f.avec) : undefined;
  const vers = autre && e.geste === 'partager' ? bout(f, autre, x, z, cap, s) : undefined;
  const c = cibles(e.geste, {
    t,
    u: Math.min(1, t / duree(sc, f, i)),
    pas,
    tourne: (e.tourne ?? 0) * RAD,
    vers,
  });
  return { p: v3(x, sc.sol_m, z), cap, cibles: c };
}

/** Mains de l'autre, vues d'ici (repère de la figure, taille ramenée à celle du squelette). */
function bout(f: FigureScene, g: FigureScene, x: number, z: number, cap: number, s: number): Vec3 {
  const o = placer(g, courante(g, s), s);
  const k = g.taille_m / CORPS.taille;
  const [dx, dz] = [o.x + 0.55 * k * Math.cos(o.cap) - x, o.z + 0.55 * k * Math.sin(o.cap) - z];
  const ech = CORPS.taille / f.taille_m;
  return v3(
    (dx * Math.sin(cap) - dz * Math.cos(cap)) * ech,
    1.72 * k * ech,
    (dx * Math.cos(cap) + dz * Math.sin(cap)) * ech,
  );
}

function courante(f: FigureScene, s: number): number {
  let i = 0;
  while (i + 1 < f.etapes.length && f.etapes[i + 1]!.t <= s) i++;
  return i;
}

/** La figure `f` à `s` secondes du début de la scène. */
export function poserFigure(sc: SceneMuette, f: FigureScene, s: number): PoseScene {
  const i = courante(f, s);
  const ici = etape(sc, f, i, s);
  const k = lisse((s - f.etapes[i]!.t) / SOUVENANCES.melange_s);
  if (i === 0 || k >= 1) return ici;
  const avant = etape(sc, f, i - 1, s);
  return {
    p: v3(mix(avant.p.x, ici.p.x, k), sc.sol_m, mix(avant.p.z, ici.p.z, k)),
    cap: mixAngle(avant.cap, ici.cap, k),
    cibles: melanger(avant.cibles, ici.cibles, k),
  };
}
