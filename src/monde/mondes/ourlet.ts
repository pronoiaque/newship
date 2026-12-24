/**
 * Le sol d'Ourlet (EVO-11) : une étoffe plissée. Les plis sont ronds en crête et pincés au creux ;
 * chaque chute y lance une onde qui fait le tour de la planète. Le shader du sol
 * (`src/rendu/materiaux/ourlet.ts`) lève l'onde avec la même formule : on ne remaille jamais.
 */
import { OURLET } from '../../config/valeurs';
import { type Vec3, distance, dot, length, normalize, scale } from '../../physics/vec3';
import { Bruit } from '../forme/bruit';
import type { AnneauOurlet, PanLache } from './anneauOurlet';

const P = OURLET.plis;
const O = OURLET.onde;
const W = OURLET.puits;
const sat = (x: number): number => Math.min(1, Math.max(0, x));
const lisse = (x: number): number => {
  const c = sat(x);
  return c * c * (3 - 2 * c);
};

const bruit = new Bruit(1107);
/** Travers des deux trains de plis : presque perpendiculaires. */
const GRAND = normalize({ x: 0.52, y: 0.78, z: -0.35 });
const PETIT = normalize({ x: -0.62, y: 0.1, z: 0.78 });

/** Un pli : 0 au fond du creux, pincé ; 1 sur la crête, ronde. */
function pli(phase: number): number {
  const s = Math.sin(Math.PI * phase);
  const e = P.pince;
  return (Math.sqrt(s * s + e * e) - e) / (Math.sqrt(1 + e * e) - e);
}

/** Relief nu, en mètres autour du rayon nominal, et place sur le grand pli (0 : creux, 1 : crête). */
export function plisOurlet(d: Vec3, R: number): { h: number; crete: number } {
  const b = bruit;
  // Les plis se tordent, se rejoignent et se séparent.
  const w1 = 42 * b.n3(d.x * 2.1, d.y * 2.1, d.z * 2.1) + 13 * b.n3(d.x * 5.3 + 9, d.y * 5.3, d.z * 5.3); // prettier-ignore
  const w2 = 22 * b.n3(d.x * 3.7, d.y * 3.7 + 5, d.z * 3.7);
  const force = 0.95 + 0.6 * b.n3(d.x * 2.6 + 3, d.y * 2.6, d.z * 2.6 - 7);
  const crete = pli((R * dot(d, GRAND) + w1) / P.grandPas_m);
  const petit = pli((R * dot(d, PETIT) + w2) / P.petitPas_m);
  // Le petit train s'efface au fond des creux : l'étoffe y est tendue.
  const h = P.grand_m * force * (crete - 0.6) + P.petit_m * (petit - 0.5) * (0.35 + 0.65 * crete);
  return { h, crete };
}

export class SolOurlet {
  private readonly nus: { dir: Vec3; rayon: number; cos: number }[] = [];
  /** Bouches des puits : le sol y est à plat, à cette altitude (m). */
  readonly bouches: { lacher: PanLache; altitude: number }[];
  /** Part du soleil déjà ôtée à la lumière de la scène, à la place de l'œil : le sol en tient compte. */
  clarteOeil = 1;

  constructor(
    readonly anneau: AnneauOurlet,
    readonly rayon: number,
  ) {
    this.bouches = anneau.lachers.map((lacher) => {
      this.proteger(lacher.dir, W.plat_m);
      return { lacher, altitude: plisOurlet(lacher.dir, rayon).h };
    });
  }

  /** Autour de ce qui est bâti, l'onde passe dessous sans lever le sol. */
  proteger(dir: Vec3, rayon_m: number): void {
    this.nus.push({ dir: normalize(dir), rayon: rayon_m, cos: Math.cos((rayon_m + 30) / this.rayon) }); // prettier-ignore
  }

  /** Aplanit la bouche des puits. */
  modeler(d: Vec3, h: number): number {
    for (const b of this.bouches) {
      const c = dot(d, b.lacher.dir);
      if (c < 0.98) continue;
      const s = Math.acos(Math.min(1, c)) * this.rayon;
      h += (b.altitude - h) * lisse(1 - (s - W.plat_m) / W.fondu_m);
    }
    return h;
  }

  /** Part de l'onde que reçoit ce point : 0 près de ce qui est bâti, 1 ailleurs. */
  souplesse(d: Vec3): number {
    let k = 1;
    for (const q of this.nus) {
      const c = dot(d, q.dir);
      if (c <= q.cos) continue;
      k *= lisse((Math.acos(Math.min(1, c)) * this.rayon - q.rayon) / 30);
      if (k === 0) return 0;
    }
    return k;
  }

  /** L'onde en route : d'où elle part, où est son front (m), sa hauteur (m). */
  front(t: number): { dir: Vec3; front: number; hauteur: number } | null {
    for (const { lacher } of this.bouches) {
      const s = t - lacher.tImpact;
      if (s <= 0 || s >= O.duree_s) continue;
      return {
        dir: lacher.dir,
        front: O.vitesse_ms * s,
        hauteur: O.hauteur_m * (1 - s / O.duree_s),
      };
    }
    return null;
  }

  /** Levée du sol (m) au passage de l'onde. */
  onde(d: Vec3, t: number): number {
    const f = this.front(t);
    if (!f) return 0;
    const s = Math.acos(Math.min(1, Math.max(-1, dot(d, f.dir)))) * this.rayon;
    const x = (s - f.front) / O.large_m;
    if (Math.abs(x) > 3) return 0;
    return f.hauteur * Math.exp(-x * x) * lisse((s - O.depart_m) / 40) * this.souplesse(d);
  }

  /** Vitesse du sol (m/s, vers le haut) au point `p` pendant le pas qui s'achève à `t`. */
  elan(p: Vec3, t: number, dt: number): Vec3 | null {
    if (dt <= 0 || !this.front(t)) return null;
    const d = normalize(p);
    const v = (this.onde(d, t) - this.onde(d, t - dt)) / dt;
    return Math.abs(v) < 0.02 ? null : scale(d, v);
  }

  /** Un lest vient-il de s'abattre à moins de `portee` mètres de ce point ? */
  ecrase(p: Vec3, t: number, dt: number, portee = OURLET.lest.rayon_m + 2): boolean {
    return this.bouches.some(
      ({ lacher: l }) =>
        t >= l.tImpact &&
        t - dt < l.tImpact &&
        length(p) > this.rayon - 20 &&
        distance(p, scale(l.dir, this.rayon)) < portee,
    );
  }

  /** Part du soleil qui atteint ce point : jamais nulle, la toile de l'anneau en laisse filtrer. */
  clarte(p: Vec3, t: number): number {
    return 1 - (1 - OURLET.anneau.filtre) * this.anneau.ombre(p, t);
  }

  /** Trois nombres pour le shader : souplesse, place sur le pli, profondeur sous l'étoffe (0 ou 1). */
  couleur(p: Vec3): [number, number, number] {
    const d = normalize(p);
    const { h, crete } = plisOurlet(d, this.rayon);
    const sous = lisse((this.modeler(d, h) - (length(p) - this.rayon) - 1) / 2);
    return [this.souplesse(d) * (1 - sous), crete, sous];
  }
}
