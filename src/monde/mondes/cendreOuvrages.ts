/**
 * Lieux de Cendre (EVO-15) : la Tranchée d'ombre et le Puits de lumière, creusés ; le Thermomètre
 * stellaire, en fil ; la Mésange et la Dernière stèle, taillées dans un champ de distance qui sert au
 * dessin comme au contact.
 */
import { CENDRE } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { Bruit, hachage } from '../forme/bruit';
import type { Cavite, ContexteCreusements, P3, PlanCreusements } from '../forme/creusements';
import type { Forme, RGB } from '../forme/formes';
import { dirLatLon } from '../forme/repereCorps';
import { sdBoite, sdCapsule, sdCylindre, sdEllipsoide, sdTore, smin } from '../forme/sdf';
import type { SolCendre } from './cendre';
import { type Ouvrage, type Segment, Structures } from './structures';

const T = CENDRE.tranchee;
const P = CENDRE.puits;

export const dirPuits = (): Vec3 => dirLatLon(P.lat, P.lon);

/** Demi-longueur totale de la Tranchée, d'un bout de rampe à l'autre (m) ; profondeur à ciel ouvert. */
const OUVERT_M = 7;

/** Creusements de Cendre. Ajoute au sol les zones que l'aube n'épluche pas. */
export function planCendre(
  c: ContexteCreusements,
  lieux: ReadonlyMap<string, Vec3>,
  sol: SolCendre,
): PlanCreusements {
  const plan: PlanCreusements = {
    elements: [],
    sites: [],
    etapes: {},
    strates: [
      [0.13, 0.115, 0.11],
      [0.34, 0.3, 0.28],
    ],
  };
  const ce6 = lieux.get('ce6');
  if (ce6) {
    const rep = c.repere(ce6);
    // Nord-sud, en S : la Veilleuse, qui court d'ouest en est, n'enfile jamais la voûte.
    const x = (z: number): number => 3.5 * Math.sin(z / 14);
    const solEn = (z: number): number => c.sol(rep.dir(x(z), z));
    const plage = Array.from({ length: 23 }, (_, i) => (i / 22) * 2 * T.voute_m - T.voute_m);
    const fond = Math.min(...plage.map(solEn)) - T.profond_m;
    const vides: Cavite['vides'] = [];
    const pas = T.voute_m / 3;
    for (let i = -3; i < 3; i++) {
      const [a, b] = [i * pas, (i + 1) * pas];
      vides.push({ forme: 'tube', a: [x(a), fond, a], b: [x(b), fond, b], ra: T.large_m, rb: T.large_m }); // prettier-ignore
    }
    vides.push({ forme: 'salle', c: [x(0), fond, 0], r: [4.6, 3.6, 5.5] });
    for (const s of [-1, 1]) {
      // La rampe : à ciel ouvert, puis sous le feuillet, jusqu'au fond.
      const z0 = s * T.voute_m;
      let z1 = z0;
      while (Math.abs(z1) < 90 && fond + Math.abs(z1 - z0) * T.pente < solEn(z1) - OUVERT_M) z1 += s; // prettier-ignore
      const y1 = fond + Math.abs(z1 - z0) * T.pente;
      let z2 = z1;
      while (Math.abs(z2) < 110 && y1 + Math.abs(z2 - z1) * T.pente < solEn(z2)) z2 += s * 0.5;
      const y2 = y1 + Math.abs(z2 - z1) * T.pente;
      vides.push({ forme: 'tube', a: [x(z0), fond, z0], b: [x(z1 + s * 2), y1 + 2 * T.pente, z1 + s * 2], ra: T.large_m, rb: 2.2 }); // prettier-ignore
      const pt = (u: number): P3 => {
        const z = z1 + (z2 - z1) * u;
        return [x(z), y1 + (y2 - y1) * u, z];
      };
      const nom = s < 0 ? 'sud' : 'nord';
      plan.elements.push(
        c.poser({
          type: 'tranchee',
          nom: `ombre-rampe-${nom}`,
          genre: 'rampe',
          centre: ce6,
          axe: [0, 0.25, 0.5, 0.75, 1].map(pt),
          demiLargeur: 1.9,
          pente: 2.6,
          relief: 0.5,
          remblai: 0,
        }),
      );
      plan.etapes[`ombre-${nom}`] = c.point(rep, x(z2), z2, y2);
      plan.etapes[`ombre-pied-${nom}`] = c.point(rep, x(z0), z0, fond);
      for (const u of [0, 0.5, 1]) sol.proteger(rep.dir(pt(u)[0], pt(u)[2]), 8);
    }
    plan.elements.push(
      c.poser({ type: 'cavite', nom: 'tranchee-d-ombre', centre: ce6, vides, piliers: [] }),
    );
    // Les lèvres presque jointes : un sillon de deux mètres et demi court au-dessus de la voûte.
    plan.elements.push(
      c.poser({
        type: 'tranchee',
        nom: 'ombre-levres',
        genre: 'canyon',
        centre: ce6,
        axe: plage.map((z) => [x(z), solEn(z) - 2.6, z] as const),
        demiLargeur: 0.6,
        pente: 1.15,
        relief: 0.6,
        remblai: 0,
      }),
    );
    for (const z of [-24, 0, 24]) sol.proteger(rep.dir(x(z), z), 9);
    plan.sites.push({ lieu: 'ce6', p: c.point(rep, x(0), 0, fond) });
  }

  // Puits de lumière, sur l'équateur : une fois par tour, la Veilleuse passe dans l'axe.
  const n = dirPuits();
  const rep = c.repere(n);
  const h0 = c.sol(n);
  const fond = h0 - P.profond_m;
  plan.elements.push(
    c.poser({
      type: 'cavite',
      nom: 'puits-de-lumiere',
      centre: n,
      vides: [
        { forme: 'salle', c: [0, fond, 0], r: [13, 17, 13] },
        { forme: 'puits', x: 0, z: 0, bas: fond + 14, haut: h0 + 8, r: P.rayon_m },
      ],
      piliers: [],
    }),
  );
  sol.puits = {
    axe: n,
    rayon: P.rayon_m,
    bas: c.R + fond,
    haut: c.R + h0 + 1,
  };
  sol.proteger(n, 12);
  // La galerie des Tisserands : à pied, à l'ombre, de la surface à la salle.
  // Elle ne monte qu'une fois hors de la salle : pas de marche au seuil.
  const [za, zb] = [13.5, 80];
  const x = (z: number): number => 4 * Math.sin((z - za) / 22);
  const yb = c.sol(rep.dir(x(zb), zb)) - OUVERT_M;
  const y = (z: number): number => fond + ((yb - fond) * (z - za)) / (zb - za);
  const vides: Cavite['vides'] = [
    { forme: 'tube', a: [0, fond, 8], b: [0, fond, za], ra: 2.2, rb: 2.2 },
  ];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [za + (i * (zb - za)) / 4, za + ((i + 1) * (zb - za)) / 4 + (i === 3 ? 2 : 0)];
    vides.push({ forme: 'tube', a: [x(a), y(a), a], b: [x(b), y(b), b], ra: 2.2, rb: 2.2 });
  }
  let zc = zb;
  while (zc < 120 && yb + (zc - zb) * T.pente < c.sol(rep.dir(x(zc), zc))) zc += 0.5;
  plan.elements.push(
    c.poser({
      type: 'tranchee',
      nom: 'galerie-rampe',
      genre: 'rampe',
      centre: n,
      axe: [0, 0.25, 0.5, 0.75, 1].map((u): P3 => {
        const z = zb + (zc - zb) * u;
        return [x(z), yb + (z - zb) * T.pente, z];
      }),
      demiLargeur: 1.9,
      pente: 2.6,
      relief: 0.5,
      remblai: 0,
    }),
  );
  plan.elements.push(
    c.poser({ type: 'cavite', nom: 'galerie-du-puits', centre: rep.dir(0, 44), vides: vides.map((v) => (v.forme === 'tube' ? { ...v, a: deplacer(rep, c.repere(rep.dir(0, 44)), v.a), b: deplacer(rep, c.repere(rep.dir(0, 44)), v.b) } : v)), piliers: [] }), // prettier-ignore
  );
  for (const z of [zb, (zb + zc) / 2, zc]) sol.proteger(rep.dir(x(z), z), 8);
  plan.etapes['galerie'] = c.point(rep, x(zc), zc);
  plan.etapes['galerie-bouche'] = c.point(rep, x(zb), zb, yb);
  for (let i = 1; i <= 3; i++) {
    const z = zb - (i * (zb - za)) / 4;
    plan.etapes[`galerie-${i}`] = c.point(rep, x(z), z, y(z));
  }
  plan.etapes['salle'] = c.point(rep, 0, 9, fond);
  plan.sites.push({ lieu: 'ce4', p: c.point(rep, -6, 0) });
  plan.sites.push({ lieu: 'ce5', p: c.point(rep, 8.2, 1, fond) });
  return plan;
}

