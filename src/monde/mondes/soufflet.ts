/**
 * Soufflet (EVO-09) : trois gorges où descend la nappe, les voies qui y mènent, et les buttes qui
 * restent toujours au-dessus d'elle. Le relief seulement ; les lieux bâtis sont dans
 * `ouvragesSoufflet.ts`, la respiration dans `src/monde/respiration.ts`.
 */
import { SOUFFLET } from '../../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale } from '../../physics/vec3';
import { Creusements, type P2, type P3, type Tranchee } from '../forme/creusements';
import type { Ecorce } from '../forme/formes';
import type { Rails } from '../rails';
import { Respiration } from '../respiration';
import { RepereCombe } from '../village/repere';
import { Gorge } from './gorge';
import { OuvragesSoufflet } from './ouvragesSoufflet';

const S = SOUFFLET;
const lisse = (a: number, b: number, x: number): number => {
  const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return c * c * (3 - 2 * c);
};

/** Butte à sommet plat, aux flancs qui se marchent. */
export interface Butte {
  nom: string;
  dir: Vec3;
  /** Altitude et rayon du sommet (m). */
  haut: number;
  plat: number;
}

export function relever(buttes: readonly Butte[], R: number, d: Vec3, h: number): number {
  for (const b of buttes) {
    const c = dot(d, b.dir);
    if (c < 0.95) continue;
    const s = Math.acos(Math.min(1, c)) * R;
    h = Math.max(h, b.haut - S.butte.pente * Math.max(0, s - b.plat));
  }
  return h;
}

/** Repère au sol : `u` vers un point, `v` à sa gauche. Rend des coordonnées locales de gorge. */
function plan(centre: Vec3, vers: Vec3, R: number): (u: number, v: number) => P2 {
  const l = new RepereCombe(centre, R).local(vers);
  const [a, b] = [l.x / l.s, l.z / l.s];
  return (u, v) => [a * u + b * v, b * u - a * v];
}

/** Point du grand cercle de `a` à `b`. */
function arc(a: Vec3, b: Vec3, u: number): Vec3 {
  const w = Math.acos(dot(a, b));
  return normalize(add(scale(a, Math.sin((1 - u) * w)), scale(b, Math.sin(u * w))));
}

/** Les gorges s'ajoutent aux creusements ordinaires, qui y taillent les voies. */
export class GorgesSoufflet extends Creusements {
  private readonly gorges: readonly Gorge[];
  private readonly terrain: (d: Vec3) => number;

  constructor(
    R: number,
    base: (d: Vec3) => number,
    gorges: readonly Gorge[],
    tranchees: readonly Tranchee[],
  ) {
    const creuser = (d: Vec3): number => gorges.reduce((h, g) => g.hauteur(d, h), base(d));
    super(R, creuser, () => ({ elements: [...tranchees], sites: [], etapes: {} }));
    this.gorges = gorges;
    this.terrain = base;
  }

  // `Creusements` lit ces deux méthodes pendant sa construction, avant que les gorges soient là :
  // son relief de base les contient déjà.
  override hauteur(d: Vec3, h: number): number {
    return super.hauteur(
      d,
      (this.gorges ?? []).reduce((k, g) => g.hauteur(d, k), h),
    );
  }

  override sdf(s: number, y: number, d: Vec3): number {
    return super.sdf(
      this.gorges.reduce((k, g) => g.sdf(k, y, d), s),
      y,
      d,
    );
  }

  /** La nappe déborde de l'horizon du sol nu. */
  override margeHorizon(): number {
    return Math.acos(this.R / (this.R + S.plein_m + S.bourrelet_m[1]));
  }

  override sansVegetation(p: Vec3): boolean {
    const d = normalize(p);
    return super.sansVegetation(p) || this.gorges.some((g) => g.auBord(d, this.terrain(d)) < 2);
  }

  override teinte(p: Vec3, pente: number, c: [number, number, number]): [number, number, number] {
    const r = length(p);
    const d = scale(p, 1 / r);
    const y = r - this.R;
    let out = c;
    const vers = (q: readonly number[], k: number): void => {
      out = [0, 1, 2].map((i) => out[i]! + (q[i]! - out[i]!) * k) as typeof out;
    };
    // Au-dessus de la marée haute seulement : la ligne de vie, argentée de lichens.
    vers([0.62, 0.66, 0.55], 0.45 * lisse(S.plein_m + 1, S.plein_m + 4, y));
    if (!this.gorges.some((g) => g.auBord(d, this.terrain(d)) < 1)) return out;
    // Parois : argile rousse en strates, plus sombre vers le fond.
    const onde = y + 0.9 * Math.sin(p.x * 0.07) + 0.7 * Math.sin(p.z * 0.09 + 1);
    const b = 0.5 + 0.5 * Math.sin(onde * 1.3) * Math.sin(onde * 0.47 + 0.6);
    const ombre = 0.55 + 0.45 * lisse(S.gorge.fond_m, 10, y);
    vers([(0.46 + 0.26 * b) * ombre, (0.24 + 0.19 * b) * ombre, (0.15 + 0.13 * b) * ombre], 0.92);
    // Échelle de marée : un dépôt de sel sur chaque palier, et un trait sur son arête.
    for (const e of S.gorge.paliers_m)
      vers([0.86, 0.79, 0.66], 0.85 * (1 - lisse(0.5, 1.3, Math.abs(y - e + 0.4))));
    if (pente < 0.2) vers([0.66, 0.55, 0.42], 0.35);
    return out;
  }
}

