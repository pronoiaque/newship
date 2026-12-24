/**
 * Quenouille (EVO-12) : un bâton, une masse de bois noir, et deux mètres de fibres brutes. Un moteur
 * allumé trop près y met le feu, à une date que l'on retient ; le front fait le tour en trois minutes et
 * découvre l'entrée du Cœur. Moteur coupé, le manteau reste, et l'on s'y enfonce jusqu'à la taille.
 */
import { BOURRE } from '../../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, v3 } from '../../../physics/vec3';
import { type Groupe, type Lampe, Outil } from './outil';
import { Barre, type Element, Paroi, type Pt } from './tournage';

const Q = BOURRE.quenouille;
const DEG = Math.PI / 180;
/** Masse de bois : demi-hauteur, milieu, salle du Cœur (m). */
const MASSE = { demi: 48, y: 2, coeur: 14, graine: 5 };
/** Entrée du Cœur : un puits évasé, sous le manteau. */
const PUITS = { a: -30 * DEG, demi: 0.09, y: 2 };
/** Largeur du front, et du bord des clairières (m). */
export const BANDE_M = 4;

const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const angle = (a: Vec3, b: Vec3): number => Math.acos(Math.min(1, Math.max(-1, dot(a, b))));

/** Rayon de la masse à la hauteur `y` : plus ventrue en haut, comme une quenouille garnie. */
function ventre(y: number): number {
  const u = Math.min(1, Math.max(-1, (y - MASSE.y) / MASSE.demi));
  return Q.masse_m * Math.sqrt(1 - u * u) * (1 + 0.14 * u);
}

/** Le feu : une date et un lieu de départ, puis une formule. Rien ne brûle tant qu'il n'y en a pas. */
export class Feu {
  depart: { t: number; d: Vec3 } | null = null;

  constructor(
    /** Épaisseur de fibres au départ, dans une direction (0 à 1). */
    readonly garni: (d: Vec3) => number,
    /** Distance signée à la masse de bois. */
    private readonly masse: (p: Vec3) => number,
  ) {}

  /** Distance déjà parcourue par le front (m). */
  front(t: number): number {
    return this.depart ? (t - this.depart.t) * Q.feu_ms : -1e4;
  }

  /** Part brûlée dans la direction `d` : 0 intact, 1 nu. */
  brule(d: Vec3, t: number): number {
    if (!this.depart || t <= this.depart.t) return 0;
    return lisse((this.front(t) - angle(d, this.depart.d) * Q.arc_m) / BANDE_M);
  }

  /** Épaisseur où l'on ne s'enfonce plus (m). */
  epaisseur(d: Vec3, t: number): number {
    return (Q.manteau_m - Q.enfonce_m) * this.garni(d) * (1 - this.brule(d, t));
  }

  /** Chaleur à hauteur d'homme (0 à 1) : le front, et rien d'autre. */
  ardeur(p: Vec3, t: number): number {
    if (!this.depart || this.masse(p) > 3) return 0;
    const d = normalize(p);
    const b = this.brule(d, t);
    return 4 * b * (1 - b) * this.garni(d);
  }

  /** La tuyère d'une Nasse en `p` : allumée et assez près des fibres, elle y met le feu. */
  souffler(p: Vec3, coque_m: number, poussee: number, t: number): boolean {
    if (this.depart || poussee < 0.02) return false;
    const d = normalize(p);
    if (this.garni(d) < 0.3 || this.masse(p) - coque_m - Q.manteau_m > Q.souffle_m) return false;
    this.depart = { t, d };
    return true;
  }

  eteindre(): void {
    this.depart = null;
  }
}

/** Repère posé sur la masse, dans une direction : x et z au sol, y vers le haut. */
function chantier(d: Vec3): (x: number, y: number, z: number) => Vec3 {
  const e = normalize(cross(v3(0, 1, 0), d));
  const f = cross(d, e);
  return (x, y, z) => {
    const q = normalize(add(d, add(scale(e, x / Q.arc_m), scale(f, z / Q.arc_m))));
    return scale(q, surLaMasse(q) + y);
  };
}

/** Rayon de la masse dans la direction `d` (m). */
export function surLaMasse(d: Vec3): number {
  let r = Q.masse_m;
  const c = Math.hypot(d.x, d.z);
  let [a, b] = [0, MASSE.demi + 6];
  for (let i = 0; i < 40; i++) {
    r = (a + b) / 2;
    const dedans = Math.abs(d.y * r - MASSE.y) < MASSE.demi && c * r < ventre(d.y * r);
    if (dedans) a = r;
    else b = r;
  }
  return r;
}

