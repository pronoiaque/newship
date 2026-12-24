/**
 * L'Archive inversée (re3) : une rotonde creusée, sans autre entrée qu'une porte dans la paroi de la
 * gorge, au bout du tablier du Pont. Une galerie contourne la gorge et descend jusqu'à elle.
 */
import { REFLUX } from '../../config/valeurs';
import { type Vec3, normalize, scale } from '../../physics/vec3';
import type { Cavite, ContexteCreusements, P3, PlanCreusements } from '../forme/creusements';
import { lisserPolyligne } from '../village/combe';
import type { SolReflux } from './solReflux';
import { Chantier } from './structures';

const A = REFLUX.archive;
/** Pente de la galerie, et tronçons par grotte. */
const PENTE = 0.28;
const TRONCONS = 6;

export interface Archive {
  plan: PlanCreusements;
  /** Sol de la galerie, de la porte à la rotonde. */
  galerie: Vec3[];
  /** Sol et centre de la rotonde. */
  rotonde: Vec3;
}

export function creuserArchive(c: ContexteCreusements, sol: SolReflux, re3: Vec3): Archive {
  const { pont } = sol;
  const but = pont.local(normalize(re3));
  // Derrière la paroi, on longe la gorge, puis on passe sous son bout et sous la plaine.
  const trace = espacer(
    lisserPolyligne(
      [
        [24.6, 0],
        [38, 0],
        [47, -14],
        [48, -60],
        [44, -120],
        [8, -178],
        [but.x + 34, but.z + 18],
        [but.x, but.z],
      ],
      8,
    ),
    14,
  );
  const dirs = trace.map(([x, z]) => pont.dir(x, z));
  const longs = [0];
  for (let i = 1; i < trace.length; i++) longs.push(longs[i - 1]! + Math.hypot(trace[i]![0] - trace[i - 1]![0], trace[i]![1] - trace[i - 1]![1])); // prettier-ignore
  const basse = c.sol(normalize(re3)) - A.profond_m;
  const ys = dirs.map((d, i) => {
    const s = longs[i]!;
    if (s < 15) return pont.h;
    return Math.max(pont.h - (s - 15) * PENTE, Math.min(basse, c.sol(d) - 9));
  });
  const fin = dirs.length - 1;
  ys[fin] = basse;
  for (let i = fin; i > 0; i--)
    ys[i - 1] = Math.min(ys[i - 1]!, ys[i]! + PENTE * (longs[i]! - longs[i - 1]!));
  const plan: PlanCreusements = {
    elements: [],
    sites: [],
    etapes: {},
    strates: [
      [0.36, 0.38, 0.43],
      [0.7, 0.71, 0.72],
    ],
  };
  for (let k = 0; k < fin; k += TRONCONS) {
    const bout = Math.min(fin, k + TRONCONS);
    const centre = dirs[(k + bout) >> 1]!;
    const rep = c.repere(centre);
    const pt = (i: number): P3 => {
      const m = rep.local(dirs[i]!);
      return [m.x, ys[i]!, m.z];
    };
    const ray = (i: number): number => (i < 2 ? 1.9 : 2.1 + 0.35 * Math.sin(i * 2.1));
    const vides: Cavite['vides'] = [];
    for (let i = k; i < bout; i++)
      vides.push({ forme: 'tube', a: pt(i), b: pt(i + 1), ra: ray(i), rb: ray(i + 1) });
    if (bout === fin) vides.push({ forme: 'salle', c: pt(fin), r: A.salle_m });
    plan.elements.push(
      c.poser({ type: 'cavite', nom: `archive-${k / TRONCONS}`, centre, vides, piliers: [] }),
    );
  }
  const rotonde = scale(normalize(re3), c.R + basse);
  plan.sites.push({ lieu: 're3', p: rotonde });
  return { plan, galerie: dirs.map((d, i) => scale(d, c.R + ys[i]!)), rotonde };
}

/** Points d'une ligne brisée, à peu près tous les `pas` mètres ; les bouts restent. */
function espacer(l: readonly [number, number][], pas: number): [number, number][] {
  const out = [l[0]!];
  let s = 0;
  for (let i = 1; i < l.length; i++) {
    s += Math.hypot(l[i]![0] - l[i - 1]![0], l[i]![1] - l[i - 1]![1]);
    if (s < pas && i + 1 < l.length) continue;
    out.push(l[i]!);
    s = 0;
  }
  return out;
}

/** Rayonnages au plafond : des cerceaux pendus à l'envers, garnis de nœuds dont quelques-uns luisent. */
export function rayonnages(a: Archive, R: number, sol: (d: Vec3) => number): Chantier {
  const c = new Chantier('archive', a.rotonde, R, sol);
  const bas = Math.hypot(a.rotonde.x, a.rotonde.y, a.rotonde.z) - R;
  const pt = (r: number, an: number, h: number): Vec3 => {
    const d = normalize(c.pt(r * Math.cos(an), r * Math.sin(an), 0));
    return scale(d, R + bas + h);
  };
  const rangs = [
    [4, 14],
    [7, 22],
  ] as const;
  for (const [r, n] of rangs) {
    for (let i = 0; i < n; i++) {
      const [u, v] = [(i / n) * 2 * Math.PI, ((i + 1) / n) * 2 * Math.PI];
      for (const h of [4.6, 6, 7.4]) {
        c.fil(pt(r, u, h), pt(r, v, h), 0.1, 'mat');
        // Les nœuds pendent sous leur étagère : c'est elle qui les retient, à l'envers.
        const luit = (i * 7 + Math.round(h * 5) + n) % 9 === 0;
        c.fil(pt(r, u, h - 0.12), pt(r, u, h - 0.42), luit ? 0.15 : 0.19, luit ? 'lueur' : 'fil');
      }
      if (i % 2 === 0) c.fil(pt(r, u, 4.5), pt(r, u, 11), 0.12, 'mat');
    }
  }
  return c;
}
