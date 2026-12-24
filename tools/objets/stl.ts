/** Lecture de STL binaires (export de Claude 3D Builds) et normales lissées sous un angle de pli. */
import { readFileSync } from 'node:fs';

export interface Pieces {
  positions: number[];
  normales: number[];
  indices: number[];
}

/**
 * Sommets soudés, normales moyennées entre faces dont l'angle reste sous `pli_deg` : les arrondis
 * sont lisses, les arêtes restent vives.
 */
export function lireStl(chemin: string, pli_deg = 32): Pieces {
  const b = readFileSync(chemin);
  const n = b.readUInt32LE(80);
  if (b.length !== 84 + n * 50) throw new Error(`${chemin} : STL binaire attendu`);
  const pts: number[] = [];
  const ids = new Map<string, number>();
  const coins = new Uint32Array(n * 3);
  const faces = new Float64Array(n * 3);
  const autour: number[][] = [];
  for (let f = 0; f < n; f++) {
    for (let k = 0; k < 3; k++) {
      const o = 84 + f * 50 + 12 + k * 12;
      const p = [b.readFloatLE(o), b.readFloatLE(o + 4), b.readFloatLE(o + 8)];
      const cle = p.map((x) => x.toFixed(5)).join();
      let i = ids.get(cle);
      if (i === undefined) {
        ids.set(cle, (i = pts.length / 3));
        pts.push(...p);
        autour.push([]);
      }
      coins[f * 3 + k] = i;
      autour[i]!.push(f);
    }
    // Normale non réduite : les grandes faces pèsent plus.
    const [A, B, C] = [0, 1, 2].map((k) => pts.slice(coins[f * 3 + k]! * 3, coins[f * 3 + k]! * 3 + 3)); // prettier-ignore
    const u = [B![0]! - A![0]!, B![1]! - A![1]!, B![2]! - A![2]!];
    const v = [C![0]! - A![0]!, C![1]! - A![1]!, C![2]! - A![2]!];
    faces[f * 3] = u[1]! * v[2]! - u[2]! * v[1]!;
    faces[f * 3 + 1] = u[2]! * v[0]! - u[0]! * v[2]!;
    faces[f * 3 + 2] = u[0]! * v[1]! - u[1]! * v[0]!;
  }
  const long = (f: number): number =>
    Math.hypot(faces[f * 3]!, faces[f * 3 + 1]!, faces[f * 3 + 2]!);
  const cos = Math.cos((pli_deg * Math.PI) / 180);
  const out: Pieces = { positions: [], normales: [], indices: [] };
  const uniques = new Map<string, number>();
  for (let f = 0; f < n; f++) {
    const lf = long(f);
    if (lf < 1e-12) continue;
    for (let k = 0; k < 3; k++) {
      const i = coins[f * 3 + k]!;
      const s = [0, 0, 0];
      for (const g of autour[i]!) {
        const lg = long(g);
        const d = faces[f * 3]! * faces[g * 3]! + faces[f * 3 + 1]! * faces[g * 3 + 1]! + faces[f * 3 + 2]! * faces[g * 3 + 2]!; // prettier-ignore
        if (d < cos * lf * lg) continue;
        for (let c = 0; c < 3; c++) s[c]! += faces[g * 3 + c]!;
      }
      const l = Math.hypot(...s) || 1;
      const nor = s.map((x) => x / l);
      const cle = `${i}:${nor.map((x) => Math.round(x * 60)).join()}`;
      let j = uniques.get(cle);
      if (j === undefined) {
        uniques.set(cle, (j = out.positions.length / 3));
        out.positions.push(...pts.slice(i * 3, i * 3 + 3));
        out.normales.push(...nor);
      }
      out.indices.push(j);
    }
  }
  return out;
}
