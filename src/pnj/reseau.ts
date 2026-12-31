import sentiersJson from '../../content/sentiers-claie.json';
import type { Vec3 } from '../physics/vec3';
import {
  type AreteInterieure,
  DECALAGE_VOIE_M,
  type DonneesInterieurs,
  INTERIEURS,
  type PlaceInterieure,
  maisonDe,
} from './foyers/interieur';

/**
 * Réseau des sentiers de Claie (EVO-06 S4) : graphe de polylignes **praticables**, calculées hors
 * ligne par A* sur la marchabilité (`tools/pnj/generer-sentiers.ts`) entre les nœuds du plan et
 * les points d'intérêt de `content/pnj.json`. Le jeu n'a plus qu'à suivre ces lignes.
 * Un point = (x, z) dans la combe et h, hauteur au-dessus du rayon nominal.
 */
export type PointSentier = [x: number, z: number, h: number];

export interface AreteSentier {
  a: string;
  b: string;
  ascenseur?: boolean;
  pts: PointSentier[];
}

export interface DonneesSentiers {
  noeuds: Record<string, PointSentier>;
  aretes: AreteSentier[];
}

export interface Trajet {
  pts: PointSentier[];
  /** Longueur cumulée à chaque point (m). */
  cumul: number[];
  longueur: number;
  /** Le segment i → i+1 est une montée en ascenseur. */
  ascenseur: boolean[];
  /** Portes franchies (EVO-18e) : leur nom, et la distance à laquelle on est dans l'embrasure. */
  portes: { porte: string; s: number }[];
}

const dist = (a: PointSentier, b: PointSentier): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Reseau {
  private readonly voisins = new Map<string, { vers: string; arete: number; l: number }[]>();
  private readonly cache = new Map<string, Trajet>();

  /** Les sentiers, avec les places des scènes ; les chemins des maisons (EVO-18e) n'y sont pas. */
  readonly d: DonneesSentiers;
  /** Tous les chemins : sentiers, maisons, places des scènes. */
  private readonly aretes: AreteInterieure[];

  constructor(
    d: DonneesSentiers = sentiersJson as unknown as DonneesSentiers,
    private readonly interieurs: DonneesInterieurs = INTERIEURS,
  ) {
    this.d = { noeuds: { ...d.noeuds }, aretes: [...d.aretes] };
    this.aretes = [...d.aretes, ...interieurs.aretes];
    this.aretes.forEach((e, i) => this.brancher(e, i));
  }

  private brancher(e: AreteSentier, i: number): void {
    let l = 0;
    for (let k = 1; k < e.pts.length; k++) l += dist(e.pts[k - 1]!, e.pts[k]!);
    for (const [x, y] of [
      [e.a, e.b],
      [e.b, e.a],
    ] as const)
      this.voisins.set(x, [...(this.voisins.get(x) ?? []), { vers: y, arete: i, l }]);
  }

  /** Ajoute le chemin `pts`, d'un point connu à `id`, au dernier point (places des scènes). */
  relier(depuis: string, id: string, pts: PointSentier[]): void {
    const e = { a: depuis, b: id, pts };
    this.d.noeuds[id] = pts[pts.length - 1]!;
    this.d.aretes.push(e);
    this.brancher(e, this.aretes.push(e) - 1);
  }

  point(id: string): PointSentier {
    const p = this.d.noeuds[id] ?? this.interieurs.noeuds[id];
    if (!p) throw new Error(`point de sentier inconnu : ${id}`);
    return p;
  }

  /** Siège, lit ou poste d'une maison ; rien pour un point du village. */
  placeInterieure(id: string): PlaceInterieure | undefined {
    return this.interieurs.places[id];
  }

  /** Plus court trajet entre deux nœuds (Dijkstra, mis en cache). */
  trajet(de: string, vers: string): Trajet {
    const cle = `${de}>${vers}`;
    let t = this.cache.get(cle);
    if (!t) this.cache.set(cle, (t = this.calculer(de, vers)));
    return t;
  }

  private calculer(de: string, vers: string): Trajet {
    const d = new Map<string, number>([[de, 0]]);
    const par = new Map<string, { de: string; arete: number }>();
    const faits = new Set<string>();
    // On ne traverse pas la maison d'un autre : seules comptent celles d'où l'on part et où l'on va.
    const chez = [maisonDe(de), maisonDe(vers)];
    const permis = (e: AreteInterieure): boolean => {
      const m = maisonDe(e.a) ?? maisonDe(e.b);
      return !m || chez.includes(m);
    };
    for (;;) {
      let u: string | null = null;
      for (const [k, v] of d) if (!faits.has(k) && (u === null || v < d.get(u)!)) u = k;
      if (u === null) throw new Error(`pas de sentier de ${de} à ${vers}`);
      if (u === vers) break;
      faits.add(u);
      for (const v of this.voisins.get(u) ?? []) {
        if (!permis(this.aretes[v.arete]!)) continue;
        const n = d.get(u)! + v.l;
        if (n < (d.get(v.vers) ?? Infinity)) {
          d.set(v.vers, n);
          par.set(v.vers, { de: u, arete: v.arete });
        }
      }
    }
    const etapes: { arete: number; de: string }[] = [];
    for (let c = vers; c !== de;) {
      const p = par.get(c)!;
      etapes.unshift({ arete: p.arete, de: p.de });
      c = p.de;
    }
    const pts: PointSentier[] = [this.point(de)];
    const ascenseur: boolean[] = [];
    const voie: boolean[] = [];
    const seuils: { porte: string; i: number }[] = [];
    for (const e of etapes) {
      const a = this.aretes[e.arete]!;
      if (a.porte) seuils.push({ porte: a.porte, i: pts.length });
      const l = a.a === e.de ? a.pts : [...a.pts].reverse();
      for (const p of l.slice(1)) {
        pts.push(p);
        ascenseur.push(!!a.ascenseur);
        voie.push(!!a.voie);
      }
    }
    tenirSaDroite(pts, voie);
    const cumul = [0];
    for (let i = 1; i < pts.length; i++) cumul.push(cumul[i - 1]! + dist(pts[i - 1]!, pts[i]!));
    // L'embrasure est au milieu des deux points qui l'encadrent.
    const portes = seuils.map(({ porte, i }) => ({ porte, s: (cumul[i - 1]! + cumul[i]!) / 2 }));
    return { pts, cumul, longueur: cumul[cumul.length - 1]!, ascenseur, portes };
  }
}

