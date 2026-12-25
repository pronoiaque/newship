/**
 * Les deux escales de la Navette (EVO-08) : Diapason à 5:00, Soufflet à 16:00. À chaque escale un quai de
 * pierre et sa rampe, posés sur le vrai relief ; le fuseau descend s'y ranger, attend, puis repart. Hors
 * escale, la grande route en huit des rails ne change pas.
 */
import { NAVETTE } from '../../config/valeurs';
import { type Quat, qConj, qIdentite, qMul, qRot, qSlerp, qRegard } from '../../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import type { Ecorce, Formes } from '../forme/formes';
import type { Rails } from '../rails';
import { type Boite, Fuseau, distanceBoite } from './navette';
import { type Segment, Structures } from './structures';

const N = NAVETTE;
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** Bord du quai côté fuseau (x, repère du fuseau). */
const BORD = -N.coque.x + 0.65;

export interface Escale {
  corps: string;
  lieu: string;
  /** Rendez-vous des rails, arrivée et départ (s). */
  passage: number;
  arrive: number;
  part: number;
  /** Durées de l'approche et de l'envol (s). */
  approche: number;
  envol: number;
  tour_deg: number;
}

export class Amarre {
  /** Centre du fuseau à quai et orientation (repère de l'astre). */
  readonly centre: Vec3;
  readonly q: Quat;
  readonly dalles: Boite[];
  readonly poteaux: Structures;
  /** Milieu du quai et pied de la rampe (repère de l'astre). */
  readonly quai: Vec3;
  readonly pied: Vec3;
  /** Hauteur du quai au-dessus du sol, à son aplomb (m). */
  readonly haut: number;
  private readonly rayon: number;

