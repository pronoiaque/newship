/**
 * Lieux d'Ourlet (EVO-11) : les trois puits que les lests ouvrent, la galerie de ou2 à ou3, la nef aux
 * douze métiers et la tapisserie des Dunes. Rien n'est remaillé : un puits est creusé d'avance, sous un
 * bouchon d'étoffe qui tient jusqu'à l'heure de la chute.
 */
import { OURLET } from '../../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { type Cavite, Creusements, type P3, ZoneCavite } from '../forme/creusements';
import type { Ecorce } from '../forme/formes';
import type { Rails } from '../rails';
import { RepereCombe } from '../village/repere';
import { AnneauOurlet, type IdPuits, type PanLache } from './anneauOurlet';
import { SolOurlet } from './ourlet';
import { type DemeuresOurlet, poserDemeuresOurlet } from './ourletDemeures';
import { Chantier, type Ouvrage, Structures } from './structures';

const W = OURLET.puits;
const G = OURLET.galerie;
const NEF = OURLET.nef;
const DEG = Math.PI / 180;
const TOUR = 2 * Math.PI;

/**
 * Un puits : paroi plissée comme un rideau, et une rampe d'un tour taillée dedans, à l'écart du lest qui
 * tombe. Les rayons sont de vrais mètres : sous le sol, les verticales se resserrent.
 */
export class PuitsOurlet extends ZoneCavite {
  /** Longueur de la rampe et sa pente. */
  readonly long = W.rampe_m * W.rampeTour_deg * DEG;
  readonly pente = W.profond_m / this.long;
  /** Altitude du fond. */
  readonly fond: number;
  override cellule = 0.9;

  constructor(
    readonly lacher: PanLache,
    private readonly rayon: number,
    /** Altitude de la bouche. */
    readonly bouche: number,
    /** Azimut (rad, repère de la zone) où commence la rampe. */
    readonly depart: number,
  ) {
    const fond = bouche - W.profond_m;
    const r = ((W.rampe_m + W.rampeLarge_m + 1) * rayon) / (rayon + fond);
    super(
      {
        type: 'cavite',
        nom: `puits-${lacher.id}`,
        centre: lacher.dir,
        vides: [{ forme: 'puits', x: 0, z: 0, bas: fond, haut: bouche + 0.9, r }],
        piliers: [],
      },
      rayon,
    );
    this.fond = fond;
  }

  override vide(x: number, y: number, z: number): number {
    const k = (this.rayon + y) / this.rayon;
    const rho = Math.hypot(x, z) * k;
    const a = Math.atan2(z, x);
    const creux = Math.min(1, Math.max(0, (this.bouche - y) / 6));
    const plis = creux * (0.5 * Math.cos(26 * a + 1.6 * Math.sin(y * 0.21)) + 0.3 * Math.sin(y * 1.3 + 2 * Math.sin(2 * a))); // prettier-ignore
    const fut = Math.max(rho - W.rayon_m + plis, this.fond - y);
    // La rampe : longueur parcourue `l`, sol `s`, plafond qui s'ouvre au ciel près de la bouche.
    let phi = (a - this.depart) % TOUR;
    if (phi < 0) phi += TOUR;
    if (phi > 350 * DEG) phi -= TOUR;
    const l = phi * W.rampe_m;
    const s = this.sol(l);
    const raide = 2.5;
    const ciel = Math.max(0, (W.rampeHaute_m + 2.8) / this.pente - l) * raide;
    const rampe = Math.max(
      Math.abs(rho - W.rampe_m) - W.rampeLarge_m,
      (s - y) / Math.hypot(1, this.pente),
      (y - s - W.rampeHaute_m - ciel) / Math.hypot(1, raide + this.pente),
      // Au pied, un palier mène jusqu'à la bouche de la galerie.
      l - this.long - 11,
      -l - 5,
    );
    // Le vide s'arrête net au-dessus de la bouche : l'œil d'un marcheur, sur le bouchon, est dehors.
    return Math.max(Math.min(fut, rampe), 4 * (y - this.haut)) * 0.78;
  }

  /** Altitude du sol de la rampe à `l` mètres de son départ. */
  sol(l: number): number {
    return Math.max(this.fond, this.bouche - l * this.pente);
  }

