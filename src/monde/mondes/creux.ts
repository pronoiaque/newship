/** Creux des autres mondes (EVO-07) : crevasses, grottes en rampe et longs tunnels, par code. */
import { type Vec3, add, dot, normalize, scale } from '../../physics/vec3';
import type {
  Cavite,
  ContexteCreusements,
  P3,
  PlanCreusements,
  Tranchee,
} from '../forme/creusements';

/** Sol de la Cité basse, sous la rue de li2 (m). */
export const CITE_BASSE_M = 21;

const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

/** Direction à la fraction `u` du grand cercle de `a` à `b`. */
function arc(a: Vec3, b: Vec3, u: number): Vec3 {
  const w = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
  return normalize(add(scale(a, Math.sin((1 - u) * w)), scale(b, Math.sin(u * w))));
}

/** Points au sol des passages à ciel ouvert : là, aucun manteau de givre ne se pose. */
export function passagesANu(c: ContexteCreusements, p: PlanCreusements): Vec3[] {
  return p.elements
    .filter((e): e is Tranchee => e.type === 'tranchee')
    .flatMap((e) => {
      const r = c.repere(e.centre);
      return e.axe.map(([x, , z]) => r.dir(x, z));
    });
}

interface Rampe {
  nom: string;
  lieu: Vec3;
  /** Azimut (rad) du creusement dans le repère du lieu, distance de la bouche au lieu (m). */
  azimut: number;
  ecart: number;
  profondeur: number;
  longueur: number;
  salle: P3;
}

/** Grotte simple : une rampe à ciel ouvert, un couloir, une salle. Rend le centre de la salle. */
export function grotteEnRampe(c: ContexteCreusements, plan: PlanCreusements, g: Rampe): Vec3 {
  const rep = c.repere(g.lieu);
  const [ca, sa] = [Math.cos(g.azimut), Math.sin(g.azimut)];
  const sol = (s: number): number => c.sol(rep.dir(ca * s, sa * s));
  const p = (s: number, y: number): P3 => [ca * s, y, sa * s];
  const h0 = sol(g.ecart);
  const fin = g.ecart + g.longueur;
  // Fond : assez bas pour que le toit tienne, même si le terrain descend.
  const fond = Math.min(h0, sol(fin), sol(fin + 14), sol(fin + 22)) - g.profondeur;
  const y = (u: number): number => lerp(h0, fond, u);
  plan.elements.push(
    c.poser({
      type: 'tranchee',
      nom: `${g.nom}-rampe`,
      genre: 'rampe',
      centre: g.lieu,
      axe: [0, 0.25, 0.5, 0.75, 1].map((u) => p(lerp(g.ecart, fin, u), y(u))),
      demiLargeur: 1.8,
      pente: 2.4,
      relief: 0.5,
      remblai: 0,
    }),
  );
  const s = fin + 6 + g.salle[0];
  plan.elements.push(
    c.poser({
      type: 'cavite',
      nom: g.nom,
      centre: g.lieu,
      vides: [
        { forme: 'tube', a: p(fin - 2, fond), b: p(s, fond), ra: 2, rb: 1.9 },
        { forme: 'salle', c: p(s, fond), r: g.salle },
      ],
      piliers: [],
    } satisfies Cavite),
  );
  return c.point(rep, ca * s, sa * s, fond);
}

/**
 * Lisière : la Crevasse chaude (li10) et son tunnel de sept cents mètres jusqu'à la Cité basse
 * (li11), la Caverne au carnet (li8) près du deuxième camp, la falaise de la Face brûlée (li4).
 */
