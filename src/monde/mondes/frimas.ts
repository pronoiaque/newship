/**
 * Frimas (EVO-16) : une banquise de plaques, de crêtes et de failles, sans océan ouvert, où les aurores
 * dressent un labyrinthe de murs de givre. Le relief et son champ de distance ; les rideaux sont dans
 * `aurores.ts`, les lieux bâtis dans `ouvragesFrimas.ts`.
 *
 * Le sol sec (sans mur ni fente tardive) est maillé une fois. Chaque sommet porte en plus un seul
 * nombre : la hauteur du mur qui s'y dressera (positif) ou la profondeur de la fente qui s'y ouvrira à
 * 18:00 (négatif). Le shader fait le reste.
 */
import { FRIMAS } from '../../config/valeurs';
import { type Vec3, cross, dot, length, normalize, scale, v3 } from '../../physics/vec3';
import { Bruit, hachage } from '../forme/bruit';
import type { Ecorce, RGB } from '../forme/formes';
import { RepereCombe } from '../village/repere';
import { Aurores } from './aurores';
import { Cellules } from './cellules';
import { type Cale, OuvragesFrimas, SITES } from './ouvragesFrimas';

const F = FRIMAS;
const lisse = (a: number, b: number, x: number): number => {
  const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return c * c * (3 - 2 * c);
};

/** Rampe droite aux deux bouts arrondis : à même hauteur, un quart moins raide que `lisse`. */
const rampe = (x: number): number => {
  const r = 0.16;
  const c = Math.min(1, Math.max(0, x));
  const u = Math.min(c, 1 - c);
  const y = u < r ? (u * u) / (2 * r * (1 - r)) : (u - r / 2) / (1 - r);
  return c < 0.5 ? y : 1 - y;
};

/** Ce qui ne change jamais en un point : de quoi calculer le sol à toute heure. */
interface Lit {
  /** Hauteur du sol, failles non comprises (m). */
  h: number;
  /** Hauteur du mur quand il est debout (m). */
  mur: number;
  /** Distance au bord de plaque, demi-largeurs de la faille et de la fente de 18:00 (m). */
  bord: number;
  faille: number;
  fente: number;
}

/** Terrain aplani autour d'un lieu. */
interface Plat {
  rep: RepereCombe;
  cos: number;
  h: number;
  /** Rayon du plat, puis du fondu (m). */
  dedans: number;
  dehors: number;
}

export class Banquise {
  readonly aurores: Aurores;
  readonly ouvrages: OuvragesFrimas;
  private readonly bruit = new Bruit(hachage('banquise'));
  private readonly plaques: Cellules;
  private readonly salles: Cellules;
  private readonly plats = new Map<string, Plat>();
  /** Ouverture de l'amphithéâtre, tournée vers les Aurores-fils. */
  private readonly ouvert: readonly [number, number];

  constructor(
    readonly R: number,
    lieux: ReadonlyMap<string, Vec3>,
    cede_s: number,
  ) {
    this.aurores = new Aurores(normalize(lieux.get('fr2')!), cede_s);
    this.plaques = new Cellules('frimas-plaques', R, F.plaque_m);
    this.salles = new Cellules('frimas-salles', R, F.salle_m);
    for (const [id, s] of Object.entries(SITES)) {
      const c = s.dir ?? normalize(lieux.get(id)!);
      const [dedans, dehors] = s.plat;
      const cos = Math.cos((dehors + 45) / R);
      this.plats.set(id, { rep: new RepereCombe(c, R), cos, h: this.houle(c), dedans, dehors });
    }
    const v = this.plats.get('fr8')!.rep.local(this.aurores.pole);
    this.ouvert = [v.x / v.s, v.z / v.s];
    this.ouvrages = new OuvragesFrimas(R, (id) => this.cale(id), this.aurores);
  }

  /** Repère d'un lieu : (x, z) en mètres au sol, `h` au-dessus de son plat. */
  private cale(id: string): Cale {
    const { rep, h } = this.plats.get(id)!;
    return { rep, sol: h, pt: (x, z, y) => scale(rep.dir(x, z), this.R + h + y) };
  }

