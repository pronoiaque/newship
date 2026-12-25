/**
 * Fanal (EVO-12) : l'école d'apesanteur. Une lanterne géante, à claire-voie ; dedans, dix perches
 * montent en hélice autour de la flamme. On se hale sur une perche, on se lance, on se rattrape à la
 * suivante ; entre deux, un anneau montre par où passer. Aucun carburant n'est nécessaire.
 */
import { PETITS } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import type { Forme, RGB } from '../forme/formes';
import { coque, rotY, sdBoite, sdCylindre, sdTore } from '../forme/sdf';
import { type PetitCorps, barre, cercle, ouvrage } from './petitsCorps';
import { type Ouvrage, type Segment, Structures } from './structures';

const F = PETITS.fanal;
const Y: Vec3 = { x: 0, y: 1, z: 0 };

export interface Perche {
  /** Milieu et direction de la barre. */
  p: Vec3;
  axe: Vec3;
}

export interface Anneau {
  p: Vec3;
  /** Sens du passage. */
  axe: Vec3;
}

const DEMI_BARRE = 1.3;

export class Ecole {
  readonly perches: Perche[] = [];
  readonly anneaux: Anneau[] = [];

  constructor() {
    const n = F.perches;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const a = u * F.tours * 2 * Math.PI;
      const p = { x: F.helice_m * Math.cos(a), y: F.demi_m * (2 * u - 1), z: F.helice_m * Math.sin(a) }; // prettier-ignore
      // Barre couchée, en travers de la route : on l'attrape où que l'on arrive.
      this.perches.push({ p, axe: normalize({ x: p.x, y: 0, z: p.z }) });
    }
    for (let i = 0; i + 1 < n; i++) {
      const [a, b] = [this.perches[i]!.p, this.perches[i + 1]!.p];
      this.anneaux.push({ p: scale(add(a, b), 0.5), axe: normalize(sub(b, a)) });
    }
  }

  /**
   * Vitesse du corps après `dt`, une main posée : `voulue` (longueur 0 à 1) tire ou pousse vers le
   * regard ; mains au repos, elle retient.
   */
  haler(v: Vec3, voulue: Vec3, dt: number): Vec3 {
    const l = length(voulue);
    const but = l > 0.05 ? scale(voulue, F.elan_ms / Math.max(1, l)) : { x: 0, y: 0, z: 0 };
    const k = 1 - Math.exp(-dt * (l > 0.05 ? F.traction : F.retenue));
    return add(v, scale(sub(but, v), k));
  }
}

export class FormeFanal implements Forme {
  readonly id = 'fanal';
  readonly type = 'volume' as const;
  readonly rayonEnglobant: number;
  readonly cellules = 72;
  /** L'osier laisse passer un peu de la flamme. */
  readonly emission: RGB = [0.1, 0.07, 0.04];
  readonly ecole = new Ecole();
  readonly petit: PetitCorps;
  readonly ancres: ReadonlyMap<string, Vec3>;
  /** La lanterne seule : ce que l'on maille. Les barres et les anneaux se dessinent à part. */
  readonly coque: Forme;
  private readonly fixes: Structures;
  private readonly pal: [RGB, RGB];

  constructor(
    readonly rayon: number,
    palette: readonly string[],
    lieux: ReadonlyMap<string, Vec3>,
  ) {
    const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB; // prettier-ignore
    this.pal = [rgb(palette[0] ?? '#c9a66b'), [0.36, 0.25, 0.15]];
    const fa3 = normalize(lieux.get('fa3')!);
    const { ouvrages, antenne, lampes } = batir(
      rayon,
      this.ecole,
      normalize(lieux.get('fa2')!),
      fa3,
    );
    this.fixes = new Structures(ouvrages, rayon);
    this.petit = { genre: 'fanal', ecole: this.ecole, fixes: this.fixes, lampes };
    this.ancres = new Map([
      ['fa1', { x: 0, y: -2.5, z: 3.4 }],
      ['fa3', antenne],
    ]);
    this.rayonEnglobant = Math.max(rayon * 1.2, rayon + this.fixes.altitudeMax + 1);
    this.coque = Object.assign(Object.create(this) as Forme, {
      sdf: (p: Vec3) => this.lanterne(p),
      rayonEnglobant: rayon * 1.2,
    });
  }

