/**
 * La Cité de Lisière que l'on habite (EVO-17c) : où se dressent ses demeures, et le puits sec qui les
 * traverse. La tour garde sa tiédeur : la glace l'entoure sans jamais y entrer. Au réveil, on y arrive
 * donc à pied sur le glacier, par le balcon, et l'on descend au sec jusqu'à la Cité basse.
 */
import { LISIERE_CITE } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import { type Bati, type Terrain, poserBatis } from '../batir/batis';
import type { ContexteCreusements, PlanCreusements } from '../forme/creusements';
import { CITE_BASSE_M } from './creux';
import type { SolLisiere } from './lisiere';
import { ENTREE_DEG, planMaison } from './lisiereMaison';
import { Observatoire, planObservatoire, versCouchant } from './lisiereObservatoire';
import { planBasse, planTour } from './lisiereTour';
import { TOURS } from './ouvragesLisiere';

const T = LISIERE_CITE.tour;
const M = LISIERE_CITE.maison;

/** De l'axe de la coupole à li9 (m). */
const PARVIS_M = 13;

/** Une place à garder libre : un segment et sa demi-largeur. */
interface Couloir {
  a: Vec3;
  b: Vec3;
  r: number;
}

export class CiteLisiere {
  private readonly couloirs: Couloir[] = [];

  constructor(
    readonly tour: Bati,
    readonly basse: Bati,
    readonly maison: Bati,
    readonly observatoire: Observatoire,
    /** Direction de l'axe de la tour, et altitude de son sol. */
    readonly axe: Vec3,
    readonly h: number,
    private readonly sol: SolLisiere,
  ) {
    const c = (a: Vec3, b: Vec3, r: number, bati = tour): number => this.couloirs.push({ a: bati.versCorps(a), b: bati.versCorps(b), r }); // prettier-ignore
    // Devant l'entrée ; la passerelle ; et l'axe, où sont les pièces.
    c(v3(6, 1.2), v3(11, 1.2), 1.5);
    c(v3(), v3(0, T.etage_m * 4), 5);
    // La maison entière.
    c(v3(0, 1), v3(0, 3), maison.c.emprise, maison);
    const place = (id: string): Vec3 => v3(...tour.c.noeuds.find((n) => n.id === id)!.p);
    const [de, a] = [place('porte-pont.av'), place('belvedere')];
    c(add(de, v3(0, 1.2)), add(a, v3(0, 1.2)), 1.35);
  }

  /** Épaisseur de glace autour de la tour (m). */
  glace(t: number): number {
    const g = this.sol.moment(this.axe, t).givre;
    return g > 0 ? g * this.sol.epaisseur(this.axe, this.h) : 0;
  }

  /** Un fil de la Cité peut-il passer de `a` à `b` sans barrer une porte ? */
  readonly libre = (a: Vec3, b: Vec3): boolean =>
    this.couloirs.every((c) => {
      for (let i = 0; i <= 40; i++) {
        const p = add(a, scale(sub(b, a), i / 40));
        const [u, w] = [sub(c.b, c.a), sub(p, c.a)];
        const k = Math.min(1, Math.max(0, dot(w, u) / dot(u, u)));
        if (length(sub(w, scale(u, k))) < c.r) return false;
      }
      return true;
    });

  /** Le puits de la tour, de la Cité basse jusqu'au-dessus de la glace, et la ruelle vers li11. */
  creuser(ctx: ContexteCreusements, plan: PlanCreusements, li2: Vec3): void {
    const rep = ctx.repere(this.axe);
    const c = rep.local(normalize(li2));
    const fond = length(this.basse.versCorps(v3(0, this.pied))) - ctx.R;
    const [ux, uz] = [c.x / c.s, c.z / c.s];
    plan.elements.push(
      ctx.poser({
        type: 'cavite',
        nom: 'puits-de-la-tour',
        centre: this.axe,
        vides: [
          // Le fond passe sous le plancher ; le haut sort de la glace la plus épaisse.
          { forme: 'puits', x: 0, z: 0, bas: fond - 0.22, haut: this.h + T.etage_m * 4 + 6, r: T.rayon_m }, // prettier-ignore
          { forme: 'tube', a: [ux * 5, fond - 0.03, uz * 5], b: [ux * (c.s - 11), fond - 0.03, uz * (c.s - 11)], ra: 2.2, rb: 2.4 }, // prettier-ignore
        ],
        piliers: [],
      }),
    );
  }

