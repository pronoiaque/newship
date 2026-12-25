import { type Vec3, add, length, normalize, scale, sub } from '../../physics/vec3';
import type { Forme } from '../forme/formes';
import type { Monde } from '../monde';
import type { Support } from '../supports';
import { Explorateur, premiereRupture } from './explorateur';
import { type TypePassage, passagesDe } from './passages';

/**
 * Itinéraires à pied (EVO-06 S5) : du Hamac à l'objet qui porte le secret de chaque lieu, en suite
 * de passages. Générés par `tools/itineraires/generer.ts` dans `content/itineraires.json`, relus par
 * les tests (niveau 1 : le sol porte ; niveau 2 : le vrai scaphandre les parcourt) et par
 * `__newship.suivreItineraire(id)`.
 */
export type Point = [number, number, number];

export interface Troncon {
  type: TypePassage;
  nom: string;
  /** Points au sol, repère du corps. Transport (ascenseur) : ses deux bouts. */
  pts: Point[];
  transport?: boolean;
}

export interface Itineraire {
  id: string;
  corps: string;
  /** Lieu atteint ; null pour une promenade (la cime). */
  lieu: string | null;
  nom: string;
  longueur_m: number;
  troncons: Troncon[];
}

export interface FichierItineraires {
  version: 1;
  itineraires: Itineraire[];
}

export const versVec = (p: Point): Vec3 => ({ x: p[0], y: p[1], z: p[2] });
const arrondi = (p: Vec3): Point => [
  Math.round(p.x * 100) / 100,
  Math.round(p.y * 100) / 100,
  Math.round(p.z * 100) / 100,
];

/** Étape d'un plan : aller à pied jusqu'au point, ou traverser un passage (`envers` : à rebours). */
interface Etape {
  passage?: string;
  envers?: boolean;
  vers?: Vec3;
}

/** Tracé allégé : la corde reste praticable, même en s'écartant de 35 cm de chaque côté. */
export function alleger(forme: Forme, pts: readonly Vec3[], cordeMax = 6): Vec3[] {
  const libre = (a: Vec3, b: Vec3): boolean => {
    const d = sub(b, a);
    const up = normalize(a);
    const c = {
      x: up.y * d.z - up.z * d.y,
      y: up.z * d.x - up.x * d.z,
      z: up.x * d.y - up.y * d.x,
    };
    const l = length(c) || 1;
    return [0, -0.35, 0.35].every(
      (k) => premiereRupture(forme, [add(a, scale(c, k / l)), add(b, scale(c, k / l))]) < 0,
    );
  };
  const out = [pts[0]!];
  let i = 0;
  while (i < pts.length - 1) {
    let j = i + 1;
    for (let k = i + 2; k < pts.length && length(sub(pts[k]!, pts[i]!)) <= cordeMax; k++)
      if (libre(pts[i]!, pts[k]!)) j = k;
    out.push(pts[j]!);
    i = j;
  }
  return out;
}

const longueur = (pts: readonly Vec3[]): number =>
  pts.slice(1).reduce((s, p, i) => s + length(sub(p, pts[i]!)), 0);

/** Point d'où l'on lit un support : devant lui, au sol. */
export function devant(forme: Forme, s: Support): Vec3 {
  // Dans une demeure, l'itinéraire s'arrête à la porte.
  const seuil = forme.batis?.seuil(s.lieu);
  if (seuil) return seuil;
  const up = normalize(s.p);
  for (const d of [1.1, 1.5, 0.8, 1.9, 2.3]) {
    const e = new Explorateur(forme, s.p, { pas: 0.5 });
    const o = add(s.p, scale(s.face, d));
    // Le support mural est à hauteur d'yeux : on cherche le sol en dessous.
    let y = 0.6;
    for (let k = 0; k < 40; k++) {
      const v = forme.sdf(add(o, scale(up, y)), 0);
      if (v < 0.01 || y < -3) break;
      y -= v;
    }
    const n = e.proche(add(o, scale(up, y)), 1);
    if (n >= 0) return e.position(n);
  }
  return s.p;
}

export class Generateur {
  private readonly passages;
  private readonly forme: Forme;
  /** Points déjà tracés et rejoués depuis le départ (ou la descente de nacelle). */
  private fait: Vec3[] = [];
  constructor(
    monde: Monde,
    readonly corps: string,
    /** Rejeu d'un tronçon par le vrai scaphandre : où il s'arrête, ou null s'il arrive. */
    private readonly rejouer: (corps: string, pts: Vec3[]) => Vec3 | null,
    private readonly journal: (s: string) => void = () => undefined,
  ) {
    this.passages = new Map(passagesDe(monde, corps).map((p) => [p.id, p]));
    this.forme = monde.formes.get(corps)!;
  }