export function planLisiere(
  c: ContexteCreusements,
  lieux: ReadonlyMap<string, Vec3>,
): PlanCreusements {
  const plan: PlanCreusements = { elements: [], sites: [], etapes: {} };
  const [li2, li4, li6, li10] = ['li2', 'li4', 'li6', 'li10'].map((id) => lieux.get(id));

  if (li2 && li10) {
    const [de, vers] = [normalize(li10), normalize(li2)];
    const rep = c.repere(de);
    const l = rep.local(arc(de, vers, 0.2));
    const [ux, uz] = [l.x / l.s, l.z / l.s];
    const h = Math.min(...[-46, 0, 12].map((s) => c.sol(rep.dir(ux * s, uz * s))));
    const fond = h - 16;
    const q = (s: number, y: number, t = 0): P3 => [ux * s - uz * t, y, uz * s + ux * t];
    plan.elements.push(
      c.poser({
        type: 'tranchee',
        nom: 'crevasse-chaude',
        genre: 'canyon',
        centre: de,
        axe: [
          q(-50, c.sol(rep.dir(-ux * 50, -uz * 50))),
          q(-38, fond + 12, 2),
          q(-25, fond + 8, -1.5),
          q(-12, fond + 4, 1.5),
          q(0, fond),
          q(11, fond),
        ],
        demiLargeur: 1.7,
        pente: 3.2,
        relief: 0.7,
        remblai: 0,
      }),
    );
    plan.sites.push({ lieu: 'li10', p: c.point(rep, 0, 0, fond) });

    // Le tunnel : un point tous les 14 m sur le grand cercle, qui serpente et reste sous la roche.
    const L = Math.acos(dot(de, vers)) * c.R;
    const n = 6 * Math.round(L / 84);
    const lateral = normalize({
      x: de.y * vers.z - de.z * vers.y,
      y: de.z * vers.x - de.x * vers.z,
      z: de.x * vers.y - de.y * vers.x,
    });
    const u0 = 7 / L;
    const dirs = Array.from({ length: n + 1 }, (_, i) => {
      const u = lerp(u0, 1, i / n);
      const bouts = Math.min(1, i / 3, (n - i) / 3);
      const ecart = 9 * bouts * Math.sin(i * 0.9);
      return normalize(add(arc(de, vers, u), scale(lateral, ecart / c.R)));
    });
    const basse = c.sol(vers) - CITE_BASSE_M;
    const ys = dirs.map((d, i) =>
      i === 0 ? fond : Math.min(lerp(fond, basse, i / n), c.sol(d) - 11),
    );
    // Jamais plus raide que 0,32 : on ne corrige qu'en creusant.
    const pas = (L / n) * 0.32;
    for (let i = 1; i <= n; i++) ys[i] = Math.min(ys[i]!, ys[i - 1]! + pas);
    for (let i = n; i > 0; i--) ys[i - 1] = Math.min(ys[i - 1]!, ys[i]! + pas);
    for (let k = 0; k < n; k += 6) {
      const centre = dirs[k + 3]!;
      const r = c.repere(centre);
      const pt = (i: number): P3 => {
        const m = r.local(dirs[i]!);
        return [m.x, ys[i]!, m.z];
      };
      const vides: Cavite['vides'] = [];
      for (let i = k; i < k + 6; i++) {
        const ray = (j: number): number => 2.1 + 0.45 * Math.sin(j * 2.3);
        vides.push({ forme: 'tube', a: pt(i), b: pt(i + 1), ra: ray(i), rb: ray(i + 1) });
      }
      // Une chambre par tronçon, pour souffler et se repérer.
      vides.push({ forme: 'salle', c: pt(k + 3), r: [6.5, 4, 5.5] });
      if (k + 6 >= n) vides.push({ forme: 'salle', c: pt(n), r: [15, 7, 13] });
      plan.elements.push(
        c.poser({ type: 'cavite', nom: `tunnel-${k / 6}`, centre, vides, piliers: [] }),
      );
    }
    plan.sites.push({ lieu: 'li11', p: scale(vers, c.R + ys[n]!) });
  }
  if (li6)
    plan.sites.push({
      lieu: 'li8',
      p: grotteEnRampe(c, plan, {
        nom: 'caverne-au-carnet',
        lieu: li6,
        azimut: 0.8,
        ecart: 16,
        profondeur: 8.5,
        longueur: 26,
        salle: [7, 4, 6],
      }),
    });
  if (li4) {
    const r = c.repere(li4);
    const h = c.sol(r.n);
    const falaise = c.poser({
      type: 'tranchee',
      nom: 'falaise-de-verre',
      genre: 'falaise',
      centre: li4,
      axe: [
        [-52, h, -40],
        [-30, h - 8, -22],
        [-6, h - 17, -2],
        [10, h - 17, 14],
        [32, h - 9, 34],
        [54, h, 48],
      ],
      demiLargeur: 6,
      pente: 3,
      relief: 2.2,
      remblai: 0,
    });
    plan.elements.push(falaise);
    plan.sites.push({ lieu: 'li4', p: c.point(r, -2, 4) });
  }
  return plan;
}

/** Escarbille : la Grotte de basalte (es6), abri contre les éruptions. */
export function planEscarbille(
  c: ContexteCreusements,
  lieux: ReadonlyMap<string, Vec3>,
): PlanCreusements {
  const plan: PlanCreusements = {
    elements: [],
    sites: [],
    etapes: {},
    strates: [
      [0.16, 0.14, 0.15],
      [0.36, 0.31, 0.3],
    ],
  };
  const es6 = lieux.get('es6');
  if (es6)
    plan.sites.push({
      lieu: 'es6',
      p: grotteEnRampe(c, plan, {
        nom: 'grotte-de-basalte',
        lieu: es6,
        azimut: 2,
        ecart: 2,
        profondeur: 7.5,
        longueur: 20,
        salle: [5, 3.4, 4.5],
      }),
    });
  return plan;
}
