/**
 * La cavité de Diapason (EVO-08, sprint 3) : le Cœur à cannelures (di3), l'Oculus d'où l'on comprend que
 * le ciel est un sol (di9), le collet des Racines (di10), la Chambre d'écoute (di11), et la Brèche.
 */
import { DIAPASON } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, scale, sub } from '../../physics/vec3';
import { dirLatLon } from '../forme/repereCorps';
import { Breche } from './breche';
import type { Croute } from './croute';
import { PIEDS_RACINES } from './diapason';
import { ObjetsCavite } from './objetsCavite';
import { Prisonnier } from './prisonnier';
import { Chantier, type Ouvrage, type Segment } from './structures';

const C = DIAPASON.cavite;
const TOUR = 2 * Math.PI;
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Rayon du Cœur dans une direction : seize cannelures qui ondulent. Le dessin lit la même formule. */
export function rayonCoeur(d: Vec3): number {
  const a = Math.atan2(d.z, d.x);
  const lat = Math.min(1, Math.max(-1, d.y));
  // cos(3b), avec b = angle au pôle.
  const onde = 4 * lat ** 3 - 3 * lat;
  const pli = Math.abs(Math.sin((a * C.cannelures) / 2 + 0.6 * onde));
  return DIAPASON.coeur_m - C.cannelure_m * (1 - pli) * Math.sqrt(1 - lat * lat);
}

/** Directions des lieux cachés. */
export const DIR_LIEUX = {
  di3: dirLatLon(24, -60),
  di9: dirLatLon(2, -106.6),
  di11: dirLatLon(-24, -78),
} as const;

/** Distance au sol (m) entre deux directions, sur une sphère de rayon `R`. */
const ecart = (a: Vec3, b: Vec3, R: number): number => {
  const c = dot(a, b);
  return c > 0 ? length(cross(a, b)) * R : Infinity;
};

/** Ce que l'on aménage dans la croûte et dans la cavité. */
export class Cavite {
  readonly breche: Breche;
  readonly prisonnier: Prisonnier;
  readonly objets: ObjetsCavite;
  /** Hauteurs des sols aplanis de di9 et de di11. */
  private readonly h9: number;
  private readonly h11: number;

  constructor(
    private readonly c: Croute,
    di8: Vec3,
    di12: Vec3,
    /** Relief externe, avant tout modelage. */
    relief: (d: Vec3) => number,
  ) {
    const brut = (d: Vec3): number => Math.min(-15, Math.max(-19, c.interne(d)));
    this.h9 = brut(DIR_LIEUX.di9);
    this.h11 = brut(DIR_LIEUX.di11);
    this.breche = new Breche(c.R, di12, relief(di12), C.fondBreche_m);
    c.breche = this.breche;
    this.prisonnier = c.prisonnier = new Prisonnier(c.R, di8, relief(di8));
    c.amenager = (d, h) => this.modeler(d, h);
    this.objets = c.objets = new ObjetsCavite(c, (d, r) => this.occupe(d, r));
  }

  /** Face externe : le sol poli du Prisonnier et le tour de la Brèche. */
  modelerDehors(d: Vec3, h: number): number {
    return this.breche.aplanir(d, this.prisonnier.aplanir(d, h), this.breche.dehors);
  }

  /** Face interne : place prise par un ouvrage, un lieu, une Racine ou la montagne du gouffre. */
  private occupe(d: Vec3, r: number): boolean {
    const { R } = this.c;
    return (
      this.c.renflement(d) > 0.3 ||
      this.breche.bord(d) < 18 + r ||
      ecart(d, DIR_LIEUX.di9, R) < C.oculus_m + 5 + r ||
      ecart(d, DIR_LIEUX.di11, R) < C.gradins * C.gradin_m + C.scene_m + 3 + r ||
      PIEDS_RACINES.some(([lat, lon]) => ecart(d, dirLatLon(lat, lon), R) < 20 + r)
    );
  }

  /** Contact des ouvrages et des objets de la cavité. */
  sdf(p: Vec3, ouvrages: { sdf(p: Vec3): number }): number {
    return Math.min(ouvrages.sdf(p), this.objets.sdf(p));
  }

  /** Sol nu : rien ne pousse ici. */
  nu(d: Vec3): boolean {
    return this.breche.bord(d) < 16 || this.prisonnier.ecart(d) < 8;
  }

  /** Trous des tuiles, couverts par la margelle de la Brèche et par le pan du Prisonnier. */
  touche(d: Vec3, demiAngle: number): boolean {
    return this.breche.touche(d, demiAngle) || this.prisonnier.touche(d, demiAngle);
  }

