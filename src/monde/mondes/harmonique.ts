/**
 * Harmonique (EVO-08) : la poussière qui flotte 78 s et retombe d'un bloc quand le Chant double la
 * pesanteur, l'Écho inversé (ha3), le Diapason géant (ha4) et la Grotte du silence (ha6).
 */
import { HARMONIQUE } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, v3 } from '../../physics/vec3';
import type { Evenements } from '../evenements';
import type { Ecorce } from '../forme/formes';
import { directionCube } from '../forme/maillage';
import { type CleCellule, cellulesParFace, hacher } from '../vegetation';
import { Creusements, type PlanCreusements } from '../forme/creusements';
import { grotteEnRampe } from './creux';
import { Chantier, type Ouvrage, Structures } from './structures';

const H = HARMONIQUE;
const TOUR = 2 * Math.PI;
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Un grain : sa direction, la hauteur où il flotte, sa taille et sa phase. */
export interface Grain {
  d: Vec3;
  /** Rayon du sol sous lui (m). */
  sol: number;
  y0: number;
  taille: number;
  phase: number;
}

/** Une dalle de l'Écho : elle s'allume avant qu'on y pose le pied. */
export interface Dalle {
  p: Vec3;
  /** Distance au centre du cercle (m). */
  s: number;
}

export class Harmonique {
  readonly dalles: Dalle[] = [];
  /** Pesanteur (m/s²) pendant le Chant : la poussière tombe comme le joueur. */
  private readonly g: number;

  constructor(
    readonly e: Ecorce,
    mu: number,
    ev: Evenements,
    readonly ha3: Vec3,
    /** Hauteur du sol aplani de ha3. */
    readonly h3: number,
    private readonly nu: (p: Vec3) => boolean,
  ) {
    this.g = (mu * ev.facteurHarmonique(0)) / e.rayon;
    const est = normalize(cross(Math.abs(ha3.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), ha3));
    const nord = cross(ha3, est);
    // Une rosace de dalles : 1, 6, 12, 18.
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < Math.max(1, 6 * k); i++) {
        const a = (i / Math.max(1, 6 * k)) * TOUR;
        const s = k * H.echo.pas_m;
        const d = normalize(add(scale(ha3, e.rayon), add(scale(est, s * Math.cos(a)), scale(nord, s * Math.sin(a))))); // prettier-ignore
        this.dalles.push({ p: scale(d, e.rayon + h3), s });
      }
  }

  /** Hauteur (m) d'un grain au-dessus du sol. La même loi pour tous : ils tombent ensemble. */
  hauteur(y0: number, t: number, phase = 0): number {
    const { periode_s: P, chant_s: C, montee_s: M } = H.poussiere;
    const u = ((t % P) + P) % P;
    if (u < C) return Math.max(0, y0 - (this.g / 2) * u * u);
    // Elle remonte sans hâte, puis se balance ; tout se calme juste avant la chute.
    const calme = lisse((u - C - M) / 6) * lisse((P - u) / 4);
    return y0 * lisse((u - C) / M) + 0.18 * calme * Math.sin(u * 0.5 + phase);
  }

  /** Grains d'une cellule : toujours les mêmes. */
  grains(c: CleCellule): Grain[] {
    const du = 2 / cellulesParFace(this.e.rayon, H.poussiere.cellule_m);
    const out: Grain[] = [];
    for (let k = 0; k < H.poussiere.parCellule; k++) {
      const q = (m: number): number => hacher(c.face, c.i, c.j, k, 70 + m);
      const d = directionCube(c.face, -1 + (c.i + q(0)) * du, -1 + (c.j + q(1)) * du);
      const sol = this.e.rayon + this.e.hauteur(d, 0);
      if (this.nu(scale(d, sol))) continue;
      out.push({
        d,
        sol: sol + 0.03,
        y0: 0.4 + (H.poussiere.haut_m - 0.4) * q(2) ** 1.3,
        taille: 0.035 + 0.1 * q(3) ** 3,
        phase: TOUR * q(4),
      });
    }
    return out;
  }

  /**
   * Éclat (0 à 1) d'une dalle de l'Écho. `p` et `v` : le joueur. Elle répond à l'endroit où il **va**
   * poser le pied ; et avant chaque Chant, des ronds se referment sur le centre, jamais l'inverse.
   */
  echo(d: Dalle, t: number, p: Vec3, v: Vec3): number {
    const { periode_s: P } = H.poussiere;
    const vite = length(v);
    let k = 0;
    if (vite > 0.5 && vite < 15) {
      const futur = add(p, scale(v, H.echo.avance_s));
      k = 1 - lisse((length(add(d.p, scale(futur, -1))) - 0.6) / 1.6);
    }
    const reste = P - (((t % P) + P) % P);
    if (reste < H.echo.annonce_s) {
      const bord = 3 * H.echo.pas_m;
      const front = bord * ((reste % (H.echo.annonce_s / 3)) / (H.echo.annonce_s / 3));
      k = Math.max(k, 1 - lisse(Math.abs(d.s - front) / (H.echo.pas_m * 0.7)));
    }
    return Math.min(1, k);
  }

  /** L'air où flotte la poussière. */
  pres(p: Vec3): boolean {
    return length(p) < this.e.rayon + 90;
  }
}

