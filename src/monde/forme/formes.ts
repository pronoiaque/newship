import { ATMOSPHERES, type Atmosphere } from '../../config/valeurs';
import type { BodyDef } from '../../world/systemDef';
import { type Vec3, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import type { Rails } from '../rails';
import type { Evenements } from '../evenements';
import type { BlocsForme } from './blocs';
import { Bruit, hachage } from './bruit';
import { CENDRE, DIAPASON, FACETTES, LISIERE, VILLAGE } from '../../config/valeurs';
import { Chant } from '../chant';
import { ancresCavite, racinesDeLumiere } from '../mondes/diapason';
import { Croute } from '../mondes/croute';
import { Cavite } from '../mondes/cavite';
import { type Amarre, amarrer } from '../mondes/amarres';
import { Fuseau } from '../mondes/navette';
import { type Harmonique, batirHarmonique } from '../mondes/harmonique';
import { Facettes } from './facettes';
import { Village } from '../village/village';
import { planClaie } from '../village/plan';
import { Creusements } from './creusements';
import { couloirs } from '../chemins/degagement';
import { type CiteLisiere, batirCite } from '../mondes/lisiereCite';
import { SolLisiere } from '../mondes/lisiere';
import type { Aplat } from '../monuments';
import { SolCendre, reliefFeuillets } from '../mondes/cendre';
import {
  type OuvragesCendre,
  dirPuits,
  ouvragesCendre,
  planCendre,
} from '../mondes/cendreOuvrages';
import { passagesANu, planEscarbille, planLisiere } from '../mondes/creux';
import { ouvragesLisiere } from '../mondes/ouvragesLisiere';
import { AnneauxEau } from '../village/anneauxEau';
import { Gouffre } from '../mondes/gouffre';
import { OuvragesDiapason } from '../mondes/ouvragesDiapason';
import { Structures } from '../mondes/structures';
import type { Mobiles } from '../mobiles';
import { SolReflux, terrasses } from '../mondes/solReflux';
import { type OuvragesReflux, batirReflux } from '../mondes/ouvragesReflux';
import { type OuvragesRemous, batirRemous } from '../mondes/remous';
import { type Jets, ouvragesEscarbille } from '../mondes/escarbille';
import { type Banquise, habillerFrimas } from '../mondes/frimas';
import { Emetteur, ancresBalise, champBalise } from '../mondes/balise';
import { habillerBalise } from '../mondes/baliseSalles';
import { Fresques } from '../mondes/gresil';
import { Epave, habillerCarene, tourCarene } from '../mondes/carene';
import { OuvragesDerive } from '../mondes/ouvragesDerive';
import { habillerSoufflet } from '../mondes/soufflet';
import type { OuvragesSoufflet } from '../mondes/ouvragesSoufflet';
import { habillerBobine } from '../mondes/bobine';
import { habillerPelote } from '../mondes/pelote';
import { type Ecole, FormeFanal } from '../mondes/fanal';
import type { PetitCorps } from '../mondes/petitsCorps';
import { type OuvragesGraine, habillerGraine } from '../mondes/ouvragesGraine';
import { batirOutil } from '../mondes/bourre';
import type { Outil } from '../mondes/bourre/outil';

import { Maille } from '../mondes/maille';
import { type SolOurlet, plisOurlet } from '../mondes/ourlet';
import { type OuvragesOurlet, batirOurlet } from '../mondes/ouvragesOurlet';
import { planOsier } from './reliefOsier';
import type { Batis } from '../batir/batis';
import { batirOsier } from '../mondes/batisOsier';
import { dirLatLon } from './repereCorps';
import { coque, sdBoite, sdCapsule, sdSphere, soustraction, union, gradient } from './sdf';

export type RGB = [number, number, number];

/** Trous des tuiles : écart (m) au trou, négatif là où la tuile disparaît. */
export interface Trous {
  touche(d: Vec3, demiAngle: number): boolean;
  percee(p: Vec3, interne: boolean): number;
}

/**
 * Forme d'un corps (EVO-05) : **source unique** du rendu, des collisions, de la pose des lieux
 * et des instruments. Coordonnées : repère de surface du corps (tournant), en mètres.
 */
export interface Forme {
  id: string;
  /** « ecorce » : surface radiale (tuiles) ; « volume » : maillage local (surface nets). */
  type: 'ecorce' | 'volume' | 'etoile';
  rayon: number;
  rayonEnglobant: number;
  /** Hauteur du sol au-dessus du rayon nominal dans la direction `dir` (écorces). */
  hauteur?(dir: Vec3, t: number): number;
  /** Distance signée (m) : < 0 dans la matière. */
  sdf(p: Vec3, t: number): number;
  couleur(p: Vec3, n: Vec3, t: number): RGB;
  /** Champ local (repère du corps) quand il diffère du 1/r radial. */
  graviteLocale?(p: Vec3, t: number, mu: number): Vec3;
  /** Banquise et murs d'aurore de Frimas (EVO-16). */
  banquise?: Banquise | undefined;
  /** Stèles gravées de Grésil, bouche émettrice de la Balise (EVO-16). */
  fresques?: Fresques | undefined;
  emetteur?: Emetteur | undefined;
  /** Clé d'état pour les formes datées (le maillage est refait quand elle change). */
  version?(t: number): string;
  /** Cellules par côté pour le maillage volumique. */
  cellules?: number;
  /** Volume dessiné par blocs, à plusieurs niveaux de détail, au lieu d'un seul maillage. */
  blocs?: BlocsForme | undefined;
  atmosphere?: Atmosphere;
  /** Zones sans végétation (bâtiments, allées, lit de rivière : EVO-06 S2). */
  exclureVegetation?: (p: Vec3) => boolean;
  /** Structures tisserandes : légère émission géométrique. */
  emission?: RGB;
  /** Montagnes, canyons et grottes de l'écorce (EVO-06 S5). */
  creusements?: Creusements | undefined;
  /** Manteau de givre de Lisière (EVO-07) : le sol monte et descend avec l'aube. */
  givre?: SolLisiere | undefined;
  /** Feuillets de Cendre (EVO-15) : le sol perd une couche à l'aube, et ne remonte jamais. */
  epluche?: SolCendre | undefined;
  /** Mésange, stèle et Thermomètre de Cendre. */
  ouvragesCendre?: OuvragesCendre | undefined;
  /** Demeures de Lisière, et la glace qui les entoure (EVO-17c). */
  cite?: CiteLisiere | undefined;
  /** Ouvrages tisserands posés sur l'écorce : dessin et contact. */
  structures?: Structures | undefined;
  /** Ouvrages qui répondent au Chant (Diapason). */
  chantants?: OuvragesDiapason | undefined;
  gouffre?: Gouffre | undefined;
  /** Outil géant de la Bourre : pièces tournées, fixes ou en rotation (EVO-12). */
  outil?: Outil | undefined;
  /** Ruines qui remontent, et leur sol (Reflux). */
  reflux?: OuvragesReflux | undefined;
  remous?: OuvragesRemous | undefined;
  /** Pièces mobiles qui portent ce qui s'y pose (Reflux, Remous). */
  mobiles?: Mobiles | undefined;
  /** Ce qui respire sur Soufflet : sa nappe de brume, sa valve. */
  respirant?: OuvragesSoufflet | undefined;
  /** Cocon, voile du Seuil et Métier de la Graine. */
  graine?: OuvragesGraine | undefined;
  /** L'étoffe d'Ourlet, l'onde qui la parcourt et l'ombre de son anneau. */
  etoffe?: SolOurlet | undefined;
  /** Ses puits, sa galerie, ses métiers. */
  ouvragesOurlet?: OuvragesOurlet | undefined;
  /** Maille : son sas, sa passerelle. */
  maille?: Maille;
  /** Les deux faces du nœud enfoui sous la rivière d'Osier. */
  anneauxEau?: AnneauxEau | undefined;
  /** Colonnes de gaz qui lancent le joueur (Escarbille). */
  jets?: Jets | undefined;
  /** Bâtiments à visiter : pièces, étages, portes (EVO-17). */
  batis?: Batis | undefined;
  /** Ce qui est propre à Bobine, Pelote ou Fanal (EVO-12). */
  petit?: PetitCorps | undefined;
  /** École d'apesanteur du Fanal : barres où l'on se hale. */
  ecole?: Ecole | undefined;
  /** Ce que l'on maille, quand des ouvrages fins ou des bâtiments s'y ajoutent au contact. */
  coque?: Forme | undefined;
  /** Lieux portés par un ouvrage, hors du sol. */
  ancres?: ReadonlyMap<string, Vec3> | undefined;
  /** Le même sol sans son manteau : là où l'on pose ce qui ne bouge pas. */
  sec?: Forme | undefined;
  /** Salles, meubles et pesanteur de la Carène. */
  epave?: Epave | undefined;
  /** Maisons, mur et lumière de la Dérive. */
  derive?: OuvragesDerive | undefined;
  /** Lumière propre au lieu, à la place de la Veilleuse : sens des rayons (repère du corps), couleur. */
  lumiereFixe?: { dir: Vec3; couleur: RGB } | undefined;
  /** Endroits où l'on respire sans atmosphère (outres d'air de la Carène). */
  air?(p: Vec3, t: number): boolean;
  /** Croûte à deux faces, sa cavité et son Chant (Diapason). */
  croute?: Croute | undefined;
  /** Le même corps, croûte toujours dure : la coque de la Nasse flotte, elle ne s'enfonce pas. */
  dure?: Forme | undefined;
  /** Écorce vue du dedans : les normales regardent le centre. */
  interne?: boolean;
  /** Ouvertures découpées dans les tuiles, habillées par leur propre maillage (Diapason). */
  trous?: Trous | undefined;
  /** Poussière et Écho d'Harmonique (EVO-08). */
  harmonique?: Harmonique;
  /** Le fuseau de la Navette, et le quai où elle accoste (EVO-08). */
  navette?: Fuseau | undefined;
  /** Ouverture de sa porte, de 0 à 1. */
  ouverture?(t: number): number;
  amarre?: Amarre | undefined;
  /** Verticale de repos en un point, quand elle n'est pas radiale (cavité de Diapason). */
  haut?(p: Vec3): Vec3;
  /** Hauteur du sol avant les creusements (écorces). */
  hauteurSansCreusements?(d: Vec3, t: number): number;
}

const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];
const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const sat = (x: number): number => Math.min(1, Math.max(0, x));
const lisse = (x: number): number => {
  const c = sat(x);
  return c * c * (3 - 2 * c);
};

