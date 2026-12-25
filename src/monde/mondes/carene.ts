/**
 * La Carène (EVO-13, `docs/mondes/carene.md`) : une épave d'arche en bois noir qui roule autour de sa
 * longueur, un tour en six minutes. Le bas de ses salles, lui, ne tourne pas : chaque face devient le
 * sol à son tour. Trois ouvrages, taillés dans un seul champ :
 * - la coque : bordés à clins, arrachés par endroits, sur des membrures ;
 * - l'épine : une croix de bois creusée d'une coursive et de salles, coupée en six sections ;
 * - le puits : un fût qui la traverse de part en part, avec ses chicanes.
 * Repère : z vers la proue, y vers le plafond, x vers tribord.
 */
import { CARENE } from '../../config/valeurs';
import { qRegard } from '../../physics/quat';
import { type Vec3, add, length, scale, sub, v3 } from '../../physics/vec3';
import { hacher } from '../vegetation';
import type { RGB, Volume } from '../forme/formes';
import { type Boite, Boites } from './boites';
import { meuble } from './meublesCarene';

const C = CARENE;
const TAU = 2 * Math.PI;
const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
/** `Math.hypot` est dix fois plus lent, et ce champ est lu des millions de fois par les Workers. */
const norme = (x: number, y: number, z = 0): number => Math.sqrt(x * x + y * y + z * z);
/** Boîte au sens du plus grand écart : exacte sur ses faces, jamais au-dessus de la vraie distance. */
const boite = (x: number, y: number, z: number, d: Vec3): number =>
  Math.max(Math.abs(x) - d.x, Math.abs(y) - d.y, Math.abs(z) - d.z);
/** Écart à la coque nue, juste près d'elle. */
function versCoque(p: Vec3): number {
  const { x, y, z } = C.demi_m;
  const k0 = norme(p.x / x, p.y / y, p.z / z);
  const k1 = norme(p.x / (x * x), p.y / (y * y), p.z / (z * z));
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -y;
}
const lisse = (x: number): number => {
  const c = borne(x, 0, 1);
  return c * c * (3 - 2 * c);
};

/** Les quatre faces d'une salle, dans l'ordre où elles deviennent le sol. */
export const FACES_CARENE = ['plancher', 'tribord', 'plafond', 'babord'] as const;
export type FaceCarene = 0 | 1 | 2 | 3;
/** Du centre vers la face, et le travers (sens où l'on tourne). */
const DEHORS: readonly Vec3[] = [v3(0, -1, 0), v3(1, 0, 0), v3(0, 1, 0), v3(-1, 0, 0)];
const TRAVERS: readonly Vec3[] = [v3(1, 0, 0), v3(0, 1, 0), v3(-1, 0, 0), v3(0, -1, 0)];

/** Bas des salles à l'instant `t`, dans le repère de la coque. */
export function basCarene(t: number, tour_s: number): Vec3 {
  const a = (TAU * t) / tour_s;
  return v3(Math.sin(a), -Math.cos(a), 0);
}

/** Point à `u` m de l'axe vers la face, `v` m en travers, à l'abscisse `z`. */
export const surFace = (f: FaceCarene, u: number, v: number, z: number): Vec3 =>
  add(add(scale(DEHORS[f]!, u), scale(TRAVERS[f]!, v)), v3(0, 0, z));

interface Vide {
  c: Vec3;
  d: Vec3;
}

export interface SalleCarene {
  section: number;
  face: FaceCarene;
  z: number;
  /** Porte sur la coursive : abscisse, et côté du passage laissé libre. */
  porte: number;
  cote: 1 | -1;
  /** Fond arraché : on voit la coque au travers. */
  percee: boolean;
}

/** Cloisons entre sections : la face sur laquelle s'ouvre chacune. */
export const PASSAGES: readonly FaceCarene[] = [1, 2, 3, 0, 1];

/** Salles qui portent un lieu : section, rang, face où l'on s'en sert. */
const LIEUX_SALLES: Readonly<Record<string, readonly [number, number, FaceCarene]>> = {
  ca3: [1, 1, 0],
  ca5: [1, 3, 0],
  ca6: [2, 2, 0],
  ca4: [2, 1, 1],
  ca9: [2, 3, 1],
  ca15: [1, 2, 1],
  ca10: [2, 0, 2],
  ca11: [2, 2, 2],
  ca12: [2, 4, 2],
  ca7: [2, 3, 3],
};