/** ha4 : une fourche de 60 m plantée dans la lune, ses éclats au pied. */
function diapasonGeant(R: number, sol: (d: Vec3) => number, ha4: Vec3): Ouvrage {
  const c = new Chantier('diapason-geant', ha4, R, sol);
  const x = -H.fourche.ecart_m;
  const [L, e] = [H.fourche.haut_m, H.fourche.branches_m];
  c.fil(c.pt(x, 0, -4), c.pt(x, 0, 17), 2.6, 'quartz', 2);
  c.fil(c.pt(x, -e, 18.5), c.pt(x, e, 18.5), 2, 'quartz');
  for (const s of [-1, 1]) {
    const bas = c.pt(x, s * e, 18.5);
    const haut = add(bas, scale(normalize(c.pt(x, 0, 0)), L - 19));
    c.fil(bas, haut, 1.9, 'quartz', 1.35);
    c.fil(haut, add(haut, scale(normalize(haut), 0.6)), 0.9, 'lueur', 0.5);
  }
  for (const y of [26, 34, 44]) c.fil(c.pt(x, -e, y), c.pt(x, e, y), 0.07, 'lueur');
  // En se plantant, elle a soulevé le sol.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TOUR;
    const r = 4.2 + (i % 3) * 0.7;
    c.fil(c.pt(x + r * Math.cos(a), r * Math.sin(a), -1.2), c.pt(x + (r + 2) * Math.cos(a), (r + 2) * Math.sin(a), 1.6 + (i % 4) * 0.6), 0.8, 'quartz', 0.25); // prettier-ignore
  }
  return c.finir();
}

/** Accroche d'Harmonique dans `formes.ts`. */
export function batirHarmonique(
  e: Ecorce,
  mu: number,
  lieux: ReadonlyMap<string, Vec3>,
  ev: Evenements,
): void {
  const R = e.rayon;
  const [ha3, ha4, ha6] = ['ha3', 'ha4', 'ha6'].map((id) => normalize(lieux.get(id)!)) as [Vec3, Vec3, Vec3]; // prettier-ignore
  const h3 = e.hauteurAvantModelage(ha3, 0);
  const plat = 3 * H.echo.pas_m + 3;
  e.modeleur = (d, h) => {
    const s = dot(d, ha3) > 0 ? length(cross(d, ha3)) * R : Infinity;
    return s < plat + 9 ? h + (h3 - h) * lisse((plat + 9 - s) / 9) : h;
  };
  const plan: PlanCreusements = {
    elements: [],
    sites: [],
    etapes: {},
    strates: [
      [0.3, 0.32, 0.44],
      [0.5, 0.5, 0.66],
    ],
  };
  const sol = (d: Vec3): number => e.hauteurSansCreusements(d, 0);
  let fond = v3();
  const c = new Creusements(R, sol, (ctx) => {
    fond = grotteEnRampe(ctx, plan, { nom: 'grotte-du-silence', lieu: ha6, azimut: H.grotte.azimut, ecart: 2, profondeur: H.grotte.profond_m, longueur: 20, salle: [5.5, 3.6, 5] }); // prettier-ignore
    plan.sites.push({ lieu: 'ha6', p: fond });
    return plan;
  });
  e.creusements = c;
  const structures = new Structures([diapasonGeant(R, sol, ha4), filCache(fond, ha6)], R);
  e.structures = structures;
  e.ajouter((p) => structures.sdf(p), R + structures.altitudeMax + 1);
  const nu = (p: Vec3): boolean => structures.sdf(p) < 1.5 || c.sansVegetation(p);
  const dansEcho = (p: Vec3): boolean => dot(normalize(p), ha3) > Math.cos((plat + 1) / R);
  e.exclureVegetation = (p) => nu(p) || dansEcho(p);
  e.harmonique = new Harmonique(e, mu, ev, ha3, h3, nu);
}

/** Au fond de la grotte, un fil enroulé attend, à hauteur de main. */
function filCache(fond: Vec3, lieu: Vec3): Ouvrage {
  const n = normalize(fond);
  const x = normalize(add(lieu, scale(n, -dot(lieu, n))));
  const z = cross(n, x);
  const pt = (a: number, r: number, y: number): Vec3 =>
    add(fond, add(scale(n, y), add(scale(x, -2.6 + r * Math.cos(a)), scale(z, r * Math.sin(a)))));
  const segments: Ouvrage['segments'] = [
    { a: pt(0, 0, -0.5), b: pt(0, 0, 0.95), ra: 0.42, rb: 0.3, matiere: 'quartz' },
  ];
  const N = 40;
  const q = (i: number): Vec3 => pt((i / N) * 5 * TOUR, 0.34 - 0.2 * (i / N), 1.12 + 0.42 * (i / N)); // prettier-ignore
  for (let i = 0; i < N; i++) segments.push({ a: q(i), b: q(i + 1), ra: 0.03, rb: 0.03, matiere: 'lueur' }); // prettier-ignore
  return { nom: 'fil-du-silence', centre: pt(0, 0, 0.6), rayon: 1.9, segments };
}