  private houle(d: Vec3): number {
    return F.houle_m * this.bruit.fbm(d.x * 3.1 + 5, d.y * 3.1, d.z * 3.1, 2);
  }

  lit(d: Vec3): Lit {
    const B = this.bruit;
    const { x, y, z } = d;
    let h = this.houle(d);
    const bord = this.plaques.bord(d);
    /** Loin des lieux : 1. Tout près : ni mur, ni crête, ni faille. */
    let libre = 1;
    let creux = 0;
    let dresse = 0;
    for (const [id, p] of this.plats) {
      if (dot(d, p.rep.n) < p.cos) continue;
      const l = p.rep.local(d);
      const w = 1 - lisse(p.dedans, p.dehors, l.s);
      h += (p.h - h) * w;
      libre *= lisse(p.dehors - 4, p.dehors + 40, l.s);
      if (id === 'fr8') creux = this.gradins(l.x, l.z, l.s);
      if (id === 'fr4') dresse = this.ouvrages.ascenseur(l.x, l.z);
    }
    h += creux;
    // Failles et crêtes se partagent les bords des plaques : ici l'une, là l'autre.
    const n = B.n3(x * 7 + 31, y * 7, z * 7);
    const faille = F.failleDemi_m * lisse(0.12, 0.42, n) * libre;
    // Murs : ils suivent les bords des grandes salles, avec des brèches là où le bruit est bas.
    let mur = 0;
    let loin = 99;
    if (libre > 0) {
      const v = this.aurores.vitesse(d, this.R);
      const m = B.n3(x * 5.2 + 3, y * 5.2 + 17, z * 5.2);
      const haut = Math.min(F.murMax_m, F.murParVitesse * v) * libre * lisse(-0.35, 0.3, m);
      const plein = haut * (F.murMin_m / F.murMax_m + (1 - F.murMin_m / F.murMax_m) * lisse(-0.1, 0.55, m)); // prettier-ignore
      const s = this.salles.bord(d);
      const base = Math.max(14, plein * F.murBase);
      loin = s - base;
      mur = plein * (1 - rampe(s / base));
    }
    mur = Math.max(mur, dresse);
    // Une crête s'efface au pied d'un mur : leurs pentes s'ajouteraient.
    const crete = F.crete_m * lisse(0.02, -0.4, n) * libre * lisse(0, 12, loin);
    if (crete > 0 && bord < F.creteDemi_m) h += crete * (1 - lisse(0, F.creteDemi_m, bord));
    // 18:00 : d'autres bords s'ouvrent, jamais sous un mur.
    const fente =
      F.failleTard_m * lisse(0.16, 0.04, Math.abs(n + 0.06)) * libre * lisse(0, 10, loin);
    return { h, mur, bord, faille, fente };
  }

  /** Talus de l'amphithéâtre de glace (fr8). */
  private gradins(x: number, z: number, s: number): number {
    const face = (x * this.ouvert[0] + z * this.ouvert[1]) / Math.max(s, 1e-3);
    const talus = lisse(30, 44, s) * lisse(64, 50, s);
    return F.cimetiere.talus_m * talus * (1 - lisse(0.55, 0.9, face));
  }

  /**
   * Hauteur du sol ; `t` nul : sol sec, celui que l'on maille. Le puits de l'Île n'y est
   * pas creusé : le shader y perce le sol dessiné.
   */
  sol(d: Vec3, t: number | null): number {
    const l = this.lit(d);
    let h = l.h - F.faillePente * Math.max(0, l.faille - l.bord);
    if (t !== null) h += this.leve(l, d, t);
    return h;
  }

  private leve(l: Lit, d: Vec3, t: number): number {
    if (l.mur > 0) return l.mur * this.aurores.pouls(d, t);
    const f = l.fente - l.bord;
    return f > 0 ? -F.faillePente * f * this.aurores.fente(t) : 0;
  }

  /** Le puits sous l'Île de cristal : elle le bouche jusqu'à 18:00. */
  private puits(d: Vec3): number {
    const s = this.plats.get('fr3')!.rep.local(d).s;
    return s < F.ile.rayon_m + F.ile.jeu_m ? F.ile.puits_m : 0;
  }