const FIN = C.poupe_m + C.sections * C.section_m;
const MILIEU = (C.poupe_m + FIN) / 2;
const DEMI_L = (FIN - C.poupe_m) / 2;
/** Bras de la croix : fond des salles et une paroi d'un mètre ; parois de côté. */
const BRAS = C.fond_m + 1;
const FLANC = C.coursive_m + 1.4;
const BRAS_X = v3(BRAS, FLANC, DEMI_L);
const BRAS_Y = v3(FLANC, BRAS, DEMI_L);
const TUBE = C.puits_m + 1.1;
const BOUT_PUITS = C.demi_m.y + 2;
/** Tranches de l'index des vides (m), et distance sûre au-delà. */
const TRANCHE = 6;
const SUR = 3;

/** Trous de la coque : milieu et demi-largeur en angle, milieu et demi-longueur. */
const BRECHES: readonly (readonly [number, number, number, number])[] = [
  [0.85, 0.72, -70, 135],
  [3.75, 0.5, 205, 75],
  [2.3, 0.3, -240, 60],
  [5.3, 0.25, 60, 45],
  [1.7, 0.28, 270, 55],
];

export class Epave {
  readonly salles: SalleCarene[] = [];
  readonly meubles: Boites;
  /** Outres tressées : un peu d'air, un peu de lumière. */
  readonly outres: Vec3[] = [];
  readonly ancres = new Map<string, Vec3>();
  private readonly tranches: Vide[][] = [];
  /** Parts arrachées de chaque rang de bordés : [début, fin] en z. */
  private readonly manques: [number, number][][] = [];
  private readonly ouvertures: Vec3[] = [];

  constructor(readonly tour_s: number) {
    const vides = this.creuser();
    const n = Math.ceil((2 * DEMI_L + 40) / TRANCHE);
    for (let i = 0; i < n; i++) {
      const [a, b] = [C.poupe_m - 20 + i * TRANCHE - SUR, C.poupe_m - 20 + (i + 1) * TRANCHE + SUR];
      this.tranches.push(vides.filter((x) => x.c.z + x.d.z > a && x.c.z - x.d.z < b));
    }
    for (let j = 0; j < C.bordes; j++) this.manques.push(this.arracher(j));
    this.meubles = new Boites(this.meubler());
  }

  // ------------------------------------------------------------------ plan

  private creuser(): Vide[] {
    const k = C.coursive_m;
    const vides: Vide[] = [];
    const forces = new Set(Object.values(LIEUX_SALLES).map((l) => l.join('/')));
    for (let s = 0; s < C.sections; s++) {
      const a = C.poupe_m + s * C.section_m;
      const [z0, z1] = [s ? a + 0.6 : a - 10, a + C.section_m - 0.6];
      vides.push({ c: v3(0, 0, (z0 + z1) / 2), d: v3(k, k, (z1 - z0) / 2) });
      if (s < C.sections - 1) {
        // Passage de la cloison : au ras de la face qui est le sol à son heure.
        const f = PASSAGES[s]!;
        const c = surFace(f, k - 1.6, 0, a + C.section_m);
        vides.push({ c, d: f % 2 ? v3(1.6, 1.5, 1.2) : v3(1.5, 1.6, 1.2) });
      }
      for (let i = 0; i * C.pasSalles_m < C.section_m; i++)
        for (const f of [0, 1, 2, 3] as const) {
          const z = a + (i + 0.5) * C.pasSalles_m;
          const h = (m: number): number => hacher(s, i, f, 40 + m);
          const force = forces.has(`${s}/${i}/${f}`);
          // Le puits passe là ; ailleurs, une salle sur cinq est murée.
          if (Math.abs(z) < 18 || (!force && h(0) < 0.2)) continue;
          const salle: SalleCarene = {
            section: s,
            face: f,
            z,
            // Jamais en face de celle d'en face : on ne tombe pas d'une salle dans l'autre.
            porte: z + (f < 2 ? -1 : 1) * (3 + 3.5 * h(1)),
            cote: h(2) < 0.5 ? 1 : -1,
            percee: !force && h(3) < 0.3,
          };
          this.salles.push(salle);
          const tailler = (u0: number, u1: number, v0: number, v1: number, zc: number, dz: number): void => {
            const c = surFace(f, (u0 + u1) / 2, (v0 + v1) / 2, zc);
            const [du, dv] = [(u1 - u0) / 2, (v1 - v0) / 2];
            vides.push({ c, d: f % 2 ? v3(du, dv, dz) : v3(dv, du, dz) });
          }; // prettier-ignore
          tailler(k + 1, C.fond_m, -k, k, z, C.salle_m / 2);
          // La porte monte jusqu'au plafond : au ras du sol quand la face d'à côté est en bas.
          const [v0, v1] = salle.cote > 0 ? [-k, 1.4] : [-1.4, k];
          tailler(k - 0.5, k + 1.5, v0, v1, salle.porte, 1.5);
          if (salle.percee) {
            tailler(C.fond_m - 0.5, BRAS + 1, -1.6, 2.4, z + 3, 3.2);
            this.ouvertures.push(surFace(f, C.fond_m, 0, z + 3));
          }
        }
    }
    this.ouvertures.push(v3(0, 0, C.poupe_m), v3(0, BOUT_PUITS, 0), v3(0, -BOUT_PUITS, 0));
    this.ancres.set('ca1', v3(0, 9.5, C.poupe_m - 1.4));
    this.ancres.set('ca14', v3(-C.puits_m, -C.demi_m.y + 2.5, 0));
    for (const [id, [s, i, f]] of Object.entries(LIEUX_SALLES))
      this.ancres.set(id, surFace(f, C.fond_m, 0, C.poupe_m + s * C.section_m + (i + 0.5) * C.pasSalles_m)); // prettier-ignore
    return vides;
  }

