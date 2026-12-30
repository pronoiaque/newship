import { type Vec3, add, normalize, scale, v3 } from '../physics/vec3';
import { Modele, anneau, courbe } from './maillage';
import { lisse } from './personnage';
import {
  MAILLE,
  MAIN,
  MAIN_REPOS,
  MAIN_TIENT,
  poser,
  sculpterDoigts,
  sculpterMain,
  SUR_PLACE,
} from './main';
import type { PlaceMain } from './main';
import type { Matiere } from './nasse';

/**
 * Objets que le joueur porte ou lit : bracelet-instrument, carnet, carte de toile, cornet d'écoute,
 * pancartes. Repère : x à droite, y en haut, la face lue regarde vers −z (vers l'œil). Tailles en
 * mètres, à l'échelle d'un Vannier.
 */
export type MatiereObjet = Matiere | 'peau';
/** Surfaces qui portent un dessin (UV sur la texture de l'objet). */
export type Surface = 'dessin' | 'couronne';

/** Double page, carte : 4/3 comme leur texture. */
export const FEUILLE = { l: 0.3, h: 0.225 } as const;
export const CADRAN = {
  face: 0.05,
  couronne: 0.066,
  /** Rayon des perles de jauge, des repères ; taille d'une perle. */
  jauge: 0.0755,
  repere: 0.0585,
  perle: 0.0042,
} as const;

type Objet = Modele<MatiereObjet>;

/** Avant-bras et manche, de la main vers le coude. */
function avantBras(m: Objet, main: Vec3, coude: Vec3): void {
  const a = (k: number): Vec3 => add(scale(main, 1 - k), scale(coude, k));
  m.tube('peau', [main, a(0.12), a(0.25)], (k) => 0.027 + 0.005 * k, 12);
  m.tube('tissu_bleu', [a(0.2), a(0.3), a(0.6), a(1)], (k) => 0.04 + 0.014 * k, 14);
  m.tube('osier_fonce', [a(0.19), a(0.215)], 0.043, 14);
}

/** Miroir d'une main droite : doigts vers +x, dos vers l'œil, pouce vers le bas. */
const MAIN_BRACELET: PlaceMain = {
  p: v3(-0.1, 0.002, 0.052),
  axes: [v3(0, 0, -1), v3(0, -1, 0), v3(-1, 0, 0)],
  miroir: true,
};

/** Bracelet au poignet gauche, main à droite, coude à gauche. */
export function construireBracelet(): Objet {
  const m: Objet = new Modele();
  // Boîtier de laiton, lunette d'osier où courent les perles des jauges.
  m.tour(
    'laiton',
    v3(),
    v3(0, 0, -1),
    [
      [0.02, -0.022],
      [0.07, -0.02],
      [0.084, -0.012],
      [0.085, 0],
      [0.082, 0.003],
      [CADRAN.couronne + 0.002, 0.003],
      [CADRAN.couronne + 0.001, -0.002],
    ],
    44,
  );
  m.tube('osier_fonce', anneau(v3(0, 0, 0.004), v3(0.087), v3(0, 0.087), 40), 0.0055, 7, true);
  for (const y of [-1, 1])
    m.tour('laiton', v3(0, y * 0.088, 0.006), v3(0, y), [
      [0.006, 0],
      [0.009, 0.003],
      [0.008, 0.009],
      [0.001, 0.011],
    ]);
  // Sangles tressées autour du poignet.
  for (const x of [-0.045, -0.03, 0.03, 0.045])
    m.tube('osier', anneau(v3(x, 0, 0.052), v3(0, 0.036), v3(0, 0, 0.036), 26), 0.007, 7, true, 8);
  const bras = [v3(-0.09, -0.002, 0.054), v3(0, 0, 0.054), v3(0.105, 0.002, 0.052)];
  m.tube('peau', courbe(bras, 5), (k) => 0.035 - 0.0105 * lisse(0.6, 1, k), 14);
  m.tube(
    'tissu_bleu',
    courbe([v3(-0.08, -0.002, 0.054), v3(-0.2, -0.012, 0.062), v3(-0.5, -0.07, 0.1)], 6),
    (k) => 0.043 + 0.018 * k,
    16,
  );
  m.tube('osier_fonce', [v3(-0.084, -0.002, 0.054), v3(-0.074, -0.002, 0.054)], 0.046, 16);
  // Main gauche, dos vers l'œil : son pouce est en bas quand on lit le cadran.
  sculpterMain(m, MAIN_BRACELET, MAIN_REPOS.pouce, MAIN_REPOS);
  return m;
}

/** Longueurs du bras et de l'avant-bras droits (m), jointures des doigts dans le repère de la main. */
export const BRAS_DROIT = {
  bras: 0.3,
  avant: 0.28,
  phalange1: MAIN.jointures,
  phalange2: MAIN.phalanges[0],
} as const;