  percee(p: Vec3, interne: boolean): number {
    const b = this.breche.percee(p);
    return interne ? b : Math.min(b, this.prisonnier.percee(p));
  }

  /** Face interne : l'aire de di9, le creux en gradins de di11, le tour de la Brèche. */
  private modeler(d: Vec3, h: number): number {
    const R = this.c.R;
    const s9 = ecart(d, DIR_LIEUX.di9, R);
    if (s9 < C.oculus_m + 26) h += (this.h9 - h) * lisse((C.oculus_m + 26 - s9) / 18);
    const s11 = ecart(d, DIR_LIEUX.di11, R);
    const bord = C.gradins * C.gradin_m + C.scene_m;
    if (s11 < bord + 26) {
      const creux = this.h11 - C.penteGradins * Math.max(0, Math.min(s11, bord) - C.scene_m);
      h += (creux - h) * lisse((bord + 26 - s11) / 22);
    }
    return this.breche.aplanir(d, h, C.fondBreche_m);
  }

  /** Point du sol de la cavité à (x, z) m du centre du chantier, `h` mètres vers le Cœur. */
  private chantier(nom: string, centre: Vec3, vers?: Vec3): Chantier {
    return new Chantier(nom, centre, this.c.R, (d) => this.c.interne(d), vers);
  }

  ouvrages(): Ouvrage[] {
    return [this.couronne(), this.oculus(), this.ecoute(), ...this.collets(), this.fil()];
  }

