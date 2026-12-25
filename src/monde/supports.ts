import { SUPPORTS } from '../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../physics/vec3';
import { alea, hachage } from './forme/bruit';
import type { Forme } from './forme/formes';
import { gradient } from './forme/sdf';

/**
 * Supports physiques des secrets (EVO-06 S5) : chaque lieu porte un objet qu'on peut toucher, posé
 * sur le sol ou contre une paroi. Placement déterministe, sans moteur (testé sous Node) ; le modèle
 * est dans `src/modeles/supports.ts`, le rendu dans `src/rendu/supports.ts`.
 */
export const TYPES_SUPPORT = ['fresque', 'noeud', 'etagere', 'carnet', 'inscription'] as const;
export type TypeSupport = (typeof TYPES_SUPPORT)[number];

/** Libellé de l'action, au clavier comme à la manette. */
export const GESTES: Record<TypeSupport, string> = {
  fresque: 'regarder la fresque',
  noeud: 'toucher le nœud',
  etagere: 'fouiller l’étagère',
  carnet: 'lire le carnet',
  inscription: 'lire l’inscription',
};

export interface Support {
  lieu: string;
  corps: string;
  type: TypeSupport;
  /** Point d'appui (repère du corps), sur la surface. */
  p: Vec3;
  /** Verticale de l'objet. */
  haut: Vec3;
  /** Vers le lecteur (perpendiculaire à `haut`). */
  face: Vec3;
  /** Accroché à une paroi (fresque) plutôt que posé au sol. */
  mural: boolean;
  /** Pièce tournante qui le porte (le moyeu de Rouet) ; il est alors sur son axe. */
  groupe?: string;
  /** Sol qui s'en va avec lui (Île de cristal) : déplacement (m) à l'heure `t`. */
  suit?: ((t: number) => Vec3) | undefined;
  /** Support effacé par le temps (Cendre : Rivage effacé par la 2e aube). */
  efface?: ((t: number) => boolean) | undefined;
}

/** Objets choisis pour Osier et la Tour de Reflux, d'après l'indice du lieu ; ailleurs, tirage par l'identifiant. */
const CHOIX: Record<string, TypeSupport> = {
  os1: 'etagere',
  os2: 'noeud',
  os3: 'noeud',
  os4: 'inscription',
  os5: 'noeud',
  os6: 'carnet',
  os7: 'inscription',
  os8: 'carnet',
  os9: 'etagere',
  os10: 'fresque',
  os11: 'inscription',
  os12: 'carnet',
  // Au sommet de la Tour, une fresque dépasserait du bord de la conque.
  re7: 'noeud',
};

export interface LieuAPlacer {
  id: string;
  corps: string;
  p: Vec3;
  observe: boolean;
  personnage: string | null;
}

/** Lancer de sphère depuis `o` dans la direction `d` ; distance au contact, ou null. */
function lancer(f: (p: Vec3) => number, o: Vec3, d: Vec3, max: number): number | null {
  let u = 0;
  let avant = 0;
  for (let k = 0; k < 120 && u < max; k++) {
    const s = f(add(o, scale(d, u)));
    if (s < 0.005) {
      // Champ trop optimiste (structures ajourées) : on est entré dans la matière, on revient au bord.
      if (s < -0.02)
        for (let i = 0; i < 24; i++) {
          const m = (avant + u) / 2;
          if (f(add(o, scale(d, m))) < 0) u = m;
          else avant = m;
        }
      return u;
    }
    avant = u;
    u += Math.max(s, 0.004);
  }
  return null;
}

/**
 * Ramène un point sur la surface la plus proche : descente le long du gradient, puis, si elle se
 * coince au creux d'un trou (coques ajourées), lancers dans toutes les directions.
 */
function surSurface(f: (p: Vec3) => number, p: Vec3): Vec3 {
  let q = p;
  for (let k = 0; k < 80; k++) {
    const s = f(q);
    if (Math.abs(s) < 0.004) return q;
    q = add(q, scale(gradient(f, q, 0.05), -s));
  }
  if (Math.abs(f(q)) < 0.05) return q;
  let best: Vec3 | null = null;
  let bd = Infinity;
  for (let i = 0; i < 96; i++) {
    // Directions réparties sur la sphère (spirale de Fibonacci).
    const y = 1 - (2 * (i + 0.5)) / 96;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    const dir = { x: r * Math.cos(a), y, z: r * Math.sin(a) };
    const d = lancer(f(p) > 0 ? f : (x) => -f(x), p, dir, 60);
    if (d !== null && d < bd) {
      bd = d;
      best = add(p, scale(dir, d));
    }
  }
  return best ?? q;
}