/**
 * Bras droit du joueur à pied, en pièces articulées. Chacune s'étend le long de +z depuis son
 * articulation ; pouce en haut, paume vers la gauche : les doigts se replient autour de y.
 */
export function construireBrasDroit(): Record<
  'bras' | 'avant' | 'main' | 'doigts' | 'bouts',
  Objet
> {
  const { bras: L1, avant: L2 } = BRAS_DROIT;
  const p = { bras: new Modele(), avant: new Modele(), main: new Modele(), doigts: new Modele(), bouts: new Modele() } as Record<'bras' | 'avant' | 'main' | 'doigts' | 'bouts', Objet>; // prettier-ignore
  p.bras.tube(
    'tissu_bleu',
    [v3(0, 0, -0.03), v3(0, 0, L1 / 2), v3(0, 0, L1)],
    (k) => 0.05 - 0.01 * k,
    14,
  );
  p.avant.bloc('tissu_bleu', v3(), v3(0.041, 0.041, 0.041), undefined, 1, 12);
  p.avant.tube(
    'tissu_bleu',
    [v3(), v3(0, 0, 0.1), v3(0, 0, L2 - 0.06)],
    (k) => 0.041 - 0.007 * k,
    14,
  );
  p.avant.tube('osier_fonce', [v3(0, 0, L2 - 0.066), v3(0, 0, L2 - 0.055)], 0.0365, 14);
  p.avant.tube(
    'peau',
    [v3(0, 0, L2 - 0.08), v3(0, 0, L2 - 0.03), v3(0, 0, L2 + 0.012)],
    (k) => 0.025 - 0.003 * k,
    12,
  );
  // Teintée comme la main : une seule variante du shader de peau, rien n'apparaît en retard.
  p.avant.part('peau').couleurs = [];
  sculpterMain(p.main, SUR_PLACE, 0.25);
  sculpterDoigts(p.doigts, p.bouts);
  return p;
}

/** Émail et couronne : disque et anneau, sur une texture 2 × 1 (émail à gauche). */
export function construireCadran(): Modele<Surface> {
  const m = new Modele<Surface>();
  const cercle = (r: number, v: number, z: number): Vec3 => {
    const t = v * 2 * Math.PI;
    return v3(r * Math.sin(t), r * Math.cos(t), z);
  };
  const uv = (x0: number, r: number, R: number, v: number): [number, number] => {
    const t = v * 2 * Math.PI;
    return [x0 + 0.25 + 0.25 * (r / R) * Math.sin(t), 0.5 + 0.5 * (r / R) * Math.cos(t)];
  };
  const F = CADRAN.face;
  const C = CADRAN.couronne;
  m.nappe('dessin', 1, 48, (u, v) => cercle(Math.max(u, 0.002) * F, v, -0.001), {
    boucleV: true,
    uv: (u, v) => uv(0, u * F, F, v),
  });
  const r = (u: number): number => F + 0.001 + u * (C - F - 0.001);
  m.nappe('couronne', 1, 48, (u, v) => cercle(r(u), v, -0.0015), {
    boucleV: true,
    uv: (u, v) => uv(0.5, r(u), C, v),
  });
  return m;
}

/** Main qui tient un bord : pouce devant, paume et doigts derrière. `c` = −1 gauche, 1 droite. */
function tenir(m: Objet, bord: Vec3, c: number): void {
  // Doigts vers le milieu de l'objet et un peu vers le haut, paume vers l'œil.
  const z = normalize(v3(-0.86, 0.5, 0));
  const place: PlaceMain = {
    p: add(v3(c * bord.x, bord.y, bord.z), v3(0.06, -0.05, 0.037)),
    axes: [v3(0, 0, 1), v3(z.y, -z.x, 0), z],
    miroir: c < 0,
  };
  sculpterMain(m, place, MAIN_TIENT.pouce, MAIN_TIENT, MAILLE.tenue);
  avantBras(m, poser(place, v3(0, 0, -0.004)), add(bord, v3(c * 0.19, -0.34, 0.03)));
}

