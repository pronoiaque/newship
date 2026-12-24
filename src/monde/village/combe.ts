import { VILLAGE } from '../../config/valeurs';
import type { Vec3 } from '../../physics/vec3';
import type { RepereCombe } from './repere';
import type { PlanVillage } from './plan';

const sat = (x: number): number => Math.min(1, Math.max(0, x));
const lisse = (x: number): number => {
  const c = sat(x);
  return c * c * (3 - 2 * c);
};

interface Pad {
  x: number;
  z: number;
  r: number;
  h: number;
  /** Largeur du raccord : assez large pour que la pente reste marchable. */
  marge: number;
}

/** Point d'une polyligne : distance, abscisse curviligne (m). */
export function distancePolyligne(
  pts: readonly (readonly [number, number])[],
  x: number,
  z: number,
): { d: number; u: number } {
  let best = Infinity;
  let bu = 0;
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i]!;
    const [bx, bz] = pts[i + 1]!;
    const dx = bx - ax;
    const dz = bz - az;
    const L2 = dx * dx + dz * dz;
    const L = Math.sqrt(L2);
    const t = sat(((x - ax) * dx + (z - az) * dz) / L2);
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) {
      best = d;
      bu = acc + t * L;
    }
    acc += L;
  }
  return { d: best, u: bu };
}

