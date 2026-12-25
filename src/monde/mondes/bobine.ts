/**
 * Bobine (EVO-12) : la pesanteur suit les fils. Cinq grands fils font le tour de la lune ; l'Écheveau
 * (bo1) en est un nœud qui touche le sol, la Spirale (bo3) mène au pôle, d'où un fil monte jusqu'à
 * eux. Sous terre, le Nœud premier (bo2) et la Chambre d'écheveau (bo5), sans haut ni bas.
 */
import { CHAMPS, PETITS } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { qConj, qRot } from '../../physics/quat';
import { type Cavite, type ContexteCreusements, Creusements, type P3, type PlanCreusements } from '../forme/creusements'; // prettier-ignore
import type { Ecorce } from '../forme/formes';
import { gradient, rotX, rotY, sdCapsule, sdTore } from '../forme/sdf';
import type { Rails } from '../rails';
import {
  type Corde,
  barre,
  cercle,
  ouvrage,
  ouvragesCorde,
  lampesAuSol,
  trefle,
} from './petitsCorps';
import { type Ouvrage, Structures } from './structures';

const B = PETITS.bobine;
const FILS = [0, 1, 2, 3, 4].map((i) => ({ incl: 0.35 + i * 0.55, rot: i * 1.2 }));
const RAYON_FIL = 2.5;
const SUD: Vec3 = { x: 0, y: -1, z: 0 };

/** Fil de rappel (bo4) : tendu vers Osier, tant qu'Osier est levée ; sinon il traîne à l'horizon. */
export class Rappel {
  constructor(
    readonly tete: Vec3,
    private readonly rails: Rails,
  ) {}

  /** Direction du fil à l'instant `t`, repère du corps. */
  vers(t: number): Vec3 {
    const o = sub(this.rails.position('osier', t), this.rails.position('bobine', t));
    const d = normalize(sub(qRot(qConj(this.rails.rotation('bobine', t)), o), this.tete));
    const n = normalize(this.tete);
    const leve = dot(d, n);
    // Jamais plus bas que 8° : sous l'horizon d'Osier, le fil reste au-dessus des têtes.
    return leve > 0.14 ? d : normalize(add(normalize(sub(d, scale(n, leve))), scale(n, 0.141)));
  }

  sdf(p: Vec3, t: number): number {
    const loin = length(sub(p, this.tete)) - B.rappel_m;
    if (loin > 2) return loin;
    return sdCapsule(p, this.tete, add(this.tete, scale(this.vers(t), B.rappel_m)), 0.12 + B.battement_m); // prettier-ignore
  }
}

/** Les salles : une rampe à ciel ouvert, bo2, un couloir qui descend, bo5. */
function planBobine(c: ContexteCreusements, bo2: Vec3, places: Places): PlanCreusements {
  const plan: PlanCreusements = { elements: [], sites: [], etapes: {}, strates: [[0.2, 0.17, 0.28], [0.4, 0.34, 0.47]] }; // prettier-ignore
  const rep = c.repere(bo2);
  const [ca, sa] = [Math.cos(places.azimut), Math.sin(places.azimut)];
  const q = (s: number, y: number): P3 => [ca * s, y, sa * s];
  const sol = (s: number): number => c.sol(rep.dir(ca * s, sa * s));
  const h0 = sol(0);
  const fin = B.rampe_m;
  const s2 = fin + 6 + B.salle_m;
  const fond = Math.min(...[0, fin, s2 - 6, s2, s2 + 6].map(sol)) - B.profond_m;
  plan.elements.push(
    c.poser({
      type: 'tranchee',
      nom: 'noeud-rampe',
      genre: 'rampe',
      centre: bo2,
      // Le palier du bas évite une marche : le tunnel ne commence qu'une fois la pente finie.
      axe: [0, 0.25, 0.5, 0.75, 1, 1.14].map((u) => q(fin * u, h0 + (fond - h0) * Math.min(1, u))),
      demiLargeur: 1.9,
      pente: 2.4,
      relief: 0.5,
      remblai: 0,
    }),
  );
  const s3 = s2 + B.salle_m - 2;
  const s4 = s3 + B.couloir_m;
  const bas = fond - B.couloir_bas_m;
  const s5 = s4 + B.chambre_m - 0.7;
  const vides: Cavite['vides'] = [
    { forme: 'tube', a: q(fin + 2, fond), b: q(s2, fond), ra: 2, rb: 2 },
    { forme: 'salle', c: q(s2, fond), r: [B.salle_m, 5.5, B.salle_m] },
    { forme: 'tube', a: q(s3, fond), b: q(s4, bas), ra: 2, rb: 2 },
    // Le plancher de la chambre est cinq mètres sous le couloir : on y entre en flottant.
    { forme: 'salle', c: q(s5, bas - 5), r: [B.chambre_m, 8, B.chambre_m] },
  ];
  plan.elements.push(c.poser({ type: 'cavite', nom: 'noeud-premier', centre: bo2, vides, piliers: [] })); // prettier-ignore
  const pt = (s: number, y: number, cote = 0): Vec3 =>
    scale(rep.dir(ca * s - sa * cote, sa * s + ca * cote), c.R + y);
  places.noeud = pt(s2, fond + 4.3);
  places.solNoeud = pt(s2 - 5, fond);
  places.porte = pt(s4, bas);
  places.coeur = pt(s5, bas - 0.4);
  places.pt = (s, y, cote) => pt(s5 + s, bas + y, cote);
  places.etapes = [pt(0, h0), pt(fin, fond), places.solNoeud, pt(s2 - 1, fond, 5), pt(s3, fond), places.porte]; // prettier-ignore
  const c5 = (s: number, cote: number): Vec3 => pt(s5 + s, bas - 5, cote);
  places.lampes = [pt(fin + 5, fond, 1.4), pt(s2 - 4, fond, 5.5), pt(s2 + 4, fond, -5.5), pt(s3 + 1.5, fond, 1.3), c5(-5, 6), c5(-5, -6), c5(6, 5), c5(6, -5)]; // prettier-ignore
  plan.sites.push({ lieu: 'bo2', p: places.solNoeud }, { lieu: 'bo5', p: places.coeur });
  plan.etapes = Object.fromEntries(places.etapes.map((p, i) => [`noeud-${i}`, p]));
  return plan;
}