const sansBatis = <F extends Forme>(f: F): F =>
  Object.create(f, { batis: { value: undefined } }) as F;

export { dirLatLon };

type Style =
  | 'collines'
  | 'crateres'
  | 'facettes'
  | 'canyons'
  | 'dunes'
  | 'plateaux'
  | 'lisiere'
  | 'glace'
  | 'roche'
  | 'braise'
  | 'feuillets'
  | 'etoffe'
  | 'poussiere';

interface ParamsEcorce {
  amp: number;
  freq: number;
  octaves: number;
  style: Style;
}

const STYLES: Record<string, ParamsEcorce> = {
  osier: { amp: 0.07, freq: 2.2, octaves: 7, style: 'collines' },
  lisiere: { amp: 0.06, freq: 2.5, octaves: 6, style: 'lisiere' },
  diapason: { amp: 0.06, freq: 3, octaves: 6, style: 'facettes' },
  soufflet: { amp: 0.07, freq: 2.4, octaves: 6, style: 'canyons' },
  reflux: { amp: 0.06, freq: 2.2, octaves: 6, style: 'plateaux' },
  ourlet: { amp: 0.05, freq: 3, octaves: 6, style: 'etoffe' },
  frimas: { amp: 0.1, freq: 2.5, octaves: 6, style: 'glace' },
  cendre: { amp: 0.06, freq: 3, octaves: 6, style: 'feuillets' },
  escarbille: { amp: 0.1, freq: 3, octaves: 6, style: 'braise' },
  bobine: { amp: 0.06, freq: 3, octaves: 5, style: 'crateres' },
  pelote: { amp: 0.08, freq: 3, octaves: 6, style: 'crateres' },
  harmonique: { amp: 0.06, freq: 3.5, octaves: 6, style: 'facettes' },
  remous: { amp: 0.08, freq: 3, octaves: 6, style: 'crateres' },
  ganse: { amp: 0.08, freq: 3, octaves: 6, style: 'crateres' },
  gresil: { amp: 0.06, freq: 3, octaves: 6, style: 'glace' },
  errante: { amp: 0.15, freq: 2.5, octaves: 5, style: 'roche' },
  derive: { amp: 0.18, freq: 2.2, octaves: 5, style: 'roche' },
  // Lune d'école : de longues ondulations, aucun piège.
  bille: { amp: 0.012, freq: 1.6, octaves: 2, style: 'collines' },
};

