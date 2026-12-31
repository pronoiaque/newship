import { type Vec3, add, dot, normalize, scale, sub, v3 } from '../physics/vec3';
import type { Modele } from './maillage';
import { type Rgb, Sculpture, cone, ellipse, fondre, lisse } from './personnage';
import type { MatiereObjet } from './portes';

/**
 * Mains du joueur, sculptées par le code : trois doigts comme tous les Vanniers, et une mitaine de
 * laine écrue, lisérée d'osier. La main droite est modelée, la gauche est son miroir.
 *
 * Repère de la main droite : poignet à l'origine, doigts vers +z, pouce en +y, paume vers −x.
 */
type Objet = Modele<MatiereObjet>;
type Sdf = (p: Vec3) => number;

/** Du poignet aux jointures ; longueurs des phalanges (m). */
export const MAIN = { jointures: 0.086, phalanges: [0.044, 0.03, 0.022] } as const;

/** Flexion des trois jointures (rad) pour l'index et l'autre doigt ; `pouce` : 1 = rabattu. */
export interface PoseMain {
  index: readonly [number, number, number];
  autre: readonly [number, number, number];
  pouce: number;
}
/** Bras au repos : la main tombe à demi fermée. */
export const MAIN_REPOS: PoseMain = {
  index: [0.3, 0.55, 0.4],
  autre: [0.5, 0.7, 0.5],
  pouce: 0.35,
};
/** Main qui serre un bord : doigts presque droits derrière, pouce devant. */
export const MAIN_TIENT: PoseMain = {
  index: [-0.04, 0.02, 0.02],
  autre: [-0.02, 0.03, 0.03],
  pouce: 1,
};

/** Place d'une main : poignet et axes de son repère, donnés pour une main droite. */
export interface PlaceMain {
  p: Vec3;
  axes: readonly [Vec3, Vec3, Vec3];
  /** Miroir en x après la pose : main gauche. */
  miroir?: boolean;
}
export const SUR_PLACE: PlaceMain = { p: v3(), axes: [v3(1), v3(0, 1), v3(0, 0, 1)] };

const ECART = 0.0178;
const RAYONS = [0.0156, 0.0145, 0.0134, 0.0115] as const;
/** Épaisseur de la laine. */
export const LAINE = 0.0032;
/** Finesse du maillage : la main au bracelet est toujours sous les yeux, les autres non. */
export const MAILLE = { proche: 0.006, tenue: 0.0082 } as const;
const MAILLE_ONGLE = 0.0036;
const HAUT_MITAINE = 0.092;

/** Teintes, en facteur de la matière (peau du joueur, tissu crème). */
const PAUME: Rgb = [1.3, 1.24, 1.16];
const ONGLE: Rgb = [1.65, 1.6, 1.5];
export const ECRU: Rgb = [0.88, 0.74, 0.54];

const mel = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const union =
  (...f: Sdf[]): Sdf =>
  (p) =>
    Math.min(...f.map((g) => g(p)));

/** Ligne d'os d'un doigt : la flexion tourne autour de y, vers la paume. */
function os(base: Vec3, longueurs: readonly number[], flexions: readonly number[]): Vec3[] {
  const pts = [base];
  let a = 0;
  longueurs.forEach((l, i) => {
    a += flexions[i]!;
    pts.push(add(pts[i]!, v3(-Math.sin(a) * l, 0, Math.cos(a) * l)));
  });
  return pts;
}

/** Phalanges : chaque jointure est un peu plus forte que le milieu de l'os. */
function chair(pts: readonly Vec3[], r: readonly number[]): Sdf {
  const f: Sdf[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const milieu = scale(add(pts[i]!, pts[i + 1]!), 0.5);
    const fin = ((r[i]! + r[i + 1]!) / 2) * 0.95;
    f.push(cone(pts[i]!, milieu, r[i]!, fin), cone(milieu, pts[i + 1]!, fin, r[i + 1]!));
  }
  return fondre(0.004, ...f);
}