  /** Point à l'azimut `a` (rad), à `rho` mètres de l'axe, à l'altitude `y`. */
  point(a: number, rho: number, y: number): Vec3 {
    const s = (rho * this.rayon) / (this.rayon + y);
    return scale(this.repere.dir(s * Math.cos(a), s * Math.sin(a)), this.rayon + y);
  }

  /** Point de la rampe, `ecart` mètres vers la paroi. */
  surRampe(l: number, ecart = 0, h = 0): Vec3 {
    return this.point(this.depart + l / W.rampe_m, W.rampe_m + ecart, this.sol(l) + h);
  }

  /** Le bouchon d'étoffe, plein jusqu'à l'impact. */
  bouchon(p: Vec3): number {
    const r = length(p);
    const c = dot(p, this.lacher.dir) / r;
    if (c < 0.9) return Infinity;
    const y = r - this.rayon;
    const rho = Math.acos(Math.min(1, c)) * r;
    return Math.max(rho - W.bouchon_m, y - this.bouche, this.fond - 1 - y);
  }
}

export class OuvragesOurlet {
  constructor(
    readonly sol: SolOurlet,
    readonly puits: readonly PuitsOurlet[],
    readonly structures: Structures,
    /** Points au sol, de la bouche de ou2 à la nef (pour les essais et les secours). */
    readonly etapes: { rampe: Vec3[]; galerie: Vec3[] },
    readonly demeures: DemeuresOurlet,
  ) {}

  /** Centre du lest de ce puits. */
  lest(p: PuitsOurlet, t: number): Vec3 {
    const R = this.sol.rayon;
    return this.sol.anneau.lest(p.lacher, t, R + p.bouche, R + p.fond);
  }

  /** Ce qui change à l'heure des chutes : bouchons encore pleins, lests qui tombent puis gisent. */
  mobiles(p: Vec3, t: number): number {
    let s = Infinity;
    for (const q of this.puits) {
      if (t < q.lacher.tImpact) s = Math.min(s, q.bouchon(p));
      if (t > q.lacher.tLacher) s = Math.min(s, length(sub(p, this.lest(q, t))) - OURLET.lest.rayon_m); // prettier-ignore
    }
    return s;
  }
}

/** Donne à l'écorce nue d'Ourlet son étoffe, ses puits et ses lieux. */
export function batirOurlet(e: Ecorce, lieux: ReadonlyMap<string, Vec3>, rails: Rails): void {
  const R = e.rayon;
  const sol = new SolOurlet(new AnneauOurlet(rails, R), R);
  e.etoffe = sol;
  e.modeleur = (d, h) => sol.modeler(d, h);
  e.facteur = OURLET.plis.facteur;
  for (const [id, d] of lieux) if (id.startsWith('ou')) sol.proteger(d, 12);
  const nu = (d: Vec3): number => e.hauteurSansCreusements(d, 0);

  const [ou2, ou3] = [normalize(lieux.get('ou2')!), normalize(lieux.get('ou3')!)];
  const vers = new RepereCombe(ou2, R).local(ou3);
  const cap = Math.atan2(vers.z, vers.x);
  const puits = sol.bouches.map(
    // La galerie s'ouvre au fond, dans le quartier que la rampe laisse libre.
    (b) => new PuitsOurlet(b.lacher, R, b.altitude, (b.lacher.id === 'ou2' ? cap : 0) - 340 * DEG),
  );
  const de = (id: IdPuits): PuitsOurlet => puits.find((p) => p.lacher.id === id)!;
  const route = tracer(ou2, ou3, R, de('ou2').fond, nu(ou3) - W.profond_m);
  const c = new Creusements(R, nu, (ctx) => {
    const elements = route.cavites;
    for (const x of elements) ctx.poser(x);
    const sites = puits.map((p) => ({ lieu: p.lacher.id as string, p: p.point(p.depart + 336 * DEG, 19.5, p.fond) })); // prettier-ignore
    sites.push({ lieu: 'ou3', p: route.point(route.long - 8, 0, 0) });
    return { elements, sites, etapes: {} };
  });
  // Les puits d'abord : ils doivent être prêts à l'heure de la chute.
  c.cavites.unshift(...puits);
  for (const z of c.cavites) if (z.nom === 'nef') z.cellule = 0.9;
  e.creusements = c;

  const o = new Structures(
    [
      ...puits.map((p) => cordage(p)),
      ...lanternes(route, R),
      ...metiers(route, R),
      tapisserie(normalize(lieux.get('ou1')!), R, nu),
    ],
    R,
  );
  e.structures = o;
  const p2 = de('ou2');
  const demeures = poserDemeuresOurlet(e, puits, c);
  const ouvrages = new OuvragesOurlet(sol, puits, o, {
    rampe: Array.from({ length: 48 }, (_, i) => p2.surRampe(((p2.long + 2) * i) / 47)),
    galerie: Array.from({ length: 60 }, (_, i) => route.point(22 + ((route.long - 32) * i) / 59, 0, 0)), // prettier-ignore
  }, demeures); // prettier-ignore
  e.ouvragesOurlet = ouvrages;
  e.ajouter((p, t) => Math.min(o.sdf(p), ouvrages.mobiles(p, t)), R + o.altitudeMax + 1);
  (e as { rayonEnglobant: number }).rayonEnglobant += OURLET.onde.hauteur_m;
  e.exclureVegetation = (p) =>
    o.sdf(p) < 1.5 || c.sansVegetation(p) || puits.some((q) => q.bouchon(p) < 2);

  // Le même sol, sans l'onde ni les bouchons : c'est lui qu'on maille, et où l'on pose le décor.
  e.sec = Object.create(e) as Ecorce;
  e.houle = (d, t) => sol.onde(d, t);
  for (const cle of ['houle', 'extraSdf']) Object.defineProperty(e.sec, cle, { value: undefined });
}