  constructor(
    readonly e: Escale,
    f: Ecorce,
    lieu: Vec3,
  ) {
    const R = f.rayon;
    const sol = (d: Vec3): number => R + f.hauteur(d, 0);
    const est = normalize(cross(Math.abs(lieu.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), lieu));
    const nord = cross(lieu, est);
    const tan = Math.tan((N.quai.pente_deg * Math.PI) / 180);
    const brume = f.respirant?.respiration;
    let mieux: { cout: number; n: Vec3; ex: Vec3; y: number; L: number } | null = null;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 2 * Math.PI;
      const u = add(scale(est, Math.cos(a)), scale(nord, Math.sin(a)));
      let L = 40;
      let essai = { cout: Infinity, n: lieu, ex: u, y: 0, L };
      // La longueur de la rampe dépend de la hauteur du quai, et réciproquement.
      for (let tour = 0; tour < 3; tour++) {
        const loin = -BORD + N.quai.long_m + L + N.quai.recul_m;
        const n = normalize(add(scale(lieu, R), scale(u, loin)));
        const ex = normalize(sub(u, scale(n, dot(u, n))));
        const ez = cross(ex, n);
        const point = (x: number, y: number, z: number): Vec3 => add(scale(n, R + y), add(scale(ex, x), scale(ez, z))); // prettier-ignore
        /** Hauteur du terrain à l'aplomb de (x, z), dans le plan du fuseau. */
        const terrain = (x: number, z: number): number => {
          const d = normalize(point(x, 0, z));
          return sol(d) * dot(d, n) - R;
        };
        let y = -Infinity;
        for (let z = -100; z <= 100; z += 12.5)
          for (const x of [-0.7, 0, 0.7]) {
            const k = Math.sqrt(Math.max(0, 1 - (z / N.coque.z) ** 2));
            const ventre = N.coque.y * k * Math.sqrt(1 - x * x);
            y = Math.max(y, terrain(x * N.coque.x * k, z) + ventre + N.quai.garde_m + N.sol_m);
          }
        for (const x of [BORD, BORD - N.quai.long_m]) for (const z of [-5, 5]) y = Math.max(y, terrain(x, z) + 1.5); // prettier-ignore
        // Sur Soufflet, le quai reste au-dessus de la nappe pendant toute l'escale.
        if (brume)
          for (let t = e.arrive - 10; t <= e.part; t += 5)
            y = Math.max(y, brume.nappe(n, t) + N.quai.sec_m);
        const x0 = BORD - N.quai.long_m;
        L = 4;
        while (L < 160 && terrain(x0 - L, 0) < y - L * tan) L += 0.5;
        // Un relief qui perce la rampe la coupe : on préfère un autre azimut.
        essai = { cout: L, n, ex, y, L };
      }
      if (!mieux || essai.cout < mieux.cout) mieux = essai;
    }
    const { n, ex, y, L } = mieux!;
    const ez = cross(ex, n);
    const p = (x: number, h: number, z: number): Vec3 => add(scale(n, R + y + h), add(scale(ex, x), scale(ez, z))); // prettier-ignore
    this.centre = p(0, -N.sol_m, 0);
    this.q = qRegard(ez, n);
    this.quai = p(BORD - N.quai.long_m / 2, 0, 0);
    const x0 = BORD - N.quai.long_m;
    this.pied = p(x0 - L, -L * tan, 0);
    this.haut = y + R - sol(normalize(this.quai));
    const larg = N.quai.large_m / 2;
    const bas = add(scale(ex, -Math.cos(Math.atan(tan))), scale(n, -Math.sin(Math.atan(tan))));
    const dessus = cross(ez, bas);
    const axeN = dot(dessus, n) > 0 ? dessus : scale(dessus, -1);
    // La rampe s'enfonce de 2 m dans le sol, pour qu'aucun bord ne flotte.
    const lr = L / Math.cos(Math.atan(tan)) + 2;
    this.dalles = [
      { c: p(BORD - N.quai.long_m / 2, -0.4, 0), h: v3(N.quai.long_m / 2, 0.4, larg + 2.5), axes: [ex, n, ez], teinte: 'ivoire' }, // prettier-ignore
      { c: add(p(x0, 0, 0), add(scale(bas, lr / 2), scale(axeN, -0.4))), h: v3(lr / 2, 0.4, larg), axes: [bas, axeN, ez], teinte: 'ivoire' }, // prettier-ignore
    ];
    const segments: Segment[] = [];
    const pilier = (x: number, h: number, z: number, r: number): void => {
      const tete = p(x, h, z);
      const d = normalize(tete);
      segments.push({ a: scale(d, sol(d) - 1.5), b: tete, ra: r * 1.25, rb: r, matiere: 'pierre' });
    };
    for (const x of [BORD - 1.5, x0 + 1.5]) for (const z of [-larg - 1, larg + 1]) pilier(x, -0.9, z, 0.7); // prettier-ignore
    for (let k = 9; k < L - 8; k += 10) for (const z of [-larg + 0.7, larg - 0.7]) pilier(x0 - k, -k * tan - 1, z, 0.45); // prettier-ignore
    // Des lampes au bord : on trouve le quai de nuit et dans la brume.
    const lampe = (x: number, h: number, z: number): void => {
      segments.push({ a: p(x, h - 0.2, z), b: p(x, h + 2, z), ra: 0.09, rb: 0.07, matiere: 'mat' });
      segments.push({ a: p(x, h + 2.15, z), b: p(x, h + 2.3, z), ra: 0.2, rb: 0.2, matiere: 'lueur' }); // prettier-ignore
    };
    for (const z of [-larg - 2, larg + 2]) for (const x of [BORD - 1, x0 + 1]) lampe(x, 0, z);
    for (let k = 6; k < L; k += 9) for (const z of [-larg + 0.25, larg - 0.25]) lampe(x0 - k, -k * tan, z); // prettier-ignore
    this.rayon = 24 + (N.quai.long_m + L) / 2;
    const milieu = p(BORD - (N.quai.long_m + L) / 2, (-L * tan) / 2, 0);
    // Des paquets de huit : le contact n'interroge que les voisins.
    const paquets = [];
    for (let i = 0; i < segments.length; i += 8) {
      const g = segments.slice(i, i + 8);
      const c = scale(
        g.reduce((s, x) => add(s, add(x.a, x.b)), v3()),
        1 / (2 * g.length),
      );
      const r = Math.max(...g.flatMap((x) => [x.a, x.b].map((q) => length(sub(q, c)) + 1)));
      paquets.push({ nom: `quai-${e.lieu}-${i}`, centre: c, rayon: r, segments: g });
    }
    this.poteaux = new Structures(paquets, R);
    this.milieu = milieu;
  }

  private readonly milieu: Vec3;

  /** Contact du quai et, s'il est là, du fuseau (repère de l'astre). */
  sdf(p: Vec3, t: number, fuseau: Fuseau): number {
    const loin = length(sub(p, this.milieu)) - this.rayon;
    let s = loin > 4 ? loin : Math.min(this.poteaux.sdf(p), ...this.dalles.map((b) => distanceBoite(p, b))); // prettier-ignore
    if (this.aQuai(t)) {
      const d = length(sub(p, this.centre)) - N.coque.z;
      s = Math.min(s, d > 4 ? d : fuseau.sdf(this.versBord(p), this.ouverture(t)));
    }
    return s;
  }

  versBord(p: Vec3): Vec3 {
    return qRot(qConj(this.q), sub(p, this.centre));
  }

  aQuai(t: number): boolean {
    return t >= this.e.arrive && t <= this.e.part;
  }

  /** La porte s'ouvre une fois à quai et se ferme avant le départ. */
  ouverture(t: number): number {
    const { arrive, part } = this.e;
    return Math.min(lisse((t - arrive - 1) / N.porte.course_s), lisse((part - 1 - t) / N.porte.course_s)); // prettier-ignore
  }

  /** Part de l'escale dans la route : [tour de l'astre, descente], de 0 (en route) à 1 (à quai). */
  poids(t: number): [number, number] {
    const { arrive, part, approche, envol } = this.e;
    if (t <= arrive) {
      const u = 1 - (arrive - t) / approche;
      return [lisse(u * 1.3), lisse((u - 0.12) / 0.88)];
    }
    if (t <= part) return [1, 1];
    // Elle monte d'abord, puis tourne.
    const u = (t - part) / envol;
    return [1 - lisse((u - 0.2) / 0.8), 1 - lisse(u / 0.9)];
  }
}