/** Un point local d'un repère, dans un autre. */
function deplacer(
  de: ReturnType<ContexteCreusements['repere']>,
  vers: ReturnType<ContexteCreusements['repere']>,
  p: P3,
): P3 {
  const l = vers.local(de.dir(p[0], p[2]));
  return [l.x, p[1], l.z];
}

/** Solide taillé dans un champ : `ex` à droite, `ey` en haut, `ez` devant. */
export class Sculpture implements Forme {
  readonly type = 'volume' as const;
  readonly ex: Vec3;
  readonly ey: Vec3;
  readonly ez: Vec3;

  constructor(
    readonly id: string,
    readonly centre: Vec3,
    vers: Vec3,
    readonly rayonEnglobant: number,
    readonly cellules: number,
    private readonly champ: (p: Vec3) => number,
    private readonly teinte: (p: Vec3, n: Vec3) => RGB,
  ) {
    this.ey = normalize(centre);
    this.ez = normalize(sub(vers, scale(this.ey, dot(vers, this.ey))));
    this.ex = cross(this.ey, this.ez);
  }

  get rayon(): number {
    return this.rayonEnglobant;
  }

  versLocal(p: Vec3): Vec3 {
    const d = sub(p, this.centre);
    return { x: dot(d, this.ex), y: dot(d, this.ey), z: dot(d, this.ez) };
  }

