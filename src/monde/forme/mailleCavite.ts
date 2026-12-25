import { CREUSEMENTS } from '../../config/valeurs';
import { type Vec3, add, length, scale } from '../../physics/vec3';
import type { Forme } from './formes';
import type { Maillage } from './maillage';
import { gradient } from './sdf';

/**
 * Maillage d'une grotte (EVO-06 S5) : surface nets du champ complet du corps dans la boîte de la
 * cavité, restreint à ses parois et à un petit débord de terrain autour des bouches, où il recouvre
 * les tuiles découpées. Le canal alpha des couleurs porte le **jour** (1 à l'air libre, presque 0 au
 * fond) : le sol triplanaire s'en sert pour éteindre la Veilleuse et le ciel, jamais la lampe.
 */
export function mailleCavite(forme0: Forme, indice: number, t: number): Maillage {
  // Lisière : la grotte s'ouvre dans le sol sec, son maillage ne dépend pas de l'heure.
  const forme = forme0.sec ?? forme0;
  const cr = forme.creusements;
  const zone = cr?.cavites[indice];
  if (!cr || !zone) throw new Error(`mailleCavite : cavité ${indice} inconnue sur ${forme.id}`);
  const R = forme.rayon;
  const c = CREUSEMENTS.cellule_m;
  const marge = CREUSEMENTS.debord_m + 2 * c;
  const { x0, x1, z0, z1 } = zone.emprise;
  // Boîte dans le repère tangent au centre de la zone : (x, altitude de la tangente, z).
  const fleche = (Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) ** 2 * 1.2) / R;
  const ox = x0 - marge;
  const oz = z0 - marge;
  const oy = zone.bas - marge - fleche;
  const nx = Math.ceil((x1 - x0 + 2 * marge) / c) + 1;
  const nz = Math.ceil((z1 - z0 + 2 * marge) / c) + 1;
  const ny = Math.ceil((zone.haut + marge - oy) / c) + 1;
  const { n: haut, e1, e2 } = zone.repere;
  const centre = scale(haut, R);
  const versCorps = (x: number, y: number, z: number): Vec3 => ({
    x: centre.x + e1.x * x + haut.x * y + e2.x * z,
    y: centre.y + e1.y * x + haut.y * y + e2.y * z,
    z: centre.z + e1.z * x + haut.z * y + e2.z * z,
  });
  const NX = nx + 1;
  const NY = ny + 1;
  const N = NX * NY * (nz + 1);
  const I = (i: number, j: number, k: number): number => (k * NY + j) * NX + i;
  // Champ : NaN là où la surface ne nous concerne pas (loin de la cavité).
  const champ = new Float32Array(N).fill(NaN);
  /** 1 : air de la grotte ; 2 : air libre. */
  const air = new Uint8Array(N);
  // Sol au-dessus de chaque colonne (à peu près), et le plus bas des environs : bien dessous, seule la cavité
  // compte (son champ coûte vingt fois moins que celui du relief complet).
  const sol = new Float32Array(NX * (nz + 1));
  for (let k = 0; k <= nz; k++)
    for (let i = 0; i <= nx; i++) {
      const p = versCorps(ox + i * c, (zone.bas + zone.haut) / 2, oz + k * c);
      const d = scale(p, 1 / length(p));
      sol[k * NX + i] = cr.hauteur(d, forme.hauteurSansCreusements!(d, t));
    }
  const solMin = new Float32Array(sol.length);
  const V = Math.ceil(2.5 / c);
  for (let k = 0; k <= nz; k++)
    for (let i = 0; i <= nx; i++) {
      let m = Infinity;
      for (let b = Math.max(0, k - V); b <= Math.min(nz, k + V); b++)
        for (let a = Math.max(0, i - V); a <= Math.min(nx, i + V); a++)
          m = Math.min(m, sol[b * NX + a]!);
      solMin[k * NX + i] = m;
    }
  const nue = forme.coque ?? forme;
  const complet = (p: Vec3): number => nue.sdf(p, t);
  // Toutes les cavités : deux tronçons de tunnel qui se suivent n'ont pas de cloison entre eux.
  const seule = (p: Vec3): number => -cr.percee(p);
  const profond = (i: number, k: number, y: number): boolean => y < solMin[k * NX + i]! - 3;
  // Blocs de 4³ cellules : le champ d'une cavité ne varie pas plus vite que la distance, un bloc
  // dont le centre est loin du vide est sauté d'un coup.
  const B = 4;
  const seuil = CREUSEMENTS.debord_m + c;
  const demiBloc = (B / 2) * c;
  const bi = Math.floor(nx / B) + 1;
  const bj = Math.floor(ny / B) + 1;
  const utile = new Uint8Array(bi * bj * (Math.floor(nz / B) + 1));
  for (let q = 0; q < utile.length; q++) {
    const i = q % bi;
    const j = Math.floor(q / bi) % bj;
    const k = Math.floor(q / (bi * bj));
    const p = versCorps(
      ox + i * B * c + demiBloc,
      oy + j * B * c + demiBloc,
      oz + k * B * c + demiBloc,
    );
    const r = length(p);
    utile[q] =
      zone.videEn(r - R, scale(p, 1 / r)) <= seuil + demiBloc * Math.sqrt(3) * 1.15 ? 1 : 0;
  }
  for (let k = 0; k <= nz; k++)
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        if (!utile[(Math.floor(k / B) * bj + Math.floor(j / B)) * bi + Math.floor(i / B)]) continue;
        const p = versCorps(ox + i * c, oy + j * c, oz + k * c);
        const r = length(p);
        const d = scale(p, 1 / r);
        const y = r - R;
        const v = zone.videEn(y, d);
        if (v > seuil) continue;
        const q = I(i, j, k);
        const loin = profond(i, k, y);
        const s = loin ? seule(p) : complet(p);
        champ[q] = s;
        if (s > 0)
          air[q] = !loin && y > cr.hauteur(d, forme.hauteurSansCreusements!(d, t)) - 0.2 ? 2 : 1;
      }
  const jour = propagerJour(air, NX, NY, nz + 1, c);

  const index = new Int32Array(N).fill(-1);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const vals = new Float64Array(8);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        let masque = 0;
        let entier = true;
        for (let a = 0; a < 8 && entier; a++) {
          const v = champ[I(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))]!;
          if (Number.isNaN(v)) entier = false;
          vals[a] = v;
          if (v < 0) masque |= 1 << a;
        }
        if (!entier || masque === 0 || masque === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let m = 0;
        for (let a = 0; a < 8; a++)
          for (const bit of [1, 2, 4]) {
            if (a & bit) continue;
            const b = a | bit;
            const v0 = vals[a]!;
            const v1 = vals[b]!;
            if (v0 < 0 === v1 < 0) continue;
            const u = v0 / (v0 - v1);
            sx += (a & 1) + (bit === 1 ? u : 0);
            sy += ((a >> 1) & 1) + (bit === 2 ? u : 0);
            sz += (a >> 2) + (bit === 4 ? u : 0);
            m++;
          }
        let p = versCorps(ox + (i + sx / m) * c, oy + (j + sy / m) * c, oz + (k + sz / m) * c);
        const f = profond(i, k, length(p) - R) ? seule : complet;
        let n = gradient(f, p, 0.12);
        // Deux corrections vers la surface exacte (le contact lit la même fonction).
        for (let it = 0; it < 2; it++) {
          const e = Math.max(-0.4 * c, Math.min(0.4 * c, f(p)));
          p = add(p, scale(n, -e));
          n = gradient(f, p, 0.12);
        }
        let e = 0;
        for (let a = 0; a < 8; a++)
          e = Math.max(e, jour[I(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))]!);
        const coul = forme.couleur(p, n, t);
        index[I(i, j, k)] = pos.length / 3;
        pos.push(p.x, p.y, p.z);
        nor.push(n.x, n.y, n.z);
        col.push(coul[0], coul[1], coul[2], e);
      }
  const idx: number[] = [];
  const quad = (a: number, b: number, cc: number, d: number, sens: boolean): void => {
    if (a < 0 || b < 0 || cc < 0 || d < 0) return;
    if (sens) idx.push(a, b, cc, a, cc, d);
    else idx.push(a, cc, b, a, d, cc);
  };
  const S = (i: number, j: number, k: number): number => index[I(i, j, k)]!;
  for (let k = 1; k < nz; k++)
    for (let j = 1; j < ny; j++)
      for (let i = 1; i < nx; i++) {
        const v = champ[I(i, j, k)]!;
        if (Number.isNaN(v)) continue;
        const dedans = v < 0;
        const vx = champ[I(i + 1, j, k)]!;
        const vy = champ[I(i, j + 1, k)]!;
        const vz = champ[I(i, j, k + 1)]!;
        if (dedans !== vx < 0 && !Number.isNaN(vx))
          quad(S(i, j - 1, k - 1), S(i, j, k - 1), S(i, j, k), S(i, j - 1, k), dedans);
        if (dedans !== vy < 0 && !Number.isNaN(vy))
          quad(S(i - 1, j, k - 1), S(i - 1, j, k), S(i, j, k), S(i, j, k - 1), dedans);
        if (dedans !== vz < 0 && !Number.isNaN(vz))
          quad(S(i - 1, j - 1, k), S(i, j - 1, k), S(i, j, k), S(i - 1, j, k), dedans);
      }
  // L'enroulement dépend de la chiralité du repère tangent : on l'aligne sur les normales.
  orienter(pos, nor, idx);
  const positions = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    positions[i] = pos[i]! - centre.x;
    positions[i + 1] = pos[i + 1]! - centre.y;
    positions[i + 2] = pos[i + 2]! - centre.z;
  }
  return {
    positions,
    normales: new Float32Array(nor),
    couleurs: new Float32Array(col),
    indices: new Uint32Array(idx),
    centre,
  };
}