interface Spot {
  dir: Vec3;
  h: number;
  ang: number;
}

/** Écorce : sphère + relief h(dir) ; terrasses aplanies sous les lieux et la rampe d'envol. */
export class Ecorce implements Forme {
  readonly type = 'ecorce' as const;
  readonly rayonEnglobant: number;
  private readonly bruit: Bruit;
  private readonly amp: number;
  private readonly spots: Spot[] = [];
  /** Terrasses vraiment planes des monuments. */
  private readonly aplats: Aplat[] = [];
  private readonly pal: RGB[];
  banquise?: Banquise;
  fresques?: Fresques;
  atmosphere?: Atmosphere;
  graviteLocale?: Forme['graviteLocale'];
  private extraSdf?: (p: Vec3, t: number) => number;
  exclureVegetation?: (p: Vec3) => boolean;
  /** Modelage local du relief (la combe de Claie sur Osier), appliqué après les terrasses. */
  modeleur?: (d: Vec3, h: number) => number;
  /** Facteur de Lipschitz du champ (pente maximale du relief). */
  facteur = 0.85;
  /** Manteau de givre (Lisière), ajouté au relief sec. */
  givre?: SolLisiere;
  cite?: CiteLisiere;
  epluche?: SolCendre;
  ouvragesCendre?: OuvragesCendre;
  structures?: Structures;
  chantants?: OuvragesDiapason;
  jets?: Jets;
  ancres?: Map<string, Vec3>;
  gouffre?: Gouffre;
  reflux?: OuvragesReflux;
  remous?: OuvragesRemous;
  solReflux?: SolReflux;
  mobiles?: Mobiles;
  respirant?: OuvragesSoufflet;
  etoffe?: SolOurlet;
  ouvragesOurlet?: OuvragesOurlet;
  /** Ce qui lève le sol en passant (l'onde d'Ourlet). */
  houle?: (d: Vec3, t: number) => number;
  anneauxEau?: AnneauxEau;
  batis?: Batis;
  petit?: PetitCorps;
  derive?: OuvragesDerive;
  lumiereFixe?: { dir: Vec3; couleur: RGB };
  sec?: Forme;
  /** Montagnes, canyons et grottes (EVO-06 S5), après le modelage local. */
  creusements?: Creusements;
  /** Relief taillé (Diapason, Harmonique). */
  private readonly facettes: Facettes | null;
  croute?: Croute;
  dure?: Forme;
  trous?: Trous;
  harmonique?: Harmonique;
  amarre?: Amarre;

  constructor(
    readonly id: string,
    readonly rayon: number,
    private readonly p: ParamsEcorce,
    palette: string[],
    spots: Vec3[],
  ) {
    this.bruit = new Bruit(hachage(id));
    this.amp = p.amp * rayon;
    this.facettes =
      p.style === 'facettes'
        ? new Facettes(
            id,
            FACETTES.echelles.map((e) => ({
              ...e,
              maille: e.maille * rayon,
              hauteur: e.hauteur * rayon,
            })),
          )
        : null;
    this.rayonEnglobant = rayon + this.amp * 1.6 + 2;
    this.pal = palette.map(hex);
    while (this.pal.length < 3) this.pal.push(mix(this.pal[this.pal.length - 1]!, [1, 1, 1], 0.35));
    const ang = Math.min(0.5, 28 / rayon);
    for (const d of spots) this.spots.push({ dir: normalize(d), h: this.brute(normalize(d)), ang });
    this.atmosphere = ATMOSPHERES[id];
  }

  /** Ajoute de la matière au champ (fils de Bobine…), présente à la fois au rendu et au contact. */
  completer(sdf: (p: Vec3, t: number) => number, englobant: number): void {
    const avant = this.extraSdf;
    this.ajouter(avant ? (p, t) => Math.min(avant(p, t), sdf(p, t)) : sdf, englobant);
  }

  ajouter(sdf: (p: Vec3, t: number) => number, englobant: number): void {
    this.extraSdf = sdf;
    (this as { rayonEnglobant: number }).rayonEnglobant = Math.max(this.rayonEnglobant, englobant);
  }

  /** Taille une terrasse plane (avant tout maillage). */
  aplanir(a: Aplat): void {
    this.aplats.push(a);
    this.epluche?.proteger(a.dir, a.dehors * this.rayon);
    this.etoffe?.proteger(a.dir, a.dehors * this.rayon);
  }