/** Lissage de Catmull-Rom d'une polyligne (n subdivisions par segment). */
export function lisserPolyligne(
  pts: readonly (readonly [number, number])[],
  n = 6,
): [number, number][] {
  const out: [number, number][] = [];
  const P = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p0 = P(i - 1);
    const p1 = P(i);
    const p2 = P(i + 1);
    const p3 = P(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push([...pts[pts.length - 1]!] as [number, number]);
  return out;
}

/**
 * La combe de Claie (EVO-06 S2) : cuvette lisse creusée dans l'écorce d'Osier, terrasses sur le
 * versant, crête relevée sous la Rampe, places et emplacements aplanis, lit de la rivière.
 * Elle modifie `hauteur(dir)` de l'écorce : rendu, contact et pose voient le même sol.
 */
export class Combe {
  private readonly hCentre: number;
  private readonly hCrete: number;
  private readonly pads: Pad[] = [];
  private readonly ancresGradins: [number, number][];
  readonly riviere: [number, number][];
  /** Niveau de l'eau (au-dessus du rayon nominal) le long de la rivière, par mètre d'abscisse. */
  private readonly niveaux: number[] = [];
  private readonly longueur: number;
  private readonly azRampe: number;
  sMax: number;

  constructor(
    readonly repere: RepereCombe,
    plan: PlanVillage,
    private readonly base: (d: Vec3) => number,
    padsEmplacements: { x: number; z: number; r: number }[],
  ) {
    this.sMax = VILLAGE.rayonCombe_m + VILLAGE.raccord_m;
    this.hCentre = base(repere.n);
    this.hCrete = this.hCentre + VILLAGE.rehausseCrete_m;
    this.azRampe = (plan.rampe.azimut_deg * Math.PI) / 180;
    // Gradins : reparamétrisation radiale linéaire par morceaux (chaque gradin se replie sur son
    // rayon moyen ; les intervalles s'étirent en conséquence). Continue, monotone.
    const ancres: [number, number][] = [[0, 0]];
    for (const [a, b] of plan.gradins) ancres.push([a, (a + b) / 2], [b, (a + b) / 2]);
    ancres.push([VILLAGE.rayonCombe_m, VILLAGE.rayonCombe_m]);
    this.ancresGradins = ancres;
    // Places puis emplacements : la hauteur d'un pad est celle du profil (sans pad) en son centre.
    // Les places passent en dernier : leur replat l'emporte sur les raccords des emplacements.
    const sources = [
      ...padsEmplacements,
      ...plan.places.map((p) => ({ x: p.centre[0], z: p.centre[1], r: p.rayon })),
    ];
    for (const p of sources) {
      const h = this.profil(p.x, p.z, base(repere.dir(p.x, p.z)), false);
      // Raccord : on l'élargit jusqu'à ce que la pente du raccord reste sous 0,7.
      const ecartA = (d: number): number => {
        let e = 0;
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * 2 * Math.PI;
          const x = p.x + Math.cos(a) * d;
          const z = p.z + Math.sin(a) * d;
          e = Math.max(e, Math.abs(this.profil(x, z, base(repere.dir(x, z)), false) - h));
        }
        return e;
      };
      let marge = Math.max(3, p.r * 0.4);
      while (marge < 30 && (1.5 * ecartA(p.r + marge)) / marge > 0.45) marge += 1;
      this.pads.push({ ...p, h, marge });
      this.sMax = Math.max(this.sMax, Math.hypot(p.x, p.z) + p.r + marge + 1);
    }
    // Rivière : lissée, puis niveau d'eau monotone (jamais plus haut que l'amont).
    this.riviere = lisserPolyligne(plan.riviere.points, 6);
    let L = 0;
    for (let i = 0; i + 1 < this.riviere.length; i++) {
      const [ax, az] = this.riviere[i]!;
      const [bx, bz] = this.riviere[i + 1]!;
      L += Math.hypot(bx - ax, bz - az);
    }
    this.longueur = L;
    let min = Infinity;
    for (let u = 0; u <= Math.ceil(L); u++) {
      // L'eau se tient sous la berge la plus basse, pas sous l'axe : à flanc de colline, elle
      // coulerait au-dessus du sol d'aval.
      const [x, z] = this.pointRiviere(u);
      const [xa, za] = this.pointRiviere(Math.max(0, u - 1));
      const [xb, zb] = this.pointRiviere(u + 1);
      const l = Math.hypot(xb - xa, zb - za) || 1;
      let h = Infinity;
      for (let s = -VILLAGE.berges_m; s <= VILLAGE.berges_m; s += 1) {
        const [bx, bz] = [x - ((zb - za) / l) * s, z + ((xb - xa) / l) * s];
        h = Math.min(h, this.profil(bx, bz, base(repere.dir(bx, bz)), true));
      }
      min = Math.min(min, h - VILLAGE.eauSousSol_m);
      this.niveaux.push(min);
    }
    // Trop raide, le lit d'aval entaille les deux berges et l'eau fuit : l'érosion remonte le cours
    // et adoucit la pente, en creusant l'amont.
    for (let u = this.niveaux.length - 2; u >= 0; u--)
      this.niveaux[u] = Math.min(this.niveaux[u]!, this.niveaux[u + 1]! + VILLAGE.penteEau);
  }

  /** Point de la rivière à l'abscisse u (m). */
  pointRiviere(u: number): [number, number] {
    let acc = 0;
    for (let i = 0; i + 1 < this.riviere.length; i++) {
      const [ax, az] = this.riviere[i]!;
      const [bx, bz] = this.riviere[i + 1]!;
      const L = Math.hypot(bx - ax, bz - az);
      if (acc + L >= u || i + 2 === this.riviere.length) {
        const t = sat((u - acc) / L);
        return [ax + (bx - ax) * t, az + (bz - az) * t];
      }
      acc += L;
    }
    return [...this.riviere[0]!] as [number, number];
  }

  get longueurRiviere(): number {
    return this.longueur;
  }

  /** Niveau de l'eau (au-dessus du rayon nominal) à l'abscisse u. */
  niveauEau(u: number): number {
    const i = Math.max(0, Math.min(this.niveaux.length - 1, u));
    const a = Math.floor(i);
    const b = Math.min(this.niveaux.length - 1, a + 1);
    return this.niveaux[a]! + (this.niveaux[b]! - this.niveaux[a]!) * (i - a);
  }

  /** Profil de la cuvette (sans pads si `avecPads` est faux, sans rivière). */
  private profil(x: number, z: number, h: number, avecPads: boolean): number {
    const s = Math.hypot(x, z);
    const R = VILLAGE.rayonCombe_m;
    let out = h;
    if (s < VILLAGE.rayonCombe_m + VILLAGE.raccord_m) out = this.cuvette(x, z, s, h);
    if (avecPads)
      for (const pd of this.pads) {
        const dp = Math.hypot(x - pd.x, z - pd.z);
        if (dp >= pd.r + pd.marge) continue;
        out += (pd.h - out) * lisse((pd.r + pd.marge - dp) / pd.marge);
      }
    void R;
    return out;
  }

  /** Rayon « déplié » des gradins (identité au-delà de la crête). */
  private rayonGradins(s: number): number {
    const a = this.ancresGradins;
    for (let i = 0; i + 1 < a.length; i++) {
      const [s0, t0] = a[i]!;
      const [s1, t1] = a[i + 1]!;
      if (s <= s1) return s1 > s0 ? t0 + ((s - s0) / (s1 - s0)) * (t1 - t0) : t1;
    }
    return s;
  }

  /** Cuvette, terrasses et crête (sans les replats). */
  private cuvette(x0: number, z0: number, s0: number, h: number): number {
    const R = VILLAGE.rayonCombe_m;
    const s = this.rayonGradins(s0);
    const kk = s0 > 1e-9 ? s / s0 : 1;
    const x = x0 * kk;
    const z = z0 * kk;
    const D = VILLAGE.profondeur_m;
    // Versant : de 0 (fond) à 1 (crête).
    // Versant linéaire (pente constante ≈ 0,32, ×1,36 entre les gradins) : la pente reste ≤ 0,62.
    const v = sat((s - VILLAGE.rayonFond_m) / (R - VILLAGE.rayonFond_m));
    const lineaire = v * D;
    const p = VILLAGE.palierTerrasse_m;
    const k = lineaire / p;
    const marches = (Math.floor(k) + lisse(k - Math.floor(k))) * p;
    const montee = lineaire * (1 - VILLAGE.partTerrasse) + marches * VILLAGE.partTerrasse;
    let hb = this.hCrete - D + montee + (h - this.hCentre) * VILLAGE.grainConserve;
    // Crête de la Rampe : bosse sur le bord, centrée sur l'azimut de la Rampe.
    const az = Math.atan2(z, x);
    let da = Math.abs(az - this.azRampe);
    if (da > Math.PI) da = 2 * Math.PI - da;
    const wa = 1 - lisse(da / ((VILLAGE.creteRampeLargeur_deg * Math.PI) / 180));
    const wr = 1 - lisse(Math.abs(s - R) / VILLAGE.creteRampeRadial_m);
    hb += VILLAGE.creteRampe_m * wa * wr;
    // Raccord avec le relief brut au-delà de la crête.
    const w = 1 - lisse((s - R) / VILLAGE.raccord_m);
    return h + (hb - h) * w;
  }

  /** Hauteur du sol (au-dessus du rayon nominal) : le profil, puis le lit de la rivière. */
  hauteur(d: Vec3, h: number): number {
    if (
      d.x * this.repere.n.x + d.y * this.repere.n.y + d.z * this.repere.n.z <
      Math.cos(this.sMax / this.repere.rayon)
    )
      return h;
    const { x, z } = this.repere.local(d);
    return Math.min(this.profil(x, z, h, true), this.lit(x, z));
  }

  /**
   * Lit de la rivière : minimum, sur tous les segments, du profil « fond parabolique puis berge »
   * autour de chaque segment. Chaque terme est continu (projection bornée sur son segment) : le
   * minimum l'est aussi, même dans les courbes où le point le plus proche saute de segment.
   */
  private lit(x: number, z: number): number {
    const hw = VILLAGE.litDemiLargeur_m;
    // Le lit remonte doucement vers la crête : il rejoint le relief brut avant le bord de la zone.
    const ferme = Math.max(0, Math.hypot(x, z) - 100) * 0.12;
    let best = Infinity;
    let acc = 0;
    const r = this.riviere;
    for (let i = 0; i + 1 < r.length; i++) {
      const [ax, az] = r[i]!;
      const [bx, bz] = r[i + 1]!;
      const dx = bx - ax;
      const dz = bz - az;
      const L2 = dx * dx + dz * dz;
      const L = Math.sqrt(L2);
      const t = sat(((x - ax) * dx + (z - az) * dz) / L2);
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      const eau = this.niveauEau(acc + t * L);
      let v = eau - VILLAGE.litProfondeur_m * (1 - (d / hw) ** 2);
      if (d >= hw) {
        // Le niveau suit la berge basse : on rattrape l'écart pour ne pas rogner les collines.
        const e = d - hw;
        v = eau + e * VILLAGE.pente_berge + VILLAGE.rattrape_m * lisse(e / 18);
      }
      if (v < best) best = v;
      acc += L;
    }
    return best + ferme;
  }

  /** La direction est-elle dans la zone modelée (combe et replats) ? */
  contient(d: Vec3): boolean {
    return (
      d.x * this.repere.n.x + d.y * this.repere.n.y + d.z * this.repere.n.z >=
      Math.cos(this.sMax / this.repere.rayon)
    );
  }

  /** Abscisse et distance à la rivière d'un point (x, z). */
  surRiviere(x: number, z: number): { d: number; u: number } {
    return distancePolyligne(this.riviere, x, z);
  }
}
