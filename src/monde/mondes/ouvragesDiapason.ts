/** Ouvrages de Diapason, dehors (EVO-08) : Orgues de quartz, Salle des diapasons, Pont de prismes. */
import { DIAPASON } from '../../config/valeurs';
import { type Vec3, add, length, normalize, scale, sub } from '../../physics/vec3';
import type { Chant } from '../chant';
import { alea, hachage } from '../forme/bruit';
import type { Gouffre } from './gouffre';
import { cenotaphe, champPrismes } from './lieuxDiapason';
import { Chantier, type Matiere, type Segment, Structures } from './structures';

const O = DIAPASON.ouvrages;
const TOUR = 2 * Math.PI;

/** Ce qui s'allume avec le Chant : `figure` = rang de la note, ou null (toutes). */
export interface Lueur {
  figure: number | null;
  segments: Segment[];
  /** Éclat gardé hors du Chant, s'il doit se lire en plein jour. */
  repos?: number;
}

export class OuvragesDiapason {
  readonly fixes: Structures;
  readonly lueurs: Lueur[] = [];
  /** Tablier du Pont : de la lumière, solide pendant le Chant de sa figure. */
  readonly pont: Structures;
  /** Où l'on attend le Pont. */
  readonly quai: Vec3;

  constructor(
    private readonly R: number,
    private readonly sol: (d: Vec3) => number,
    private readonly chant: Chant,
    lieux: ReadonlyMap<string, Vec3>,
    gouffre: Gouffre,
  ) {
    const [di1, di2, di6, di7] = ['di1', 'di2', 'di6', 'di7'].map((id) => normalize(lieux.get(id)!)) as [Vec3, Vec3, Vec3, Vec3]; // prettier-ignore
    const orgues = this.orgues(di1, di2);
    const salle = this.salle(di7);
    const { quais, tablier } = this.franchir(di6, gouffre);
    const prismes = champPrismes(lieux.get('di4')!, R, sol);
    this.lueurs.push(...prismes.lueurs);
    const quai = -DIAPASON.gouffre.large_m / 2 - 6;
    this.quai = scale(gouffre.dir(quai, 0), R + gouffre.h0 + 0.55);
    this.fixes = new Structures(
      [orgues, salle, quais, prismes.c, cenotaphe(lieux.get('di14')!, R, sol)].map((c) =>
        c.finir(),
      ),
      R,
    );
    this.pont = new Structures([tablier.finir()], R);
  }

  /** Le Pont porte-t-il à l'instant `t` ? */
  porte(t: number): boolean {
    const e = this.chant.etat(t);
    return e.actif && e.figure === DIAPASON.figures[O.pontFigure];
  }

  sdf(p: Vec3, t: number): number {
    const s = this.fixes.sdf(p);
    return this.porte(t) ? Math.min(s, this.pont.sdf(p)) : s;
  }

  /** Emprise au sol : ni objet ni monument. */
  occupe(p: Vec3): boolean {
    return this.fixes.sdf(p) < 1.5 || this.pont.sdf(p) < 1.5;
  }

  /** Soixante tubes en trois rangs, comme les tuyaux d'un orgue ouvert vers la Faille. */
  private orgues(centre: Vec3, vers: Vec3): Chantier {
    const c = new Chantier('orgues', centre, this.R, this.sol, vers);
    const r = alea(hachage('orgues'));
    const lueur: Lueur = { figure: null, segments: [] };
    O.orguesRangs.forEach(([rayon, nombre], rang) => {
      for (let i = 0; i < nombre; i++) {
        const k = (i + 0.5) / nombre - 0.5;
        const a = Math.PI + k * O.orguesArc_rad;
        // Les plus hauts au milieu du buffet, et d'un rang à l'autre.
        const part = (1 - Math.abs(2 * k)) * 0.62 + rang * 0.14 + 0.1 * r();
        const h = O.orguesHaut_m[0] + (O.orguesHaut_m[1] - O.orguesHaut_m[0]) * part;
        const gros = 0.85 + 0.7 * part;
        const [x, z] = [rayon * Math.cos(a), rayon * Math.sin(a)];
        const penche = 1 + (h * 0.05) / rayon;
        const pied = c.pt(x, z, -2);
        const tete = add(c.pt(x * penche, z * penche, 0), scale(normalize(pied), h));
        c.fil(pied, tete, gros, 'quartz', gros * 0.82);
        lueur.segments.push(anneau(pied, tete, 0.93, gros * 0.82 + 0.12));
      }
    });
    this.lueurs.push(lueur);
    return c;
  }