  private arracher(j: number): [number, number][] {
    const a = ((j + 0.5) / C.bordes) * TAU;
    const h = (m: number): number => hacher(j, m, 77);
    // La poupe est ouverte : les bordés s'y arrêtent, chacun à sa longueur.
    const out: [number, number][] = [[-1000, C.poupe_m + 4 + 40 * h(1) * h(1)]];
    BRECHES.forEach(([ab, da, zb, dz], b) => {
      const e = Math.abs(((a - ab + 3 * Math.PI) % TAU) - Math.PI) / da;
      if (e > 1) return;
      const l = dz * Math.sqrt(1 - e * e);
      out.push([zb - l * (0.75 + 0.5 * h(10 + b)), zb + l * (0.75 + 0.5 * h(20 + b))]);
    });
    if (h(2) < 0.3) {
      const z = -300 + 640 * h(3);
      out.push([z, z + 8 + 30 * h(4)]);
    }
    return out;
  }

  private meubler(): Boite[] {
    const out: Boite[] = [];
    const k = C.coursive_m;
    const poser = (f: FaceCarene, u: number, v: number, z: number, graine: number): void => {
      // Le pied sur la face, la tête vers l'axe.
      const haut = scale(DEHORS[f]!, -1);
      const avant = hacher(graine, 3) < 0.5 ? v3(0, 0, 1) : v3(0, 0, -1);
      out.push(...meuble(f, surFace(f, u, v, z), qRegard(avant, haut), graine));
    };
    let g = 0;
    for (const s of this.salles) {
      const f = s.face;
      // Le fond, sol de la salle quand sa face est en bas.
      for (let dz = -8; dz <= 8; dz += 4)
        for (const v of [-2.4, 2.4])
          if (hacher(++g, 1) < 0.6 && !(s.percee && Math.abs(dz - 3) < 4.5)) poser(f, C.fond_m, v, s.z + dz, g); // prettier-ignore
      // Les deux côtés, sols à leur tour : le meuble change d'usage avec la face.
      for (const c of [1, -1] as const) {
        const cote = ((f + c + 4) % 4) as FaceCarene;
        for (let dz = -8; dz <= 8; dz += 5.3)
          if (hacher(++g, 2) < 0.55) {
            const u = 12.4;
            const p = surFace(f, u, 0, s.z + dz);
            const travers = TRAVERS[cote]!;
            poser(cote, k, p.x * travers.x + p.y * travers.y, s.z + dz, g);
          }
      }
    }
    // La coursive : le long des angles, le milieu reste libre.
    for (let z = C.poupe_m + 8; z < FIN - 6; z += 6.5)
      for (const f of [0, 1, 2, 3] as const) {
        const v = hacher(++g, 5) < 0.5 ? 3.2 : -3.2;
        const cloison = Math.abs(((z - C.poupe_m + 60) % C.section_m) - 60) < 5;
        const porte = this.salles.some((s) => Math.abs(s.porte - z) < 4 && (s.face === f || (s.face + (v > 0 ? 3 : 1)) % 4 === f || (s.face + (v > 0 ? 1 : 3)) % 4 === f)); // prettier-ignore
        if (hacher(g, 6) < 0.5 && !cloison && !porte && Math.abs(z) > 9) poser(f, k, v, z, g);
      }
    // Outres pendues dans les angles de la coursive : aucune n'est jamais hors d'atteinte des yeux.
    let n = 0;
    for (let z = C.poupe_m + 6; z < FIN; z += C.outres_m, n++) {
      if (Math.abs(z) < 7) continue;
      const [x, y] = [n % 4 < 2 ? 3.45 : -3.45, n % 4 === 1 || n % 4 === 2 ? 3.45 : -3.45];
      this.outres.push(v3(x, y, z));
    }
    for (const s of [1, -1])
      for (const y of [16, 40, 64, 88]) this.outres.push(v3(3.9 * (y % 48 === 16 ? 1 : -1), s * y, 0)); // prettier-ignore
    this.outres.push(v3(5.2, 5.2, C.poupe_m - 2.2), v3(-5.2, -5.2, C.poupe_m - 2.2));
    // Couronne du quai : la poupe tourne le dos à la Veilleuse, on s'y pose à la lueur des outres.
    for (let k = 0; k < 8; k++) {
      const a = (k + 0.5) * (TAU / 8);
      const r = C.quaiRayon_m - 1.5;
      this.outres.push(v3(r * Math.cos(a), r * Math.sin(a), C.poupe_m - 2.6));
    }
    const incline = qRegard(v3(0, 0, 1), v3(1, 1, 0));
    for (const p of this.outres)
      out.push(
        { p, q: incline, demi: v3(0.3, 0.3, 0.42), teinte: [1, 0.72, 0.4], legere: true, lueur: 1 },
        { p, q: incline, demi: v3(0.05, 0.6, 0.05), teinte: [0.5, 0.42, 0.3], legere: true },
        { p, q: incline, demi: v3(0.33, 0.04, 0.46), teinte: [0.35, 0.27, 0.18], legere: true },
      );
    return out;
  }