/** Dans un escalier, on monte et on descend à sa droite : on s'y croise sans se gêner. */
function tenirSaDroite(pts: PointSentier[], voie: readonly boolean[]): void {
  const libre = pts.map((p): PointSentier => [...p]);
  pts.forEach((p, i) => {
    if (!voie[i - 1] && !voie[i]) return;
    const [a, b] = [libre[voie[i - 1] ? i - 1 : i]!, libre[voie[i] ? i + 1 : i]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // À droite de la marche : x est l'est, z le nord vu d'en haut, retourné.
    pts[i] = [
      p[0] - ((b[1] - a[1]) / l) * DECALAGE_VOIE_M,
      p[1] + ((b[0] - a[0]) / l) * DECALAGE_VOIE_M,
      p[2],
    ];
  });
}

/** Point du trajet à la distance s, avec la direction de marche (x, z). */
export function surTrajet(
  t: Trajet,
  s: number,
): { p: PointSentier; dir: [number, number]; ascenseur: boolean } {
  let i = 1;
  while (i < t.cumul.length - 1 && t.cumul[i]! < s) i++;
  const a = t.pts[i - 1]!;
  const b = t.pts[i] ?? a;
  const l = (t.cumul[i] ?? 0) - t.cumul[i - 1]!;
  const k = l > 1e-6 ? Math.min(1, Math.max(0, (s - t.cumul[i - 1]!) / l)) : 0;
  return {
    p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
    dir: [b[0] - a[0], b[1] - a[1]],
    ascenseur: t.ascenseur[i - 1] ?? false,
  };
}

/** Point de la combe → repère du corps. */
export const versPoint = (
  v: { repere: { dir(x: number, z: number): Vec3 }; rayon: number },
  p: PointSentier,
): Vec3 => {
  const d = v.repere.dir(p[0], p[1]);
  const r = v.rayon + p[2];
  return { x: d.x * r, y: d.y * r, z: d.z * r };
};