export function construireCarnet(): { objet: Objet; feuille: Modele<Surface> } {
  const m: Objet = new Modele();
  const { l, h } = FEUILLE;
  for (const c of [-1, 1]) {
    m.bloc('tissu_rouge', v3(c * l * 0.255, 0, 0.012), v3(l * 0.262, h * 0.53, 0.004));
    m.bloc('tissu_creme', v3(c * l * 0.25, 0, 0.005), v3(l * 0.25, h * 0.5, 0.006), undefined, 0.1);
    tenir(m, v3(c * l * 0.5, -h * 0.24, 0), c);
  }
  m.tube('osier_fonce', [v3(0, h * 0.54, 0.014), v3(0, -h * 0.54, 0.014)], 0.008, 8);
  // Signet rouge.
  m.tube(
    'tissu_rouge',
    courbe([v3(0.004, h * 0.5, -0.003), v3(0.03, h * 0.56, 0), v3(0.036, h * 0.64, 0.004)], 5),
    0.0035,
    5,
  );
  const f = new Modele<Surface>();
  // Pages bombées qui plongent dans la pliure.
  f.nappe(
    'dessin',
    32,
    2,
    (u, v) => {
      const k = Math.abs(u * 2 - 1);
      return v3((u - 0.5) * l, (v - 0.5) * h, -0.0035 - 0.011 * Math.sin(Math.PI * k ** 0.55));
    },
    { envers: true, uv: (u, v) => [u, v] },
  );
  return { objet: m, feuille: f };
}

/** Carte de toile tendue entre deux rouleaux. */
export function construireCarte(): { objet: Objet; feuille: Modele<Surface> } {
  const m: Objet = new Modele();
  const { l, h } = FEUILLE;
  for (const c of [-1, 1]) {
    const x = c * (l * 0.5 + 0.004);
    m.tube('bois', [v3(x, -h * 0.58, 0), v3(x, h * 0.58, 0)], 0.0085, 10);
    for (const y of [-1, 1])
      m.bloc('laiton', v3(x, y * h * 0.6, 0), v3(0.012, 0.012, 0.012), undefined, 1, 8);
    tenir(m, v3(x + c * 0.006, -h * 0.22, 0), c);
  }
  const f = new Modele<Surface>();
  f.nappe(
    'dessin',
    24,
    6,
    (u, v) =>
      v3(
        (u - 0.5) * l,
        (v - 0.5) * h - 0.004 * Math.sin(u * Math.PI),
        -0.002 + 0.0035 * Math.sin(u * 11) * Math.sin(v * 5 + 1),
      ),
    { envers: true, uv: (u, v) => [u, v] },
  );
  // Envers de la toile.
  m.nappe('tissu_creme', 1, 1, (u, v) => v3((u - 0.5) * l, (v - 0.5) * h, 0.004));
  return { objet: m, feuille: f };
}

/** Cornet d'écoute en vannerie, son ardoise tournée vers l'œil. */
export function construireCornet(): { objet: Objet; feuille: Modele<Surface> } {
  const m: Objet = new Modele();
  const axe = normalize(v3(0.12, 0.3, 1));
  const o = v3(0.12, 0.005, 0.03);
  const profil: [number, number][] = [
    [0.012, -0.06],
    [0.014, 0],
    [0.022, 0.08],
    [0.045, 0.16],
    [0.1, 0.235],
    [0.112, 0.24],
  ];
  m.tour('osier', o, axe, profil, 28);
  m.tour(
    'cuivre',
    o,
    axe,
    [...profil].reverse().map(([r, z]) => [r * 0.94, z]),
    28,
  );
  m.tube(
    'laiton',
    courbe([v3(0.115, -0.015, -0.02), v3(0.1, -0.05, 0.0), v3(0.05, -0.05, 0.01)], 5),
    0.006,
    7,
  );
  const [l, h] = [0.16, 0.12];
  const c = v3(-0.02, 0.02, 0);
  m.bloc('bois', add(c, v3(0, 0, 0.006)), v3(l * 0.54, h * 0.55, 0.005), undefined, 0.12, 8);
  tenir(m, add(c, v3(l * 0.5, -h * 0.4, 0)), 1);
  const f = new Modele<Surface>();
  f.nappe('dessin', 1, 1, (u, v) => add(c, v3((u - 0.5) * l, (v - 0.5) * h, -0.001)), {
    envers: true,
    uv: (u, v) => [u, v],
  });
  return { objet: m, feuille: f };
}

/** Pancarte : deux piquets, un cadre d'osier ; l'étiquette tissée est posée devant. */
export const PANCARTE = { l: 0.88, h: 0.66, y: 0.92 } as const;
export function construirePancarte(): Objet {
  const m: Objet = new Modele();
  const { l, h, y } = PANCARTE;
  for (const c of [-1, 1])
    m.tube(
      'osier_fonce',
      [v3(c * l * 0.47, -0.4, 0.03), v3(c * l * 0.47, y + h * 0.62, 0.03)],
      0.026,
      8,
    );
  for (const s of [-1, 1])
    m.tube(
      'osier_fonce',
      [v3(-l * 0.55, y + s * h * 0.53, 0.02), v3(l * 0.55, y + s * h * 0.53, 0.02)],
      0.022,
      7,
    );
  m.bloc('osier', v3(0, y, 0.03), v3(l * 0.5, h * 0.5, 0.012), undefined, 0.08, 8);
  return m;
}