  versCorps(p: Vec3): Vec3 {
    return add(
      this.centre,
      add(scale(this.ex, p.x), add(scale(this.ey, p.y), scale(this.ez, p.z))),
    );
  }

  /** Champ en coordonnées locales (celles du maillage). */
  sdf(p: Vec3): number {
    return this.champ(p);
  }

  couleur(p: Vec3, n: Vec3): RGB {
    return this.teinte(p, n);
  }

  /** Distance d'un point du corps ; loin, une borne sûre suffit. */
  distance(p: Vec3): number {
    const loin = length(sub(p, this.centre)) - this.rayonEnglobant;
    return loin > 2 ? loin : this.champ(this.versLocal(p));
  }
}

/** Coque de la Mésange : 15 m de long, couchée sur le flanc, le ventre plein de cendre. */
function mesange(centre: Vec3, vers: Vec3): Sculpture {
  const B = new Bruit(hachage('mesange'));
  const [cr, sr] = [Math.cos(0.42), Math.sin(0.42)];
  const [cp, sp] = [Math.cos(0.1), Math.sin(0.1)];
  /** Roulis, puis nez planté. */
  const pencher = (p: Vec3): Vec3 => {
    const y0 = p.y - 1.1;
    const y1 = cp * y0 + sp * p.z;
    const z1 = -sp * y0 + cp * p.z;
    return { x: cr * p.x + sr * y1, y: -sr * p.x + cr * y1, z: z1 };
  };
  const r = { x: 3, y: 2.8, z: 7.6 };
  const champ = (q: Vec3): number => {
    const p = pencher(q);
    const ext = sdEllipsoide(p, r);
    let s = Math.abs(ext + 0.2) - 0.2;
    // La porte arrachée, sur le flanc bas : on y entre debout.
    s = Math.max(s, -sdBoite({ x: p.x + 3, y: p.y + 0.4, z: p.z + 0.8 }, { x: 2, y: 1.9, z: 1.5 }, 0.4)); // prettier-ignore
    // La verrière, crevée.
    s = Math.max(s, -sdEllipsoide({ x: p.x, y: p.y - 1.5, z: p.z - 5.4 }, { x: 1.7, y: 1.5, z: 2.2 })); // prettier-ignore
    // Brûlures : des trous rongés dans le dos.
    s = Math.max(s, (B.n3(p.x * 0.5, p.y * 0.5 + 3, p.z * 0.5) - 0.34 + 0.09 * p.y) * 1.1);
    // Les côtes d'osier restent là où la peau a brûlé.
    for (const z of [-5, -3, -1, 1, 3]) {
      const k = Math.sqrt(1 - (z / r.z) ** 2);
      const t = sdTore({ x: p.x, y: p.z - z, z: p.y * (r.x / r.y) }, r.x * k - 0.2, 0.2);
      s = Math.min(s, t);
    }
    s = Math.min(s, sdCapsule(p, { x: 0, y: 2.6, z: -5.6 }, { x: 0, y: 2.6, z: 3.4 }, 0.22));
    // La tuyère, et les deux mâts de la voile, brisés.
    const cone = sdCylindre({ x: p.x, y: p.z + 7.7, z: p.y }, 1.15 - 0.22 * (p.z + 7.7), 0.8);
    s = Math.min(s, Math.max(cone, -sdCylindre({ x: p.x, y: p.z + 8.2, z: p.y }, 0.8, 0.9)));
    s = Math.min(s, sdCapsule(p, { x: 2.7, y: 0.6, z: -2 }, { x: 6.2, y: 3.4, z: -3.4 }, 0.2));
    s = Math.min(s, sdCapsule(p, { x: 6.2, y: 3.4, z: -3.4 }, { x: 7.6, y: 1.2, z: -4.6 }, 0.17));
    // La banquette du bord, contre la cloison arrière.
    return smin(s, sdBoite({ x: p.x - 0.6, y: p.y + 1, z: p.z + 4.6 }, { x: 1.5, y: 0.22, z: 0.5 }, 0.1), 0.15) * 0.8; // prettier-ignore
  };
  return new Sculpture('mesange', centre, vers, 9.6, 76, champ, (q, n) => {
    const p = pencher(q);
    const ext = sdEllipsoide(p, r);
    const suie = 0.5 + 0.5 * B.n3(p.x * 0.7, p.y * 0.7, p.z * 0.7 + 8);
    // Dehors, un reste de peinture bleue sous la suie ; dedans, le bois brûlé reste lisible à la lampe.
    if (ext < -0.15) return [0.46 + 0.14 * suie, 0.36 + 0.1 * suie, 0.28 + 0.08 * suie];
    const bleu = Math.max(0, 1 - suie * 1.5) * (p.y < 0.6 ? 1 : 0.3);
    // Le dos a blanchi au soleil.
    const cuit = 0.3 * Math.max(0, n.y) * suie;
    return [0.3 + 0.12 * bleu + cuit, 0.26 + 0.26 * bleu + cuit, 0.25 + 0.36 * bleu + 0.9 * cuit];
  });
}