/** La galerie et la nef : un tracé de ou2 à ou3, sous terre, découpé en cavités voisines. */
interface Route {
  /** Longueur, comptée au niveau du sol, de l'axe du puits au milieu de la nef. */
  long: number;
  cavites: Cavite[];
  /** Point à `w` mètres de ou2, `cote` à droite, `h` au-dessus du sol de la galerie. */
  point(w: number, cote: number, h: number): Vec3;
}

function tracer(a: Vec3, b: Vec3, R: number, ya: number, yb: number): Route {
  const long = Math.acos(dot(a, b)) * R;
  const u = normalize(sub(b, scale(a, dot(a, b))));
  const droite = { x: a.y * u.z - a.z * u.y, y: a.z * u.x - a.x * u.z, z: a.x * u.y - a.y * u.x };
  const debut = long - NEF.demi_m;
  const doux = (x: number): number => {
    const c = Math.min(1, Math.max(0, x));
    return c * c * (3 - 2 * c);
  };
  const ecart = (w: number): number =>
    G.meandre_m * Math.sin((w / debut) * 5 * Math.PI) * doux((w - 30) / 50) * doux((debut - 12 - w) / 50); // prettier-ignore
  const y = (w: number): number =>
    ya + (yb - ya) * doux((w - 30) / (debut - 60)) + 1.6 * Math.sin(w / 31) * doux((w - 30) / 40) * doux((debut - 20 - w) / 40); // prettier-ignore
  const dir = (w: number, cote: number): Vec3 => {
    const k = (cote + ecart(w)) / R;
    const d = add(scale(a, Math.cos(w / R)), scale(u, Math.sin(w / R)));
    return add(scale(d, Math.cos(k)), scale(droite, Math.sin(k)));
  };
  const point = (w: number, cote: number, h: number): Vec3 => scale(dir(w, cote), R + y(w) + h);
  const cavites: Cavite[] = [];
  const poser = (nom: string, ws: readonly number[], ra: (w: number) => number): void => {
    const centre = dir((ws[0]! + ws.at(-1)!) / 2, 0);
    const rep = new RepereCombe(centre, R);
    const p3 = (w: number): P3 => {
      const l = rep.local(dir(w, 0));
      return [l.x, y(w), l.z];
    };
    const vides: Cavite['vides'] = [];
    for (let i = 0; i + 1 < ws.length; i++)
      vides.push({ forme: 'tube', a: p3(ws[i]!), b: p3(ws[i + 1]!), ra: ra(ws[i]!), rb: ra(ws[i + 1]!) }); // prettier-ignore
    cavites.push({ type: 'cavite', nom, centre, vides, piliers: [] });
  };
  const [n, m] = [7, 6];
  const [w0, w1] = [17, debut + 6];
  for (let i = 0; i < n; i++)
    poser(
      `galerie-${i + 1}`,
      Array.from({ length: m + 1 }, (_, j) => w0 + ((w1 - w0) * (i * m + j)) / (n * m)),
      (w) => G.rayon_m + 0.9 * Math.sin(w / 17),
    );
  // Les bouts d'un tube sont ronds : la nef garde ses 90 m de bout en bout.
  const bout = NEF.demi_m - NEF.rayon_m;
  poser('nef', [long - bout, long, long + bout], () => NEF.rayon_m);
  return { long, cavites, point };
}

