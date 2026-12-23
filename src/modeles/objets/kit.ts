import palette from '../../../content/palette-claie.json';
import { alea } from '../../monde/forme/bruit';
import { type Vec3, add, cross, normalize, scale, sub, v3 } from '../../physics/vec3';
import { Modele, anneau, courbe } from '../maillage';

export type Couleur = keyof typeof palette.couleurs;
export type Famille = 'quotidien' | 'artisanat' | 'recuperation' | 'nature';
export type Profil = readonly (readonly [number, number])[];

/**
 * Établi de la fabrique d'objets : des gestes simples (planche, tournage, tige, boule, feuille) qui
 * suffisent à la plupart des objets d'un décor. Mètres, y vers le haut, base à y = 0.
 */
export class Etabli<C extends string = Couleur> {
  readonly m = new Modele<C>();
  readonly hasard: () => number;

  constructor(seed: number) {
    this.hasard = alea(seed);
  }

  /** Nombre au hasard entre a et b (déterministe). */
  entre(a: number, b: number): number {
    return a + (b - a) * this.hasard();
  }

  /** Planche : boîte à faces plates ; `lacet` et `roulis` en radians, `pince` resserre le haut. */
  boite(
    c: C,
    p: readonly [number, number, number],
    t: readonly [number, number, number],
    o: { lacet?: number; roulis?: number; tangage?: number; pince?: number } = {},
  ): void {
    const d = this.m.part(c);
    const [hx, hy, hz] = [t[0] / 2, t[1] / 2, t[2] / 2];
    const k = 1 - (o.pince ?? 0);
    const tourner = tourneur(o.lacet ?? 0, o.roulis ?? 0, o.tangage ?? 0);
    const s = (x: number, y: number, z: number): Vec3 => {
      const q = y > 0 ? k : 1;
      return add(v3(p[0], p[1], p[2]), tourner(v3(x * hx * q, y * hy, z * hz * q)));
    };
    const faces: [Vec3, Vec3, Vec3, Vec3][] = [
      [s(1, -1, -1), s(1, 1, -1), s(1, 1, 1), s(1, -1, 1)],
      [s(-1, -1, 1), s(-1, 1, 1), s(-1, 1, -1), s(-1, -1, -1)],
      [s(-1, 1, -1), s(-1, 1, 1), s(1, 1, 1), s(1, 1, -1)],
      [s(-1, -1, 1), s(-1, -1, -1), s(1, -1, -1), s(1, -1, 1)],
      [s(-1, -1, 1), s(1, -1, 1), s(1, 1, 1), s(-1, 1, 1)],
      [s(1, -1, -1), s(-1, -1, -1), s(-1, 1, -1), s(1, 1, -1)],
    ];
    const centre = v3(p[0], p[1], p[2]);
    for (const f of faces) {
      const b = d.positions.length / 3;
      let n = normalize(cross(sub(f[1], f[0]), sub(f[2], f[0])));
      const dehors = sub(scale(add(f[0], f[2]), 0.5), centre);
      const sens = n.x * dehors.x + n.y * dehors.y + n.z * dehors.z;
      if (sens < 0) n = scale(n, -1);
      for (const q of f) {
        d.positions.push(q.x, q.y, q.z);
        d.normales.push(n.x, n.y, n.z);
        d.uvs.push(0, 0);
      }
      // Babylon (main gauche) : face avant quand le produit vectoriel s'oppose à la normale.
      if (sens < 0) d.indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
      else d.indices.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
  }

  /** Pièce tournée : profil (rayon, hauteur) à partir de p, le long de `axe`. */
  tour(
    c: C,
    p: readonly [number, number, number],
    profil: Profil,
    cotes = 10,
    axe: readonly [number, number, number] = [0, 1, 0],
  ): void {
    this.m.tour(
      c,
      v3(...p),
      v3(...axe),
      profil.map(([r, h]) => [r, h] as [number, number]),
      cotes,
    );
  }

  /** Tige droite ou courbe ; rayon constant ou [début, fin]. */
  tige(
    c: C,
    pts: readonly (readonly [number, number, number])[],
    r: number | readonly [number, number],
    cotes = 5,
    lisse = 0,
  ): void {
    const q = pts.map((p) => v3(...p));
    this.m.tube(
      c,
      lisse ? courbe(q, lisse) : q,
      typeof r === 'number' ? r : (k) => r[0] + (r[1] - r[0]) * k,
      cotes,
    );
  }

  /** Cerceau de rayon R, d'axe donné. */
  cerceau(
    c: C,
    p: readonly [number, number, number],
    R: number,
    r: number,
    axe: 'x' | 'y' | 'z' = 'y',
    n = 14,
    cotes = 5,
  ): void {
    const [a, b] =
      axe === 'y'
        ? [v3(R), v3(0, 0, R)]
        : axe === 'x'
          ? [v3(0, 0, R), v3(0, R)]
          : [v3(R), v3(0, R)];
    this.m.tube(c, anneau(v3(...p), a, b, n), r, cotes, true);
  }

  /** Boule ou galet ; `bosse` déforme la surface. */
  boule(
    c: C,
    p: readonly [number, number, number],
    r: number | readonly [number, number, number],
    n = 6,
    bosse = 0,
  ): void {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
    const [f1, f2, f3] = [this.hasard() * 6, this.hasard() * 6, this.hasard() * 6];
    this.m.nappe(
      c,
      n,
      n * 2,
      (u, v) => {
        const a = (u - 0.5) * Math.PI;
        const b = v * 2 * Math.PI;
        const d = v3(Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b));
        const k =
          1 +
          bosse *
            (Math.sin(d.x * 3.1 + f1) + Math.sin(d.y * 3.7 + f2) + Math.sin(d.z * 2.9 + f3)) *
            0.5;
        return v3(p[0] + d.x * rx * k, p[1] + d.y * ry * k, p[2] + d.z * rz * k);
      },
      { boucleV: true },
    );
  }

