/**
 * Du plan aux formes (EVO-17) : murs percés, planchers, toits, escaliers, portes et meubles deviennent
 * une seule liste, lue par le contact et par le dessin.
 */
import { type Quat, qAxeAngle, qMul, qRot } from '../../physics/quat';
import { type Vec3, add, cross, normalize, scale, sub, v3 } from '../../physics/vec3';
import { MEUBLES } from './meubles';
import {
  type Boite,
  type Forme3,
  MARCHE_LISSE_M,
  type Point2,
  type Poly,
  type Prim,
  type Repere,
  boiteDe,
  ligneHelice,
  sdPoly,
  surPlaque,
} from './prims';
import type {
  Contour,
  DefPorte,
  Element,
  Famille,
  Matiere,
  Noeud,
  Ouverture,
  Passage,
  Place,
  Plan,
} from './types';

export const RAD = Math.PI / 180;
const HAUT = v3(0, 1, 0);
/** Épaisseurs (m) : mur, plancher, toit, battant ; saillie du cadre. */
export const EPAISSEUR = { mur: 0.16, plancher: 0.12, toit: 0.12, battant: 0.06, cadre: 0.03 };
const JEU = 0.005;
/** De plus sur un mur courbe : ses facettes et celles du battant ne tombent pas au même endroit. */
const JEU_COURBE = 0.03;

/** Direction (repère du plan) d'un angle en degrés. */
export const versAngle = (deg: number): Vec3 => v3(Math.cos(deg * RAD), 0, Math.sin(deg * RAD));
/** Rotation qui amène +x vers l'angle donné. */
const versCap = (deg: number): Quat => qAxeAngle(HAUT, -deg * RAD);

export function polyContour(c: Contour): Poly {
  switch (c.forme) {
    case 'disque':
    case 'hexagone': {
      const n = c.forme === 'disque' ? 64 : 6;
      return Array.from({ length: n }, (_, i): Point2 => {
        const a = (i / n) * 2 * Math.PI;
        return [c.c[0] + c.r * Math.cos(a), c.c[1] + c.r * Math.sin(a)];
      });
    }
    case 'rect':
      return [c.de, [c.a[0], c.de[1]], c.a, [c.de[0], c.a[1]]];
    case 'secteur': {
      const n = Math.max(2, Math.ceil(Math.abs(c.a1 - c.a0) / 4));
      const arc = (r: number, i: number): Point2 => {
        const a = (c.a0 + ((c.a1 - c.a0) * i) / n) * RAD;
        return [c.c[0] + r * Math.cos(a), c.c[1] + r * Math.sin(a)];
      };
      const k = Array.from({ length: n + 1 }, (_, i) => i);
      return [...k.map((i) => arc(c.r1, i)), ...k.reverse().map((i) => arc(c.r0, i))];
    }
    case 'points':
      return c.points;
  }
}

/** Contour d'une ouverture, dans le plan du mur : `u` au milieu, `v` au pied. */
function polyOuverture(
  forme: Ouverture['forme'],
  u: number,
  v: number,
  l: number,
  h: number,
): Poly {
  if (forme === 'ronde' || forme === 'hexagone') {
    const n = forme === 'ronde' ? 28 : 6;
    return Array.from({ length: n }, (_, i): Point2 => {
      const a = (i / n) * 2 * Math.PI;
      return [u + (l / 2) * Math.cos(a), v + h / 2 + (h / 2) * Math.sin(a)];
    });
  }
  if (forme === 'arche') {
    // Parabole, sur des montants d'un quart de la hauteur.
    const [pied, n] = [h * 0.25, 16];
    const haut = Array.from({ length: n + 1 }, (_, i): Point2 => {
      const k = 1 - (2 * i) / n;
      return [u + (k * l) / 2, v + pied + (h - pied) * (1 - k * k)];
    });
    return [[u - l / 2, v], [u + l / 2, v], ...haut];
  }
  return [[u - l / 2, v], [u + l / 2, v], [u + l / 2, v + h], [u - l / 2, v + h]]; // prettier-ignore
}

/** Déplacement d'un battant : rotation autour d'un axe vertical, puis glissement. */
export interface PoseBattant {
  /** Axe (x, z) et angle (rad, positif de x vers z). */
  axe: Point2;
  angle: number;
  glisse: Vec3;
}