/** La main courante de la rampe, et les fils arrachés qui pendent dans le vide. */
function cordage(p: PuitsOurlet): Ouvrage {
  const c = new Chantier(`cordage-${p.lacher.id}`, p.lacher.dir, 1, () => 0);
  const n = 30;
  const bord = -W.rampeLarge_m + 0.25;
  const tete = (i: number): Vec3 => p.surRampe((p.long * i) / n, bord, 1);
  for (let i = 1; i <= n; i++) {
    c.fil(p.surRampe((p.long * i) / n, bord, -0.4), tete(i), 0.09, 'mat');
    if (i > 1) c.fil(tete(i - 1), tete(i), 0.05);
  }
  for (let i = 0; i < 16; i++) {
    const a = p.depart + ((i * 21.7 + 6) % 330) * DEG;
    const bas = 14 + ((i * 17) % 30);
    const r = W.rayon_m - 1.3;
    const [q0, q1] = [p.point(a, r + 1.6, p.bouche - 7.5), p.point(a + 0.02, r, p.bouche - 9 - bas)]; // prettier-ignore
    c.fil(q0, q1, 0.07, 'fil', 0.035);
  }
  return c.finir();
}

/** Des lanternes pendues à la voûte : de l'une, on voit la suivante. */
function lanternes(r: Route, R: number): Ouvrage[] {
  const out: Ouvrage[] = [];
  const bouts = r.long - NEF.demi_m;
  const n = 15;
  for (let g = 0; g < 3; g++) {
    const c = new Chantier(`lanternes-${g + 1}`, r.point(bouts / 2, 0, 0), R, () => 0);
    for (let i = g * 5; i < (g + 1) * 5; i++) {
      const w = 36 + ((bouts - 40) * i) / (n - 1);
      const cote = i % 2 ? 1.6 : -1.6;
      c.fil(r.point(w, cote, 8.4), r.point(w, cote, 5.2), 0.035);
      c.fil(r.point(w, cote, 5.2), r.point(w, cote, 4.75), 0.24, 'lueur', 0.16);
    }
    out.push(c.finir());
  }
  return out;
}

