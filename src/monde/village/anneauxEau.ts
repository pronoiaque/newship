/**
 * Le secret de la rivière lente : « l'eau y coule en rond » (os11). Un nœud enfoui replie l'espace.
 * Un anneau de pierre se dresse à chaque bout, et l'eau s'y tient debout. Qui traverse l'anneau
 * d'aval ressort par celui d'amont, et inversement ; la vitesse et le regard suivent le courant.
 */
import { VILLAGE } from '../../config/valeurs';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../physics/vec3';
import { alea, hachage } from '../forme/bruit';
import { type Segment, Structures } from '../mondes/structures';
import type { Village } from './village';

export interface AnneauEau {
  /** Centre du disque d'eau, dans le repère du corps. */
  c: Vec3;
  /** Sens du courant, verticale, travers. */
  aval: Vec3;
  haut: Vec3;
  cote: Vec3;
  /** Abscisse sur la rivière (m). */
  u: number;
}

export class AnneauxEau {
  /** Aval d'abord : c'est là que l'on arrive en suivant l'eau. */
  readonly anneaux: readonly [AnneauEau, AnneauEau];
  readonly pierres: Structures;

  constructor(village: Village) {
    const c = village.combe;
    const A = VILLAGE.anneaux;
    const poser = (u: number): AnneauEau => {
      const dir = (k: number): Vec3 => village.repere.dir(...c.pointRiviere(k));
      const haut = dir(u);
      const brut = sub(dir(u + 0.5), dir(u - 0.5));
      const aval = normalize(sub(brut, scale(haut, dot(brut, haut))));
      const centre = scale(haut, village.rayon + c.niveauEau(u) + A.centre_m);
      return { c: centre, aval, haut, cote: cross(haut, aval), u };
    };
    this.anneaux = [poser(c.longueurRiviere - A.bout_m), poser(A.bout_m)];
    this.pierres = new Structures(
      this.anneaux.map((a, i) => ({
        nom: `anneau-eau-${i}`,
        centre: a.c,
        rayon: A.rayon_m + 1.4,
        // Le même tirage aux deux bouts : ce sont les deux faces du même anneau.
        segments: this.cercle(a),
      })),
      village.rayon,
    );
  }

  private cercle(a: AnneauEau): Segment[] {
    const A = VILLAGE.anneaux;
    const r = alea(hachage('anneau-eau'));
    const N = 14;
    const pt = (angle: number, rayon: number): Vec3 =>
      add(a.c, add(scale(a.cote, rayon * Math.cos(angle)), scale(a.haut, rayon * Math.sin(angle))));
    const out: Segment[] = [];
    for (let i = 0; i < N; i++) {
      const g = 0.3 + 0.14 * r();
      const [de, vers] = [(i / N) * 2 * Math.PI, ((i + 0.84) / N) * 2 * Math.PI];
      const ecart = A.rayon_m + 0.35 + 0.12 * r();
      out.push({ a: pt(de, ecart), b: pt(vers, ecart), ra: g, rb: g * 0.85, matiere: 'pierre' });
    }
    // Un fil tisserand court dans la gorge des pierres : c'est lui qui tient l'eau debout.
    for (let i = 0; i < 28; i++)
      out.push({
        a: pt((i / 28) * 2 * Math.PI, A.rayon_m),
        b: pt(((i + 1) / 28) * 2 * Math.PI, A.rayon_m),
        ra: 0.05,
        rb: 0.05,
        matiere: 'lueur',
      });
    return out;
  }

  /** Le segment `avant` → `apres` traverse-t-il un disque ? Rend de quoi passer à l'autre bout. */
  franchir(
    avant: Vec3,
    apres: Vec3,
  ): { p: Vec3; tourner: (v: Vec3) => Vec3; sortie: AnneauEau } | null {
    for (const [i, a] of this.anneaux.entries()) {
      const za = dot(sub(avant, a.c), a.aval);
      const zb = dot(sub(apres, a.c), a.aval);
      if (za * zb > 0 || za === zb) continue;
      // En aval on n'entre que dans le sens du courant ; en amont, qu'à contre-courant.
      if (i === 0 ? zb < za : zb > za) continue;
      const q = sub(add(avant, scale(sub(apres, avant), za / (za - zb))), a.c);
      if (Math.hypot(dot(q, a.cote), dot(q, a.haut)) > VILLAGE.anneaux.rayon_m) continue;
      const s = this.anneaux[i === 0 ? 1 : 0]!;
      const tourner = (v: Vec3): Vec3 =>
        add(
          scale(s.cote, dot(v, a.cote)),
          add(scale(s.haut, dot(v, a.haut)), scale(s.aval, dot(v, a.aval))),
        );
      // Un pas au-delà du disque : on ne retombe pas dedans en reprenant pied.
      const elan = scale(s.aval, i === 0 ? 0.4 : -0.4);
      return { p: add(add(s.c, elan), tourner(sub(apres, a.c))), tourner, sortie: s };
    }
    return null;
  }
}