  /** Feuille ou pétale : lame courbe partant de p, dans la direction `cap`, qui retombe. */
  feuille(
    c: C,
    p: readonly [number, number, number],
    cap: number,
    long: number,
    large: number,
    montee = 0.7,
    retombe = 0.5,
    n = 3,
  ): void {
    const [cx, cz] = [Math.cos(cap), Math.sin(cap)];
    this.m.nappe(c, n, 2, (u, v) => {
      const l = Math.sin(Math.min(1, u * 0.86 + 0.14) * Math.PI) * large * (v - 0.5);
      const d = long * u;
      const y = long * (montee * u - retombe * u * u) + Math.abs(v - 0.5) * large * 0.25;
      return v3(p[0] + cx * d - cz * l, p[1] + y, p[2] + cz * d + cx * l);
    });
  }

  /** Récipient tressé : montants inclinés, paroi et deux joncs. */
  panier(
    p: readonly [number, number, number],
    bas: number,
    haut: number,
    h: number,
    cotes = 12,
    c = 'osier_clair' as C,
    bord = 'osier_fonce' as C,
  ): void {
    this.tour(c, p, [[0.01, 0.01], [bas, 0], [(bas + haut) / 2 + h * 0.06, h * 0.5], [haut, h], [haut - 0.02, h], [bas * 0.9, 0.04], [0.01, 0.04]], cotes); // prettier-ignore
    this.cerceau(bord, [p[0], p[1] + h, p[2]], haut, 0.014, 'y', cotes, 4);
    this.cerceau(bord, [p[0], p[1] + h * 0.45, p[2]], (bas + haut) / 2 + h * 0.055, 0.011, 'y', cotes, 4); // prettier-ignore
  }

  /** Répète n fois autour de l'axe vertical. */
  ronde(n: number, f: (angle: number, i: number) => void): void {
    for (let i = 0; i < n; i++) f((i / n) * 2 * Math.PI, i);
  }

  /** Exécute `f`, puis tourne et déplace tout ce qu'il a ajouté. */
  pose(
    p: readonly [number, number, number],
    o: { lacet?: number; roulis?: number; tangage?: number; taille?: number },
    f: () => void,
  ): void {
    const avant = new Map([...this.m.parts].map(([k, d]) => [k, d.positions.length]));
    f();
    const t = tourneur(o.lacet ?? 0, o.roulis ?? 0, o.tangage ?? 0);
    const e = o.taille ?? 1;
    for (const [k, d] of this.m.parts)
      for (let i = avant.get(k) ?? 0; i < d.positions.length; i += 3) {
        const a = t(scale(v3(d.positions[i]!, d.positions[i + 1]!, d.positions[i + 2]!), e));
        const n = t(v3(d.normales[i]!, d.normales[i + 1]!, d.normales[i + 2]!));
        [d.positions[i], d.positions[i + 1], d.positions[i + 2]] = [
          a.x + p[0], a.y + p[1], a.z + p[2],
        ]; // prettier-ignore
        [d.normales[i], d.normales[i + 1], d.normales[i + 2]] = [n.x, n.y, n.z];
      }
  }
}

/** Rotation : roulis (autour de z), tangage (autour de x), puis lacet (autour de y). */
function tourneur(lacet: number, roulis: number, tangage: number): (v: Vec3) => Vec3 {
  const [cl, sl, cr, sr, ct, st] = [
    Math.cos(lacet), Math.sin(lacet), Math.cos(roulis),
    Math.sin(roulis), Math.cos(tangage), Math.sin(tangage),
  ]; // prettier-ignore
  return (v) => {
    const [x1, y1] = [v.x * cr - v.y * sr, v.x * sr + v.y * cr];
    const [y2, z2] = [y1 * ct - v.z * st, y1 * st + v.z * ct];
    return v3(x1 * cl + z2 * sl, y2, -x1 * sl + z2 * cl);
  };
}

export interface Recette {
  titre: string;
  famille: Famille;
  /** Quartiers de Claie où l'objet se trouve, avec son poids de tirage. */
  ou: Record<string, number>;
  /** Solide : `cyl` ou `box` d'après l'encombrement ; absent = on passe au travers. */
  solide?: 'box' | 'cyl';
  faire: (e: Etabli) => void;
}