/** Douze métiers de quinze mètres, six de chaque côté ; chacun a tissé plus que le précédent. */
function metiers(r: Route, R: number): Ouvrage[] {
  const out: Ouvrage[] = [];
  const H = NEF.metierHaut_m;
  for (let g = 0; g < 4; g++) {
    const c = new Chantier(`metiers-${g + 1}`, r.point(r.long, 0, 0), R, () => 0);
    for (let k = 0; k < NEF.metiers / 4; k++) {
      const rang = g * (NEF.metiers / 4) + k;
      const cote = rang % 2 ? 9.6 : -9.6;
      const w = r.long + (Math.floor(rang / 2) - 2.5) * 12.5;
      const q = (x: number, h: number): Vec3 => r.point(w + x, cote, h);
      const L = 4.6;
      for (const x of [-L, L]) {
        c.fil(q(x, -0.4), q(x, H), 0.3, 'mat', 0.22);
        c.fil(r.point(w + x, cote * 0.8, -0.2), q(x, 5), 0.16, 'mat');
      }
      for (const h of [1.1, H - 0.6]) c.fil(q(-L - 0.7, h), q(L + 0.7, h), 0.34, 'mat');
      // La toile monte de métier en métier ; au-dessus, la chaîne attend, nue.
      const fait = 1.6 + ((H - 3.4) * (rang + 1)) / NEF.metiers;
      for (let i = 0; i <= 12; i++) {
        const x = -L + 0.5 + ((2 * L - 1) * i) / 12;
        c.fil(q(x, 1.1), q(x, H - 0.6), 0.045);
      }
      for (let h = 1.6; h < fait; h += 0.44)
        c.fil(q(-L + 0.4, h), q(L - 0.4, h), 0.225, Math.round(h / 0.44) % 5 ? 'fil' : 'craie');
      c.fil(q(-L - 0.3, fait + 0.5), q(L + 0.3, fait + 0.5), 0.12, 'mat');
      c.fil(q(0, H - 1.6), q(0, H - 1.2), 0.3, 'lueur');
    }
    out.push(c.finir());
  }
  // Le cocon, au bout de la nef : douze cercles de fil autour d'une lueur.
  const c = new Chantier('cocon', r.point(r.long + 30, 0, 4), R, () => 0);
  const milieu = r.point(r.long + 30, 0, 4.2);
  const n = normalize(milieu);
  for (let i = -5; i <= 5; i++) {
    const h = i * 0.62;
    c.cercle(add(milieu, scale(n, h)), n, 2.3 * Math.sqrt(1 - (h / 3.6) ** 2), 0.12, 14, 'fil');
  }
  c.fil(add(milieu, scale(n, 3.4)), r.point(r.long + 30, 0, 21), 0.1);
  c.fil(add(milieu, scale(n, -0.8)), add(milieu, scale(n, 0.8)), 0.6, 'lueur');
  out.push(c.finir());
  return out;
}

/** La tapisserie des Dunes : vingt-deux fils pour vingt-deux minutes, et trois plombs à leur heure. */
function tapisserie(dir: Vec3, R: number, sol: (d: Vec3) => number): Ouvrage {
  const c = new Chantier('tapisserie', dir, R, sol);
  const [z, L, pas] = [7, 7.2, 0.6];
  // Vue du lieu, l'heure court de gauche à droite.
  const x = (minute: number): number => (11 - minute) * pas;
  for (const s of [-L, L]) c.fil(c.pt(s, z, -0.5), c.pt(s, z, 5.6), 0.2, 'mat', 0.15);
  const [bas, haut] = [0.8, 5.2];
  for (const h of [bas, haut]) c.fil(c.pt(-L - 0.4, z, h), c.pt(L + 0.4, z, h), 0.17, 'mat');
  for (let m = 0; m <= 22; m++) c.fil(c.pt(x(m), z, bas), c.pt(x(m), z, haut), m % 5 ? 0.03 : 0.06);
  // En haut, l'anneau ; en bas, le sol, qui se creuse sous chaque plomb.
  const heures = [6.5, 12, 17.5];
  const creux = (m: number): number => 1.9 - (heures.some((h) => Math.abs(h - m) < 0.6) ? 0.75 : 0);
  for (let m = 0; m < 22; m += 0.5) {
    c.fil(c.pt(x(m), z, creux(m)), c.pt(x(m + 0.5), z, creux(m + 0.5)), 0.075, 'pierre');
    if (!heures.some((h) => Math.abs(m + 0.25 - h) < 0.9))
      c.fil(c.pt(x(m), z, 4.5), c.pt(x(m + 0.5), z, 4.5), 0.13, 'craie');
  }
  heures.forEach((h, i) => {
    c.fil(c.pt(x(h), z, 4.4), c.pt(x(h), z, 1.9), 0.035);
    // Un, deux, trois nœuds : l'ordre des chutes.
    for (let k = 0; k <= i; k++) c.fil(c.pt(x(h), z, 3.9 - k * 0.42), c.pt(x(h), z, 3.8 - k * 0.42), 0.12, 'craie'); // prettier-ignore
    c.fil(c.pt(x(h), z, 1.75), c.pt(x(h), z, 1.55), 0.2, 'lueur');
  });
  return c.finir();
}