/** La Dernière stèle : quatre mètres d'ardoise dressés face à l'aube ; son dos fait de l'ombre. */
function stele(centre: Vec3, vers: Vec3): Sculpture {
  const champ = (q: Vec3): number => {
    // Elle penche un peu en arrière.
    const p = { x: q.x, y: q.y, z: q.z + 0.05 * q.y };
    let s = sdBoite({ x: p.x, y: p.y - 1.7, z: p.z }, { x: 1.15, y: 2.3, z: 0.26 }, 0.06);
    // Le coin du haut, éclaté. La face reste lisse : les fines lignes gravées sont dessinées dessus.
    s = Math.max(s, (p.x * 0.8 + p.y * 0.6 - 2.75) * 1);
    const socle = sdBoite({ x: q.x, y: q.y + 0.2, z: q.z }, { x: 1.7, y: 0.45, z: 0.8 }, 0.08);
    return Math.min(s, socle) * 0.95;
  };
  return new Sculpture('derniere-stele', centre, vers, 4.4, 88, champ, (p, n) => {
    const cuit = Math.max(0, n.z) * Math.min(1, Math.max(0, p.y / 3));
    return [0.22 + 0.26 * cuit, 0.195 + 0.22 * cuit, 0.19 + 0.18 * cuit];
  });
}