/** Pouce : du talon de la main au bout, écarté (0) ou rabattu contre la paume (1). */
function osPouce(k: number): Vec3[] {
  const m = (a: Vec3, b: Vec3): Vec3 => add(scale(a, 1 - k), scale(b, k));
  return [
    v3(-0.007, 0.017, 0.022),
    m(v3(-0.012, 0.047, 0.05), v3(-0.029, 0.036, 0.05)),
    m(v3(-0.018, 0.062, 0.077), v3(-0.048, 0.037, 0.075)),
    m(v3(-0.026, 0.067, 0.099), v3(-0.052, 0.033, 0.098)),
  ];
}
const RAYONS_POUCE = [0.019, 0.0162, 0.014, 0.0118] as const;

/** Le pouce rabattu montre son ongle du côté de la paume ; écarté, vers le haut. */
const dosPouce = (k: number): Vec3 =>
  add(scale(v3(0.55, 0.8, 0), 1 - k), scale(v3(-1, 0.25, 0), k));

const jointure = (c: number): Vec3 => v3(0.001, c * ECART, MAIN.jointures);
const creux = fondre(
  0.016,
  ellipse(v3(0, 0, 0.05), v3(0.0195, 0.034, 0.046)),
  cone(v3(0, 0, -0.03), v3(0, 0, 0.02), 0.0245, 0.0245),
  cone(v3(0, 0.004, 0.02), jointure(1), 0.02, RAYONS[0]),
  cone(v3(0, -0.004, 0.02), jointure(-1), 0.02, RAYONS[0]),
);

/** Verse une sculpture dans une matière. Les faces se retournent (glTF → Babylon), sauf en miroir. */
function verser(m: Objet, matiere: MatiereObjet, s: Sculpture, place: PlaceMain): void {
  const d = m.part(matiere);
  const teintes = (d.couleurs ??= []);
  while (teintes.length < (d.positions.length / 3) * 4) teintes.push(1);
  const c = place.miroir ? -1 : 1;
  const neuf = new Map<number, number>();
  const sommet = (i: number): number => {
    let id = neuf.get(i);
    if (id !== undefined) return id;
    id = d.positions.length / 3;
    neuf.set(i, id);
    const p = poser(place, v3(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]));
    const n = tourner(place, v3(s.nor[i * 3], s.nor[i * 3 + 1], s.nor[i * 3 + 2]));
    d.positions.push(p.x, p.y, p.z);
    d.normales.push(n.x, n.y, n.z);
    // Tissu à plat sur le dos et la paume.
    d.uvs.push(s.pos[i * 3 + 1]! * 9 + s.pos[i * 3]! * 5, s.pos[i * 3 + 2]! * 9);
    teintes.push(s.col[i * 3]!, s.col[i * 3 + 1]!, s.col[i * 3 + 2]!, 1);
    return id;
  };
  for (let i = 0; i < s.ind.length; i += 3) {
    const [a, b, q] = [sommet(s.ind[i]!), sommet(s.ind[i + 1]!), sommet(s.ind[i + 2]!)];
    if (c < 0) d.indices.push(a, b, q);
    else d.indices.push(a, q, b);
  }
}

function tourner({ axes: [x, y, z], miroir }: PlaceMain, v: Vec3): Vec3 {
  const p = add(add(scale(x, v.x), scale(y, v.y)), scale(z, v.z));
  return miroir ? v3(-p.x, p.y, p.z) : p;
}
/** Un point du repère de la main droite, dans celui de l'objet. */
export function poser(place: PlaceMain, v: Vec3): Vec3 {
  const p = tourner(place, v);
  return add(p, place.miroir ? v3(-place.p.x, place.p.y, place.p.z) : place.p);
}

