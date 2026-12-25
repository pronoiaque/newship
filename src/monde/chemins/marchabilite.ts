import { JOUEUR, VILLAGE } from '../../config/valeurs';
import { type Vec3, dot, normalize, scale, sub, add } from '../../physics/vec3';
import { qRot } from '../../physics/quat';
import { englobante, sdPrimitive } from '../forme/composites';
import type { Village } from '../village/village';

/**
 * Marchabilité de Claie (EVO-06 S2, socle de S5) : grille de colonnes (x, z) au pas de 0,5 m sur
 * la combe ; dans chaque colonne, les surfaces où le Vannier tient debout (le sol, les dessus des
 * primitives de collision assez plats) et dégagées sur sa hauteur. Deux nœuds voisins sont reliés
 * si la marche se franchit (marche automatique ou pente de marche du contrôleur) sans traverser
 * de mur. Les ascenseurs du plan ajoutent des arêtes. A* sur ce graphe.
 */
export interface Noeud {
  /** Colonne (index) et hauteur du sol (au-dessus du rayon nominal). */
  col: number;
  h: number;
}

interface PrimPlan {
  forme: 'box' | 'cyl' | 'capsule' | 'sphere';
  p: Vec3;
  qi: { x: number; y: number; z: number; w: number };
  dims: Vec3;
  hMin: number;
  hMax: number;
}

export class Marchabilite {
  readonly pas: number;
  readonly n: number;
  /** Demi-côté de la grille (m). */
  readonly demi: number;
  readonly noeuds: Noeud[] = [];
  /** Premier nœud et nombre de nœuds par colonne. */
  private readonly debut: Int32Array;
  private readonly nombre: Int16Array;
  private readonly dirs: Float64Array;
  private readonly extra = new Map<number, number[]>();
  private readonly cosPente = Math.cos((JOUEUR.penteMarche_deg * Math.PI) / 180);