export interface PorteCompilee {
  nom: string;
  def: DefPorte;
  matiere: Matiere;
  /** Battant fermé ; sa pose à l'ouverture complète. Un iris n'a pas de pose : il disparaît. */
  battant: Extract<Forme3, { forme: 'plaque' }>;
  ouvert: PoseBattant | null;
  /** Milieu du seuil, au sol ; normale du mur (horizontale). */
  c: Vec3;
  n: Vec3;
  u: Vec3;
  l: number;
  h: number;
  /** Poignée, porte fermée. */
  poignee: Vec3;
}

export interface OuvertureCompilee {
  nom: string;
  /** Milieu de l'ouverture, vers le dehors du bâtiment, plus grand côté. */
  c: Vec3;
  dehors: Vec3 | null;
  taille: number;
  porte: string | null;
}

export interface EchelleCompilee {
  nom: string;
  pied: Vec3;
  /** Vers les barreaux. */
  cap: Vec3;
  y1: number;
  largeur: number;
}

export interface ObjetPose {
  nom: string;
  recette: string;
  p: Vec3;
  cap: number;
  echelle: number;
}

export interface PlanCompile {
  plan: Plan;
  famille: Famille;
  prims: readonly Prim[];
  boites: readonly Boite[];
  portes: readonly PorteCompilee[];
  ouvertures: readonly OuvertureCompilee[];
  echelles: readonly EchelleCompilee[];
  objets: readonly ObjetPose[];
  places: readonly Place[];
  noeuds: readonly Noeud[];
  passages: readonly Passage[];
  /** Rayon au sol, hauteur, et boule (centre, rayon) qui contient tout, battants ouverts compris. */
  emprise: number;
  hauteur: number;
  centre: Vec3;
  rayon: number;
}

/** Rotation d'un point du plan par la pose d'un battant, à la part `k` de sa course. */
export function bouger(p: PoseBattant, k: number, q: Vec3, inverse = false): Vec3 {
  const a = p.angle * k * (inverse ? -1 : 1);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const d = inverse ? sub(q, scale(p.glisse, k)) : q;
  const [x, z] = [d.x - p.axe[0], d.z - p.axe[1]];
  const r = v3(p.axe[0] + x * c - z * s, d.y, p.axe[1] + x * s + z * c);
  return inverse ? r : add(r, scale(p.glisse, k));
}

const COULEURS: Record<Famille, Record<'mur' | 'sol' | 'plafond' | 'toit' | 'escalier' | 'cadre' | 'porte' | 'bois', Matiere>> = {
  vannier: { mur: 'osier', sol: 'bois_clair', plafond: 'osier_fonce', toit: 'chaume', escalier: 'bois_clair', cadre: 'bois', porte: 'osier_fonce', bois: 'bois' },
  tisserand: { mur: 'ivoire', sol: 'nacre', plafond: 'ivoire', toit: 'treillis', escalier: 'nacre', cadre: 'cyan', porte: 'treillis', bois: 'ivoire' },
}; // prettier-ignore

/** Pièce du plan qui contient ce point (repère du plan), ou null dehors. */
export function pieceEn(plan: Plan, q: Vec3): string | null {
  for (const p of plan.pieces)
    if (q.y >= p.y0 && q.y <= p.y1 && sdPoly(polyMemo(p.contour), q.x, q.z) < 0) return p.id;
  return null;
}
const memo = new WeakMap<Contour, Poly>();
function polyMemo(c: Contour): Poly {
  let p = memo.get(c);
  if (!p) memo.set(c, (p = polyContour(c)));
  return p;
}

