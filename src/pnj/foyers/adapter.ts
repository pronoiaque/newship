import type { Cle, Cote, Geste, PriseMain, XYZ } from '../gestes/types';
import { ASSIS_M, SIEGE_18A_M, CARNET_TABLE } from './gestes';
import type { PlaceInterieure } from './interieur';

/** Longueur de jambe, du bassin à la cheville, genou plié (m). */
const JAMBE_M = 0.37;
/** Dessus d'une table ronde de Vannier, et où l'on y pose un bol depuis le milieu du siège (m). */
const TABLE_M = 0.485;
const TABLE_LOIN_M = 0.42;
const memo = new Map<string, Geste>();

const plus = (a: XYZ, b: XYZ): XYZ => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Dessus de la soupe, au brasero et au fourneau, et où la marmite du fourneau est posée (m). */
const SOUPE_M = { brasero: 0.45, fourneau: 0.545 };
const FOURNEAU: readonly [x: number, z: number] = [0.13, 0.06];
const LOUCHE_M = 0.42;

/**
 * Porte un geste sur le meuble qui l'attend : bassin sur le siège de la maison, à la taille de
 * l'habitant ; pieds au sol, ou pendants si le siège est trop haut pour lui.
 */
export function adapter(g: Geste, lieu: string, place: PlaceInterieure | undefined, echelle: number): Geste {
  const fourneau = lieu.endsWith('fourneau.poste');
  const cuit = g.id === 'cuisiner';
  if (!cuit && !(g.assis && place?.assise)) return g;
  const cle = `${g.id}|${lieu}|${echelle.toFixed(3)}`;
  let a = memo.get(cle);
  if (a) return a;
  if (cuit) {
    const y = (fourneau ? SOUPE_M.fourneau : SOUPE_M.brasero) / echelle - LOUCHE_M;
    const marmite: XYZ = fourneau ? [FOURNEAU[0], y, FOURNEAU[1]] : [0, y, 0];
    const deplacer = (c: Cle): Cle => ({ ...c, tenu: { ...c.tenu!, p: plus(c.tenu!.p, marmite) } });
    a = { ...g, saisie: { ...g.saisie!, repos: plus(g.saisie!.repos, marmite) }, cles: g.cles.map(deplacer) };
  } else {
    const [dessus, recul] = place!.assise!;
    const d: XYZ = [0, dessus / echelle - SIEGE_18A_M, -recul / echelle];
    const pied = (p: XYZ): XYZ => [p[0], Math.max(p[1], 0.46 + ASSIS_M + d[1] - JAMBE_M), p[2] + d[2]];
    const main = (m: PriseMain): PriseMain => ({ ...m, p: plus(m.p, d) });
    const deplacer = (c: Cle): Cle => {
      const mains: Partial<Record<Cote, PriseMain>> = {};
      // Dans le repère de l'objet tenu, une main suit déjà l'objet.
      for (const k of ['g', 'd'] as const) if (c.mains?.[k]) mains[k] = c.tenu ? c.mains[k] : main(c.mains[k]!);
      return {
        ...c,
        bassin: plus(c.bassin!, d),
        pieds: { g: pied(c.pieds!.g), d: pied(c.pieds!.d) },
        ...(c.mains ? { mains } : {}),
        ...(c.tenu ? { tenu: { ...c.tenu, p: plus(c.tenu.p, d) } } : {}),
      };
    };
    // Ce qu'il prend est à côté de lui sur le lit ou le banc, ou sur la table s'il a un tabouret.
    const table = lieu.includes('tabouret');
    const prend = table && g.id === 'lire' ? CARNET_TABLE : g.saisie;
    const repos = ([x, y, z]: XYZ): XYZ =>
      table ? [x, TABLE_M / echelle, TABLE_LOIN_M / echelle + d[2]] : plus([x, y, z], d);
    a = {
      ...g,
      ...(prend ? { saisie: { ...prend, repos: repos(prend.repos), bassin: plus(prend.bassin, d) } } : {}),
      cles: g.cles.map(deplacer),
    };
  }
  memo.set(cle, a);
  return a;
}; // prettier-ignore
