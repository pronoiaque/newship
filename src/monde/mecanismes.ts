/**
 * Mécanismes tisserands : onze machines d'instrument ou de jeu, modelées pièce à pièce dans Claude
 * 3D Builds et animées ici. Placement et mouvement sont déterministes et sans moteur (testés sous
 * Node) ; le rendu est dans `src/rendu/mecanismes.ts`.
 */
import { MECANISMES } from '../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../physics/vec3';
import type { Forme } from './forme/formes';
import { gradient } from './forme/sdf';

export type NomMecanisme = keyof typeof SITES;

/** Lieux près desquels chaque mécanisme se dresse, du plus parlant au second. */
export const SITES = {
  /** Vent de l'étoile : la face brûlée et l'observatoire du terminateur. */
  moulin: ['li4', 'li9'],
  /** La pesanteur y change toute seule. */
  boussole: ['ha1', 'bo1'],
  /** Comète, et lune qui tousse. */
  sismographe: ['er1', 'es1'],
  /** Entre deux mondes, au point d'équilibre. */
  lagrange: ['na4', 'fu5'],
  /** Là où l'on vient écouter le rien. */
  silence: ['ha6', 're13'],
  /** Pesanteur étirée le long des fils, et puits de gravité de l'épave. */
  spaghetti: ['bo3', 'ca14'],
  /** Il souffle avec la planète. */
  nebuleuse: ['so2', 'so14'],
  /** Astres qui tournent sur eux-mêmes. */
  toupie: ['fu6', 'ro2'],
  /** Ombres qui passent : l'anneau d'Ourlet et le cadran de Pelote. */
  telegraphe: ['ou9', 'pe3'],
  /** Débris à broyer. */
  recycleur: ['re10', 'de2'],
  /** Une tasse pour l'école d'apesanteur, une autre près du hamac. */
  cafe: ['fa2', 'os12'],
} as const satisfies Record<string, readonly string[]>;

export const NOMS_MECANISMES = Object.keys(SITES) as NomMecanisme[];

export interface Groupe {
  nom: string;
  parent: string | null;
  type: 'tourne' | 'glisse' | 'etire';
  origine: readonly [number, number, number];
  axe: readonly [number, number, number];
  /** Paires [part du cycle, valeur] : radians, mètres ou facteur d'échelle. */
  cles: readonly (readonly [number, number])[];
}

export interface Mouvement {
  periode_s: number;
  hauteur_m: number;
  rayon_m: number;
  groupes: readonly Groupe[];
}

/** Valeur d'un groupe à la part `u` (0 à 1) de son cycle : ligne brisée entre ses clés. */
export function valeurEn(g: Pick<Groupe, 'cles'>, u: number): number {
  const c = g.cles;
  let i = 1;
  while (i < c.length - 1 && c[i]![0] < u) i++;
  const [a, b] = [c[i - 1]!, c[i]!];
  return a[1] + ((b[1] - a[1]) * (u - a[0])) / Math.max(1e-9, b[0] - a[0]);
}

/** Valeur d'un groupe au temps `t`, en boucle. */
export function valeur(g: Pick<Groupe, 'cles'>, periode_s: number, t: number): number {
  return valeurEn(g, (((t / periode_s) % 1) + 1) % 1);
}

export interface MecanismePose {
  nom: NomMecanisme;
  corps: string;
  lieu: string;
  /** Pied (repère du corps). */
  p: Vec3;
  haut: Vec3;
  /** Côté montré au lieu. */
  face: Vec3;
  rayon: number;
  hauteur: number;
}

/** Point du sol sous `o`, en descendant le long de `-haut`. */
function solSous(f: (p: Vec3) => number, o: Vec3, haut: Vec3, max: number): Vec3 | null {
  if (f(o) < 0.05) return null;
  for (let u = 0, k = 0; u < max && k < 160; k++) {
    const p = add(o, scale(haut, -u));
    const s = f(p);
    if (s < 0.01) return p;
    u += Math.max(s * 0.8, 0.01);
  }
  return null;
}

/**
 * Cherche autour du lieu l'endroit le plus plat où la machine tient debout sans rien toucher.
 * Rend null si le lieu n'offre aucune place.
 */