  /** Corps de lanterne : six baies hautes, un oculus en haut, un en bas, deux cerclages. */
  private lanterne(p: Vec3): number {
    const R = this.rayon;
    let s = coque(sdCylindre(p, R * 0.8, R * 0.9), 3);
    for (let k = 0; k < 3; k++)
      s = Math.max(s, -sdBoite(rotY(p, (k * Math.PI) / 3), { x: R * 2, y: R * 0.66, z: 11 }, 5));
    s = Math.max(s, 8 - Math.hypot(p.x, p.z));
    for (const y of [-0.74, 0.74])
      s = Math.min(s, sdTore({ x: p.x, y: p.y - R * y, z: p.z }, R * 0.83, 2));
    return s;
  }

  sdf(p: Vec3): number {
    return Math.min(this.lanterne(p), this.fixes.sdf(p));
  }

  couleur(p: Vec3, n: Vec3): RGB {
    // Osier tressé : des brins qui se croisent, plus sombres au creux.
    const a = Math.atan2(p.z, p.x) * 24;
    const tresse = 0.5 + 0.5 * Math.sin(a + p.y * 0.9) * Math.sin(a - p.y * 0.9);
    const k = 0.25 + 0.55 * tresse + 0.2 * Math.abs(n.y);
    return [0, 1, 2].map((i) => this.pal[1][i]! + (this.pal[0][i]! - this.pal[1][i]!) * k) as RGB;
  }
}