/** Donne à l'écorce nue de Soufflet son relief, sa respiration et ses lieux. */
export function habillerSoufflet(
  e: Ecorce,
  lieux: ReadonlyMap<string, Vec3>,
  rails: Rails,
  periode: number,
): void {
  const R = e.rayon;
  const lieu = (id: string): Vec3 => normalize(lieux.get(id)!);
  const [so1, so3, so5, so6, so12, so15, so17] = ['so1', 'so3', 'so5', 'so6', 'so12', 'so15', 'so17'].map(lieu) as [Vec3, Vec3, Vec3, Vec3, Vec3, Vec3, Vec3]; // prettier-ignore

  const buttes: Butte[] = [
    { nom: 'corniche', dir: so1, haut: S.butte.corniche_m, plat: 9 },
    { nom: 'abris', dir: so5, haut: S.butte.abris_m, plat: 22 },
    { nom: 'valve', dir: so6, haut: S.butte.valve_m, plat: 26 },
    // De l'une à l'autre, deux refuges : la plaine ne se traverse pas d'une seule respiration.
    { nom: 'refuge-0', dir: arc(so5, so6, 0.34), haut: S.butte.refuge_m, plat: 6 },
    { nom: 'refuge-1', dir: arc(so5, so6, 0.66), haut: S.butte.refuge_m, plat: 6 },
  ];
  // Plaines-membranes : le relief d'origine glissait sous les pieds une fois sur dix.
  e.modeleur = (d, h) => relever(buttes, R, d, h * S.plaine);
  e.facteur = 0.75;
  const nu = (d: Vec3): number => e.hauteurSansCreusements(d, 0);

  const tranchees: Tranchee[] = [];
  const voies: Vec3[][] = [];
  const tailler = (
    g: Gorge,
    nom: string,
    axe: P3[],
    demiLargeur: number = S.voie.demi_m,
    talus: number = S.voie.talus,
  ): void => {
    tranchees.push({
      type: 'tranchee',
      nom: `${g.nom}-${nom}`,
      genre: 'corniche',
      centre: g.repere.n,
      axe,
      demiLargeur,
      pente: talus,
      relief: 0,
      remblai: talus > 1 ? talus : 0,
    });
  };
  /** Ouvre la voie qui monte de `cible` (altitude `y`) jusqu'au jour. */
  const ouvrir = (g: Gorge, cible: Vec3, y: number, sens: 1 | -1): number => {
    const l = g.repere.local(cible);
    const { s, q } = g.passage(l.x, l.z);
    const axe = g.voie(s, q, y, sens, nu);
    tailler(g, 'voie', axe);
    // L'entrée s'évase : on y descend de tous les côtés.
    tailler(g, 'entree', axe.slice(-4), S.voie.demi_m, 0.6);
    voies.push(axe.map(([x, h, z]) => scale(g.repere.dir(x, z), R + h)));
    return s;
  };

  // 1. Canyon des souffles : il passe au pied de so1, puis à seize mètres de so3, sur le palier −80.
  const milieu = normalize(add(so1, so3));
  const a = plan(milieu, so3, R);
  const souffles = new Gorge('souffles', milieu, R, [a(-215, 84), a(-150, 66), a(-91, 60), a(-30, 45), a(35, 27), a(91, 16), a(150, 14), a(195, 26)], a(0, -30)); // prettier-ignore
  const s3 = ouvrir(souffles, so3, -80, -1);
  const seuil = [2, 15].map((ds): P3 => {
    const l = souffles.repere.local(so3);
    const [x, z] = souffles.point(s3 + ds, souffles.passage(l.x, l.z).q);
    return [x, -80, z];
  });
  tailler(souffles, 'seuil', seuil, 3.6);
  const fondSeuil = seuil[1]!;

  // 2. La Fosse écrasée (so12) est au fond de la sienne.
  const b = plan(so12, so6, R);
  const fosse = new Gorge('fosse', so12, R, [b(6, 70), b(0, 0), b(-6, -70), b(-22, -140), b(-30, -215), b(-26, -270)], b(-60, -70)); // prettier-ignore
  ouvrir(fosse, so12, S.gorge.fond_m, 1);

  // 3. Les Canyons rouges (so17) se regardent du bord.
  const c = plan(so17, so15, R);
  const rouge = new Gorge('rouge', so17, R, [c(-46, -135), c(-40, -60), c(-38, 0), c(-44, 60), c(-40, 145)], c(-90, 0)); // prettier-ignore
  ouvrir(rouge, rouge.repere.dir(...c(-44, -100)), S.gorge.fond_m, 1);

  const creux = new GorgesSoufflet(R, nu, [souffles, fosse, rouge], tranchees);
  e.creusements = creux;

  const [fx, fy, fz] = fondSeuil;
  const o = new OuvragesSoufflet(
    R,
    (d) => creux.hauteur(d, nu(d)),
    { so1, so3, so5, so6, refuges: [buttes[3]!.dir, buttes[4]!.dir] },
    {
      gorge: souffles.repere.dir(...souffles.point(s3 - 175, 0)),
      seuil: scale(souffles.repere.dir(fx, fz), R + fy),
      voies,
    },
    new Respiration(rails, e.id, R, periode),
  );
  e.structures = o.fixes;
  e.respirant = o;
  e.ajouter((p, t) => o.sdf(p, t), R + Math.max(o.fixes.altitudeMax, S.butte.abris_m) + 1);
  e.exclureVegetation = (p) => o.occupe(p) || creux.sansVegetation(p);
}