/** Le Thermomètre : colonne tressée, un anneau tous les deux mètres, une marque plus haut que la braise. */
function thermometre(pied: Vec3, haut: Vec3, est: Vec3): Ouvrage {
  const segments: Segment[] = [];
  const nord = cross(haut, est);
  const q = (h: number, r: number, a: number): Vec3 =>
    add(add(pied, scale(haut, h)), add(scale(est, r * Math.cos(a)), scale(nord, r * Math.sin(a))));
  const H = P.thermometre_m;
  const fil = (a: Vec3, b: Vec3, r: number, matiere: Segment['matiere']): void => {
    segments.push({ a, b, ra: r, rb: r, matiere });
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * Math.PI;
    for (let k = 0; k < 10; k++)
      fil(q(k * 2 - 0.3, 0.75, a + k * 0.35), q(k * 2 + 1.7, 0.75, a + (k + 1) * 0.35), 0.07, 'fil'); // prettier-ignore
  }
  const anneau = (h: number, r: number, e: number, m: Segment['matiere']): void => {
    for (let i = 0; i < 10; i++)
      fil(q(h, r, (i / 10) * 2 * Math.PI), q(h, r, ((i + 1) / 10) * 2 * Math.PI), e, m);
  };
  for (let h = 2; h <= H; h += 2) anneau(h, 0.8, h % 10 === 0 ? 0.13 : 0.08, 'mat');
  // Là où la braise aurait dû s'arrêter aujourd'hui, d'après les Tisserands.
  anneau(CENDRE_MARQUE_M, 1.15, 0.1, 'lueur');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 2 * Math.PI;
    fil(q(CENDRE_MARQUE_M, 0.75, a), q(CENDRE_MARQUE_M, 1.15, a), 0.06, 'mat');
  }
  anneau(0.1, 1.3, 0.22, 'pierre');
  const centre = q(H / 2, 0, 0);
  return { nom: 'thermometre', centre, rayon: H / 2 + 2, segments };
}

/** Marque des Tisserands sur la colonne (m) : la braise l'a dépassée depuis longtemps. */
export const CENDRE_MARQUE_M = 6;

export interface EphemereCendre {
  pos: Vec3;
  dir: Vec3;
  haut: Vec3;
  axe: Vec3;
  genre: 'phrase' | 'rampe' | 'cairn';
  /** Nombre d'aubes après lequel l'objet est effacé. */
  aube: number;
}

export interface OuvragesCendre {
  structures: Structures;
  sculptures: Sculpture[];
  /** Pied et axe de la colonne du Thermomètre. */
  colonne: { pied: Vec3; haut: Vec3 };
  /** Lampe chaude posée à l'intérieur de la Mésange. */
  mesangeLampe: Vec3 | null;
  /** Repère de la Dernière stèle (pour poser les fines lignes gravées). */
  stele: Sculpture | null;
  /** Phrases, cairns et rampes basses que chaque aube efface. */
  ephemeres: EphemereCendre[];
}