  /** Plancher de la Cité basse, dans le repère des deux plans (m, négatif). */
  get pied(): number {
    return this.basse.c.noeuds.find((n) => n.id === 'depart')!.p[1];
  }
}

/** Direction d'un point de la Cité, dans la rose des rues : x vers li3. */
function dansLaCite(li2: Vec3, li3: Vec3, R: number, a: number, b: number): Vec3 {
  const n = normalize(li2);
  const x = normalize(sub(li3, scale(n, dot(li3, n))));
  return normalize(add(scale(n, R), add(scale(x, a), scale(cross(n, x), b))));
}

export function batirCite(
  e: Terrain & { hauteurSeche(d: Vec3): number },
  sol: SolLisiere,
  lieux: ReadonlyMap<string, Vec3>,
): CiteLisiere {
  const [li2, li3] = [normalize(lieux.get('li2')!), normalize(lieux.get('li3')!)];
  const R = e.rayon;
  const [axe, autre] = [0, 1].map((i) => dansLaCite(li2, li3, R, TOURS[i]![0], TOURS[i]![1])) as [Vec3, Vec3]; // prettier-ignore
  const h = e.hauteurSeche(axe);
  const profondeur = h - (e.hauteurSeche(li2) - CITE_BASSE_M);
  // La voisine, vue de la tour, dont l'axe +x regarde la dalle de li2.
  const x = normalize(sub(li2, scale(axe, dot(li2, axe))));
  const z = cross(x, axe);
  const [vx, vz] = [dot(autre, x), dot(autre, z)];
  const voisine = { a: (Math.atan2(vz, vx) * 180) / Math.PI, d: (Math.hypot(vx, vz) / dot(autre, axe)) * (R + h + 18) }; // prettier-ignore
  const vers = scale(li2, R);
  e.aplanir!({ dir: axe, r: R + h, dedans: T.plat_m / R, dehors: (T.plat_m + T.raccord_m) / R, raide: 0.7 }); // prettier-ignore
  const plans = [planTour(voisine), planBasse(profondeur)];
  // La maison ouvre sur la place : son entrée, et non son axe, regarde li2.
  const chezEux = dansLaCite(li2, li3, R, M.x_m, M.z_m);
  const place = normalize(sub(li2, scale(chezEux, dot(li2, chezEux))));
  const g = (ENTREE_DEG * Math.PI) / 180;
  const versMaison = add(scale(chezEux, R), add(scale(place, 99 * Math.cos(g)), scale(cross(place, chezEux), -99 * Math.sin(g)))); // prettier-ignore
  // L'Observatoire : li9 est devant sa porte du jour : le récit s'y lit à toute heure.
  const li9 = normalize(lieux.get('li9')!);
  const soir = normalize(sub(versCouchant(li9, sol, R), scale(li9, R)));
  const coupole = normalize(add(scale(li9, R), scale(soir, -PARVIS_M)));
  const b = poserBatis(e, [
    ...plans.map((plan) => ({ plan, dir: axe, vers, h, raccord_m: 0 })),
    { plan: planMaison(), dir: chezEux, vers: versMaison },
    { plan: planObservatoire(), dir: coupole, vers: versCouchant(li9, sol, R) },
  ]);
  const obs = new Observatoire(coupole, sol, b.bati('observatoire')!.pose, R);
  return new CiteLisiere(b.bati('cite-tour')!, b.bati('cite-basse')!, b.bati('maison-alveoles')!, obs, axe, h, sol); // prettier-ignore
}