  hauteur(d: Vec3, t: number): number {
    const s = this.plats.get('fr3')!.rep.local(d).s;
    if (s < F.ile.rayon_m)
      return this.plats.get('fr3')!.h - F.ile.enfonce_m * this.aurores.enfonce(t);
    return this.sol(d, t) - this.puits(d);
  }

  /** Distance signée au sol, aux murs, aux failles et aux ouvrages. */
  sdf(p: Vec3, t: number | null): number {
    return Math.min(this.sdfSol(p, t), this.ouvrages.sdf(p, t));
  }

  /** Part dressée du mur ; à plat pour le sol sec. */
  private pouls(d: Vec3, t: number | null): number {
    return t === null ? 0 : this.aurores.pouls(d, t);
  }

  private sdfSol(p: Vec3, t: number | null): number {
    const r = Math.max(length(p), 1e-6);
    const d = scale(p, 1 / r);
    const l = this.lit(d);
    const h = l.h + (l.mur > 0 ? l.mur * this.pouls(d, t) : 0);
    const y = r - this.R - h;
    let s = y * this.pente(d, t, h, y);
    // Les failles se ferment en coin : leurs parois sont deux plans, on en sait la vraie distance.
    const coin = (demi: number, raide: number): void => {
      if (demi > 0 && raide > 0.01)
        s = Math.max(s, (y + raide * (demi - l.bord)) / Math.hypot(1, 1.08 * raide));
    };
    coin(l.faille, F.faillePente);
    if (l.fente > 0 && t !== null) coin(l.fente, F.faillePente * this.aurores.fente(t));
    const { rep, h: h3 } = this.plats.get('fr3')!;
    if (dot(d, rep.n) > 0.99) {
      const bord = rep.local(d).s - F.ile.rayon_m - F.ile.jeu_m;
      s = Math.max(s, -Math.max(bord, this.R + h3 - F.ile.puits_m - r));
    }
    return s;
  }

  /** Près du sol, le champ est corrigé de la pente sous les pieds ; plus haut, il reste prudent. */
  private pente(d: Vec3, t: number | null, h: number, y: number): number {
    const w = lisse(F.ras_m, 0, Math.abs(y));
    if (w <= 0) return F.facteur;
    const e = 0.4 / this.R;
    const u = normalize(Math.abs(d.y) < 0.9 ? v3(d.z, 0, -d.x) : v3(0, -d.z, d.y));
    const v = cross(d, u);
    const H = (a: Vec3): number => {
      const q = normalize(v3(d.x + a.x * e, d.y + a.y * e, d.z + a.z * e));
      const l = this.lit(q);
      return l.h + (l.mur > 0 ? l.mur * this.pouls(q, t) : 0);
    };
    const g = Math.hypot(H(u) - h, H(v) - h) / 0.4;
    return F.facteur + (1 / Math.hypot(1, 1.05 * g) - F.facteur) * w;
  }

  /**
   * Vitesse (m/s) du sol sous les pieds, sur le pas qui s'achève à `t`. Le givre pousse droit vers le
   * ciel : on monte avec lui sans glisser de côté.
   */
  vitesse(p: Vec3, t: number, dt: number): Vec3 {
    const r = length(p);
    const d = scale(p, 1 / r);
    const avant = this.hauteur(d, t - dt);
    const apres = this.hauteur(d, t);
    const y = r - this.R;
    // Sur un plancher ou une aiguille : rien ne bouge.
    if (dt <= 0 || Math.min(Math.abs(y - avant), Math.abs(y - apres)) > 0.5) return v3();
    return scale(d, (apres - avant) / dt);
  }

  /** Profondeur (m) sous le bord d'une faille ou du puits ; 0 en surface. */
  profondeur(p: Vec3, t: number): number {
    const r = length(p);
    const d = scale(p, 1 / r);
    const l = this.lit(d);
    const h = l.h + (l.mur > 0 ? l.mur * this.aurores.pouls(d, t) : 0);
    return Math.max(0, this.R + h - r);
  }

  /** Le froid en ce point : jusqu'où la visière givre, et en combien de temps (s). */
  froid(p: Vec3, t: number): { part: number; temps_s: number } {
    if (this.profondeur(p, t) > F.gouffre_m) return { part: 1, temps_s: F.gouffre_s };
    if (this.ouvrages.abrite(p, t)) return { part: 0, temps_s: 1 };
    return { part: F.visiere, temps_s: F.visiere_s };
  }