export function placerMecanisme(
  forme: Forme,
  lieu: { id: string; corps: string; p: Vec3 },
  nom: NomMecanisme,
  taille: Pick<Mouvement, 'rayon_m' | 'hauteur_m'>,
): MecanismePose | null {
  const sol = forme.sec ?? forme;
  const f = (p: Vec3): number => sol.sdf(p, 0);
  const planete = forme.type === 'ecorce';
  const hautEn = (p: Vec3): Vec3 =>
    planete ? (forme.haut?.(p) ?? normalize(p)) : gradient(f, p, 0.3);
  const haut0 = hautEn(lieu.p);
  const e1 = normalize(cross(haut0, Math.abs(haut0.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })); // prettier-ignore
  const e2 = cross(e1, haut0);
  const r = taille.rayon_m;
  let mieux: { note: number; pose: MecanismePose } | null = null;
  for (let d = r + MECANISMES.recul_m; d < MECANISMES.portee_m; d += 1.5)
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 2 * Math.PI + d;
      const cote = add(scale(e1, Math.cos(a)), scale(e2, Math.sin(a)));
      const dessus = add(lieu.p, add(scale(cote, d), scale(haut0, MECANISMES.chute_m)));
      const pied = solSous(f, dessus, haut0, MECANISMES.chute_m * 2.5);
      if (!pied) continue;
      const haut = planete ? hautEn(pied) : haut0;
      // Dénivelé sous le socle, puis place libre autour du corps.
      let bas = 0;
      let ok = true;
      for (let i = 0; i < 8 && ok; i++) {
        const b = (i / 8) * 2 * Math.PI;
        const h = add(scale(e1, Math.cos(b)), scale(e2, Math.sin(b)));
        const bord = add(pied, scale(h, r * 0.8));
        const s = f(bord);
        bas = Math.max(bas, Math.abs(s));
        ok = bas < MECANISMES.denivele_m;
        for (const y of [0.45, 0.75, 1]) {
          const q = add(add(pied, scale(h, r)), scale(haut, Math.max(0.6, taille.hauteur_m * y)));
          ok &&= f(q) > 0.15;
        }
      }
      if (!ok) continue;
      const note = bas + d * 0.012;
      if (mieux && note >= mieux.note) continue;
      const vers = sub(lieu.p, pied);
      const plat = sub(vers, scale(haut, dot(vers, haut)));
      mieux = {
        note,
        pose: {
          nom,
          corps: lieu.corps,
          lieu: lieu.id,
          p: add(pied, scale(haut, -bas * 0.5)),
          haut,
          face: length(plat) > 0.01 ? normalize(plat) : e1,
          rayon: r,
          hauteur: taille.hauteur_m,
        },
      };
    }
  return mieux?.pose ?? null;
}

/** Toutes les machines du système, une par site. */
export function placerMecanismes(
  lieux: readonly { id: string; corps: string; p: Vec3 }[],
  forme: (corps: string) => Forme | undefined,
  mouvements: Readonly<Record<string, Pick<Mouvement, 'rayon_m' | 'hauteur_m'>>>,
): MecanismePose[] {
  return NOMS_MECANISMES.flatMap((nom) =>
    SITES[nom].flatMap((id) => {
      const l = lieux.find((x) => x.id === id);
      const f = l && forme(l.corps);
      const m = mouvements[nom];
      const pose = l && f && m ? placerMecanisme(f, l, nom, m) : null;
      return pose ? [pose] : [];
    }),
  );
}

/** Distance aux machines d'un corps : un fût plein, le temps de tourner autour. */
export function sdMecanismes(p: Vec3, poses: readonly MecanismePose[]): number {
  let s = Infinity;
  for (const m of poses) {
    const d = sub(p, m.p);
    const y = dot(d, m.haut);
    const r = Math.sqrt(Math.max(0, dot(d, d) - y * y)) - m.rayon * MECANISMES.solide;
    const v = Math.max(y - m.hauteur, -1 - y);
    s = Math.min(s, Math.min(Math.max(r, v), 0) + Math.hypot(Math.max(r, 0), Math.max(v, 0)));
  }
  return s;
}