function batir(
  R: number,
  ecole: Ecole,
  versNacelle: Vec3,
  fa3: Vec3,
): { ouvrages: Ouvrage[]; antenne: Vec3; lampes: Vec3[] } {
  const paroi = R * 0.8;
  const out: Ouvrage[] = [];
  // Une lampe au bout de chaque perche, contre la paroi ; la flamme au milieu.
  const lampes: Vec3[] = [{ x: 0, y: 0.5, z: 0 }];
  ecole.perches.forEach((b, i) => {
    const bout = (s: number, r = 0): Vec3 => add(b.p, scale(b.axe, s * DEMI_BARRE + r));
    const seg: Segment[] = [
      barre(bout(-1), bout(1), 0.09, 'fil'),
      barre(bout(-1), bout(-1, 0.1), 0.16, 'lueur'),
      barre(bout(1, -0.1), bout(1), 0.16, 'lueur'),
    ];
    // Un bras court jusqu'à la paroi, dans l'axe de la barre : rien ne gêne la route.
    const mur = add(b.p, scale(b.axe, paroi - F.helice_m));
    seg.push(barre(bout(1), mur, 0.12, 'mat', 0.2));
    const l = add(b.p, scale(b.axe, paroi - F.helice_m - 9));
    lampes.push(l);
    seg.push(barre(add(l, { x: 0, y: 0.1, z: 0 }), add(l, { x: 0, y: 0.5, z: 0 }), 0.32, 'lueur'));
    // Autant de bagues que de perches franchies : on sait toujours où l'on en est.
    for (let k = 0; k <= i; k++)
      seg.push(...cercle(add(bout(1), scale(b.axe, 1.2 + 0.45 * k)), b.axe, 0.28, 0.05, 8, 'fil'));
    out.push(ouvrage(`perche-${i}`, seg));
  });
  ecole.anneaux.forEach((a, i) => {
    const dehors = normalize({ x: a.p.x, y: 0, z: a.p.z });
    const d = normalize(sub(dehors, scale(a.axe, dot(dehors, a.axe))));
    const bord = add(a.p, scale(d, F.anneau_m + 0.1));
    const k = (paroi - Math.hypot(bord.x, bord.z)) / Math.max(0.3, dot(d, dehors));
    out.push(ouvrage(`potence-${i}`, [barre(bord, add(bord, scale(d, k)), 0.07, 'fil')]));
    out.push(ouvrage(`anneau-${i}`, cercle(a.p, a.axe, F.anneau_m, 0.11, 24, 'fil')));
  });

  // La flamme (fa1) : une cage de douze brins autour d'un cœur, sur un mât qui traverse la lanterne.
  const flamme: Segment[] = [];
  for (let i = 0; i < 12; i++) {
    const q = (k: number): Vec3 => {
      const a = (i / 12) * 2 * Math.PI + k * 0.9;
      const r = 0.35 + 2.1 * Math.sin(Math.PI * (0.06 + 0.88 * k)) ** 0.8;
      return { x: r * Math.cos(a), y: -4 + 8 * k, z: r * Math.sin(a) };
    };
    for (let k = 0; k < 8; k++) flamme.push(barre(q(k / 8), q((k + 1) / 8), 0.1, 'mat'));
  }
  flamme.push(barre({ x: 0, y: -1.5, z: 0 }, { x: 0, y: 0.2, z: 0 }, 1.1, 'lueur', 1.25));
  flamme.push(barre({ x: 0, y: 0.2, z: 0 }, { x: 0, y: 2.6, z: 0 }, 1.25, 'lueur', 0.15));
  out.push(ouvrage('flamme', flamme));
  for (const s of [-1, 1]) {
    const seg = [barre({ x: 0, y: s * 4, z: 0 }, { x: 0, y: s * R * 0.9, z: 0 }, 0.16, 'mat')];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 2 * Math.PI;
      seg.push(barre({ x: 0, y: s * R * 0.9, z: 0 }, { x: 9.5 * Math.cos(a), y: s * R * 0.9, z: 9.5 * Math.sin(a) }, 0.2, 'mat')); // prettier-ignore
    }
    out.push(ouvrage(`mat-${s}`, seg));
  }

  // La Nacelle (fa2), pendue au bord du toit : un panier, sa rambarde et la planche des noms.
  const dn = normalize({ x: versNacelle.x, y: 0, z: versNacelle.z });
  const cn = add(scale(dn, paroi + 6.2), { x: 0, y: R * 0.9 - 2, z: 0 });
  const lat = cross(Y, dn);
  const nacelle: Segment[] = [];
  for (let r = 0.4; r < 3; r += 0.42) nacelle.push(...cercle(cn, Y, r, 0.24, Math.max(8, Math.round(r * 9)), 'fil')); // prettier-ignore
  for (const h of [0.7, 1.4]) nacelle.push(...cercle(add(cn, { x: 0, y: h, z: 0 }), Y, 3 + 0.2 * h, 0.1, 24, 'mat')); // prettier-ignore
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI;
    const d = add(scale(dn, Math.cos(a)), scale(lat, Math.sin(a)));
    nacelle.push(barre(add(cn, scale(d, 2.9)), add(cn, add(scale(d, 3.28), { x: 0, y: 1.4, z: 0 })), 0.08, 'mat')); // prettier-ignore
    if (i % 3 === 0) nacelle.push(barre(add(cn, add(scale(d, 3.28), { x: 0, y: 1.4, z: 0 })), add(scale(dn, paroi), { x: 0, y: R * 0.9 + 3.6, z: 0 }), 0.05, 'fil')); // prettier-ignore
  }
  const pied = add(scale(dn, paroi - 0.4), { x: 0, y: R * 0.9, z: 0 });
  nacelle.push(barre(pied, add(pied, { x: 0, y: 4, z: 0 }), 0.25, 'mat', 0.16));
  // Des lignes de noms, trop usées pour se lire toutes : une entaille par pilote.
  for (let i = 0; i < 7; i++) {
    const c = add(cn, add(scale(dn, 2.95), { x: 0, y: 0.35 + 0.16 * i, z: 0 }));
    nacelle.push(barre(add(c, scale(lat, -0.8)), add(c, scale(lat, 0.8)), 0.1, 'mat'));
    nacelle.push(barre(add(c, add(scale(dn, -0.09), scale(lat, -0.65))), add(c, add(scale(dn, -0.09), scale(lat, 0.6 - 0.17 * ((i * 5) % 4)))), 0.025, 'craie')); // prettier-ignore
  }
  out.push(ouvrage('nacelle', nacelle));

  // L'Antenne (fa3) : une hampe tournée vers les Confins, et ses cercles de plus en plus petits.
  const da = normalize({ x: fa3.x, y: 0, z: fa3.z });
  // Entre deux baies, là où la paroi est pleine.
  const plein = Math.PI / 6 + Math.round((Math.atan2(da.z, da.x) - Math.PI / 6) / (Math.PI / 3)) * (Math.PI / 3); // prettier-ignore
  const u = { x: Math.cos(plein), y: 0, z: Math.sin(plein) };
  const q = (r: number, y = 0): Vec3 => add(scale(u, paroi + r), { x: 0, y, z: 0 });
  const antenne: Segment[] = [barre(q(-1), q(17), 0.3, 'mat', 0.12)];
  for (let i = 0; i < 6; i++) antenne.push(...cercle(q(4 + 2.2 * i), u, 3.4 - 0.5 * i, 0.09, 24, 'fil')); // prettier-ignore
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 2 * Math.PI;
    const w = add(scale(cross(Y, u), Math.cos(a)), scale(Y, Math.sin(a)));
    antenne.push(barre(add(q(4), scale(w, 3.4)), add(q(15), scale(w, 0.9)), 0.05, 'fil'));
  }
  antenne.push(barre(q(17), q(17.4), 0.32, 'lueur'));
  out.push(ouvrage('antenne', antenne));
  return { ouvrages: out, antenne: q(2.2, 0.6), lampes };
}