  /** Relief brut, sans les terrasses. */
  brute(d: Vec3): number {
    if (this.facettes)
      return this.facettes.hauteur(scale(d, this.rayon)) - FACETTES.creux * this.amp;
    if (this.p.style === 'feuillets') return reliefFeuillets(this.bruit, d);
    if (this.p.style === 'etoffe') return plisOurlet(d, this.rayon).h;
    const B = this.bruit;
    const f = this.p.freq;
    const A = this.amp;
    const wx = B.n3(d.x * f + 11.3, d.y * f, d.z * f) * 0.35;
    const wy = B.n3(d.x * f, d.y * f + 7.1, d.z * f) * 0.35;
    const x = d.x * f + wx;
    const y = d.y * f + wy;
    const z = d.z * f;
    const base = B.fbm(x, y, z, this.p.octaves);
    switch (this.p.style) {
      case 'collines': {
        // Collines d'argile en terrasses + vallées.
        const h = base * A;
        const palier = A * 0.18;
        const ter =
          Math.floor(h / palier) * palier +
          lisse((((h % palier) + palier) % palier) / palier) * palier;
        return h * 0.4 + ter * 0.6;
      }
      case 'crateres':
      case 'braise': {
        let h = base * A * 0.7;
        const w = B.worley(d.x * 4, d.y * 4, d.z * 4);
        const rc = 0.32 + 0.12 * w.id;
        if (w.d < rc) h -= A * 0.9 * (1 - (w.d / rc) ** 2);
        else if (w.d < rc * 1.35) h += A * 0.25 * Math.sin(((w.d - rc) / (rc * 0.35)) * Math.PI);
        if (this.p.style === 'braise') h += B.cretes(x * 2, y * 2, z * 2, 4) * A * 0.4;
        return h;
      }
      case 'canyons': {
        const c = B.cretes(x * 0.8, y * 0.8, z * 0.8, 5);
        return (base * 0.6 - c * c * 1.2 + 0.3) * A;
      }
      case 'dunes':
        return (base * 0.4 + 0.3 * Math.sin((d.x * 9 + base * 3) * 3)) * A;
      case 'plateaux':
        return terrasses(B, d, base * A);
      case 'lisiere': {
        // Face vitrifiée lisse (+X, vers l'étoile) ; face gelée accidentée.
        const face = lisse((d.x + 0.2) / 0.4);
        return (
          (base * (0.35 * face + 1 * (1 - face)) + B.cretes(x, y, z, 4) * 0.5 * (1 - face)) * A
        );
      }
      case 'glace':
        return (base * 0.8 + B.cretes(x, y, z, 4) * 0.3) * A;
      case 'poussiere':
        return (base * 0.8 + B.n3(x * 4, y * 4, z * 4) * 0.2) * A;
      case 'roche':
      default:
        return (base + B.cretes(x * 1.5, y * 1.5, z * 1.5, 3) * 0.3) * A;
    }
  }

  /** Sans ses bâtiments : ils ont leur propre dessin, le maillage du sol ne doit pas les voir. */
  get coque(): Forme | undefined {
    return this.batis && sansBatis(this);
  }

  hauteur(d: Vec3, t: number): number {
    const h = this.hauteurSansCreusements(d, t);
    return this.creusements ? this.creusements.hauteur(d, h) : h;
  }

  /** Relief modelé (combe), avant les montagnes, les canyons et les grottes. */
  hauteurSansCreusements(d: Vec3, t: number): number {
    const h = this.hauteurSeche(d);
    if (this.epluche) return h + this.epluche.epaisseur(d, t);
    if (this.houle) return h + this.houle(d, t);
    return this.givre ? this.givre.hauteur(d, h, t) : h;
  }

  /** Relief modelé, sans le manteau de givre. */
  hauteurSeche(d: Vec3): number {
    // Sur les plateaux de Reflux, le relief d'origine ne compte plus : on ne le calcule pas.
    let h = this.solReflux?.aplani(d) ? 0 : this.hauteurAvantModelage(d);
    if (this.modeleur) h = this.modeleur(d, h);
    for (const a of this.aplats) {
      const c = dot(d, a.dir);
      if (c < 0.8) continue;
      const ang = Math.acos(Math.min(1, c));
      if (ang < a.dehors)
        h += (a.r / c - this.rayon - h) * lisse((a.dehors - ang) / (a.dehors - a.dedans));
    }
    return h;
  }

  /** Pose le manteau de givre, et prépare le sol sec pour ce qui y est posé. */
  geler(sol: SolLisiere): void {
    this.modeleur = (d, h) => sol.relief(d, h);
    this.givre = sol;
    this.facteur = 0.7;
    (this as { rayonEnglobant: number }).rayonEnglobant += LISIERE.givreMax_m;
    const sec = Object.create(this) as Ecorce;
    Object.defineProperty(sec, 'givre', { value: undefined });
    this.sec = sec;
  }

  /** Cendre : pose les couches que l'aube arrache ; ce qui ne bouge pas se pose sur le sol d'après. */
  eplucher(rails: Rails): SolCendre {
    this.epluche = new SolCendre(rails, this.bruit, this.rayon);
    this.facteur = CENDRE.facteur;
    (this as { rayonEnglobant: number }).rayonEnglobant += CENDRE.haut_m + CENDRE.bas_m;
    const sec = Object.create(this) as Ecorce;
    Object.defineProperty(sec, 'epluche', { value: undefined });
    this.sec = sec;
    return this.epluche;
  }

  /** Relief avec les terrasses des lieux, avant le modelage local (combe). */
  hauteurAvantModelage(d: Vec3): number {
    let h = this.brute(d);
    for (const s of this.spots) {
      const c = dot(d, s.dir);
      if (c < 0.8) continue;
      const ang = Math.acos(Math.min(1, c));
      if (ang >= s.ang) continue;
      const w = lisse((1 - ang / s.ang) * 1.6);
      h = h + (s.h - h) * w;
    }
    return h;
  }

  sdf(p: Vec3, t: number): number {
    const r = length(p);
    const d = r > 1e-6 ? scale(p, 1 / r) : v3(0, 1, 0);
    const h = this.hauteurSansCreusements(d, t);
    let s = r - (this.rayon + h);
    if (this.facettes || this.solReflux || this.etoffe || this.p.style === 'feuillets')
      s *= this.pente(d, t, h, s);
    else s = this.raccord(d, t, r, h, s);
    if (this.solReflux) s = this.solReflux.serrer(s, d, r - this.rayon);
    if (this.gouffre && s > 0.5) s *= this.gouffre.facteur(d);
    if (this.creusements) s = this.creusements.sdf(s, r - this.rayon, d);
    if (this.croute) s = this.croute.creuser(s, r, d);
    // Seule la croûte fond : le Cœur reste dur sous les pieds.
    if (this.croute && r > this.rayon / 2) s = this.fondre(s, d, t);
    if (this.batis) s = Math.min(s, this.batis.sdf(p, t));
    return this.extraSdf ? Math.min(s, this.extraSdf(p, t)) : s;
  }

