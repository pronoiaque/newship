/** Bobine, Pelote et Fanal (EVO-12) : ce que ces trois petits corps ont en commun. */
import { type Vec3, add, cross, length, normalize, scale, sub } from '../../physics/vec3';
import type { Cadran, CrevasseLanternes } from './pelote';
import type { Ecole } from './fanal';
import type { Rappel } from './bobine';
import { type Matiere, type Ouvrage, type Segment, Structures } from './structures';

/** Corde ronde et lisse, dessinée d'un seul tenant : on touche les mêmes points que l'on voit. */
export interface Corde {
  nom: string;
  points: Vec3[];
  rayon: number;
  /** Le dernier point rejoint le premier. */
  ferme: boolean;
  /** Vieille comme le monde : elle a perdu son cuivre. */
  ancienne?: boolean;
}

/** Lampes d'une salle : elles ne comptent que pour qui est sous terre. */
export interface Veilleuses {
  lampes: Vec3[];
  dessous: (p: Vec3) => boolean;
}

export type PetitCorps =
  | { genre: 'bobine'; cordes: Corde[]; rappel: Rappel; veilleuses: Veilleuses }
  | { genre: 'pelote'; crevasse: CrevasseLanternes; cadran: Cadran; veilleuses: Veilleuses }
  | { genre: 'fanal'; ecole: Ecole; fixes: Structures; lampes: Vec3[] };

/** Petites lampes d'osier posées au sol : un pied, trois arceaux, une lueur. */
export function lampesAuSol(
  nom: string,
  pieds: readonly Vec3[],
): { ouvrages: Ouvrage[]; lampes: Vec3[] } {
  const lampes: Vec3[] = [];
  const ouvrages = pieds.map((p, i) => {
    const n = normalize(p);
    const c = add(p, scale(n, 0.75));
    lampes.push(add(p, scale(n, 1.3)));
    return ouvrage(`${nom}-${i}`, [
      barre(sub(p, scale(n, 0.2)), add(p, scale(n, 0.5)), 0.12, 'mat', 0.07),
      ...cercle(add(p, scale(n, 0.5)), n, 0.2, 0.04, 8, 'mat'),
      ...cercle(add(p, scale(n, 1)), n, 0.2, 0.04, 8, 'mat'),
      barre(sub(c, scale(n, 0.12)), add(c, scale(n, 0.12)), 0.15, 'lueur'),
    ]);
  });
  return { ouvrages, lampes };
}

/** Segments d'une corde, pour le contact ; quelques-uns par boule, pour les écarter d'un coup. */
export function ouvragesCorde(c: Corde, parBoule = 12): Ouvrage[] {
  const n = c.ferme ? c.points.length : c.points.length - 1;
  const out: Ouvrage[] = [];
  for (let i = 0; i < n; i += parBoule) {
    const segments: Segment[] = [];
    for (let k = i; k < Math.min(n, i + parBoule); k++)
      segments.push(barre(c.points[k]!, c.points[(k + 1) % c.points.length]!, c.rayon, 'fil'));
    out.push(ouvrage(`${c.nom}-${i}`, segments));
  }
  return out;
}

export const barre = (a: Vec3, b: Vec3, r: number, matiere: Matiere, rb = r): Segment => ({ a, b, ra: r, rb, matiere }); // prettier-ignore

export function ouvrage(nom: string, segments: Segment[]): Ouvrage {
  const pts = segments.flatMap((s) => [s.a, s.b]);
  const centre = scale(
    pts.reduce((s, p) => add(s, p), { x: 0, y: 0, z: 0 }),
    1 / pts.length,
  );
  const rayon = Math.max(
    ...segments.flatMap((s) => [length(sub(s.a, centre)) + s.ra, length(sub(s.b, centre)) + s.rb]),
  );
  return { nom, centre, rayon, segments };
}

/** Cercle d'axe `n`, en `k` barres. */
export function cercle(
  c: Vec3,
  n: Vec3,
  rayon: number,
  r: number,
  k: number,
  m: Matiere,
): Segment[] {
  const u = normalize(cross(Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, n));
  const v = cross(n, u);
  const q = (i: number): Vec3 => {
    const a = (i / k) * 2 * Math.PI;
    return add(c, add(scale(u, rayon * Math.cos(a)), scale(v, rayon * Math.sin(a))));
  };
  return Array.from({ length: k }, (_, i) => barre(q(i), q(i + 1), r, m));
}

/** Nœud de trèfle : une seule corde, qui fait deux tours et passe trois fois sur elle-même. */
export function trefle(
  centre: Vec3,
  axe: Vec3,
  vers: Vec3,
  grand: number,
  petit: number,
  n: number,
): Vec3[] {
  const w = cross(axe, vers);
  return Array.from({ length: n }, (_, i) => {
    const u = (i / n) * 2 * Math.PI;
    const r = grand + petit * Math.cos(3 * u);
    return add(
      centre,
      add(
        scale(axe, petit * Math.sin(3 * u)),
        add(scale(vers, r * Math.cos(2 * u)), scale(w, r * Math.sin(2 * u))),
      ),
    );
  });
}