export function compiler(plan: Plan): PlanCompile {
  const T = COULEURS[plan.famille];
  const prims: Prim[] = [];
  const portes: PorteCompilee[] = [];
  const ouvertures: OuvertureCompilee[] = [];
  const echelles: EchelleCompilee[] = [];
  const objets: ObjetPose[] = [];
  const places: Place[] = [...(plan.places ?? [])];
  const noeuds: Noeud[] = [...plan.noeuds];
  const passages: Passage[] = [...plan.passages];
  const noms = new Set<string>();

  const percer = (
    nom: string,
    matiere: Matiere,
    repere: Repere,
    contour: Poly,
    e: number,
    y: number,
    liste: readonly Ouverture[],
  ): void => {
    const trous: Poly[] = [];
    for (const o of liste) {
      const u = repere.genre === 'arc' && o.a !== undefined ? (o.a * RAD - repere.a) * repere.r : (o.u ?? 0); // prettier-ignore
      const auSol = o.bas <= 0.001;
      const v = (repere.genre === 'arc' ? y : 0) + o.bas;
      const forme = o.forme ?? 'droite';
      // Une porte au ras du sol : le trou descend sous le mur, sans quoi il resterait un fil à terre.
      const percee = (d: number): Poly => {
        const trou = polyOuverture(forme, u, auSol ? v : v - d, o.l + 2 * d, o.h + (auSol ? d : 2 * d)); // prettier-ignore
        return auSol && forme !== 'ronde' && forme !== 'hexagone' ? [[u - o.l / 2 - d, v - 1], [u + o.l / 2 + d, v - 1], ...trou.slice(2)] : trou; // prettier-ignore
      };
      const perce = percee(0);
      // Sur un mur courbe, le mur s'arrête un doigt sous le cadre : leurs tranches, confondues, se mêlaient.
      trous.push(repere.genre === 'arc' && o.cadre !== false ? percee(0.01) : perce);
      const m = o.porte?.matiere ?? T.porte;
      if (o.cadre !== false) {
        const k = plan.famille === 'vannier' ? 0.07 : 0.1;
        const large = auSol
          ? polyOuverture(forme, u, v, o.l + 2 * k, o.h + k)
          : polyOuverture(forme, u, v - k, o.l + 2 * k, o.h + 2 * k);
        prims.push({ forme: 'plaque', nom: `${o.nom}.cadre`, matiere: T.cadre, repere, contour: large, trous: [perce], e: e + 2 * EPAISSEUR.cadre }); // prettier-ignore
      }
      const milieu = surPlaque(repere, u, v + o.h / 2, 0);
      const n = normalize(sub(surPlaque(repere, u, v + o.h / 2, 1), milieu));
      if (o.croisillons)
        for (const [a, b] of [
          [[u - o.l / 2, v + o.h / 2], [u + o.l / 2, v + o.h / 2]],
          [[u, v], [u, v + o.h]],
        ] as const) // prettier-ignore
          prims.push({ forme: 'tige', nom: `${o.nom}.croisillon`, matiere: T.bois, a: surPlaque(repere, a[0], a[1], 0), b: surPlaque(repere, b[0], b[1], 0), r: 0.02 }); // prettier-ignore
      const dedans = (s: number): boolean =>
        pieceEn(plan, add(milieu, scale(n, s * 0.35))) !== null;
      const [av, ar] = [dedans(1), dedans(-1)];
      ouvertures.push({ nom: o.nom, c: milieu, dehors: av === ar ? null : scale(n, av ? -1 : 1), taille: Math.max(o.l, o.h), porte: o.porte ? o.nom : null }); // prettier-ignore
      if (o.porte) porte(o, o.porte, m, repere, e, u, v, milieu, n);
    }
    prims.push({ forme: 'plaque', nom, matiere, repere, contour, trous, e });
  };

  const porte = (
    o: Ouverture,
    def: DefPorte,
    matiere: Matiere,
    repere: Repere,
    e: number,
    u: number,
    v: number,
    milieu: Vec3,
    n: Vec3,
  ): void => {
    const [vers, cote] = [def.vers ?? 1, def.cote ?? 1];
    // Sens du mur (u croissant), horizontal.
    const du = normalize(sub(surPlaque(repere, u + 0.01, v, 0), surPlaque(repere, u - 0.01, v, 0)));
    const ecart = def.genre === 'iris' ? 0 : e / 2 + EPAISSEUR.cadre + EPAISSEUR.battant / 2 + JEU;
    const deb = def.genre === 'iris' ? 0 : 0.04;
    const auSol = o.bas <= 0.001;
    const pied = v3(milieu.x, milieu.y - o.h / 2, milieu.z);
    const forme = o.forme ?? 'droite';
    const contourEn = (cu: number, cv: number): Poly =>
      polyOuverture(forme, cu, cv - (auSol ? -0.015 : deb), o.l + 2 * deb, o.h + deb + (auSol ? -0.015 : deb)); // prettier-ignore
    let battant: PorteCompilee['battant'];
    let ouvert: PoseBattant | null = null;
    if (def.genre === 'coulissante' && repere.genre === 'arc') {
      // Porte courbe : elle tourne autour de l'axe du mur.
      const r = repere.r + vers * (ecart + JEU_COURBE);
      const cu = u * (r / repere.r);
      battant = { forme: 'plaque', repere: { ...repere, r }, contour: contourEn(cu, pied.y), trous: [], e: EPAISSEUR.battant }; // prettier-ignore
      ouvert = { axe: [repere.cx, repere.cz], angle: (cote * (o.l + 0.22)) / r, glisse: v3() };
    } else {
      const centre = add(pied, scale(n, vers * ecart));
      battant = {
        forme: 'plaque',
        repere: { genre: 'plan', o: centre, u: du, v: HAUT, n },
        contour: contourEn(0, 0),
        trous: [],
        e: def.genre === 'iris' ? 0.05 : EPAISSEUR.battant,
      };
      if (def.genre === 'coulissante')
        ouvert = { axe: [0, 0], angle: 0, glisse: scale(du, cote * (o.l + 0.22)) };
      else if (def.genre === 'battante') {
        const demi = o.l / 2 + deb;
        const gond = add(centre, scale(du, cote * (demi + 0.06)));
        // Le long d'un mur courbe, le battant suit la rondeur au lieu de rester en l'air.
        const pli = repere.genre === 'arc' ? 2 * Math.asin(Math.min(1, (demi + 0.06) / repere.r)) : 0; // prettier-ignore
        const angle = Math.PI + vers * pli;
        // Du mur vers l'air : à un quart de tour, le battant pointe du côté `vers`.
        const bras = scale(du, -cote);
        const quart = v3(-bras.z, 0, bras.x);
        const sens = Math.sign(quart.x * n.x * vers + quart.z * n.z * vers) || 1;
        ouvert = { axe: [gond.x, gond.z], angle: sens * angle, glisse: v3() };
      }
    }
    const poignee = add(add(pied, scale(du, -cote * o.l * 0.32)), add(scale(n, vers * ecart), v3(0, Math.min(0.75, o.h / 2)))); // prettier-ignore
    portes.push({ nom: o.nom, def, matiere, battant, ouvert, c: pied, n, u: du, l: o.l, h: o.h, poignee }); // prettier-ignore
    for (const s of [1, -1] as const) {
      const p = add(pied, scale(n, s * 0.62));
      places.push({ id: `${o.nom}.${s > 0 ? 'av' : 'ar'}`, genre: 'seuil', p: [p.x, p.y, p.z], cap: Math.atan2(-s * n.z, -s * n.x) / RAD, piece: pieceEn(plan, add(p, v3(0, 0.5))) }); // prettier-ignore
    }
  };

  const poser = (e: Element): void => {
    if (noms.has(e.nom)) throw new Error(`${plan.id} : deux éléments nommés « ${e.nom} »`);
    noms.add(e.nom);
    switch (e.genre) {
      case 'mur': {
        const [a, b] = [v3(e.de[0], e.y, e.de[1]), v3(e.a[0], e.y, e.a[1])];
        const u = normalize(sub(b, a));
        const L = Math.hypot(b.x - a.x, b.z - a.z);
        const s = e.epaule ?? e.h / 2;
        const haut: Poly =
          e.sommet === 'pignon'
            ? [[L, s], [L / 2, e.h], [0, s]] // prettier-ignore
            : e.sommet === 'arche'
              ? Array.from({ length: 21 }, (_, i): Point2 => {
                  const k = 1 - i / 10;
                  return [(L * (1 + k)) / 2, s + (e.h - s) * (1 - k * k)];
                })
              : [[L, e.h], [0, e.h]]; // prettier-ignore
        const repere: Repere = { genre: 'plan', o: a, u, v: HAUT, n: v3(u.z, 0, -u.x) };
        percer(e.nom, e.matiere ?? T.mur, repere, [[0, 0], [L, 0], ...haut], e.e ?? EPAISSEUR.mur, e.y, e.ouvertures ?? []); // prettier-ignore
        break;
      }
      case 'murCourbe': {
        const repere: Repere = { genre: 'arc', cx: e.c[0], cz: e.c[1], r: e.r, a: e.a0 * RAD };
        const L = (e.a1 - e.a0) * RAD * e.r;
        percer(e.nom, e.matiere ?? T.mur, repere, [[0, e.y], [L, e.y], [L, e.y + e.h], [0, e.y + e.h]], e.e ?? EPAISSEUR.mur, e.y, e.ouvertures ?? []); // prettier-ignore
        break;
      }
      case 'plancher':
      case 'plafond': {
        const ep = e.e ?? EPAISSEUR.plancher;
        const y = e.genre === 'plancher' ? e.y - ep / 2 : e.y + ep / 2;
        const repere: Repere = { genre: 'plan', o: v3(0, y, 0), u: v3(1, 0, 0), v: v3(0, 0, 1), n: HAUT }; // prettier-ignore
        prims.push({ forme: 'plaque', nom: e.nom, matiere: e.matiere ?? (e.genre === 'plancher' ? T.sol : T.plafond), repere, contour: polyContour(e.contour), trous: (e.trous ?? []).map(polyContour), e: ep }); // prettier-ignore
        break;
      }
      case 'toit': {
        const [ep, matiere] = [e.e ?? EPAISSEUR.toit, e.matiere ?? T.toit];
        if (e.forme === 'pans') {
          const [L, l] = [e.a[0] - e.de[0], (e.a[1] - e.de[1]) / 2];
          const pente = Math.hypot(l, e.h);
          for (const s of [1, -1]) {
            const v = v3(0, e.h / pente, (s * l) / pente);
            const u = v3(1, 0, 0);
            const o = v3(e.de[0], e.y, s > 0 ? e.de[1] : e.a[1]);
            const n = scale(cross(u, v), -s);
            prims.push({ forme: 'plaque', nom: `${e.nom}.${s > 0 ? 'a' : 'b'}`, matiere, repere: { genre: 'plan', o, u, v, n }, contour: [[0, 0], [L, 0], [L, pente], [0, pente]], trous: [], e: ep }); // prettier-ignore
          }
          break;
        }
        const n = e.forme === 'cone' ? 1 : 16;
        const profil = Array.from({ length: n + 1 }, (_, i): Point2 => {
          const k = 1 - i / n;
          return [e.r * k, e.y + e.h * (e.forme === 'cone' ? 1 - k : 1 - k * k)];
        });
        const part = e.a0 !== undefined && e.a1 !== undefined ? { a0: e.a0 * RAD, a1: e.a1 * RAD } : {}; // prettier-ignore
        prims.push({ forme: 'tour', nom: e.nom, matiere, cx: e.c[0], cz: e.c[1], profil, e: ep, ...part }); // prettier-ignore
        break;
      }
      case 'escalier':
        escalier(e);
        break;
      case 'echelle': {
        const l = e.largeur ?? 0.5;
        const cap = versAngle(e.cap);
        const cote = cross(cap, HAUT);
        const pied = v3(e.pied[0], e.y0, e.pied[1]);
        const m = e.matiere ?? T.bois;
        const pt = (z: number, y: number): Vec3 => add(add(pied, scale(cote, z)), v3(0, y));
        const H = e.y1 - e.y0;
        // Les montants dépassent pour s'y tenir, sans barrer le palier.
        for (const s of [-1, 1]) {
          prims.push({ forme: 'tige', nom: `${e.nom}.montant`, matiere: m, a: pt((s * l) / 2, 0), b: pt((s * l) / 2, H - 0.03), r: 0.03 }); // prettier-ignore
          prims.push({ forme: 'tige', nom: `${e.nom}.crosse`, matiere: m, a: pt((s * l) / 2, H), b: pt((s * l) / 2, H + 0.5), r: 0.03, seulement: 'dessin' }); // prettier-ignore
        }
        for (let y = 0.2; y < H; y += 0.25)
          prims.push({ forme: 'tige', nom: `${e.nom}.barreau`, matiere: m, a: pt(-l / 2, y), b: pt(l / 2, y), r: 0.02, seulement: 'dessin' }); // prettier-ignore
        // Contact lisse : on ne bute pas sur chaque barreau.
        prims.push({ forme: 'plaque', nom: `${e.nom}.plan`, matiere: m, repere: { genre: 'plan', o: pied, u: cote, v: HAUT, n: cap }, contour: [[-l / 2, 0], [l / 2, 0], [l / 2, H], [-l / 2, H]], trous: [], e: 0.04, seulement: 'contact' }); // prettier-ignore
        echelles.push({ nom: e.nom, pied, cap, y1: e.y1, largeur: l });
        break;
      }
      case 'meuble': {
        const m = MEUBLES[e.type];
        if (!m) throw new Error(`${plan.id} : meuble inconnu « ${e.type} »`);
        const [q, o] = [versCap(e.cap), v3(...e.p)];
        for (const f of m.formes) prims.push({ ...deplacer(f, q, o), nom: e.nom, matiere: f.matiere }); // prettier-ignore
        const vus: Partial<Record<string, number>> = {};
        for (const p of m.places ?? []) {
          const w = add(o, qRot(q, v3(...p.p)));
          const i = (vus[p.genre] = (vus[p.genre] ?? 0) + 1);
          places.push({ id: `${e.nom}.${p.genre}${i > 1 ? i : ''}`, genre: p.genre, p: [w.x, w.y, w.z], cap: e.cap + p.cap, piece: pieceEn(plan, add(w, v3(0, 0.1))) }); // prettier-ignore
        }
        break;
      }
      case 'objet':
        objets.push({ nom: e.nom, recette: e.recette, p: v3(...e.p), cap: e.cap ?? 0, echelle: e.echelle ?? 1 }); // prettier-ignore
        break;
      case 'bloc':
        prims.push({ forme: 'bloc', nom: e.nom, matiere: e.matiere ?? T.bois, c: v3(e.p[0], e.p[1] + e.t[1] / 2, e.p[2]), demi: v3(e.t[0] / 2, e.t[1] / 2, e.t[2] / 2), q: versCap(e.cap ?? 0), arrondi: e.arrondi ?? 0 }); // prettier-ignore
        break;
      case 'tige':
        prims.push({ forme: 'tige', nom: e.nom, matiere: e.matiere ?? T.bois, a: v3(...e.a), b: v3(...e.b), r: e.r }); // prettier-ignore
    }
  };

  const escalier = (e: Extract<Element, { genre: 'escalier' }>): void => {
    const H = e.y1 - e.y0;
    const n = Math.max(1, Math.round(H / (e.marche_m ?? 0.1)));
    const m = H / n;
    const matiere = e.matiere ?? T.escalier;
    const pts: Vec3[] = [];
    if (e.forme === 'droit') {
      const u = versAngle(e.cap);
      const L = e.longueur;
      const dessin: Point2[] = [[0, 0], [L, 0]]; // prettier-ignore
      for (let i = n; i > 0; i--) dessin.push([(L * i) / n, i * m], [(L * (i - 1)) / n, i * m]);
      const lisse: Poly = [[0, 0], [L, 0], [L, H], [L - L / n / 2, H], [0, m / 2]]; // prettier-ignore
      const repere: Repere = { genre: 'plan', o: v3(e.pied[0], e.y0, e.pied[1]), u, v: HAUT, n: cross(u, HAUT) }; // prettier-ignore
      prims.push({ forme: 'plaque', nom: e.nom, matiere, repere, contour: m <= MARCHE_LISSE_M ? lisse : dessin, trous: [], e: e.largeur, dessin }); // prettier-ignore
      const k = Math.max(2, Math.ceil(L / 0.8));
      for (let i = 0; i <= k; i++) pts.push(add(v3(e.pied[0], e.y0 + (H * i) / k, e.pied[1]), scale(u, (L * i) / k))); // prettier-ignore
      pts.unshift(add(pts[0]!, scale(u, -0.45)));
      pts.push(add(pts.at(-1)!, scale(u, 0.45)));
    } else {
      const h = { forme: 'helice' as const, cx: e.c[0], cz: e.c[1], r0: e.r0, r1: e.r1, a0: e.a0 * RAD, a1: e.a1 * RAD, y0: e.y0, y1: e.y1, marche: m, e: e.plein === false ? 0.2 : 0 }; // prettier-ignore
      prims.push({ ...h, nom: e.nom, matiere });
      const r = (e.r0 + e.r1) / 2;
      const total = h.a1 - h.a0;
      const k = Math.max(2, Math.ceil((Math.abs(total) * r) / 0.7));
      const s = Math.sign(total);
      const pt = (a: number, y: number): Vec3 => v3(e.c[0] + r * Math.cos(a), y, e.c[1] + r * Math.sin(a)); // prettier-ignore
      for (let i = 0; i <= k; i++) pts.push(pt(h.a0 + (total * i) / k, i === k ? e.y1 : Math.max(e.y0, ligneHelice(h, (Math.abs(total) * i) / k) - m / 2))); // prettier-ignore
      pts.unshift(pt(h.a0 - (s * 0.45) / r, e.y0));
      pts.push(pt(h.a1 + (s * 0.45) / r, e.y1));
    }
    pts.forEach((p, i) => {
      const id = (j: number): string => `${e.nom}.${j === 0 ? 'bas' : j === pts.length - 1 ? 'haut' : j}`; // prettier-ignore
      noeuds.push({ id: id(i), p: [p.x, p.y, p.z] });
      if (i) passages.push({ de: id(i - 1), vers: id(i), ...(m > MARCHE_LISSE_M ? { saut: true } : {}) }); // prettier-ignore
    });
  };

  for (const e of plan.elements) poser(e);
  for (const p of portes)
    for (const s of ['av', 'ar']) {
      const x = places.find((q) => q.id === `${p.nom}.${s}`)!;
      noeuds.push({ id: x.id, p: x.p });
    }
  for (const p of portes) passages.push({ de: `${p.nom}.av`, vers: `${p.nom}.ar`, porte: p.nom });

  const boites = prims.map(boiteDe);
  const tout = [...boites];
  for (const p of portes)
    if (p.ouvert) {
      const b = boiteDe(p.battant);
      for (const x of [b.bas.x, b.haut.x])
        for (const z of [b.bas.z, b.haut.z])
          for (const y of [b.bas.y, b.haut.y]) {
            const q = bouger(p.ouvert, 1, v3(x, y, z));
            tout.push({ bas: q, haut: q });
          }
    }
  const min = (k: 'x' | 'y' | 'z'): number => Math.min(...tout.map((b) => b.bas[k]));
  const max = (k: 'x' | 'y' | 'z'): number => Math.max(...tout.map((b) => b.haut[k]));
  const [bas, haut] = [v3(min('x'), min('y'), min('z')), v3(max('x'), max('y'), max('z'))];
  return {
    plan,
    famille: plan.famille,
    prims,
    boites,
    portes,
    ouvertures,
    echelles,
    objets,
    places,
    noeuds,
    passages,
    emprise: Math.max(...tout.flatMap((b) => [b.bas, b.haut]).map((q) => Math.hypot(q.x, q.z))),
    hauteur: haut.y,
    centre: scale(add(bas, haut), 0.5),
    rayon: Math.hypot(haut.x - bas.x, haut.y - bas.y, haut.z - bas.z) / 2,
  };
}

/** Une forme de meuble, tournée puis posée. */
function deplacer(f: Forme3, q: Quat, o: Vec3): Forme3 {
  switch (f.forme) {
    case 'bloc':
      return { ...f, c: add(o, qRot(q, f.c)), q: qMul(q, f.q) };
    case 'tige':
      return { ...f, a: add(o, qRot(q, f.a)), b: add(o, qRot(q, f.b)) };
    case 'tour': {
      const c = add(o, qRot(q, v3(f.cx, 0, f.cz)));
      return { ...f, cx: c.x, cz: c.z, profil: f.profil.map(([r, y]): Point2 => [r, y + o.y]) };
    }
    default:
      throw new Error(`Un meuble ne contient pas de ${f.forme}`);
  }
}