/** Rayon des clairières peignées autour des lieux (m). */
const CLAIRIERES: Record<string, number> = { qu1: 4, qu2: 17, qu4: 6, qu5: 6, qu6: 5 };
/** Vieux brûlis, qui se sont éteints seuls : latitude, longitude (°), rayon (m). On s'y pose sans risque. */
const BRULIS = [[38, -150, 11], [-8, 172, 12], [48, 15, 11]] as const; // prettier-ignore

/** `lieux` : direction de chaque lieu ; on y a peigné les fibres. */
export function batirQuenouille(
  lieux: ReadonlyMap<string, Vec3>,
): Outil & { options: { feu: Feu } } {
  const clairieres = Object.entries(CLAIRIERES).flatMap(([id, r]) => {
    const d = lieux.get(id);
    return d ? [{ id, r, d: normalize(d) }] : [];
  });
  for (const [lat, lon, r] of BRULIS) {
    const c = Math.cos(lat * DEG);
    const d = v3(c * Math.cos(lon * DEG), Math.sin(lat * DEG), c * Math.sin(lon * DEG));
    clairieres.push({ id: '', r, d });
  }
  const garni = (d: Vec3): number => {
    let g = 1;
    for (const c of clairieres) g = Math.min(g, lisse((angle(d, c.d) * Q.arc_m - c.r) / BANDE_M));
    return g;
  };

  const n = 40;
  const dehors: Pt[] = Array.from({ length: n + 1 }, (_, i) => {
    const y = MASSE.y - MASSE.demi * Math.cos((Math.PI * i) / n);
    return [i % n ? ventre(y) : 0, y];
  });
  const salle: Pt[] = Array.from({ length: 25 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI * i) / 24;
    return [i % 24 ? MASSE.coeur * Math.cos(a) : 0, MASSE.coeur * Math.sin(a)];
  });
  const boule: Pt[] = salle.map(([r, y]) => [(r * MASSE.graine) / MASSE.coeur, (y * MASSE.graine) / MASSE.coeur]); // prettier-ignore
  const pleine = new Paroi('sombre', [dehors]);
  const trou = { r: [MASSE.coeur - 3, 60], y: [-PUITS.y, PUITS.y], a: PUITS.a, demi: PUITS.demi } as const; // prettier-ignore
  const tourne = (l: readonly Pt[], y0: number): Pt[] => l.map(([r, y]) => [r, y0 + y] as const);
  const fixes: Element[] = [
    new Paroi('sombre', [dehors, salle], { cotes: 96, trous: [trou] }),
    // Le bâton : la pointe que l'on pique en terre, et la tête où l'on noue le ruban.
    new Paroi('bois', [tourne([[0, 0], [0.6, 0], [1.4, 8], [2, 24], [3, 26], [3, 28], [2, 30], [2.2, 44], [3.6, 47], [3.6, 49], [2.4, 51], [2.4, 58], [0, 58]], -98)], { cotes: 28, pas: 3 }), // prettier-ignore
    new Paroi('bois', [tourne([[0, 0], [2.4, 0], [2.4, 6], [3.6, 8], [3.6, 10], [2, 13], [1.8, 24], [3, 26], [4, 29], [3.6, 32], [2, 34], [0, 35]], 45)], { cotes: 28, pas: 3 }), // prettier-ignore
    new Paroi('laine', [boule], { cotes: 32 }),
  ];
  const lampes: Lampe[] = [];
  const pol = (r: number, a: number, y: number): Vec3 => v3(r * Math.cos(a), y, r * Math.sin(a));

  // Au Cœur : une graine de saule, sur sa boule de fibre, et la pousse qui en sort.
  const g = pol(MASSE.graine, PUITS.a + 0.5, 0);
  const vers = (h: number, x: number, y: number): Vec3 => add(scale(normalize(g), MASSE.graine + h), v3(-Math.sin(PUITS.a + 0.5) * x, y, Math.cos(PUITS.a + 0.5) * x)); // prettier-ignore
  fixes.push(new Barre('lueur', vers(0.15, 0, -0.25), vers(0.15, 0, 0.25), 0.22, 0.12));
  fixes.push(new Barre('clair', vers(0.1, 0, 0), vers(1.3, 0.15, 0.1), 0.05, 0.03));
  for (const s of [-1, 1]) fixes.push(new Barre('clair', vers(1.2, 0.15, 0.1), vers(1.7, 0.15 + s * 0.4, 0.2), 0.03, 0.02)); // prettier-ignore
  lampes.push({ ...vers(1.2, 0, 0), force: 0.3 });
  for (const a of [70, 190]) {
    const p = pol(MASSE.coeur - 0.6, PUITS.a + a * DEG, 0);
    fixes.push(new Barre('lueur', p, add(p, v3(0, 0.01, 0)), 0.25));
    lampes.push(p);
  }

  const place = new Map(clairieres.map((c) => [c.id, chantier(c.d)]));
  // Le Séchoir : deux portiques, des cordes, et des mèches qui pendent.
  const s = place.get('qu4');
  if (s) {
    for (const x of [-4, 4]) for (const z of [4, 6.5]) fixes.push(new Barre('bois', s(x, -0.4, z), s(x * 0.9, 3.6, 5.2), 0.14, 0.1)); // prettier-ignore
    for (const [y, z] of [
      [3.5, 5.2],
      [2.4, 4.75],
      [2.4, 5.7],
    ] as const) {
      fixes.push(new Barre('fil', s(-3.8, y, z), s(3.8, y, z), 0.05));
      for (let i = 0; i < 7; i++) fixes.push(new Barre('laine', s(-3 + i, y, z), s(-3 + i, y - 0.9 - 0.3 * ((i * 7) % 3), z), 0.09, 0.16)); // prettier-ignore
    }
  }
  // La Hutte du cardeur : six perches, et son peigne géant fiché devant.
  const h = place.get('qu5');
  if (h) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * Math.PI + 0.5;
      fixes.push(new Barre('bois', h(2.4 * Math.cos(a), -0.4, 6 + 2.4 * Math.sin(a)), h(-0.35 * Math.cos(a), 4.2, 6 - 0.35 * Math.sin(a)), 0.13, 0.08)); // prettier-ignore
    }
    fixes.push(new Barre('bronze', h(-5.2, 0.5, -3), h(-5.2, 0.5, 3), 0.28));
    for (let i = 0; i < 9; i++) fixes.push(new Barre('bronze', h(-5.2, 0.5, -2.8 + i * 0.7), h(-5.6, 3.4, -2.8 + i * 0.7), 0.12, 0.03)); // prettier-ignore
  }
  // Le Fil d'allumage : il court au sol, et son bout rougeoie.
  const f = place.get('qu6');
  if (f)
    for (let i = 0; i < 12; i++) {
      const en = (k: number): Vec3 => f(-4 + k * 0.7, 0.06, 4.5 + Math.sin(k * 0.9) * 0.8);
      fixes.push(new Barre(i ? 'fil' : 'lueur', en(i), en(i + 1), 0.07));
    }

  const feu = new Feu(garni, (p) => pleine.distance(p));
  const manteau: Groupe = {
    nom: 'manteau',
    elements: [],
    distance: (p, t) => {
      const b = pleine.distance(p);
      if (b > 6) return b - Q.manteau_m;
      const e = feu.epaisseur(normalize(p), t);
      // Une peau : les fibres bouchent l'entrée, elles ne remplissent pas le Cœur.
      return e < 0.02 ? Math.max(0.5, b) : Math.max(b - e, -0.6 - b) / 1.45;
    },
  };
  const outil = new Outil(
    'quenouille',
    [{ nom: 'masse', elements: fixes }, manteau],
    new Map([['qu3', pol(MASSE.graine, PUITS.a, 0)]]),
    lampes,
    {
      feu,
      survol: () => 100,
      semis_m: 58,
      dedans: (p) => pleine.distance(p) < -1.5,
      // Le décor reste dans les clairières : ailleurs, le feu le laisserait en l'air.
      passage: (p) => pleine.distance(p) < -1 || garni(normalize(p)) > 0.01 || Math.hypot(p.x, p.z) < 8, // prettier-ignore
      gravite: (p, mu) => {
        const r = Math.max(length(p), 1e-3);
        return scale(p, -Math.min(Q.pesanteur_ms2, mu / r) / r);
      },
    },
  );
  return outil as Outil & { options: { feu: Feu } };
}