  // ------------------------------------------------------------------ champs

  /** La croix de l'épine, pleine. */
  private croix(p: Vec3): number {
    return Math.min(boite(p.x, p.y, p.z - MILIEU, BRAS_X), boite(p.x, p.y, p.z - MILIEU, BRAS_Y));
  }

  private fut(p: Vec3, r: number): number {
    return Math.max(norme(p.x, p.z) - r, Math.abs(p.y) - BOUT_PUITS);
  }

  /** Dedans (négatif) : là où l'arche garde sa pesanteur. */
  enveloppe(p: Vec3): number {
    return Math.min(this.croix(p), this.fut(p, TUBE));
  }

  private vides(p: Vec3): number {
    const i = Math.floor((p.z - C.poupe_m + 20) / TRANCHE);
    let s = SUR;
    for (const x of this.tranches[i] ?? [])
      s = Math.min(s, boite(p.x - x.c.x, p.y - x.c.y, p.z - x.c.z, x.d));
    return Math.min(s, norme(p.x, p.z) - C.puits_m);
  }

  private epine(p: Vec3): number {
    const quai = Math.max(norme(p.x, p.y) - C.quaiRayon_m, Math.abs(p.z - (C.poupe_m - 0.2)) - 1.2);
    const plein = Math.min(this.enveloppe(p), quai);
    if (plein > SUR) return plein;
    let s = Math.max(plein, -this.vides(p));
    // Chicanes du puits : chacune ferme une moitié, la suivante l'autre. On n'y tombe jamais de haut.
    const ay = Math.abs(p.y);
    const i = borne(Math.round((ay - 6) / C.chicane_m), 0, 7);
    for (const j of [i - 1, i, i + 1]) {
      if (j < 0 || j > 7) continue;
      const cote = (j + (p.y > 0 ? 0 : 1)) % 2 ? 1 : -1;
      const c = Math.max(
        Math.abs(ay - 6 - j * C.chicane_m) - 0.5,
        -0.3 - p.z * cote,
        norme(p.x, p.z) - TUBE + 0.4,
      );
      s = Math.min(s, c);
    }
    return s;
  }