interface Places {
  azimut: number;
  noeud: Vec3;
  solNoeud: Vec3;
  porte: Vec3;
  coeur: Vec3;
  /** Point de la chambre : le long du couloir, en hauteur, de côté. */
  pt: (s: number, y: number, cote: number) => Vec3;
  etapes: Vec3[];
  /** Pieds des lampes : la salle, le bas du couloir, la chambre. */
  lampes: Vec3[];
}

/** Grand fil : les points mêmes que le tore du contact. */
function grandFil(f: (typeof FILS)[number], i: number, rayon: number): Corde {
  const n = 180;
  const points = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * 2 * Math.PI;
    return rotY(rotX({ x: rayon * Math.cos(a), y: 0, z: rayon * Math.sin(a) }, -f.incl), -f.rot);
  });
  return { nom: `grand-fil-${i}`, points, rayon: RAYON_FIL, ferme: true };
}

export function habillerBobine(e: Ecorce, lieux: ReadonlyMap<string, Vec3>, rails: Rails): void {
  const R = e.rayon;
  const lieu = (id: string): Vec3 => normalize(lieux.get(id)!);
  const nu = (d: Vec3): number => e.hauteurSansCreusements(d, 0);
  const places = { azimut: 2.2 } as Places;
  const creux = new Creusements(R, nu, (c) => planBobine(c, lieu('bo2'), places));
  e.creusements = creux;
  const sol = (d: Vec3, h: number): Vec3 => scale(d, R + creux.hauteur(d, nu(d)) + h);

  // --- Fils qui portent ---
  const rf = R * 1.45;
  const grands = FILS.map((f, i) => grandFil(f, i, rf));
  const sdGrands = (p: Vec3): number =>
    FILS.reduce((s, f) => Math.min(s, sdTore(rotX(rotY(p, f.rot), f.incl), rf, RAYON_FIL)), Infinity); // prettier-ignore

  // L'Écheveau, debout : son axe est couché, sa corde plonge dans le sol et en ressort.
  const bo1 = lieu('bo1');
  const { grand_m, petit_m, corde_m, enfoui_m } = B.echeveau;
  const est = normalize(cross({ x: 0, y: 1, z: 0 }, bo1));
  const haut1 = grand_m + petit_m + corde_m;
  const echeveau: Corde = {
    nom: 'echeveau',
    points: trefle(sol(bo1, haut1 - enfoui_m), est, bo1, grand_m, petit_m, 120),
    rayon: corde_m,
    ferme: true,
  };

  // Du pôle, un fil monte au grand fil le plus proche.
  const cible = grands
    .flatMap((g) => g.points)
    .reduce((a, p) => (dot(normalize(p), SUD) > dot(normalize(a), SUD) ? p : a));
  const pied = sol(SUD, -2);
  const montee: Corde = {
    nom: 'montee',
    points: Array.from({ length: 13 }, (_, i) => add(pied, scale(sub(cible, pied), i / 12))),
    rayon: B.montee_m,
    ferme: false,
  };

  // La Chambre d'écheveau : trois fils se croisent ; le premier entre par la porte.
  const { pt } = places;
  const L = B.chambre_m + 3.5;
  const chambre: Corde[] = (
    [
      [pt(-L, -0.75, 0), pt(-4, -0.9, 0), pt(L, 0.6, 0.5)],
      [pt(2.6, 2.4, -L), pt(3, 2.6, L)],
      [pt(-1.5, 9, 3.4), pt(-1.2, -9, 3.6)],
    ] as Vec3[][]
  ).map((points, i) => ({ nom: `chambre-${i}`, points, rayon: 0.7, ferme: false }));

  // La Spirale, à demi enfouie : deux tours et demi jusqu'au pôle.
  const bo3 = lieu('bo3');
  const depart = Math.atan2(bo3.z, bo3.x);
  const large = Math.acos(dot(bo3, SUD));
  const spirale: Corde = {
    nom: 'spirale',
    points: Array.from({ length: 221 }, (_, i) => {
      const u = i / 220;
      const [th, a] = [large * (1 - u) ** 0.8 + 0.012, depart + u * 5 * Math.PI];
      return sol({ x: Math.sin(th) * Math.cos(a), y: -Math.cos(th), z: Math.sin(th) * Math.sin(a) }, 0.05); // prettier-ignore
    }),
    rayon: 0.32,
    ferme: false,
  };

  // Le Nœud premier, pendu au milieu de sa salle.
  const n2 = normalize(places.noeud);
  const cote2 = normalize(sub(places.porte, scale(n2, dot(places.porte, n2))));
  const premier: Corde = {
    nom: 'noeud-premier',
    points: trefle(places.noeud, cross(n2, cote2), n2, 1.75, 0.85, 90),
    rayon: 0.36,
    ferme: true,
    ancienne: true,
  };

  // --- Fil de rappel : un mât, trois haubans, et une tête d'où part le fil ---
  const bo4 = lieu('bo4');
  const m = sol(bo4, 0);
  const tete = add(m, scale(bo4, B.mat_m));
  const est4 = normalize(cross({ x: 0, y: 1, z: 0 }, bo4));
  const nord4 = cross(bo4, est4);
  const mat = ouvrage('rappel-mat', [
    barre(add(m, scale(bo4, -1)), tete, 0.34, 'mat', 0.2),
    ...cercle(tete, bo4, 0.55, 0.1, 10, 'mat'),
    ...cercle(add(m, scale(bo4, 1.2)), bo4, 0.6, 0.12, 10, 'mat'),
    ...[0, 1, 2].map((i) => {
      const a = (i / 3) * 2 * Math.PI + 0.4;
      const d = normalize(add(m, add(scale(est4, 7 * Math.cos(a)), scale(nord4, 7 * Math.sin(a))))); // prettier-ignore
      return barre(sol(d, -0.4), add(m, scale(bo4, B.mat_m * 0.8)), 0.07, 'fil');
    }),
  ]);
  const rappel = new Rappel(tete, rails);

  // Sous terre, quelqu'un a laissé des lampes : on suit la suivante.
  const lueurs = lampesAuSol('lampe', places.lampes);

  // --- Contact, pesanteur ---
  const au = (cs: Corde[]): Ouvrage[] => cs.flatMap((c) => ouvragesCorde(c));
  const surface = new Structures(au([echeveau, montee]), R);
  const dedans = new Structures(au(chambre), R);
  const inertes = new Structures([...au([spirale, premier]), mat, ...lueurs.ouvrages], R);
  // Le mât et ses haubans se dessinent comme tout ouvrage ; les cordes ont leur propre matière.
  e.structures = new Structures([mat, ...lueurs.ouvrages], R);
  e.petit = {
    genre: 'bobine',
    cordes: [...grands, echeveau, montee, ...chambre, spirale, premier],
    rappel,
    veilleuses: { lampes: lueurs.lampes, dessous: (p) => creux.percee(p) < 0 },
  };
  e.ancres = new Map([['bo1', echeveau.points.reduce((a, p) => (length(p) > length(a) ? p : a))]]);
  e.ancres.set('bo1', add(e.ancres.get('bo1')!, scale(bo1, corde_m)));
  e.ajouter(
    (p, t) =>
      Math.min(sdGrands(p), surface.sdf(p), dedans.sdf(p), inertes.sdf(p), rappel.sdf(p, t)),
    rf + RAYON_FIL + 1.5,
  );
  e.exclureVegetation = (p) => surface.sdf(p) < 3 || inertes.sdf(p) < 1 || creux.sansVegetation(p);

  const portee = CHAMPS.bobineRayonFil;
  const porteurs = (p: Vec3): number => Math.min(sdGrands(p), surface.aPortee(p, portee + 1));
  const dansChambre = (p: Vec3): boolean =>
    length(sub(p, places.coeur)) < B.chambre_m - 0.5 && creux.percee(p) < 0.5;
  e.graviteLocale = (p, _t, mu) => {
    if (dansChambre(p))
      return scale(
        gradient((q) => dedans.aPortee(q, 99), p, 0.1),
        -mu / R,
      );
    if (porteurs(p) < portee) return scale(gradient(porteurs, p, 0.1), -mu / R);
    const r = Math.max(length(p), 1);
    return scale(p, -mu / (r * r));
  };
}
