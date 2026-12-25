/**
 * La Navette (EVO-08) : un fuseau creux de 224 m. Dedans, un sol, trois salles (soute, atelier, cabine),
 * un hublot en huit et une porte coulissante, ouverte à quai seulement. Repère : z le long du fuseau, y vers
 * le haut, la porte du côté des x négatifs. Les mêmes boîtes et les mêmes fils servent au dessin et au contact.
 */
import { NAVETTE } from '../../config/valeurs';
import { type Vec3, dot, length, sub, v3 } from '../../physics/vec3';
import { sdBoite, sdEllipsoide } from '../forme/sdf';
import { type Matiere, type Ouvrage, type Segment, Structures } from './structures';

const N = NAVETTE;
const TOUR = 2 * Math.PI;

/** Une boîte orientée. */
export interface Boite {
  c: Vec3;
  /** Demi-côtés. */
  h: Vec3;
  /** Axes unitaires : ceux du repère si absents. */
  axes?: [Vec3, Vec3, Vec3];
  teinte: 'ivoire' | 'bois' | 'sombre';
}

export function distanceBoite(p: Vec3, b: Boite): number {
  const d = sub(p, b.c);
  const [x, y, z] = b.axes ?? [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)];
  return sdBoite(v3(dot(d, x), dot(d, y), dot(d, z)), b.h);
}

const A = N.coque;
const DEDANS = { x: A.x - N.epaisseur_m, y: A.y - N.epaisseur_m, z: A.z - N.epaisseur_m };
/** L'approximation de l'ellipsoïde peut dépasser la vraie distance près des pointes. */
const PRUDENCE = 0.7;
const ell = (p: Vec3, r: Vec3): number => sdEllipsoide(p, r) * PRUDENCE;

/** Centre des deux ronds du hublot, sur la paroi des x positifs. */
export const HUBLOT = { y: 0.4, z: [-3.1, 3.1] as const, r: 3 };
/** Écart (m) au bord du hublot, vu de côté : négatif dans le verre. */
export const verre = (p: Vec3): number =>
  p.x > 0 ? Math.min(...HUBLOT.z.map((z) => Math.hypot(p.y - HUBLOT.y, p.z - z))) - HUBLOT.r : 9;
/** Écart (m) au bord de la porte, vu de côté : négatif dans l'ouverture. */
export const baie = (p: Vec3): number =>
  p.x < 0
    ? Math.max(Math.abs(p.z) - N.porte.demi_m, p.y - N.sol_m - N.porte.haut_m, N.sol_m - p.y)
    : 9;

export class Fuseau {
  readonly meubles: Structures;
  readonly boites: Boite[] = [];
  readonly ancres: Map<string, Vec3>;

  constructor() {
    this.meubles = new Structures(this.meubler(), A.z);
    const y = N.sol_m;
    this.ancres = new Map([
      ['na1', v3(5, y, -12)],
      ['na2', v3(4.5, y, 58)],
      ['na3', v3(4, y, -52)],
      ['na4', v3(16.5, y, 0)],
      ['na5', v3(-6, y, 50)],
    ]);
  }

  /** Dans le fuseau : au-dessus du sol, sous la coque. */
  dedans(p: Vec3): boolean {
    if (p.y < N.sol_m - 0.4) return false;
    // L'embrasure de la porte compte, jusqu'au panneau.
    return sdEllipsoide(p, DEDANS) < 0 || (p.x > -A.x + 1.3 && baie(p) < 0.4);
  }

  /** Dedans, ou à moins d'un mètre de la coque : on appartient à la Navette. */
  contre(p: Vec3): boolean {
    return ell(p, A) < 1;
  }

  /** Panneau de la porte : il coulisse dans l'épaisseur de la coque, penché comme elle. */
  panneau(ouverture: number): Boite {
    const { demi_m, haut_m } = N.porte;
    const milieu = (y: number): number => (A.x - 0.5) * Math.sqrt(1 - (y / (A.y - 0.5)) ** 2);
    const [bas, haut] = [-milieu(N.sol_m), -milieu(N.sol_m + haut_m)];
    const l = Math.hypot(haut - bas, haut_m);
    const y = v3((haut - bas) / l, haut_m / l, 0);
    return {
      c: v3((bas + haut) / 2, N.sol_m + haut_m / 2, ouverture * (2 * demi_m + 0.2)),
      h: v3(0.14, l / 2, demi_m),
      axes: [v3(y.y, -y.x, 0), y, v3(0, 0, 1)],
      teinte: 'bois',
    };
  }

