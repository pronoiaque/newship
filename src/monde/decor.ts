/**
 * Placement déterministe des objets sur les autres astres, indépendant du moteur (testé sous Node).
 * Écorces : mêmes cellules que la végétation, en plus grand. Structures (stations, épaves) : lancers
 * de rayon depuis le vide, dedans comme dehors, gardés seulement sur les parois qui ne bougent pas.
 */
import { DECOR, VILLAGE } from '../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import type { Forme } from './forme/formes';
import { directionCube } from './forme/maillage';
import { gradient } from './forme/sdf';
import { type CleCellule, cellulesParFace, hacher } from './vegetation';

/** Ce que le placement doit savoir d'un modèle. */
export interface TypePose {
  poids: number;
  rayon: number;
  hauteur: number;
  /** Rayon solide au pied (m), ou rien si l'on passe au travers. */
  solide?: number;
  /** Tient au manteau de givre de Lisière : monte, fond et revient avec lui. */
  givre?: boolean;
}

export interface Objet {
  /** Indice du modèle. */
  type: number;
  /** Pied de l'objet, repère du corps (m). */
  p: Vec3;
  /** Direction de l'objet, vers le haut. */
  n: Vec3;
  echelle: number;
  angle: number;
}

const TEMPS_TEST = [0, 97, 211, 389, 571, 743, 911, 1087, 1259];

function tirer(types: readonly TypePose[], r: number): number {
  let x = r * types.reduce((s, t) => s + t.poids, 0);
  for (let i = 0; i < types.length; i++) if ((x -= types[i]!.poids) <= 0) return i;
  return types.length - 1;
}

const libre = (p: Vec3, r: number, poses: readonly Objet[], types: readonly TypePose[]): boolean =>
  poses.every((o) => length(sub(o.p, p)) > r + types[o.type]!.rayon * o.echelle);

/** Zones sans objets : autour des lieux à visiter, et la combe de Claie (`claie` : son centre). */
export function degager(
  lieux: readonly Vec3[],
  claie: Vec3 | null = null,
): (p: Vec3, r: number) => boolean {
  return (p, r) =>
    lieux.some((q) => length(sub(p, q)) < DECOR.lieu_m + r) ||
    (!!claie && length(sub(p, claie)) < VILLAGE.rayonCombe_m + DECOR.claie_m + r);
}

/** Objets d'une cellule d'écorce. `exclure(p, r)` : lieux à visiter, village, bâtiments. */
export function objetsCellule(
  forme: Forme,
  c: CleCellule,
  types: readonly TypePose[],
  densite: number,
  t: number,
  exclure: (p: Vec3, r: number) => boolean = () => false,
): Objet[] {
  if (!forme.hauteur || !types.length || densite <= 0) return [];
  const h = forme.hauteur.bind(forme);
  const n = cellulesParFace(forme.rayon, DECOR.cellule_m);
  const du = 2 / n;
  // Champs et clairières : de presque rien au double de la densité moyenne.
  const nb = Math.round(DECOR.parCellule * densite * 2 * hacher(c.face, c.i, c.j, 11) ** 1.2);
  const out: Objet[] = [];
  for (let k = 0; k < nb; k++) {
    const q = (m: number): number => hacher(c.face, c.i, c.j, k, 20 + m);
    const type = tirer(types, q(0));
    const def = types[type]!;
    const echelle = 0.75 + 0.6 * q(1);
    const r = def.rayon * echelle;
    const u = -1 + (c.i + q(2)) * du;
    const v = -1 + (c.j + q(3)) * du;
    const dir = directionCube(c.face, u, v);
    // Pente mesurée sur l'emprise de l'objet, pas en un point.
    const pas = Math.max(r, 0.6) / forme.rayon;
    const a = normalize(cross(Math.abs(dir.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), dir));
    const b = cross(dir, a);
    const sol = (x: number, z: number): Vec3 => {
      const d = normalize(add(dir, add(scale(a, x * pas), scale(b, z * pas))));
      return scale(d, forme.rayon + h(d, t));
    };
    const centre = sol(0, 0);
    const bords = [sol(1, 0), sol(0, 1), sol(-1, 0), sol(0, -1)] as const;
    let nn = normalize(cross(sub(bords[0], bords[2]), sub(bords[1], bords[3])));
    if (dot(nn, dir) < 0) nn = scale(nn, -1);
    if (dot(nn, dir) < DECOR.penteMin) continue;
    // Au plus bas de l'emprise : rien ne flotte, un bord peut s'enfoncer un peu.
    const bas = Math.min(0, ...bords.map((e) => dot(sub(e, centre), nn)));
    const p = add(centre, scale(dir, bas));
    // Sol trop bosselé sous l'objet : il serait à moitié enterré, ou en porte-à-faux.
    if (-bas > 0.15 + r * DECOR.enterre) continue;
    if (exclure(p, r) || forme.exclureVegetation?.(p) || !libre(p, r, out, types)) continue;
    // Les objets hauts restent d'aplomb ; les plats épousent la pente.
    const debout = def.hauteur > DECOR.petit_m ? 0.8 : 0;
    const haut = normalize(add(scale(nn, 1 - debout), scale(dir, debout)));
    out.push({ type, p, n: haut, echelle, angle: q(4) * 2 * Math.PI });
  }
  return out;
}

