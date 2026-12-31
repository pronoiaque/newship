import { type Vec3, add, cross, length, normalize, scale, sub, v3 } from '../physics/vec3';

/**
 * Modelage par le code (EVO-06) : petits outils de géométrie sans Babylon ni logiciel externe.
 * Repère Babylon (main gauche, y en haut, z devant). Chaque matière accumule ses triangles :
 * un modèle = un maillage par matière, donc peu de draw calls.
 */
export interface Maillage {
  positions: number[];
  normales: number[];
  uvs: number[];
  indices: number[];
  /** Teinte par sommet (rvba), en facteur de la matière. Absente ou incomplète : blanc. */
  couleurs?: number[];
}

const vide = (): Maillage => ({ positions: [], normales: [], uvs: [], indices: [] });

export class Modele<M extends string = string> {
  readonly parts = new Map<M, Maillage>();

  /**
   * `detail` < 1 : modèle allégé (vu de loin). Les tubes, tours et blocs perdent des côtés, et les
   * brins de moins de `finesse` mètres de rayon disparaissent.
   */
  constructor(
    readonly detail = 1,
    readonly finesse = 0,
  ) {}

  private cotes(n: number, min: number): number {
    return this.detail >= 1 ? n : Math.max(min, Math.round(n * this.detail));
  }

  part(m: M): Maillage {
    let p = this.parts.get(m);
    if (!p) this.parts.set(m, (p = vide()));
    return p;
  }

  get triangles(): number {
    let n = 0;
    for (const p of this.parts.values()) n += p.indices.length / 3;
    return n;
  }