  /** Coque, membrures, lisses, quille et rail du fil. */
  private coque(p: Vec3): number {
    const { x: X, y: Y, z: Z } = C.demi_m;
    const k0 = norme(p.x / X, p.y / Y, p.z / Z);
    const d = k0 > 0.02 ? versCoque(p) : -Y;
    if (d > 14) return d - 8;
    // Derrière la poupe, plus rien : on y approche sans que l'altimètre voie la coque trop près.
    // De loin, les parois sont épaissies : une borne trop prudente ici boucherait la poupe ouverte.
    const creux = Math.min(6, -d / 2 - 6);
    if (p.z < C.poupe_m - 2) return Math.max(C.poupe_m - p.z, d - 8, creux);
    if (d < -16) return Math.max(1.5, (1 - k0) * Y - 7, creux);
    const a = (Math.atan2(p.y / Y, p.x / X) + TAU) % TAU;
    const echelle = Math.sqrt(Math.max(0.02, 1 - (p.z / Z) ** 2));
    const rho = Math.max(4, norme(X * Math.sin(a), Y * Math.cos(a)) * echelle);
    const pas = TAU / C.bordes;
    const j0 = Math.floor(a / pas);
    let s = Infinity;
    for (let dj = -1; dj <= 1; dj++) {
      const j = (j0 + dj + C.bordes) % C.bordes;
      const u = a / pas - (j0 + dj);
      const cote = Math.max(-u, u - 1) * pas * rho;
      // À clins : le haut de chaque bordé passe sous le suivant.
      const plaque = Math.abs(d + 0.9 - 0.7 * borne(u, 0, 1)) - 0.8;
      let b = Math.max(plaque, cote);
      for (const [z0, z1] of this.manques[j]!) b = Math.max(b, Math.min(p.z - z0, z1 - p.z));
      s = Math.min(s, b);
    }
    // Membrures : elles restent en travers des brèches. Quelques-unes sont rompues.
    const i = Math.round(p.z / C.membrures_m);
    const zi = i * C.membrures_m;
    if (zi >= C.poupe_m && zi <= 390) {
      let m = Math.max(Math.abs(d + 3.4) - 2.4, Math.abs(p.z - zi) - 0.8);
      if (hacher(i + 40, 9) < 0.4) {
        const c = TAU * hacher(i + 40, 10);
        m = Math.max(m, (0.35 - Math.abs(((a - c + 3 * Math.PI) % TAU) - Math.PI)) * rho);
      }
      s = Math.min(s, m);
    }
    const long = Math.max(C.poupe_m - p.z, p.z - 396);
    const lisses = TAU / 10;
    const al = Math.abs(((a + lisses / 2) % lisses) - lisses / 2) * rho;
    s = Math.min(s, Math.max(al - 0.8, Math.abs(d + 2.6) - 1, long));
    const aq = Math.abs(((a - 1.5 * Math.PI + 3 * Math.PI) % TAU) - Math.PI) * rho;
    s = Math.min(s, Math.max(aq - 1.5, Math.abs(d) - 4.6, long, 7 - Math.abs(p.z)));
    // Le puits perce la coque ; le rail du fil, lui, passe devant ses bouches.
    s = Math.max(s, TUBE - norme(p.x, p.z));
    return Math.min(s * 0.85, Math.max(Math.abs(d - 0.7) - 0.7, Math.abs(p.z) - 0.7));
  }

  /** Barrots de l'épine à la coque. */
  private barrots(p: Vec3, k0: number): number {
    const zk = Math.round((p.z - 40) / 80) * 80 + 40;
    if (Math.abs(zk) > 360) return Infinity;
    const [ax, ay] = [Math.abs(p.x), Math.abs(p.y)];
    const [u, v] = ax > ay ? [ax, ay] : [ay, ax];
    const croise = Math.min(Math.max(v - 1.1, FLANC - u), Math.abs(ax - ay * 1.75) / 2 - 1.1);
    return Math.max(
      croise,
      0.3 - this.enveloppe(p),
      Math.abs(p.z - zk) - 1.1,
      (k0 - 1) * C.demi_m.y + 1,
    );
  }

  /** Tout ce qui est dessiné par blocs. */
  bois(p: Vec3): number {
    const { x, y, z } = C.demi_m;
    const k0 = norme(p.x / x, p.y / y, p.z / z);
    return Math.min(this.coque(p), this.epine(p), this.barrots(p, k0));
  }