/** Fait suivre à la Navette ses deux escales. Les rails l'interrogent ; il ne garde aucun état. */
export class Amarres {
  constructor(readonly liste: readonly Amarre[]) {}

  /** Escale en cours à l'instant t (approche et envol compris). */
  en(t: number): Amarre | null {
    return this.liste.find(({ e }) => t > e.arrive - e.approche && t < e.part + e.envol) ?? null;
  }

  aQuai(t: number): Amarre | null {
    return this.liste.find((a) => a.aQuai(t)) ?? null;
  }

  ouverture(t: number): number {
    return this.aQuai(t)?.ouverture(t) ?? 0;
  }

  /** Assez près du sol pour que l'astre l'emporte sur elle : sa pesanteur ne gêne pas ceux du quai. */
  auRas(t: number): boolean {
    return (this.en(t)?.poids(t)[1] ?? 0) > 0.7;
  }

  /** `libre` : la route en huit. `astre` et `rot` : position et rotation d'un corps à l'instant t. */
  position(t: number, libre: Vec3, astre: (id: string) => Vec3, rot: (id: string) => Quat): Vec3 {
    const a = this.en(t);
    if (!a) return libre;
    const [tourne, descend] = a.poids(t);
    const c = astre(a.e.corps);
    const q = rot(a.e.corps);
    const rel = qRot(qConj(q), sub(libre, c));
    const pol = (v: Vec3): [number, number, number] => {
      const r = length(v);
      return [r, Math.asin(v.y / r), Math.atan2(v.z, v.x)];
    };
    const [r0, la0, lo0] = pol(rel);
    const [r1, la1, lo1] = pol(a.centre);
    // L'écart de longitude se suit sans saut : après Soufflet, elle fait presque un tour.
    const mini = (a.e.tour_deg * Math.PI) / 180;
    const tourComplet = 2 * Math.PI;
    const dlo = mini + ((((lo0 - lo1 - mini) % tourComplet) + tourComplet) % tourComplet);
    // À quai, un souffle : le plus près est bien à l'heure dite (moins de 4 cm sur l'escale).
    const r = r0 + (r1 - r0) * descend + (a.aQuai(t) ? 1e-5 * (t - a.e.passage) ** 2 : 0);
    const la = la0 + (la1 - la0) * tourne;
    const lo = lo1 + dlo * (1 - tourne);
    const p = v3(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), r * Math.cos(la) * Math.sin(lo)); // prettier-ignore
    return add(c, qRot(q, p));
  }

  /** Près du sol, le repère du fuseau connaît aussi le quai et le relief. `p` : repère du fuseau. */
  voisin(p: Vec3, t: number, rails: Rails, formes: Formes): number {
    if (!this.auRas(t)) return Infinity;
    const { corps } = this.en(t)!.e;
    const w = add(rails.position('navette', t), qRot(rails.rotation('navette', t), p));
    const q = qRot(qConj(rails.rotation(corps, t)), sub(w, rails.position(corps, t)));
    return formes.get(corps)!.sdf(q, t);
  }

  rotation(t: number, rot: (id: string) => Quat): Quat {
    const a = this.en(t);
    return a ? qSlerp(qIdentite(), qMul(rot(a.e.corps), a.q), a.poids(t)[0]) : qIdentite();
  }
}

/** Dans le fuseau ou contre sa coque ? Point du monde, à l'instant t. */
export function aBord(
  rails: Rails,
  formes: { get(id: string): { navette?: Fuseau | undefined } | undefined },
  p: Vec3,
  t: number,
): boolean {
  // prettier-ignore
  const f = formes.get('navette')?.navette;
  if (!f) return false;
  const d = sub(p, rails.position('navette', t));
  return length(d) < N.coque.z + 1 && f.contre(qRot(qConj(rails.rotation('navette', t)), d));
}

/** Accroche dans `Formes` : dresse les quais sur le relief fini, puis règle la route. */
export function amarrer(formes: Formes, rails: Rails, lieux: ReadonlyMap<string, Vec3>): void {
  const fuseau = formes.get('navette')?.navette;
  if (!fuseau) return;
  const liste = N.escales.flatMap((e) => {
    const f = formes.get(e.corps) as Ecorce | undefined;
    const lieu = lieux.get(e.lieu);
    if (!f?.completer || !lieu) return [];
    const a = new Amarre(e, f, normalize(lieu));
    f.completer((p, t) => a.sdf(p, t, fuseau), length(a.centre) + N.coque.y);
    f.amarre = a;
    return [a];
  });
  rails.amarrer(new Amarres(liste));
}