  /** di3 : sept aiguilles penchées tiennent la note, une perle qui ne s'éteint jamais. */
  private couronne(): Ouvrage {
    const c = new Chantier('coeur-couronne', DIR_LIEUX.di3, DIAPASON.coeur_m, (d) => rayonCoeur(d) - DIAPASON.coeur_m); // prettier-ignore
    const perle = c.pt(0, 0, C.perle_m);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TOUR;
      const pied = c.pt(5.2 * Math.cos(a), 5.2 * Math.sin(a), -0.8);
      const tete = c.pt(3.1 * Math.cos(a), 3.1 * Math.sin(a), C.perle_m + 2.6 + 0.9 * (i % 2));
      c.fil(pied, tete, 0.55, 'quartz', 0.2);
      c.fil(add(pied, scale(sub(tete, pied), 0.8)), perle, 0.05, 'lueur', 0.09);
    }
    c.fil(add(perle, { x: 0, y: -0.05, z: 0 }), add(perle, { x: 0, y: 0.05, z: 0 }), 0.6, 'lueur');
    return c.finir();
  }

  /** di9 : un anneau levé au-dessus des têtes. De son milieu, il encadre le Cœur. */
  private oculus(): Ouvrage {
    const c = this.chantier('oculus', DIR_LIEUX.di9);
    const H = C.oculusHaut_m;
    const N = 24;
    const q = (a: number, r: number, h: number): Vec3 => c.pt(r * Math.cos(a), r * Math.sin(a), -h);
    for (let i = 0; i < N; i++) {
      const [a, b] = [(i / N) * TOUR, ((i + 1) / N) * TOUR];
      c.fil(q(a, 2.2, H), q(b, 2.2, H), 0.34, 'quartz');
      c.fil(q(a, 1.86, H), q(b, 1.86, H), 0.07, 'lueur');
    }
    for (let i = 0; i < 5; i++) {
      const a = ((i + 0.5) / 5) * TOUR;
      c.fil(q(a, C.oculus_m, -0.9), q(a, 4.6, H * 0.62), 0.62, 'quartz', 0.42);
      c.fil(q(a, 4.6, H * 0.62), q(a, 2.3, H), 0.42, 'quartz', 0.3);
    }
    // Un banc rond où s'allonger, ouvert vers la Faille.
    for (let i = 2; i < 15; i++) c.fil(q((i / 16) * TOUR, 3.4, 0.12), q(((i + 0.8) / 16) * TOUR, 3.4, 0.12), 0.3, 'quartz'); // prettier-ignore
    return c.finir();
  }

  /** di11 : des gradins autour d'un cornet tourné vers le Cœur. */
  private ecoute(): Ouvrage {
    const c = this.chantier('chambre-ecoute', DIR_LIEUX.di11);
    const q = (a: number, r: number, h: number): Vec3 => c.pt(r * Math.cos(a), r * Math.sin(a), -h);
    // Trois allées montent entre les bancs : on n'enjambe rien.
    for (let g = 0; g < C.gradins; g++) {
      const r = C.scene_m + (g + 0.5) * C.gradin_m;
      for (let s = 0; s < 3; s++) {
        const [a0, a1] = [(s / 3) * TOUR + 1.5 / r, ((s + 1) / 3) * TOUR - 1.5 / r];
        const n = Math.ceil(((a1 - a0) * r) / 2.4);
        const a = (k: number): number => a0 + ((a1 - a0) * k) / n;
        for (let k = 0; k < n; k++) c.fil(q(a(k), r, 0.05), q(a(k + 1), r, 0.05), 0.42, 'quartz');
      }
    }
    // Le cornet s'évase vers le Cœur ; on se tient dessous.
    const bague = (k: number): [number, number] => [0.7 + 3.4 * k ** 1.8, 2.6 + 6.4 * k];
    for (const k of [0, 0.25, 0.5, 0.75, 1]) {
      const [r, h] = bague(k);
      const lueur = k === 0 || k === 1;
      const N = 18;
      for (let i = 0; i < N; i++) c.fil(q((i / N) * TOUR, r, h), q(((i + 1) / N) * TOUR, r, h), lueur ? 0.1 : 0.15, lueur ? 'lueur' : 'quartz'); // prettier-ignore
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TOUR;
      const [n, pts] = [6, (k: number) => bague(k)];
      for (let k = 0; k < n; k++) {
        const [[r0, h0], [r1, h1]] = [pts(k / n), pts((k + 1) / n)];
        c.fil(q(a, r0, h0), q(a, r1, h1), 0.13, 'quartz', 0.13);
      }
      if (i % 3 === 0) c.fil(q(a, 3.6, -0.6), q(a, 0.85, 2.9), 0.2, 'quartz', 0.16);
    }
    return c.finir();
  }

  /** di10 : au pied de chaque Racine, un collet qui s'étale dans le cristal. */
  private collets(): Ouvrage[] {
    return PIEDS_RACINES.map(([lat, lon], i) => {
      const c = this.chantier(`collet-${i}`, dirLatLon(lat, lon));
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TOUR + 0.35 * Math.sin(k * 5 + i);
        const L = 9 + 5 * Math.abs(Math.sin(k * 2.3 + i));
        const q = (s: number): Vec3 => {
          const b = a + 0.5 * s * s * (k % 2 ? 1 : -1);
          return c.pt(L * s * Math.cos(b), L * s * Math.sin(b), 0.28 + 0.1 * s);
        };
        for (let s = 0; s < 5; s++) c.fil(q(0.08 + (s / 5) * 0.92), q(0.08 + ((s + 1) / 5) * 0.92), 0.42 - 0.03 * s, 'lueur', 0.39 - 0.03 * s); // prettier-ignore
      }
      return c.finir();
    });
  }

  /** Le long de la Brèche, une veine claire montre la paroi qui porte. */
  private fil(): Ouvrage {
    const b = this.breche;
    const segments: Segment[] = [];
    for (const z of [-3.2, 3.2])
      for (let i = 1; i < 12; i++) {
        const p = b.paroi(i / 12, z);
        segments.push({ a: p, b: b.paroi((i + 0.35) / 12, z), ra: 0.1, rb: 0.1, matiere: 'lueur' });
      }
    for (const [h, s] of [
      [b.dehors, 1],
      [b.dedans, -1],
    ] as const)
      for (const z of [-3.2, 3.2])
        for (const u of [-7, -10]) {
          const d = b.dir(u, z);
          const pied = scale(d, b.R + h - s * 0.5);
          const tete = scale(d, b.R + h + s * (u < -8 ? 3.4 : 2.2));
          segments.push({ a: pied, b: tete, ra: 0.36, rb: 0.18, matiere: 'quartz' });
          segments.push({ a: tete, b: scale(d, b.R + h + s * (u < -8 ? 3.7 : 2.5)), ra: 0.2, rb: 0.12, matiere: 'lueur' }); // prettier-ignore
        }
    const centre = b.paroi(0.5);
    const rayon = Math.max(...segments.flatMap((g) => [g.a, g.b].map((p) => length(sub(p, centre)) + 0.5))); // prettier-ignore
    return { nom: 'breche-fil', centre, rayon, segments };
  }

  /** Lieux de la cavité et de la Brèche, posés sur leur vrai sol. */
  ancres(m: Map<string, Vec3>): Map<string, Vec3> {
    m.set('di3', scale(DIR_LIEUX.di3, rayonCoeur(DIR_LIEUX.di3)));
    m.set('di9', this.c.poserDedans(DIR_LIEUX.di9, 0));
    m.set('di11', this.c.poserDedans(DIR_LIEUX.di11, 0));
    m.set('di12', scale(this.breche.dir(-8, 0), this.c.R + this.breche.dehors));
    return m;
  }
}