  /**
   * De la hauteur `s` au-dessus du sol à une distance sûre. Le talus d'une terrasse est plus raide que
   * le relief : au-dessus de lui, on divise d'autant ; à côté, il est au moins aussi loin que son bord.
   */
  private raccord(d: Vec3, t: number, r: number, h: number, s: number): number {
    let v = s * this.facteur;
    for (const a of this.aplats) {
      const k = 1 / Math.hypot(1, a.raide);
      if (k >= this.facteur) continue;
      const ang = Math.acos(Math.min(1, Math.max(-1, dot(d, a.dir))));
      const ecart = Math.max(0, a.dedans - ang, ang - a.dehors);
      // Au ras du sol, la pente sous les pieds : sinon on flotterait, et l'on buterait sur le bord.
      // Près du sol, seul compte le talus de ce côté-ci.
      const large = lisse((Math.abs(s) - 1.5) / 2.5);
      const pres =
        a.raideVers && ecart <= 0.02 && large < 1 ? 1 / Math.hypot(1, a.raideVers(d)) : k;
      const kd = pres + (k - pres) * large;
      const ici = ecart > 0.02 ? k : this.pente(d, t, h, s, kd, 1);
      const borne = Math.max(Math.abs(s) * ici, r * Math.sin(Math.min(Math.PI / 2, ecart)));
      if (borne < Math.abs(v)) v = Math.sign(s) * borne;
    }
    return v;
  }

  haut(p: Vec3): Vec3 {
    return this.croute ? this.croute.haut(p) : normalize(p);
  }

  /** Le cristal des ventres, fluide pendant le Chant. */
  protected fondre(s: number, d: Vec3, t: number): number {
    return this.croute!.ouvrir(s, d, t);
  }

  /**
   * Facettes : au ras du sol, le champ est corrigé de la pente sous les pieds. Sans cela, on se
   * tiendrait à un demi-mètre au-dessus des plats.
   */
  private pente(
    d: Vec3,
    t: number,
    h: number,
    s: number,
    facteur = this.solReflux?.facteur(d) ?? this.facteur,
    ras: number = FACETTES.ras_m,
  ): number {
    if (Math.abs(s) > ras) return facteur;
    const e = 0.4 / this.rayon;
    const u = normalize(
      Math.abs(d.y) < 0.9 ? { x: d.z, y: 0, z: -d.x } : { x: 0, y: -d.z, z: d.y },
    );
    const v = { x: d.y * u.z - d.z * u.y, y: d.z * u.x - d.x * u.z, z: d.x * u.y - d.y * u.x };
    const H = (a: Vec3, k: number): number =>
      this.hauteurSansCreusements(
        normalize({ x: d.x + a.x * k, y: d.y + a.y * k, z: d.z + a.z * k }),
        t,
      );
    // Reflux : un relief plus coûteux, deux lectures de moins.
    const un = !!this.solReflux;
    const gu = un ? (H(u, e) - h) / 0.4 : (H(u, e) - H(u, -e)) / 0.8;
    const gv = un ? (H(v, e) - h) / 0.4 : (H(v, e) - H(v, -e)) / 0.8;
    const local = 1 / Math.sqrt(1 + gu * gu + gv * gv);
    return local + (facteur - local) * lisse(Math.abs(s) / ras);
  }

  /** Donne une cavité au corps ; prépare la version dont le cristal ne fond jamais. */
  evider(croute: Croute): void {
    this.croute = croute;
    this.graviteLocale = (p, _t, mu) => croute.gravite(p, mu);
    const dure = Object.create(this) as Ecorce;
    Object.defineProperty(dure, 'fondre', { value: (s: number) => s });
    this.dure = dure;
    this.sec = dure;
  }

  couleur(p: Vec3, n: Vec3, t: number): RGB {
    const r = length(p);
    const d = scale(p, 1 / Math.max(r, 1e-6));
    const h = (r - this.rayon) / Math.max(this.amp, 1);
    const pente = 1 - sat(dot(n, d));
    if (this.derive) return this.derive.couleur(p, pente);
    const [c0, c1, c2] = this.pal as [RGB, RGB, RGB];
    let c = h < 0 ? mix(c0, c1, sat(h + 1) * 0.5) : mix(mix(c0, c1, 0.5), c2, sat(h));
    if (this.jets) {
      // Escarbille : basalte sombre, et du soufre déposé autour des bouches.
      const B = this.bruit;
      const taches = B.n3(p.x * 0.05, p.y * 0.05, p.z * 0.05) + 0.4 * B.n3(p.x * 0.2, p.y * 0.2, 3);
      c = mix([0.13, 0.115, 0.125], [0.33, 0.285, 0.27], lisse(0.5 + 0.7 * taches));
      const pres = Math.min(...this.jets.sources.map((s) => length(sub(p, s))));
      const soufre = lisse(1 - pres / 11 + 0.6 * taches) * lisse(pres / 3);
      c = mix(c, [0.62, 0.5, 0.17], 0.6 * soufre);
    }
    if (this.etoffe) return this.etoffe.couleur(p);
    if (this.solReflux) c = this.solReflux.couleur(p, pente);
    if (this.p.style === 'lisiere') c = mix(c, c2, lisse((d.x + 0.2) / 0.4) * 0.5);
    const grain = this.bruit.n3(p.x * 0.08, p.y * 0.08, p.z * 0.08) * 0.08;
    c = mix(c, [c[0] * 0.55, c[1] * 0.5, c[2] * 0.5], sat(pente * 2.2));
    if (this.creusements) c = this.creusements.teinte(p, pente, c);
    void t;
    return [sat(c[0] + grain), sat(c[1] + grain), sat(c[2] + grain)];
  }
}

/** La face interne d'une croûte, vue du dedans : mêmes tuiles que l'écorce, retournées. */
export class FaceInterne implements Forme {
  readonly type = 'ecorce' as const;
  readonly interne = true;
  readonly rayon: number;
  readonly rayonEnglobant: number;

  constructor(
    readonly id: string,
    private readonly hote: Ecorce,
  ) {
    this.rayon = hote.rayon;
    this.rayonEnglobant = hote.rayon;
  }

  get trous(): Trous | undefined {
    return this.hote.trous;
  }

  hauteur(d: Vec3): number {
    return this.hote.croute!.interne(d);
  }

  sdf(p: Vec3, t: number): number {
    return this.hote.sdf(p, t);
  }

  couleur(p: Vec3, n: Vec3): RGB {
    return this.hote.couleur(p, n, 0);
  }
}

