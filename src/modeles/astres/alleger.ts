/** Maillage aux couleurs de sommet, prêt pour le rendu. */
export interface MaillageCouleur {
  positions: number[];
  normales: number[];
  /** RGBA par sommet. */
  couleurs: number[];
  indices: number[];
}

function regrouper(m: MaillageCouleur, pas: number): MaillageCouleur {
  const cles = new Map<string, number>();
  const o: MaillageCouleur = { positions: [], normales: [], couleurs: [], indices: [] };
  const nb: number[] = [];
  const vers: number[] = [];
  const n = m.positions.length / 3;
  for (let i = 0; i < n; i++) {
    const P = [0, 1, 2].map((k) => m.positions[i * 3 + k]!);
    const C = m.couleurs.slice(i * 4, i * 4 + 4);
    const cle = `${P.map((x) => Math.round(x / pas)).join()}|${C.join()}`;
    let j = cles.get(cle);
    if (j === undefined) {
      cles.set(cle, (j = nb.length));
      nb.push(0);
      o.positions.push(0, 0, 0);
      o.normales.push(0, 0, 0);
      o.couleurs.push(...C);
    }
    nb[j]!++;
    for (let k = 0; k < 3; k++) {
      o.positions[j * 3 + k]! += P[k]!;
      o.normales[j * 3 + k]! += m.normales[i * 3 + k]!;
    }
    vers.push(j);
  }
  nb.forEach((q, j) => {
    const l = Math.hypot(...o.normales.slice(j * 3, j * 3 + 3)) || 1;
    for (let k = 0; k < 3; k++) {
      o.positions[j * 3 + k]! /= q;
      o.normales[j * 3 + k]! /= l;
    }
  });
  const vus = new Set<string>();
  for (let i = 0; i < m.indices.length; i += 3) {
    const t = [0, 1, 2].map((k) => vers[m.indices[i + k]!]!);
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    const cle = [...t].sort((a, b) => a - b).join();
    if (vus.has(cle)) continue;
    vus.add(cle);
    o.indices.push(...t);
  }
  return o;
}

/**
 * Version lointaine d'un modèle : les sommets voisins de même couleur se confondent. La grille se
 * resserre si l'objet est trop fin pour y survivre ; `cible` est un ordre de grandeur (triangles).
 */
export function alleger(m: MaillageCouleur, cible: number): MaillageCouleur {
  if (m.indices.length / 3 <= cible) return m;
  const taille = Math.max(
    ...[0, 1, 2].map((k) => {
      let [a, b] = [Infinity, -Infinity];
      for (let i = k; i < m.positions.length; i += 3) {
        a = Math.min(a, m.positions[i]!);
        b = Math.max(b, m.positions[i]!);
      }
      return b - a;
    }),
  );
  let mieux = m;
  // Du plus fin au plus grossier : on s'arrête dès que la cible est tenue.
  for (let d = 40; d >= 3; d *= 0.8) {
    const r = regrouper(m, taille / d);
    if (r.indices.length < 24) break;
    mieux = r;
    if (r.indices.length / 3 <= cible) break;
  }
  return mieux;
}