  /**
   * Nappe paramétrée : (nu+1)×(nv+1) sommets, normales lissées calculées sur la nappe.
   * `trou(i, j)` retire une maille ; `envers` retourne les faces.
   */
  nappe(
    m: M,
    nu: number,
    nv: number,
    f: (u: number, v: number) => Vec3,
    o: {
      uv?: (u: number, v: number) => [number, number];
      trou?: (i: number, j: number) => boolean;
      envers?: boolean;
      boucleU?: boolean;
      boucleV?: boolean;
    } = {},
  ): void {
    const d = this.part(m);
    const base = d.positions.length / 3;
    const L = nv + 1;
    const pts: Vec3[] = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pts.push(f(i / nu, j / nv));
    const at = (i: number, j: number): Vec3 => pts[i * L + j]!;
    const borne = (k: number, n: number, boucle?: boolean): number =>
      boucle ? (k + n) % n : Math.min(n, Math.max(0, k));
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const p = at(i, j);
        const du = sub(at(borne(i + 1, nu, o.boucleU), j), at(borne(i - 1, nu, o.boucleU), j));
        const dv = sub(at(i, borne(j + 1, nv, o.boucleV)), at(i, borne(j - 1, nv, o.boucleV)));
        let n = cross(du, dv);
        const l = length(n);
        n = l > 1e-9 ? scale(n, (o.envers ? -1 : 1) / l) : v3(0, 1, 0);
        const t = o.uv ? o.uv(i / nu, j / nv) : ([i / nu, j / nv] as const);
        d.positions.push(p.x, p.y, p.z);
        d.normales.push(n.x, n.y, n.z);
        d.uvs.push(t[0], t[1]);
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        if (o.trou?.(i, j)) continue;
        const a = base + i * L + j;
        const [b, c, e] = [a + L, a + L + 1, a + 1];
        if (o.envers) d.indices.push(a, b, c, a, c, e);
        else d.indices.push(a, c, b, a, e, c);
      }
  }

  /** Tube le long d'une ligne ; rayon constant ou fonction de l'avancement. */
  tube(
    m: M,
    pts: readonly Vec3[],
    rayon: number | ((k: number) => number),
    cotes = 8,
    ferme = false,
    uvParMetre = 2,
  ): void {
    if (this.detail < 1) {
      if ((typeof rayon === 'number' ? rayon : rayon(0)) < this.finesse) return;
      const pas = Math.max(1, Math.round(0.8 / this.detail));
      pts = pts.filter((_, i) => i % pas === 0 || (!ferme && i === pts.length - 1));
      cotes = this.cotes(cotes, 4);
    }
    const n = pts.length;
    if (n < 2) return;
    const nb = ferme ? n : n - 1;
    const p = (i: number): Vec3 => pts[ferme ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]!;
    const reperes: { u: Vec3; v: Vec3 }[] = [];
    let u = v3();
    const cumul = [0];
    for (let i = 0; i <= nb; i++) {
      const t = normalize(sub(p(i + 1), p(i - 1)));
      const ref = i ? u : Math.abs(t.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0);
      u = normalize(sub(ref, scale(t, ref.x * t.x + ref.y * t.y + ref.z * t.z)));
      reperes.push({ u, v: cross(t, u) });
      if (i) cumul.push(cumul[i - 1]! + length(sub(p(i), p(i - 1))));
    }
    const r = typeof rayon === 'number' ? () => rayon : rayon;
    this.nappe(
      m,
      nb,
      cotes,
      (a, b) => {
        const i = Math.round(a * nb);
        const { u: x, v: y } = reperes[i]!;
        const an = b * 2 * Math.PI;
        const q = r(a);
        return add(p(i), add(scale(x, q * Math.cos(an)), scale(y, q * Math.sin(an))));
      },
      {
        boucleV: true,
        envers: true,
        uv: (a, b) => [b, cumul[Math.round(a * nb)]! * uvParMetre],
      },
    );
    if (!ferme) {
      this.bouchon(m, p(0), scale(normalize(sub(p(1), p(0))), -1), r(0), cotes);
      this.bouchon(m, p(n - 1), normalize(sub(p(n - 1), p(n - 2))), r(1), cotes);
    }
  }

  /** Disque plein. */
  bouchon(m: M, c: Vec3, n: Vec3, r: number, cotes = 16): void {
    if (r < 1e-4) return;
    cotes = this.cotes(cotes, 4);
    const d = this.part(m);
    const base = d.positions.length / 3;
    const a = normalize(cross(Math.abs(n.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0), n));
    const b = cross(n, a);
    const pose = (p: Vec3, u: number, v: number): void => {
      d.positions.push(p.x, p.y, p.z);
      d.normales.push(n.x, n.y, n.z);
      d.uvs.push(u, v);
    };
    pose(c, 0.5, 0.5);
    for (let i = 0; i <= cotes; i++) {
      const t = (i / cotes) * 2 * Math.PI;
      const [x, y] = [Math.cos(t), Math.sin(t)];
      pose(add(c, add(scale(a, r * x), scale(b, r * y))), 0.5 + x / 2, 0.5 + y / 2);
      if (i) this.triangle(d, base, base + i, base + i + 1, n);
    }
  }

  private triangle(d: Maillage, a: number, b: number, c: number, n: Vec3): void {
    const P = (i: number): Vec3 =>
      v3(d.positions[i * 3]!, d.positions[i * 3 + 1]!, d.positions[i * 3 + 2]!);
    const g = cross(sub(P(b), P(a)), sub(P(c), P(a)));
    // Babylon (main gauche) : face avant quand (b−a)×(c−a) s'oppose à la normale.
    if (g.x * n.x + g.y * n.y + g.z * n.z > 0) d.indices.push(a, c, b);
    else d.indices.push(a, b, c);
  }

  /** Solide de révolution : profil (rayon, hauteur) autour de `axe` depuis `c`. */
  tour(m: M, c: Vec3, axe: Vec3, profil: readonly [number, number][], cotes = 20): void {
    cotes = this.cotes(cotes, 6);
    const n = normalize(axe);
    const a = normalize(cross(Math.abs(n.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0), n));
    const b = cross(n, a);
    this.nappe(
      m,
      profil.length - 1,
      cotes,
      (u, v) => {
        const [r, h] = profil[Math.round(u * (profil.length - 1))]!;
        const t = v * 2 * Math.PI;
        return add(add(c, scale(n, h)), add(scale(a, r * Math.cos(t)), scale(b, r * Math.sin(t))));
      },
      { boucleV: true, envers: true, uv: (u, v) => [v * 3, u * 2] },
    );
  }

  /** Boîte aux arêtes adoucies (superellipsoïde), orientée par trois axes. */
  bloc(
    m: M,
    c: Vec3,
    demi: Vec3,
    axes: [Vec3, Vec3, Vec3] = [v3(1), v3(0, 1), v3(0, 0, 1)],
    rond = 0.18,
    n = 10,
  ): void {
    n = this.cotes(n, 4);
    const s = (x: number): number => Math.sign(x) * Math.abs(x) ** rond;
    this.nappe(
      m,
      n,
      n * 2,
      (u, v) => {
        const a = (u - 0.5) * Math.PI;
        const b = v * 2 * Math.PI + Math.PI / 4;
        const x = s(Math.cos(a)) * s(Math.cos(b)) * demi.x;
        const z = s(Math.cos(a)) * s(Math.sin(b)) * demi.z;
        const y = s(Math.sin(a)) * demi.y;
        return add(c, add(add(scale(axes[0], x), scale(axes[1], y)), scale(axes[2], z)));
      },
      { boucleV: true, uv: (u, v) => [v * 2, u] },
    );
  }
}

/** Courbe lisse (Catmull-Rom) passant par les points donnés. */
export function courbe(p: readonly Vec3[], parSegment = 6, ferme = false): Vec3[] {
  const n = p.length;
  const at = (i: number): Vec3 => p[ferme ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]!;
  const out: Vec3[] = [];
  for (let i = 0; i < (ferme ? n : n - 1); i++)
    for (let k = 0; k < parSegment; k++) {
      const t = k / parSegment;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const f = (w: number, x: number, y: number, z: number): number =>
        0.5 *
        (2 * x +
          (y - w) * t +
          (2 * w - 5 * x + 4 * y - z) * t * t +
          (3 * x - w - 3 * y + z) * t ** 3);
      out.push(v3(f(a.x, b.x, c.x, d.x), f(a.y, b.y, c.y, d.y), f(a.z, b.z, c.z, d.z)));
    }
  if (!ferme) out.push(p[n - 1]!);
  return out;
}

/** Cercle (ou ellipse) dans le plan des axes a, b. */
export const anneau = (c: Vec3, a: Vec3, b: Vec3, n = 24): Vec3[] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * 2 * Math.PI;
    return add(c, add(scale(a, Math.cos(t)), scale(b, Math.sin(t))));
  });