  /** Douze fourches en cercle, accordées aux cinq figures : la plus grave est la plus haute. */
  private salle(centre: Vec3): Chantier {
    const c = new Chantier('salle-diapasons', centre, this.R, this.sol);
    const notes = DIAPASON.figures.map((f) => f.note);
    const [bas, haut] = [Math.min(...notes), Math.max(...notes)];
    const lueurs = notes.map((_, figure): Lueur => ({ figure, segments: [] }));
    for (let i = 0; i < O.fourches; i++) {
      const figure = i % notes.length;
      const grave = (haut - notes[figure]!) / (haut - bas);
      const H = O.fourchesHaut_m[0] + (O.fourchesHaut_m[1] - O.fourchesHaut_m[0]) * grave;
      const a = (i / O.fourches) * TOUR;
      const pied = c.pt(O.salle_m * Math.cos(a), O.salle_m * Math.sin(a), -1.5);
      const n = normalize(pied);
      const cote = normalize(sub(c.pt(O.salle_m * Math.cos(a + 0.05), O.salle_m * Math.sin(a + 0.05), -1.5), pied)); // prettier-ignore
      const w = 1.7 + 0.9 * grave;
      const q = (x: number, h: number): Vec3 => add(pied, add(scale(n, h), scale(cote, x)));
      const fond = H * 0.24;
      c.fil(pied, q(0, fond), 1.15, 'quartz', 0.95);
      const arc = (k: number): Vec3 => q(-w * Math.cos(k * Math.PI), fond + w * (1 - Math.sin(k * Math.PI))); // prettier-ignore
      for (let k = 0; k < 6; k++) c.fil(arc(k / 6), arc((k + 1) / 6), 0.85, 'quartz');
      for (const s of [-1, 1]) {
        c.fil(q(s * w, fond + w), q(s * w, H), 0.85, 'quartz', 0.6);
        // Un trait de lumière sur chaque branche, au-dessus des têtes comme à hauteur d'yeux.
        lueurs[figure]!.segments.push(
          { a: q(s * (w - 0.7), H * 0.55), b: q(s * (w - 0.52), H * 0.96), ra: 0.3, rb: 0.24, matiere: 'lueur' }, // prettier-ignore
          anneau(q(s * w, fond + w), q(s * w, H), 0.02, 0.98),
        );
      }
    }
    this.lueurs.push(...lueurs);
    return c;
  }

  /**
   * Le Pont : rien entre les deux quais, sauf pendant un Chant sur trois. Les quais de quartz ne
   * s'ouvrent jamais ; ils dépassent le ventre qui s'ouvre au même moment sous le gouffre.
   */
  private franchir(centre: Vec3, g: Gouffre): { quais: Chantier; tablier: Chantier } {
    const quais = new Chantier('pont-quais', centre, this.R, this.sol);
    const tablier = new Chantier('pont-tablier', centre, this.R, this.sol);
    const bout = DIAPASON.gouffre.large_m / 2;
    const r = this.R + g.h0;
    const a = (x: number, z: number, h = 0): Vec3 => scale(g.dir(x, z), r + h);
    // Prismes couchés côte à côte, au-dessus du sol même quand le Chant le soulève. Le quai
    // redescend à son bout : on y monte sans sauter.
    const lame = (c: Chantier, de: number, vers2: number, demi: number, m: Matiere): void => {
      const n = Math.ceil(Math.abs(vers2 - de) / 6);
      for (let z = -demi; z <= demi + 0.01; z += 0.7)
        for (let i = 0; i < n; i++) {
          const x = (k: number): number => de + ((vers2 - de) * k) / n;
          c.fil(a(x(i), z, 0), a(x(i + 1), z, m === 'quartz' && i === n - 1 ? -0.6 : 0), 0.5, m);
        }
    };
    lame(tablier, -bout, bout, 1.4, 'prisme');
    const portes: Lueur = { figure: O.pontFigure, segments: [] };
    for (const s of [-1, 1]) {
      lame(quais, s * (bout - 1.5), s * (g.rive + 6), 2.1, 'quartz');
      // Deux aiguilles gardent chaque bout ; elles portent la couleur de la figure.
      for (const z of [-4.2, 4.2]) {
        const pied = a(s * (bout + 3), z, -2);
        const tete = a(s * (bout + 3), z * 0.82, 11);
        quais.fil(pied, tete, 1.1, 'quartz', 0.35);
        portes.segments.push(anneau(pied, tete, 0.62, 0.78));
      }
    }
    this.lueurs.push(portes);
    return { quais, tablier };
  }
}

/** Bague lumineuse autour d'un tube, à la hauteur relative `k`. */
function anneau(a: Vec3, b: Vec3, k: number, r: number): Segment {
  const axe = sub(b, a);
  const l = length(axe);
  const p = add(a, scale(axe, k));
  return { a: p, b: add(p, scale(axe, 0.35 / l)), ra: r, rb: r, matiere: 'lueur' };
}