/** Volume : forme quelconque (structures, corps non sphériques), maillée par surface nets. */
export class Volume implements Forme {
  readonly type = 'volume' as const;
  private readonly pal: RGB[];
  graviteLocale?: Forme['graviteLocale'];
  version?: Forme['version'];
  emission?: RGB;
  emetteur?: Emetteur;
  navette?: Fuseau;
  ouverture?: (t: number) => number;
  batis?: Batis;
  graine?: Forme['graine'];
  ancres?: Forme['ancres'];
  sec?: Forme['sec'];
  exclureVegetation?: Forme['exclureVegetation'];
  blocs?: BlocsForme;
  outil?: Outil;

  structures?: Structures;
  maille?: Maille;
  epave?: Epave;
  air?: (p: Vec3, t: number) => boolean;

  constructor(
    readonly id: string,
    readonly rayon: number,
    readonly rayonEnglobant: number,
    private readonly champ: (p: Vec3, t: number) => number,
    palette: string[],
    readonly cellules?: number,
  ) {
    this.pal = palette.map(hex);
    while (this.pal.length < 2) this.pal.push(mix(this.pal[0]!, [1, 1, 1], 0.4));
  }

  /** Sans ses bâtiments : ils ont leur propre dessin, le maillage du sol ne doit pas les voir. */
  get coque(): Forme | undefined {
    return this.batis && sansBatis(this);
  }

  sdf(p: Vec3, t: number): number {
    const s = this.champ(p, t);
    return this.batis ? Math.min(s, this.batis.sdf(p, t)) : s;
  }

  couleur(p: Vec3, n: Vec3): RGB {
    const k = sat(0.5 + 0.5 * n.y);
    const [a, b] = this.pal as [RGB, RGB];
    const bande = Math.sin(p.y * 0.4) * 0.5 + 0.5;
    return mix(mix(a, b, k * 0.6), b, bande * 0.15);
  }
}

/** L'étoile : une sphère dont le rayon suit R★(t). On ne s'y pose pas. */
export class FormeEtoile implements Forme {
  readonly type = 'etoile' as const;
  constructor(
    readonly id: string,
    readonly rayon: number,
    private readonly rails: Rails,
  ) {}
  get rayonEnglobant(): number {
    return this.rayon * 1.7;
  }
  sdf(p: Vec3, t: number): number {
    return sdSphere(p, this.rails.rayon(this.id, t));
  }
  couleur(): RGB {
    return [1, 0.7, 0.45];
  }
}

export const ID_INTERNE = 'diapason#interne';

/** Fabrique et met en cache les formes des 30 corps. */
export class Formes {
  private readonly m = new Map<string, Forme>();
  /** Le village de Claie, posé sur Osier (EVO-06 S2). */
  village: Village | null = null;

  constructor(
    defs: readonly BodyDef[],
    private readonly rails: Rails,
    private readonly ev: Evenements,
    lieuxParCorps: ReadonlyMap<string, Vec3[]>,
    /** Direction des lieux par identifiant (creusements ancrés aux lieux). */
    lieux: ReadonlyMap<string, Vec3> = new Map(),
  ) {
    for (const d of defs) this.m.set(d.id, this.fabriquer(d, lieuxParCorps.get(d.id) ?? [], lieux));
    const diapason = this.m.get('diapason');
    if (diapason instanceof Ecorce) this.interne = new FaceInterne(ID_INTERNE, diapason);
    amarrer(this, rails, lieux);
  }

  /** Face interne de Diapason : à part, ce n'est pas un corps. */
  readonly interne: FaceInterne | null = null;

  get(id: string): Forme | undefined {
    return id === ID_INTERNE ? (this.interne ?? undefined) : this.m.get(id);
  }

  tous(): Forme[] {
    return [...this.m.values()];
  }

  /** Normale de la surface en un point (gradient de la forme). */
  normale(id: string, p: Vec3, t: number): Vec3 {
    const f = this.m.get(id)!;
    return gradient((q) => f.sdf(q, t), p, 0.1);
  }

  /** Projette une direction sur la surface (point de pose d'un lieu, d'un décor). */
  poser(id: string, dir: Vec3, t: number, sec = false): Vec3 {
    const g = this.m.get(id)!;
    const f = (sec && g.sec) || g;
    const d = normalize(dir);
    if (f.hauteur) return scale(d, f.rayon + f.hauteur(d, t));
    // Lancer de rayon depuis l'extérieur (sphere tracing) ; si la direction passe par un trou
    // ou un axe vide, on essaie des directions voisines (déterministes).
    const essais = [
      d,
      normalize({ x: d.x + 0.2, y: d.y, z: d.z }),
      normalize({ x: d.x, y: d.y + 0.2, z: d.z }),
      normalize({ x: d.x, y: d.y, z: d.z + 0.2 }),
      normalize({ x: d.x - 0.3, y: d.y - 0.3, z: d.z }),
    ];
    // À défaut de toucher, on garde le point le plus proche de la matière (bord d'un trou : une entrée).
    let meilleur = { s: Infinity, p: scale(d, f.rayon) };
    for (const dd of essais) {
      let r = f.rayonEnglobant * 1.05;
      for (let i = 0; i < 1500 && r > 0; i++) {
        const p = scale(dd, r);
        const s = f.sdf(p, t);
        if (s < 0.05) return p;
        if (s < meilleur.s) meilleur = { s, p };
        r -= Math.max(s * 0.6, 0.05);
      }
    }
    return meilleur.p;
  }