  constructor(
    readonly village: Village,
    pas: number = VILLAGE.grilleMarche_m,
    demi: number = VILLAGE.rayonCombe_m + 6,
  ) {
    this.pas = pas;
    this.demi = demi;
    const n = Math.floor((2 * demi) / pas) + 1;
    this.n = n;
    const R = village.rayon;
    const rep = village.repere;
    this.debut = new Int32Array(n * n).fill(-1);
    this.nombre = new Int16Array(n * n);
    this.dirs = new Float64Array(n * n * 3);
    // Sol exact au pas de 1 m, interpolé entre.
    const pas1 = 1;
    const n1 = Math.floor((2 * demi) / pas1) + 2;
    const sol1 = new Float64Array(n1 * n1);
    for (let j = 0; j < n1; j++)
      for (let i = 0; i < n1; i++)
        sol1[j * n1 + i] = village.sol(-demi + i * pas1, -demi + j * pas1);
    const solAt = (x: number, z: number): number => {
      const fx = (x + demi) / pas1;
      const fz = (z + demi) / pas1;
      const i = Math.min(n1 - 2, Math.max(0, Math.floor(fx)));
      const j = Math.min(n1 - 2, Math.max(0, Math.floor(fz)));
      const u = fx - i;
      const v = fz - j;
      const a = sol1[j * n1 + i]!;
      const b = sol1[j * n1 + i + 1]!;
      const c = sol1[(j + 1) * n1 + i]!;
      const d = sol1[(j + 1) * n1 + i + 1]!;
      return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
    };
    // Index plan des primitives : boîte englobante projetée en (x, z) de la combe.
    const plan = new Map<number, PrimPlan[]>();
    const cle2 = (i: number, j: number) => i * 100003 + j;
    for (const p of village.composite.primitives) {
      const { min, max } = englobante(p);
      let x0 = Infinity,
        x1 = -Infinity,
        z0 = Infinity,
        z1 = -Infinity,
        h0 = Infinity,
        h1 = -Infinity;
      for (const x of [min.x, max.x])
        for (const y of [min.y, max.y])
          for (const z of [min.z, max.z]) {
            const q = { x, y, z };
            const r = Math.hypot(x, y, z);
            const l = rep.local(scale(q, 1 / r));
            x0 = Math.min(x0, l.x);
            x1 = Math.max(x1, l.x);
            z0 = Math.min(z0, l.z);
            z1 = Math.max(z1, l.z);
            h0 = Math.min(h0, r - R);
            h1 = Math.max(h1, r - R);
          }
      const pp: PrimPlan = {
        forme: p.forme,
        p: p.p,
        qi: { x: -p.q.x, y: -p.q.y, z: -p.q.z, w: p.q.w },
        dims: p.dims,
        hMin: h0,
        hMax: h1,
      };
      for (let i = Math.floor((x0 + demi) / pas); i <= Math.ceil((x1 + demi) / pas); i++)
        for (let j = Math.floor((z0 + demi) / pas); j <= Math.ceil((z1 + demi) / pas); j++) {
          if (i < 0 || j < 0 || i >= n || j >= n) continue;
          let l = plan.get(cle2(i, j));
          if (!l) plan.set(cle2(i, j), (l = []));
          l.push(pp);
        }
    }
    const comp = village.composite;
    const rc = JOUEUR.rayonCapsule;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = -demi + i * pas;
        const z = -demi + j * pas;
        if (Math.hypot(x, z) > demi) continue;
        const col = j * n + i;
        const d = rep.dir(x, z);
        this.dirs[col * 3] = d.x;
        this.dirs[col * 3 + 1] = d.y;
        this.dirs[col * 3 + 2] = d.z;
        const ht = solAt(x, z);
        // Au sol, ni maison ni talus ; ce qui passe au-dessus (la Hune) reste.
        const candidats = village.bati(x, z) ? [] : [ht];
        for (const pp of plan.get(cle2(i, j)) ?? []) {
          // Rayon descendant le long de la verticale, de hMax à hMin (primitive convexe).
          let h = pp.hMax + 0.01;
          let touche = false;
          for (let k = 0; k < 40 && h >= pp.hMin - 0.01; k++) {
            const s = sdPrimitive(pp, scale(d, R + h));
            if (s < 0.004) {
              touche = true;
              break;
            }
            h -= s;
          }
          if (!touche || h < ht - 0.05) continue;
          // Surface assez plate ?
          const e = 0.02;
          const nrm = normalize({
            x:
              sdPrimitive(pp, add(scale(d, R + h), { x: e, y: 0, z: 0 })) -
              sdPrimitive(pp, add(scale(d, R + h), { x: -e, y: 0, z: 0 })),
            y:
              sdPrimitive(pp, add(scale(d, R + h), { x: 0, y: e, z: 0 })) -
              sdPrimitive(pp, add(scale(d, R + h), { x: 0, y: -e, z: 0 })),
            z:
              sdPrimitive(pp, add(scale(d, R + h), { x: 0, y: 0, z: e })) -
              sdPrimitive(pp, add(scale(d, R + h), { x: 0, y: 0, z: -e })),
          });
          if (dot(nrm, d) < this.cosPente) continue;
          candidats.push(h);
        }
        candidats.sort((a, b) => a - b);
        const debut = this.noeuds.length;
        for (const h of candidats) {
          const libre =
            comp.sdf(scale(d, R + h + 0.45)) >= rc - 0.02 &&
            comp.sdf(scale(d, R + h + VILLAGE.degagement_m + 0.3)) >= rc - 0.02 &&
            comp.sdf(scale(d, R + h + JOUEUR.hauteur - rc)) >= rc - 0.02;
          if (!libre) continue;
          const dernier = this.noeuds[this.noeuds.length - 1];
          if (this.noeuds.length > debut && dernier && h - dernier.h < JOUEUR.hauteur) continue;
          this.noeuds.push({ col, h });
        }
        if (this.noeuds.length > debut) {
          this.debut[col] = debut;
          this.nombre[col] = this.noeuds.length - debut;
        }
      }
    // Ascenseurs du plan.
    for (const l of village.plan.liaisons) {
      const a = this.proche(village.ancre(l.de).p, 1.5);
      const b = this.proche(village.ancre(l.vers).p, 1.5);
      if (a < 0 || b < 0)
        throw new Error(`liaison ${l.de} → ${l.vers} : ancrage hors de la grille marchable`);
      this.lier(a, b);
    }
  }

  private lier(a: number, b: number): void {
    for (const [u, v] of [
      [a, b],
      [b, a],
    ] as const) {
      let l = this.extra.get(u);
      if (!l) this.extra.set(u, (l = []));
      l.push(v);
    }
  }

  /** Position (repère du corps) d'un nœud. */
  position(i: number): Vec3 {
    const nd = this.noeuds[i]!;
    const c = nd.col;
    return scale(
      { x: this.dirs[c * 3]!, y: this.dirs[c * 3 + 1]!, z: this.dirs[c * 3 + 2]! },
      this.village.rayon + nd.h,
    );
  }

  /** Nœud le plus proche d'un point (repère du corps), à moins de `rayon` m ; −1 sinon. */
  proche(p: Vec3, rayon = 1): number {
    const v = this.village;
    const r = Math.hypot(p.x, p.y, p.z);
    const l = v.repere.local(scale(p, 1 / r));
    const h = r - v.rayon;
    const k = Math.ceil(rayon / this.pas);
    const ci = Math.round((l.x + this.demi) / this.pas);
    const cj = Math.round((l.z + this.demi) / this.pas);
    let best = -1;
    let bd = Infinity;
    for (let j = cj - k; j <= cj + k; j++)
      for (let i = ci - k; i <= ci + k; i++) {
        if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue;
        const col = j * this.n + i;
        const d0 = this.debut[col]!;
        if (d0 < 0) continue;
        for (let m = d0; m < d0 + this.nombre[col]!; m++) {
          const nd = this.noeuds[m]!;
          const dx = -this.demi + i * this.pas - l.x;
          const dz = -this.demi + j * this.pas - l.z;
          const dh = nd.h - h;
          if (Math.abs(dh) > 0.8) continue;
          const dd = Math.hypot(dx, dz, dh * 2);
          if (Math.hypot(dx, dz) <= rayon && dd < bd) {
            bd = dd;
            best = m;
          }
        }
      }
    return best;
  }

  /** Voisins franchissables d'un nœud. */
  voisins(a: number): number[] {
    const out: number[] = [];
    const na = this.noeuds[a]!;
    const n = this.n;
    const i = na.col % n;
    const j = Math.floor(na.col / n);
    const tanP = Math.tan((JOUEUR.penteMarche_deg * Math.PI) / 180);
    const comp = this.village.composite;
    const rc = JOUEUR.rayonCapsule;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
        const col = jj * n + ii;
        const d0 = this.debut[col]!;
        if (d0 < 0) continue;
        const dist = this.pas * Math.hypot(di, dj);
        const seuil = Math.max(JOUEUR.marcheAuto, dist * tanP) + 0.02;
        for (let m = d0; m < d0 + this.nombre[col]!; m++) {
          const nb = this.noeuds[m]!;
          if (Math.abs(nb.h - na.h) > seuil) continue;
          // Pas de mur entre les deux : sonde au milieu, à hauteur de hanche et de tête.
          const pa = this.position(a);
          const pb = this.position(m);
          const mil = scale(add(pa, pb), 0.5);
          const up = normalize(mil);
          const hm = Math.max(na.h, nb.h) - (na.h + nb.h) / 2;
          if (comp.sdf(add(mil, scale(up, hm + 0.45))) < rc * 0.6) continue;
          if (comp.sdf(add(mil, scale(up, hm + 0.95))) < rc * 0.6) continue;
          out.push(m);
        }
      }
    const ex = this.extra.get(a);
    if (ex) out.push(...ex);
    return out;
  }

  /** Nœuds atteignables depuis `depart` (parcours en largeur). */
  atteignables(depart: number): Uint8Array {
    const vu = new Uint8Array(this.noeuds.length);
    const file = [depart];
    vu[depart] = 1;
    for (let k = 0; k < file.length; k++)
      for (const v of this.voisins(file[k]!))
        if (!vu[v]) {
          vu[v] = 1;
          file.push(v);
        }
    return vu;
  }

  /** Plus court chemin (A*, heuristique euclidienne) ; null si inaccessible. */
  chemin(a: number, b: number): number[] | null {
    const pb = this.position(b);
    const g = new Map<number, number>([[a, 0]]);
    const pere = new Map<number, number>();
    const ouverts: [number, number][] = [
      [Math.hypot(...Object.values(sub(this.position(a), pb))), a],
    ];
    const ferme = new Set<number>();
    while (ouverts.length) {
      // Tas binaire minimal.
      const [, u] = ouverts[0]!;
      const fin = ouverts.pop()!;
      if (ouverts.length) {
        ouverts[0] = fin;
        let k = 0;
        for (;;) {
          const l = 2 * k + 1;
          const r = l + 1;
          let m = k;
          if (l < ouverts.length && ouverts[l]![0] < ouverts[m]![0]) m = l;
          if (r < ouverts.length && ouverts[r]![0] < ouverts[m]![0]) m = r;
          if (m === k) break;
          [ouverts[k], ouverts[m]] = [ouverts[m]!, ouverts[k]!];
          k = m;
        }
      }
      if (u === b) {
        const out = [b];
        let c = b;
        while (pere.has(c)) out.push((c = pere.get(c)!));
        return out.reverse();
      }
      if (ferme.has(u)) continue;
      ferme.add(u);
      const pu = this.position(u);
      for (const v of this.voisins(u)) {
        const pv = this.position(v);
        const ng = g.get(u)! + Math.hypot(pv.x - pu.x, pv.y - pu.y, pv.z - pu.z);
        if (ng < (g.get(v) ?? Infinity)) {
          g.set(v, ng);
          pere.set(v, u);
          const f = ng + Math.hypot(pv.x - pb.x, pv.y - pb.y, pv.z - pb.z);
          ouverts.push([f, v]);
          let k = ouverts.length - 1;
          while (k > 0) {
            const par = (k - 1) >> 1;
            if (ouverts[par]![0] <= ouverts[k]![0]) break;
            [ouverts[k], ouverts[par]] = [ouverts[par]!, ouverts[k]!];
            k = par;
          }
        }
      }
    }
    return null;
  }

  /** Portes du village : ancrage ANC_porte_*, et point d'approche 0,7 m devant. */
  portes(): { ref: string; approche: Vec3 }[] {
    const out: { ref: string; approche: Vec3 }[] = [];
    for (const p of this.village.poses)
      for (const a of p.def.ancres) {
        if (!a.nom.startsWith('ANC_porte')) continue;
        const ref = `${p.id}:${a.nom}`;
        const { p: pos, q } = this.village.ancre(ref);
        const dehors = qRot(q, { x: 0, y: 0, z: -1 });
        out.push({ ref, approche: add(pos, scale(dehors, 0.7)) });
      }
    return out;
  }
}