/**
 * Objets d'une structure : posés sur les sols (là où une pesanteur existe) ou sur les parois. Rend la
 * main à chaque essai : le jeu étale le calcul sur plusieurs images.
 */
export function* parcourirVolume(
  forme: Forme,
  types: readonly TypePose[],
  densite: number,
  exclure: (p: Vec3, r: number) => boolean = () => false,
): Generator<void, Objet[]> {
  if (!types.length || densite <= 0) return [];
  // Un outil de la Bourre est creux ou en anneau : on cherche aussi du dehors.
  const centre = forme.ombrelle?.centreDecor ?? v3();
  const R = forme.ombrelle?.rayonDecor ?? forme.outil?.semis ?? forme.rayonEnglobant;
  const cible = Math.round(DECOR.parVolume * densite);
  const out: Objet[] = [];
  for (let k = 0; out.length < cible && k < cible * 12; k++) {
    yield;
    const q = (m: number): number => hacher(977, k, m);
    const cz = 2 * q(0) - 1;
    const an = 2 * Math.PI * q(1);
    const s = Math.sqrt(1 - cz * cz);
    const d0 = v3(s * Math.cos(an), s * Math.sin(an), cz);
    let p = add(centre, scale(d0, R * Math.cbrt(q(2))));
    if (forme.sdf(p, 0) < 1.5) continue;
    const cy = 2 * q(3) - 1;
    const bn = 2 * Math.PI * q(4);
    const sy = Math.sqrt(1 - cy * cy);
    const d = v3(sy * Math.cos(bn), cy, sy * Math.sin(bn));
    let touche = false;
    for (let i = 0; i < 160 && !touche; i++) {
      const e = forme.sdf(p, 0);
      if (e < 0.04) touche = true;
      else p = add(p, scale(d, Math.max(e * 0.8, 0.03)));
      if (length(sub(p, centre)) > R * 1.1) break;
    }
    if (!touche) continue;
    const n = gradient((x) => forme.sdf(x, 0), p, 0.1);
    const g = forme.graviteLocale?.(p, 0, 1e4);
    if (g && length(g) > 1e-6 && dot(n, normalize(g)) > -DECOR.penteMin) continue;
    // Paroi mobile ou qui disparaît pendant la boucle : l'objet flotterait.
    if (TEMPS_TEST.some((t) => Math.abs(forme.sdf(p, t)) > 0.25)) continue;
    const type = tirer(types, q(5));
    const def = types[type]!;
    const echelle = 0.7 + 0.5 * q(6);
    const r = def.rayon * echelle;
    // Assise : la paroi doit rester plane sous l'emprise, et le volume libre au-dessus.
    const a = normalize(cross(Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), n));
    const b = cross(n, a);
    const plan = [a, b, scale(a, -1), scale(b, -1)].every(
      (x) => Math.abs(forme.sdf(add(p, scale(x, r * 0.8)), 0)) < 0.2 + r * 0.12,
    );
    if (!plan || forme.sdf(add(p, scale(n, def.hauteur * echelle)), 0) < 0.5) continue;
    if (exclure(p, r) || forme.exclureVegetation?.(p) || !libre(p, r, out, types)) continue;
    out.push({ type, p, n, echelle, angle: q(7) * 2 * Math.PI });
  }
  return out;
}

/** Tous les objets d'une structure, d'un seul tenant. */
export function objetsVolume(...a: Parameters<typeof parcourirVolume>): Objet[] {
  const g = parcourirVolume(...a);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** Distance signée (m) aux objets solides : cylindres droits, arrondis par le contact. */
export function sdObjets(p: Vec3, objets: readonly Objet[], types: readonly TypePose[]): number {
  let s = Infinity;
  for (const o of objets) {
    const def = types[o.type]!;
    if (!def.solide) continue;
    const d = sub(p, o.p);
    const y = dot(d, o.n);
    const r = Math.sqrt(Math.max(0, dot(d, d) - y * y)) - def.solide * o.echelle;
    const v = Math.max(y - def.hauteur * o.echelle * 0.9, -1 - y);
    s = Math.min(s, Math.min(Math.max(r, v), 0) + Math.hypot(Math.max(r, 0), Math.max(v, 0)));
  }
  return s;
}