  /** Pas d'objet posé là où le sol bouge, s'ouvre, ou porte un ouvrage. */
  occupe(p: Vec3): boolean {
    const d = normalize(p);
    const l = this.lit(d);
    return (
      l.mur > 0.2 ||
      l.bord < Math.max(l.faille, l.fente) + 1.5 ||
      this.puits(d) > 0 ||
      this.ouvrages.occupe(p)
    );
  }

  /**
   * Ce que le shader doit savoir, rangé dans la couleur des sommets : distances aux deux sortes de
   * failles et place du mur. Une distance s'interpole bien, même sur une grande tuile.
   */
  couleur(p: Vec3): RGB {
    const l = this.lit(normalize(p));
    const c = (x: number): number => Math.min(1, Math.max(0, x));
    return [
      c((l.bord - l.faille + 4) / 16),
      c((l.bord - (l.fente > 0 ? l.fente : -4) + 4) / 16),
      c(l.mur / F.murMax_m),
    ];
  }

  /**
   * Grille S × S de sommets `pts` (sol sec) : la grille murs debout, et le nombre de chaque sommet.
   * `milieu(i, j)` : milieu de la cellule (i, j), pour ne jamais dessiner le sol au-dessus du vrai.
   */
  manteau(
    pts: readonly Vec3[],
    S: number,
    milieu: (i: number, j: number) => Vec3,
  ): { plein: Vec3[]; codes: Float32Array } {
    const lire = (d: Vec3): number => {
      const l = this.lit(d);
      return l.mur > 0 ? l.mur : -F.faillePente * Math.max(0, l.fente - l.bord);
    };
    const codes = new Float32Array(S * S);
    pts.forEach((p, q) => (codes[q] = lire(normalize(p))));
    const moins = new Float32Array(S * S);
    for (let j = 0; j + 1 < S; j++)
      for (let i = 0; i + 1 < S; i++) {
        const coins = [j * S + i, j * S + i + 1, (j + 1) * S + i, (j + 1) * S + i + 1];
        if (coins.every((q) => codes[q] === 0)) continue;
        const f = coins.reduce((s, q) => s + codes[q]!, 0) / 4 - lire(milieu(i, j));
        if (f > 0.02) for (const q of coins) moins[q] = Math.max(moins[q]!, f);
      }
    for (let q = 0; q < S * S; q++) {
      const w = codes[q]!;
      codes[q] = w > 0 ? Math.max(0, w - moins[q]!) : w < 0 ? w - moins[q]! : 0;
    }
    const plein = pts.map((p, q) => scale(p, 1 + codes[q]! / length(p)));
    return { plein, codes };
  }
}

/** Donne à l'écorce nue de Frimas sa banquise, ses murs et ses lieux. */
export function habillerFrimas(e: Ecorce, lieux: ReadonlyMap<string, Vec3>, cede_s: number): void {
  const b = new Banquise(e.rayon, lieux, cede_s);
  e.banquise = b;
  e.facteur = F.facteur;
  e.hauteur = (d, t) => b.hauteur(d, t);
  e.hauteurSansCreusements = e.hauteur;
  e.sdf = (p, t) => b.sdf(p, t);
  e.couleur = (p) => b.couleur(p);
  e.structures = b.ouvrages.fixes;
  e.ancres = b.ouvrages.ancres;
  e.exclureVegetation = (p) => b.occupe(p);
  // Le sol que l'on maille et où l'on pose ce qui ne bouge pas : à plat, avant toute fente.
  const sec = Object.create(e) as Ecorce;
  Object.defineProperties(sec, {
    banquise: { value: undefined },
    hauteur: { value: (d: Vec3) => b.sol(d, null) },
    sdf: { value: (p: Vec3) => b.sdf(p, null) },
  });
  e.sec = sec;
  const haut = Math.max(F.murMax_m + F.houle_m + F.crete_m, b.ouvrages.altitudeMax) + 1;
  (e as { rayonEnglobant: number }).rayonEnglobant = e.rayon + haut;
}