  sdf(p: Vec3, ouverture: number): number {
    const dehors = ell(p, A);
    if (dehors > 4) return dehors;
    const creux = Math.max(ell(p, DEDANS), N.sol_m - p.y);
    let s = Math.max(dehors, -creux);
    // Le cadre est percé de part en part ; le panneau le ferme.
    if (p.x < -A.x + 6 && Math.abs(p.z) < 8) s = Math.max(s, -baie(p));
    s = Math.min(s, distanceBoite(p, this.panneau(ouverture)));
    for (const b of this.boites) s = Math.min(s, distanceBoite(p, b));
    for (const z of N.cloisons_m) {
      const mur = Math.max(Math.abs(p.z - z) - 0.2, ell(p, DEDANS));
      const arche = Math.max(Math.abs(p.x) - 2.4, p.y - N.sol_m - 5);
      s = Math.min(s, Math.max(mur, -arche));
    }
    return Math.min(s, this.meubles.sdf(p));
  }

  private meubler(): Ouvrage[] {
    const y0 = N.sol_m;
    const out: Ouvrage[] = [];
    const poser = (nom: string, segments: Segment[]): void => {
      const pts = segments.flatMap((g) => [g.a, g.b]);
      const c = v3(...(['x', 'y', 'z'] as const).map((k) => (Math.min(...pts.map((q) => q[k])) + Math.max(...pts.map((q) => q[k]))) / 2)); // prettier-ignore
      const rayon = Math.max(...segments.flatMap((g) => [length(sub(g.a, c)) + g.ra, length(sub(g.b, c)) + g.rb])); // prettier-ignore
      out.push({ nom, centre: c, rayon, segments });
    };
    const s = (a: number[], b: number[], ra: number, matiere: Matiere = 'mat', rb = ra): Segment => ({
      a: v3(a[0], y0 + a[1]!, a[2]),
      b: v3(b[0], y0 + b[1]!, b[2]),
      ra,
      rb,
      matiere,
    }); // prettier-ignore
    // Seuil, qui va jusqu'au bord du quai.
    this.boites.push({ c: v3(-A.x + 1.6, y0 - 0.2, 0), h: v3(0.9, 0.2, N.porte.demi_m), teinte: 'bois' }); // prettier-ignore

    // --- Atelier : le métier qui relie deux mondes, au fond, entre la porte et la soute. ---
    const z = -20;
    this.boites.push({ c: v3(0, y0 + 0.35, z), h: v3(6.4, 0.35, 0.5), teinte: 'bois' });
    poser('metier', [
      s([-6, 0, z], [-6, 11, z], 0.32),
      s([6, 0, z], [6, 11, z], 0.32),
      s([-6.6, 11, z], [6.6, 11, z], 0.3),
      s([-6, 5.5, z], [6, 5.5, z], 0.12),
      ...Array.from({ length: 23 }, (_, i) => s([-5.5 + i * 0.5, 0.7, z], [-5.5 + i * 0.5, 11, z], 0.035, 'fil')), // prettier-ignore
    ]);
    // Les deux mondes, et la route en huit qu'il tisse entre eux.
    const huit = (k: number): number[] => [
      4.6 * Math.cos(k),
      7.7 + 1.5 * Math.sin(2 * k),
      z + 0.75,
    ];
    poser('route-en-huit', [
      s([-3.1, 7.7, z + 0.75], [-3.1, 7.75, z + 0.75], 0.85, 'quartz'),
      s([3.1, 7.7, z + 0.75], [3.1, 7.75, z + 0.75], 0.8, 'craie'),
      ...Array.from({ length: 40 }, (_, i) => s(huit((i / 40) * TOUR), huit(((i + 1) / 40) * TOUR), 0.05, 'lueur')), // prettier-ignore
    ]);
    // Un banc face au hublot.
    this.boites.push({ c: v3(13.2, y0 + 0.45, 0), h: v3(0.5, 0.08, 3), teinte: 'bois' });
    for (const k of [-2.4, 2.4]) this.boites.push({ c: v3(13.2, y0 + 0.2, k), h: v3(0.4, 0.2, 0.15), teinte: 'sombre' }); // prettier-ignore

    // --- Soute : des bobines prêtes à partir, sur deux rangs, l'allée libre. ---
    const bobines: Segment[] = [];
    for (let i = 0; i < 5; i++)
      for (const c of [-1, 1]) {
        const zz = -41 - i * 6;
        const x = c * (9.4 - i * 0.7);
        for (const h of [1.3, 3.9]) {
          if (h > 3 && i % 2) continue;
          bobines.push(s([x, h, zz - 1.5], [x, h, zz + 1.5], 0.95, i % 3 === 1 ? 'lueur' : 'fil'));
          for (const e of [-1.75, 1.75]) bobines.push(s([x, h, zz + e - 0.05], [x, h, zz + e + 0.05], 1.3)); // prettier-ignore
        }
      }
    poser('bobines', bobines);

    // --- Cabine : un siège vide, un fil pour gouvernail, et le carnet noué. ---
    this.boites.push({ c: v3(0, y0 + 0.5, 64), h: v3(0.6, 0.09, 0.6), teinte: 'bois' });
    this.boites.push({ c: v3(0, y0 + 0.2, 64), h: v3(0.2, 0.22, 0.2), teinte: 'sombre' });
    this.boites.push({ c: v3(0, y0 + 1.25, 63.45), h: v3(0.6, 0.75, 0.08), teinte: 'bois' });
    poser('gouvernail', [
      s([0, 9.5, 68], [0, 2.1, 66.6], 0.045, 'lueur'),
      s([-0.45, 2.05, 66.55], [0.45, 2.05, 66.55], 0.06),
      s([0, 9.5, 68], [0, 11.5, 82], 0.04, 'lueur'),
    ]);
    const noeuds: Segment[] = [
      s([-8, 0, 51], [-8, 3.2, 51], 0.14),
      s([-8, 0, 55], [-8, 3.2, 55], 0.14),
      s([-8, 3.1, 51], [-8, 3.1, 55], 0.1),
    ];
    for (let i = 0; i < 9; i++) {
      const zz = 51.4 + i * 0.4;
      const bas = 1 + 0.5 * Math.abs(Math.sin(i * 2.1));
      noeuds.push(s([-8, 3, zz], [-8, bas, zz], 0.03, 'fil'));
      for (let k = 0; k < 1 + ((i * 5) % 4); k++) noeuds.push(s([-8, 2.7 - k * 0.32, zz], [-8, 2.64 - k * 0.32, zz], 0.085, k % 3 ? 'fil' : 'lueur')); // prettier-ignore
    }
    poser('carnet', noeuds);

    // --- Une veine de lumière court au plafond, avec des lampes. ---
    const veine: Segment[] = [];
    const haut = (zz: number): number => DEDANS.y * Math.sqrt(1 - (zz / DEDANS.z) ** 2) - y0 - 0.5;
    for (let zz = -84; zz < 84; zz += 6) {
      veine.push(s([0, haut(zz), zz], [0, haut(zz + 6), zz + 6], 0.09, 'lueur'));
      if (zz % 12 === 0) {
        const h = Math.min(8.5, haut(zz) - 1);
        veine.push(s([0, haut(zz), zz], [0, h, zz], 0.025, 'fil'), s([0, h, zz], [0, h - 0.15, zz], 0.24, 'lueur')); // prettier-ignore
      }
    }
    // Par tronçons : chacun s'écarte d'un coup quand on est loin.
    for (let i = 0; i < veine.length; i += 8) poser(`veine-${i}`, veine.slice(i, i + 8));
    return out;
  }
}

/** Pesanteur à bord : constante, vers le sol, quoi que fasse le fuseau. */
export const PESANTEUR_BORD: Vec3 = v3(0, -N.gravite, 0);