/**
 * Jour dans la grotte : distance parcourue dans l'air depuis l'air libre (Dijkstra sur la grille),
 * puis décroissance exponentielle. Descendre coûte moitié moins : la lumière tombe droit dans un
 * puits.
 */
function propagerJour(
  air: Uint8Array,
  nx: number,
  ny: number,
  nz: number,
  c: number,
): Float32Array {
  const dist = new Float32Array(air.length).fill(Infinity);
  // Files par paliers de coût (coûts multiples de c/2 : pas besoin de tas).
  const files: number[][] = [[]];
  for (let q = 0; q < air.length; q++)
    if (air[q] === 2) {
      dist[q] = 0;
      files[0]!.push(q);
    }
  const pasY = nx;
  const pasZ = nx * ny;
  for (let palier = 0; palier < files.length; palier++) {
    const file = files[palier];
    if (!file) continue;
    for (const q of file) {
      if (dist[q]! < palier) continue;
      const i = q % nx;
      const j = Math.floor(q / nx) % ny;
      const k = Math.floor(q / pasZ);
      const voir = (r: number, cout: number): void => {
        if (air[r] === 0 || dist[r]! <= palier + cout) return;
        dist[r] = palier + cout;
        (files[palier + cout] ??= []).push(r);
      };
      if (i > 0) voir(q - 1, 2);
      if (i + 1 < nx) voir(q + 1, 2);
      if (j > 0) voir(q - pasY, 1);
      if (j + 1 < ny) voir(q + pasY, 2);
      if (k > 0) voir(q - pasZ, 2);
      if (k + 1 < nz) voir(q + pasZ, 2);
    }
  }
  const out = new Float32Array(air.length);
  const L = CREUSEMENTS.jourPortee_m;
  const m = CREUSEMENTS.jourMin;
  for (let q = 0; q < air.length; q++)
    if (air[q]) out[q] = m + (1 - m) * Math.exp(-Math.max(0, dist[q]! * c * 0.5 - 1.2) / L);
  return out;
}

/** Aligne l'enroulement (face avant de Babylon, main gauche) sur les normales, d'après un vote. */
function orienter(pos: number[], nor: number[], idx: number[]): void {
  let vote = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i]! * 3;
    const b = idx[i + 1]! * 3;
    const c = idx[i + 2]! * 3;
    const ux = pos[b]! - pos[a]!;
    const uy = pos[b + 1]! - pos[a + 1]!;
    const uz = pos[b + 2]! - pos[a + 2]!;
    const vx = pos[c]! - pos[a]!;
    const vy = pos[c + 1]! - pos[a + 1]!;
    const vz = pos[c + 2]! - pos[a + 2]!;
    vote += Math.sign(
      (uy * vz - uz * vy) * nor[a]! +
        (uz * vx - ux * vz) * nor[a + 1]! +
        (ux * vy - uy * vx) * nor[a + 2]!,
    );
  }
  // Tuiles du relief : le produit vectoriel des côtés pointe vers l'intérieur de la matière.
  if (vote > 0)
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!];
}