  /**
   * Grille de 1 m, puis plus fine si l'on ne passe pas (portes et rampes des maisons). Là où le
   * scaphandre bute, le voisinage est interdit et l'on cherche un autre passage.
   */
  private marche(a: Vec3, b: Vec3): void {
    const d = length(sub(a, b));
    for (const pas of d < 160 ? [1, 0.5, 0.35] : [1]) {
      const noeudsMax = pas === 1 ? Math.min(90_000, 4000 + d * 400) : 90_000;
      const e = new Explorateur(this.forme, normalize(add(a, b)), { pas, noeudsMax });
      for (let essai = 0; essai < 40; essai++) {
        const c = e.chemin(a, b);
        if (!c) break;
        const trace = alleger(this.forme, c).map((p) => versVec(arrondi(p)));
        const dernier = this.fait[this.fait.length - 1];
        if (dernier && length(sub(trace[0]!, dernier)) < 0.3) trace.shift();
        // Rejoué depuis le départ : l'élan et l'orientation d'arrivée comptent.
        const tout = [...this.fait, ...trace];
        const bute = this.rejouer(this.corps, tout);
        if (!bute) {
          this.fait = tout;
          return;
        }
        e.interdire(bute, 0.8 * Math.max(pas, 0.5));
      }
    }
    throw new Error('aucun chemin à pied');
  }

  /** Marche longue : jalonnée tous les 70 m environ le long de la ligne droite. */
  private marcheLongue(a: Vec3, b: Vec3): void {
    const d = length(sub(a, b));
    const n = d > 200 ? Math.round(d / 70) : 1;
    let ici = a;
    for (let i = 1; i <= n; i++) {
      const dir = normalize(add(scale(a, 1 - i / n), scale(b, i / n)));
      const jalon = i === n ? b : scale(dir, this.forme.rayon + this.forme.hauteur!(dir, 0));
      try {
        this.marche(ici, jalon);
        ici = this.fait[this.fait.length - 1]!;
      } catch (e) {
        // Jalon mal placé (paroi, eau) : on vise le suivant.
        if (i === n) throw e;
      }
    }
  }

  /** Chaîne les étapes depuis `depart` ; lève une erreur si l'une d'elles est impraticable. */
  tracer(id: string, lieu: string | null, nom: string, depart: Vec3, etapes: Etape[]): Itineraire {
    const troncons: Troncon[] = [];
    this.fait = [];
    let ici = depart;
    let total = 0;
    const ajouter = (type: TypePassage, n: string, pts: Vec3[], transport = false): void => {
      total += longueur(pts);
      troncons.push({
        type,
        nom: n,
        pts: pts.map(arrondi),
        ...(transport ? { transport: true as const } : {}),
      });
      ici = pts[pts.length - 1]!;
    };
    const aPied = (type: TypePassage, n: string, cibles: readonly Vec3[]): void => {
      const debut = this.fait.length;
      for (const c of cibles) this.marcheLongue(this.fait[this.fait.length - 1] ?? ici, c);
      if (this.fait.length > debut) {
        // Les tronçons se touchent : chacun repart du dernier point du précédent.
        ajouter(type, n, this.fait.slice(Math.max(0, debut - 1)));
      }
    };
    for (const e of etapes) {
      if (e.vers) {
        aPied('sentier', 'Sentier', [e.vers]);
        this.journal(`${id} : à pied, ${total.toFixed(0)} m`);
        continue;
      }
      const p = this.passages.get(e.passage!);
      if (!p) throw new Error(`passage inconnu : ${e.passage}`);
      const pts = e.envers ? [...p.points].reverse() : p.points;
      if (length(sub(pts[0]!, ici)) > 2.5) aPied('sentier', 'Sentier', [pts[0]!]);
      if (p.transport) {
        ajouter(p.type, p.nom, pts, true);
        this.fait = [];
      } else aPied(p.type, p.nom, pts.slice(1));
      this.journal(`${id} : ${p.nom}, ${total.toFixed(0)} m`);
    }
    return { id, corps: this.corps, lieu, nom, longueur_m: Math.round(total), troncons };
  }
}