  sdf(p: Vec3): number {
    const s = this.bois(p);
    return s < -1 ? s : Math.min(s, this.meubles.sdf(p));
  }

  /** Jour qui entre : plein dehors, presque rien dans les salles, sauf près de leurs trous. */
  jour(p: Vec3): number {
    const e = this.enveloppe(p);
    if (e > 0) return 1;
    let k = 0;
    for (const o of this.ouvertures) k = Math.max(k, 1 - length(sub(p, o)) / 16);
    return Math.max(lisse(k), 0.1, 1 + e / 0.6);
  }

  gravite(p: Vec3, t: number): Vec3 {
    const dedans = borne(-this.enveloppe(p) / 0.8, 0, 1);
    const bas = scale(basCarene(t, this.tour_s), C.gravite_ms2 * dedans);
    if (dedans === 1) return bas;
    // Dehors : vers l'épine, à peine.
    const axe = v3(0, 0, borne(p.z, C.poupe_m, FIN));
    const r = sub(axe, p);
    const l = Math.max(length(r), 1e-6);
    const d = Math.max(0, versCoque(p));
    const force = C.attirance_ms2 * Math.min(1, l / 12) * (1 - lisse((d - C.portee_m) / C.portee_m)); // prettier-ignore
    let g = scale(r, force / l);
    // Derrière la poupe, le quai tire franchement : on s'y pose et l'on y marche.
    const h = C.poupe_m - 1 - p.z;
    if (h > -1) {
      const w = (1 - lisse((h - C.quaiPortee_m / 2) / (C.quaiPortee_m / 2))) * (1 - lisse((norme(p.x, p.y) - C.quaiRayon_m) / 14)); // prettier-ignore
      g = add(scale(g, 1 - w), v3(0, 0, C.quai_ms2 * w));
    }
    return add(bas, scale(g, 1 - dedans));
  }

  /** Une outre à portée : on respire. */
  air(p: Vec3): boolean {
    return this.enveloppe(p) < 1 && this.outres.some((o) => length(sub(o, p)) < C.air_m);
  }

  couleur(p: Vec3, n: Vec3): RGB {
    if (Math.abs(p.z) < 1 && this.enveloppe(p) > 0 && versCoque(p) > 0.65)
      return [0.55, 0.42, 0.24];
    const { x, y } = C.demi_m;
    // Bois noir, un peu plus gris là où l'étoile l'a passé ; les rangs ne sont pas tous du même arbre.
    const rang = Math.floor(((Math.atan2(p.y / y, p.x / x) + TAU) % TAU) / (TAU / C.bordes));
    const h = hacher(rang, Math.floor((p.z + 50 * hacher(rang, 5)) / 34), 6);
    const dehors = this.enveloppe(p) > 0;
    const k = (dehors ? 0.32 : 0.24) + 0.08 * h;
    // Bout arraché : la fibre claire, à nu.
    const bout = dehors ? lisse((Math.abs(n.z) - 0.55) / 0.3) : 0;
    const c: RGB = [k * 1.05, k * 0.95, k * 0.98];
    const f: RGB = [0.46, 0.36, 0.26];
    return [0, 1, 2].map((i) => c[i]! + (f[i]! - c[i]!) * 0.6 * bout) as RGB;
  }
}

/** Demi-tour du lore (180 s) : le plafond devient le sol. Un tour entier en dure deux. */
export const tourCarene = (mecanique: Record<string, unknown>): number =>
  2 * (typeof mecanique.periode_bascule_s === 'number' ? mecanique.periode_bascule_s : 180);

/** Donne à un volume nu le bois, la pesanteur et les lieux de la Carène. */
export function habillerCarene(v: Volume, e: Epave): Volume {
  v.couleur = (p, n) => e.couleur(p, n);
  v.graviteLocale = (p, t) => e.gravite(p, t);
  v.blocs = {
    cellules: 48,
    pas_m: 0.6,
    epaisseur_m: 1,
    tolerance: 2.4,
    champ: (p) => e.bois(p),
    jour: (p) => e.jour(p),
  };
  v.epave = e;
  v.ancres = e.ancres;
  v.air = (p) => e.air(p);
  // Ni caisse ni câble dans les salles : tout y est cloué, à sa place.
  v.exclureVegetation = (p) => e.enveloppe(p) < 2 || norme(p.x, p.z) < 12;
  return v;
}