export function ouvragesCendre(
  rayon: number,
  sol: (d: Vec3) => number,
  lieux: ReadonlyMap<string, Vec3>,
  etapes: Readonly<Record<string, Vec3>>,
  puits: NonNullable<SolCendre['puits']>,
): OuvragesCendre {
  const poser = (d: Vec3, h = 0): Vec3 => scale(normalize(d), rayon + sol(normalize(d)) + h);
  const sculptures: Sculpture[] = [];
  let mesangeLampe: Vec3 | null = null;
  let steleSc: Sculpture | null = null;
  const ce2 = lieux.get('ce2');
  const est = (d: Vec3): Vec3 => normalize({ x: -d.z, y: 0, z: d.x });
  // Le nez vers l'est : elle fuyait l'aube.
  if (ce2) {
    const m = mesange(poser(ce2), est(ce2));
    sculptures.push(m);
    mesangeLampe = m.versCorps({ x: -0.2, y: 1.0, z: -2.0 });
  }
  const ce7 = lieux.get('ce7');
  if (ce7) {
    const ouest = scale(est(ce7), -1);
    steleSc = stele(poser(add(ce7, scale(ouest, 3.4 / rayon))), ouest);
    sculptures.push(steleSc);
  }
  const n = puits.axe;
  const e = est(n);
  const pied = add(scale(n, puits.bas), scale(e, 4.7));
  const ouvrages: Ouvrage[] = [thermometre(pied, n, e)];
  // Phrases, cairns et rampes basses effacés à l'aube.
  const ephemeres: EphemereCendre[] = [];
  const ajouterEph = (d: Vec3, genre: EphemereCendre['genre'], aube: number, h = 0): void => {
    const dir = normalize(d);
    ephemeres.push({ pos: poser(dir, h), dir, haut: dir, axe: est(dir), genre, aube });
  };
  const ce1 = lieux.get('ce1');
  if (ce1) {
    ajouterEph(add(ce1, scale(est(ce1), 5 / rayon)), 'phrase', 1, 0.08);
    ajouterEph(add(ce1, scale(est(ce1), -4 / rayon)), 'cairn', 2, 0.45);
  }
  if (ce7) {
    ajouterEph(add(ce7, scale(est(ce7), 8 / rayon)), 'phrase', 2, 0.08);
    ajouterEph(add(ce7, scale(est(ce7), 16 / rayon)), 'cairn', 3, 0.45);
  }
  for (const nom of ['ombre-nord', 'ombre-sud', 'galerie']) {
    const p = etapes[nom];
    if (!p) continue;
    const h = normalize(p);
    ajouterEph(add(h, scale(est(h), 5.5 / rayon)), 'rampe', 1, 0.25);
    ajouterEph(add(h, scale(est(h), -5.5 / rayon)), 'phrase', 2, 0.08);
  }
  // Deux fils luisants montrent les descentes, de jour comme de nuit.
  const jalons: Segment[] = [];
  for (const nom of ['ombre-nord', 'ombre-sud', 'galerie']) {
    const p = etapes[nom];
    if (!p) continue;
    const h = normalize(p);
    const cote = est(h);
    for (const s of [-1, 1]) {
      const base = poser(add(p, scale(cote, s * 3.1)), -0.5);
      jalons.push({ a: base, b: add(base, scale(h, 3.2)), ra: 0.13, rb: 0.08, matiere: 'mat' });
      jalons.push({
        a: add(base, scale(h, 3.1)),
        b: add(base, scale(h, 3.6)),
        ra: 0.18,
        rb: 0.18,
        matiere: 'lueur',
      });
    }
  }
  for (const nom of ['ombre-nord', 'ombre-sud', 'galerie']) {
    const siens = jalons.filter((s) => etapes[nom] && length(sub(s.a, etapes[nom])) < 12);
    if (!siens.length) continue;
    const c = scale(siens.reduce((s, g) => add(s, g.a), { x: 0, y: 0, z: 0 }), 1 / siens.length); // prettier-ignore
    ouvrages.push({
      nom: `jalons-${nom}`,
      centre: c,
      rayon: Math.max(...siens.map((g) => Math.max(length(sub(g.a, c)), length(sub(g.b, c))) + g.ra)), // prettier-ignore
      segments: siens,
    });
  }
  return {
    structures: new Structures(ouvrages, rayon),
    sculptures,
    colonne: { pied, haut: n },
    mesangeLampe,
    stele: steleSc,
    ephemeres,
  };
}