/** Peau : paume claire, ombre dans les plis et entre les doigts. */
function peindrePeau(f: Sdf): (p: Vec3, n: Vec3) => Rgb {
  return (p, n) => {
    const libre = lisse(0, 1, f(add(p, scale(n, 0.009))) / 0.009);
    const c = mel([1, 1, 1], PAUME, lisse(0.1, 0.75, -n.x));
    return scaleRgb(c, 0.5 + 0.5 * libre);
  };
}
const scaleRgb = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

/** Maille un champ dans la boîte qui entoure des os. */
function mailler(
  s: Sculpture,
  f: Sdf,
  autour: readonly Vec3[],
  marge: number,
  maille: number,
  c: (p: Vec3, n: Vec3) => Rgb,
): void {
  const borne = (g: (...x: number[]) => number, k: number): Vec3 =>
    v3(g(...autour.map((p) => p.x)) + k, g(...autour.map((p) => p.y)) + k, g(...autour.map((p) => p.z)) + k); // prettier-ignore
  s.champ(f, borne(Math.min, -marge), borne(Math.max, marge), maille, c);
}

/** Ongle : coque mince posée sur le dos de la dernière phalange (`dos` : côté opposé à la pulpe). */
function ongle(s: Sculpture, a: Vec3, b: Vec3, r: number, dos: Vec3): void {
  const t = normalize(sub(b, a));
  const n = normalize(sub(dos, scale(t, dot(dos, t))));
  const l = v3(n.y * t.z - n.z * t.y, n.z * t.x - n.x * t.z, n.x * t.y - n.y * t.x);
  const c = add(b, add(scale(n, r * 0.62), scale(t, r * 0.12)));
  const f: Sdf = (p) => {
    const d = sub(p, c);
    return ellipse(v3(), v3(r * 0.46, r * 0.62, r * 0.78))(v3(dot(d, n), dot(d, l), dot(d, t)));
  };
  s.champ(f, sub(c, v3(r, r, r)), add(c, v3(r, r, r)), MAILLE_ONGLE, () => ONGLE);
}

const mitaine = (pouce: readonly Vec3[]): { f: Sdf; bout: Vec3; axe: Vec3 } => {
  const axe = normalize(sub(pouce[2]!, pouce[1]!));
  const bout = add(pouce[1]!, scale(axe, 0.009));
  const talon = chair(pouce.slice(0, 3), RAYONS_POUCE);
  return {
    axe,
    bout,
    f: fondre(
      0.014,
      (p) => Math.max(creux(p) - LAINE, p.z - HAUT_MITAINE, -0.014 - p.z),
      (p) => Math.max(talon(p) - LAINE, dot(sub(p, bout), axe)),
    ),
  };
};

/** Paume, pouce et mitaine ; avec `pose`, les deux doigts sont fondus dans la main. */
export function sculpterMain(
  m: Objet,
  place: PlaceMain,
  pouce: number,
  pose?: PoseMain,
  maille: number = MAILLE.proche,
): void {
  const oP = osPouce(pouce);
  const doigts = pose
    ? [os(jointure(1), MAIN.phalanges, pose.index), os(jointure(-1), MAIN.phalanges, pose.autre)]
    : [];
  const f = fondre(
    0.012,
    creux,
    chair(oP, RAYONS_POUCE),
    ...(doigts.length ? [union(...doigts.map((d) => chair(d, RAYONS)))] : []),
  );
  const laine = mitaine(oP);
  const peau = new Sculpture();
  const boite = [v3(-0.01, -0.035, 0), v3(0.01, 0.035, 0.09), ...oP, ...doigts.flat()];
  mailler(peau, f, boite, 0.022, maille, peindrePeau(f));
  // La peau que la laine cache n'est pas gardée.
  peau.retirer((p) => Math.max(laine.f(p) + LAINE * 0.8, p.z - HAUT_MITAINE + 0.004));
  peau.retirer((p) => p.z + 0.004);
  ongle(peau, oP[2]!, oP[3]!, RAYONS_POUCE[3], dosPouce(pouce));
  for (const d of doigts) ongle(peau, d[2]!, d[3]!, RAYONS[3], v3(1));
  verser(m, 'peau', peau, place);

  const tricot = new Sculpture();
  const plis: Sdf = (p) => laine.f(p) - 0.0005 * Math.sin(p.z * 420);
  mailler(
    tricot,
    plis,
    [v3(-0.01, -0.035, 0), v3(0.01, 0.035, 0.09), ...oP],
    0.026,
    maille * 1.15,
    (p, n) => {
      const libre = lisse(0, 1, laine.f(add(p, scale(n, 0.012))) / 0.012);
      return scaleRgb(ECRU, 0.6 + 0.4 * libre);
    },
  );
  verser(m, 'tissu_creme', tricot, place);
  lisieres(m, place, laine);
}