export function placerSupport(forme: Forme, l: LieuAPlacer, t = 0): Support {
  const f = (p: Vec3): number => forme.sdf(p, t);
  const r = alea(hachage(`support-${l.id}`));
  let type = CHOIX[l.id] ?? TYPES_SUPPORT[Math.floor(r() * TYPES_SUPPORT.length)]!;
  const range = forme.batis?.secret(l.id);
  if (range) return poser(l, type, range.p, range.haut, range.face);
  const planete = forme.type === 'ecorce';
  // Verticale : radiale sur un astre ; sur une structure, la normale de la surface d'appui.
  const pied = planete ? l.p : surSurface(f, l.p);
  const haut = planete ? (forme.haut?.(l.p) ?? normalize(l.p)) : gradient(f, pied, 0.1);
  const ref = Math.abs(haut.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const e1 = normalize(cross(haut, ref));
  const e2 = cross(e1, haut);
  const horizontale = (a: number): Vec3 => add(scale(e1, Math.cos(a)), scale(e2, Math.sin(a)));
  const a0 = r() * 2 * Math.PI;

  if (type === 'fresque') {
    // Une paroi assez droite à hauteur d'yeux, la plus proche.
    const oeil = add(pied, scale(haut, SUPPORTS.hauteurFresque_m));
    let best: { d: number; p: Vec3; n: Vec3 } | null = null;
    if (f(oeil) > 0.2)
      for (let k = 0; k < 24; k++) {
        const dir = horizontale(a0 + (k / 24) * 2 * Math.PI);
        const d = lancer(f, oeil, dir, SUPPORTS.paroiMax_m);
        if (d === null || d < 0.6 || (best && d >= best.d)) continue;
        const p = surSurface(f, add(oeil, scale(dir, d)));
        const n = gradient(f, p, 0.25);
        if (Math.abs(dot(n, haut)) > 0.62 || dot(n, dir) > -0.5) continue;
        best = { d, p, n };
      }
    if (best) {
      // La fresque épouse la paroi : sa verticale est celle du monde, couchée sur le mur.
      const vertical = normalize(sub(haut, scale(best.n, dot(haut, best.n))));
      return {
        lieu: l.id,
        corps: l.corps,
        type,
        p: best.p,
        haut: vertical,
        face: best.n,
        mural: true,
      };
    }
    type = 'inscription';
  }

  // Objet posé : autour du lieu (plus loin si quelqu'un s'y tient), sur un sol plat et dégagé.
  let secours: { p: Vec3; note: number; dir: Vec3 } | null = null;
  const axe = forme.outil?.touche(l.p, t);
  for (const rayon of axe ? [0] : l.personnage ? [2.2, 2.8, 3.4] : [1.4, 2, 2.8, 0])
    for (let k = 0; k < 12; k++) {
      const dir = horizontale(a0 + (k / 12) * 2 * Math.PI);
      const o = add(add(pied, scale(dir, rayon)), scale(haut, 1));
      if (f(o) < 0.05) continue;
      const d = lancer(f, o, scale(haut, -1), 4);
      if (d === null) continue;
      const p = add(o, scale(haut, -d));
      const pente = dot(gradient(f, p, 0.25), haut);
      const libre = Math.min(f(add(p, scale(haut, 0.7))), f(add(p, scale(haut, 1.2))));
      const plat = Math.abs(d - 1);
      if (pente > 0.88 && libre > 0.4 && plat < 0.5)
        return poser(l, type, p, haut, scale(dir, rayon > 0 ? -1 : 1));
      const note = pente + Math.min(libre, 0.5) - plat * 0.3;
      if (!secours || note > secours.note) secours = { p, note, dir };
    }
  if (secours) return poser(l, type, secours.p, haut, scale(secours.dir, -1));
  // Rien sous le lieu (bord d'une structure) : posé sur la surface la plus proche.
  const p = surSurface(f, l.p);
  const n = gradient(f, p, 0.1);
  const g = Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  return poser(l, type, p, n, normalize(cross(n, g)));
}

const poser = (l: LieuAPlacer, type: TypeSupport, p: Vec3, haut: Vec3, face: Vec3): Support => ({
  lieu: l.id,
  corps: l.corps,
  type,
  p,
  haut,
  face: normalize(sub(face, scale(haut, dot(face, haut)))),
  mural: false,
});

/** Supports de tous les lieux où l'on se rend (les lieux de la Veilleuse s'observent en vol). */
export function placerSupports(
  lieux: readonly LieuAPlacer[],
  forme: (corps: string) => Forme | undefined,
): Support[] {
  const out: Support[] = [];
  for (const l of lieux) {
    const f = l.observe ? undefined : forme(l.corps);
    if (!f || f.type === 'etoile') continue;
    const groupe = f.outil?.touche(l.p, 0)?.site;
    const suit = f.banquise?.ouvrages.portage(l.id);
    const efface =
      f.epluche && l.id === 'ce1'
        ? (t: number): boolean => f.epluche!.aubesPassees(normalize(l.p), t) >= 2
        : undefined;
    out.push({
      ...placerSupport(f.sec ?? f, l),
      suit,
      efface,
      ...(groupe ? { groupe } : {}),
    });
  }
  return out;
}

/** Support le plus proche à portée de main (m), devant ou sous les yeux du joueur. */
export function supportAPortee(
  supports: readonly Support[],
  corps: string,
  p: Vec3,
  portee: (s: Support) => number,
  t = 0,
): Support | null {
  let best: Support | null = null;
  let bd = Infinity;
  for (const s of supports) {
    if (s.corps !== corps || s.efface?.(t)) continue;
    const d = length(sub(s.suit ? add(s.p, s.suit(t)) : s.p, p));
    if (d < portee(s) && d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}