  private fabriquer(d: BodyDef, spots: Vec3[], lieux: ReadonlyMap<string, Vec3>): Forme {
    const R = d.rayon;
    const ev = this.ev;
    switch (d.id) {
      case 'veilleuse':
        return new FormeEtoile(d.id, R, this.rails);
      case 'fuseau':
      case 'devidoir':
      case 'rouet':
      case 'quenouille': {
        const outil = batirOutil(d.id, d.rotation_s, lieux);
        const v = new Volume(d.id, R, outil.englobant, (p, t) => outil.sdf(p, t), d.palette);
        v.outil = outil;
        v.ancres = outil.ancres;
        v.exclureVegetation = (p) => outil.occupe(p);
        v.graviteLocale = (p, _t, mu) => outil.options.gravite(p, mu);
        return v;
      }
      case 'maille': {
        const m = new Maille(this.rails);
        const v = new Volume(d.id, R, R * 1.05, (p, t) => m.sdf(p, t), d.palette, 72);
        // On ne maille que la coque et le noyau : le sas est fait de pièces mobiles.
        v.sec = new Volume(d.id, R, R * 1.05, (p) => m.coque(p), d.palette, 72);
        v.structures = m.structures;
        v.ancres = m.ancres;
        v.maille = m;
        // Dedans, aucun soleil : la coque luit juste assez pour qu'on y marche.
        v.emission = [0.12, 0.16, 0.2];
        return v;
      }
      case 'navette': {
        const fuseau = new Fuseau();
        const v = new Volume(d.id, R, R, (p, t) => { const a = this.rails.amarres; return Math.min(fuseau.sdf(p, a?.ouverture(t) ?? 0), a?.voisin(p, t, this.rails, this) ?? Infinity); }, d.palette, 60); // prettier-ignore
        v.navette = fuseau;
        v.ouverture = (t) => this.rails.amarres?.ouverture(t) ?? 0;
        v.ancres = fuseau.ancres;
        v.emission = [0.06, 0.06, 0.05];
        return v;
      }
      case 'bulle':
        return new Volume(
          d.id,
          R,
          R * 1.1,
          (p) => {
            const ballon = coque(sdSphere({ x: p.x, y: p.y - R * 0.15, z: p.z }, R * 0.8), 4);
            const nacelle = sdBoite(
              { x: p.x, y: p.y + R * 0.85, z: p.z },
              { x: 14, y: 6, z: 10 },
              1.5,
            );
            const cordes = Math.min(
              sdCapsule(p, { x: 10, y: -R * 0.8, z: 0 }, { x: R * 0.4, y: -R * 0.3, z: 0 }, 1.2),
              sdCapsule(p, { x: -10, y: -R * 0.8, z: 0 }, { x: -R * 0.4, y: -R * 0.3, z: 0 }, 1.2),
            );
            return union(union(ballon, nacelle), cordes);
          },
          d.palette,
          60,
        );
      case 'fanal':
        return new FormeFanal(R, d.palette, lieux);
      case 'balise': {
        const v = new Volume(d.id, R, R * 1.05, champBalise(R), d.palette, 72);
        v.emission = [0.3, 0.32, 0.38];
        v.ancres = ancresBalise(R);
        v.emetteur = new Emetteur(R, Number(d.mecanique.alignement_s));
        habillerBalise(v, R);
        return v;
      }
      case 'ombrelle': {
        const v = new Volume(
          d.id,
          R,
          R * 1.35,
          (p) => {
            const toile = coque(sdSphere({ x: p.x, y: p.y + R * 1.2, z: p.z }, R * 1.6), 4);
            const coupe = sdBoite(
              { x: p.x, y: p.y + R * 1.2, z: p.z },
              { x: R * 2, y: R * 1.25, z: R * 2 },
            );
            const mat = sdCapsule(p, { x: 0, y: -R * 0.9, z: 0 }, { x: 0, y: R * 0.35, z: 0 }, 5);
            const nacelle = sdBoite(
              { x: p.x, y: p.y + R * 0.9, z: p.z },
              { x: 18, y: 8, z: 18 },
              2,
            );
            return union(union(soustraction(toile, coupe), mat), nacelle);
          },
          d.palette,
          60,
        );
        v.emission = [0.03, 0.03, 0.05];
        return v;
      }
      case 'carene': {
        const e = new Epave(tourCarene(d.mecanique));
        return habillerCarene(new Volume(d.id, R, R * 0.75, (p) => e.sdf(p), d.palette), e);
      }
      case 'graine': {
        const v = new Volume(d.id, R, R * 1.05, () => 0, ['#efe6cf', '#cbb894']);
        v.emission = [0.06, 0.045, 0.09];
        habillerGraine(v, this.rails, ev);
        return v;
      }
      default: {
        const st = STYLES[d.id] ?? { amp: 0.08, freq: 2.5, octaves: 6, style: 'roche' as Style };
        const lisses = d.id === 'cendre' ? [...spots, dirPuits()] : spots;
        const e = new Ecorce(d.id, R, st, d.palette, lisses);
        if (d.id === 'osier') {
          // Combe de Claie : cuvette, terrasses, lit de la rivière ; prefabs et leurs collisions.
          const plan = planClaie();
          const brut = (dir: Vec3): number => e.hauteurAvantModelage(dir);
          const v = new Village(dirLatLon(plan.centre.lat, plan.centre.lon), R, brut, plan);
          e.modeleur = (dir, h) => v.combe.hauteur(dir, h);
          e.facteur = VILLAGE.facteurSdfOsier;
          e.exclureVegetation = (p) => v.sansVegetation(p);
          const anneaux = new AnneauxEau(v);
          e.anneauxEau = anneaux;
          e.structures = anneaux.pierres;
          const bati = (p: Vec3): number => Math.min(v.composite.sdf(p), anneaux.pierres.sdf(p));
          e.ajouter(bati, Math.max(e.rayonEnglobant, v.composite.rayonMax));
          this.village = v;
          // Montagne, canyon et grottes (S5) : posés sur le relief déjà modelé.
          const c = new Creusements(
            R,
            (dir) => e.hauteurSansCreusements(dir, 0),
            (ctx) => planOsier(ctx, plan, lieux),
          );
          e.creusements = c;
          const itineraires = couloirs('osier');
          e.exclureVegetation = (p) => v.sansVegetation(p) || c.sansVegetation(p) || itineraires(p);
          e.ajouter(bati, R + c.altitudeMax);
          batirOsier(e, v, lieux);
        }
        if (d.id === 'lisiere') {
          const cite = lieux.get('li2');
          const nus = spots.filter((s) => !cite || dot(normalize(s), normalize(cite)) < 0.99999);
          e.geler(new SolLisiere(this.rails, R, nus));
          e.cite = batirCite(e, e.givre!, lieux);
          e.creusements = new Creusements(
            R,
            (dir) => e.hauteurSeche(dir),
            (ctx) => {
              const plan = planLisiere(ctx, lieux);
              nus.push(...passagesANu(ctx, plan));
              e.cite!.creuser(ctx, plan, cite!);
              return plan;
            },
          );
          const c = e.creusements;
          const o = ouvragesLisiere(R, (dir) => e.hauteurSeche(dir), lieux, e.cite.libre);
          e.structures = o;
          const { observatoire } = e.cite;
          e.ajouter((p, t) => Math.min(o.sdf(p), observatoire.sdf(p, t)), R + o.altitudeMax + 1);
          const demeures = e.exclureVegetation;
          e.exclureVegetation = (p) => o.sdf(p) < 1.5 || c.sansVegetation(p) || !!demeures?.(p);
        }
        if (d.id === 'cendre') {
          const sol = e.eplucher(this.rails);
          for (const s of spots) sol.proteger(s, CENDRE.nu_m);
          const c = new Creusements(
            R,
            (dir) => e.hauteurSeche(dir),
            (ctx) => planCendre(ctx, lieux, sol),
          );
          e.creusements = c;
          const o = ouvragesCendre(R, (dir) => c.hauteur(dir, e.hauteurSeche(dir)), lieux, c.etapes, sol.puits!); // prettier-ignore
          e.structures = o.structures;
          e.ouvragesCendre = o;
          const sdf = (p: Vec3): number =>
            Math.min(o.structures.sdf(p), ...o.sculptures.map((x) => x.distance(p)));
          e.ajouter(sdf, e.rayonEnglobant);
          e.exclureVegetation = (p) => sdf(p) < 1.5 || c.sansVegetation(p);
        }
        if (d.id === 'escarbille') {
          const { periode_s, duree_s } = d.mecanique;
          const o = ouvragesEscarbille(
            R,
            (dir) => e.hauteurSansCreusements(dir, 0),
            lieux,
            typeof periode_s === 'number' ? periode_s : 180,
            typeof duree_s === 'number' ? duree_s : 8,
          );
          e.structures = o.structures;
          e.jets = o.jets;
          e.ancres = o.ancres;
          e.ajouter((p) => o.structures.sdf(p), R + o.structures.altitudeMax + 1);
          const c = new Creusements(
            R,
            (dir) => e.hauteurSansCreusements(dir, 0),
            (ctx) => planEscarbille(ctx, lieux),
          );
          e.creusements = c;
          e.exclureVegetation = (p) => o.structures.sdf(p) < 1.5 || c.sansVegetation(p);
        }
        if (d.id === 'reflux') batirReflux(e, d.mecanique, lieux, this.rails);
        if (d.id === 'ourlet') batirOurlet(e, lieux, this.rails);
        if (d.id === 'remous') batirRemous(e, d.mecanique, lieux, d.mu / R);
        if (d.id === 'frimas') habillerFrimas(e, lieux, Number(d.mecanique.iles_coulent_s));
        if (d.id === 'gresil') {
          const f = new Fresques(R, (dir) => e.hauteur(dir, 0), lieux.get('gs2')!, this.rails);
          e.fresques = f;
          e.ajouter((p) => f.sdf(p), R + f.altitudeMax);
        }
        if (d.id === 'soufflet') {
          const { periode_s } = d.mecanique;
          habillerSoufflet(e, lieux, this.rails, typeof periode_s === 'number' ? periode_s : 240);
        }
        if (d.id === 'diapason' || d.id === 'harmonique') e.facteur = FACETTES.facteur;
        if (d.id === 'harmonique') batirHarmonique(e, d.mu, lieux, ev);
        if (d.id === 'diapason') {
          const { periode_s, fenetre_s } = d.mecanique;
          const c = new Croute(
            R,
            new Chant(
              typeof periode_s === 'number' ? periode_s : 90,
              typeof fenetre_s === 'number' ? fenetre_s : 12,
            ),
            (dir) => e.hauteurSansCreusements(dir, 0),
          );
          const [di6, di7] = [normalize(lieux.get('di6')!), lieux.get('di7')!];
          const pont = DIAPASON.figures[DIAPASON.ouvrages.pontFigure];
          const g = new Gouffre(R, di6, di7, e.hauteurAvantModelage(di6), pont);
          e.gouffre = g;
          c.renflement = (dir) => g.renflement(dir);
          const [di8, di12] = ['di8', 'di12'].map((id) => normalize(lieux.get(id)!)) as [Vec3, Vec3]; // prettier-ignore
          const cavite = new Cavite(c, di8, di12, (dir) => e.hauteurAvantModelage(dir));
          e.modeleur = (dir, h) => cavite.modelerDehors(dir, g.modeler(dir, h));
          c.racines = racinesDeLumiere(c);
          e.ancres = cavite.ancres(ancresCavite(c));
          const o = new OuvragesDiapason(
            R,
            (dir) => e.hauteurSansCreusements(dir, 0),
            c.chant,
            lieux,
            g,
          );
          e.ancres.set('di6', o.quai);
          const dedans = new Structures(cavite.ouvrages(), R);
          e.structures = new Structures([...c.racines.ouvrages, ...o.fixes.ouvrages, ...dedans.ouvrages], R); // prettier-ignore
          e.chantants = o;
          e.ajouter(
            (p, t) => Math.min(c.racines!.sdf(p), o.sdf(p, t), cavite.sdf(p, dedans)),
            Math.max(e.rayonEnglobant, R + o.fixes.altitudeMax + 1),
          );
          e.exclureVegetation = (p) => o.occupe(p) || cavite.nu(normalize(p));
          e.trous = cavite;
          e.evider(c);
        }
        if (d.id === 'derive') {
          const o = new OuvragesDerive(lieux);
          e.derive = o;
          e.lumiereFixe = o.lumiere;
          e.ancres = o.ancres;
          e.modeleur = (dir, h) => o.modeler(dir, h);
          e.ajouter((p, t) => o.sdf(p, t), Math.max(e.rayonEnglobant, o.portee + 1));
          e.exclureVegetation = (p) => o.occupe(p);
        }
        if (d.id === 'bobine') habillerBobine(e, lieux, this.rails);
        if (d.id === 'pelote') habillerPelote(e, lieux, this.rails);
        return e;
      }
    }
  }
}