/** Contour fermé d'un champ, vu du centre `c` dans le plan (u, v) ; rayon au plus `max`. */
export function contour(f: Sdf, c: Vec3, u: Vec3, v: Vec3, n: number, max = 0.06): Vec3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    const d = add(scale(u, Math.cos(a)), scale(v, Math.sin(a)));
    let t = 0.004;
    for (let k = 0; k < 40; k++) t += Math.max(-0.002, Math.min(0.006, -f(add(c, scale(d, t)))));
    return add(c, scale(d, Math.min(t, max)));
  });
}

/** Deux axes unitaires du plan perpendiculaire à `n`. */
export function plan(n: Vec3): [Vec3, Vec3] {
  const u = normalize(sub(v3(1), scale(n, n.x)));
  return [u, v3(n.y * u.z - n.z * u.y, n.z * u.x - n.x * u.z, n.x * u.y - n.y * u.x)];
}

/** Lisérés d'osier au poignet, aux jointures et autour du pouce ; un fil rouge au poignet. */
function lisieres(m: Objet, place: PlaceMain, laine: { f: Sdf; bout: Vec3; axe: Vec3 }): void {
  const tour = (matiere: MatiereObjet, pts: Vec3[], r: number): void =>
    m.tube(matiere, pts.map((p) => poser(place, p)), r, 4, true, 8); // prettier-ignore
  const main: Sdf = (p) => creux(p) - LAINE;
  const [x, y] = [v3(1), v3(0, 1)];
  tour('osier_fonce', contour(main, v3(0, 0, -0.013), x, y, 22), 0.0028);
  tour('tissu_rouge', contour(main, v3(0, 0, -0.004), x, y, 22), 0.0019);
  tour('osier_fonce', contour(main, v3(0, 0, HAUT_MITAINE - 0.002), x, y, 30), 0.0026);
  // Côté paume, la laine continue : le liséré s'y enfonce au lieu de la suivre.
  const c = sub(laine.bout, scale(laine.axe, 0.0025));
  const max = RAYONS_POUCE[1] + LAINE + 0.003;
  tour('osier_fonce', contour(laine.f, c, ...plan(laine.axe), 18, max), 0.0024);
}

/** Les deux doigts du bras articulé : premières phalanges, puis bouts (pivot à l'origine). */
export function sculpterDoigts(doigts: Objet, bouts: Objet): void {
  const [l1, l2, l3] = MAIN.phalanges;
  const poserPiece = (m: Objet, pts: Vec3[], r: readonly number[], fin: boolean): void => {
    const s = new Sculpture();
    const f = chair(pts, r);
    mailler(s, f, pts, 0.02, MAILLE.proche, peindrePeau(f));
    if (fin) ongle(s, pts[pts.length - 2]!, pts[pts.length - 1]!, RAYONS[3], v3(1));
    verser(m, 'peau', s, SUR_PLACE);
  };
  for (const c of [-1, 1]) {
    const y = c * ECART;
    poserPiece(doigts, [v3(0.001, y, 0), v3(0.001, y, l1)], RAYONS.slice(0, 2), false);
    poserPiece(bouts, os(v3(0.001, y, 0), [l2, l3], [0.06, 0.16]), RAYONS.slice(1), true);
  }
}
