/**
 * Monuments géants : onze constructions de 14 à 52 m, modelées dans Claude 3D Builds. Ici leur place
 * (chacun reçoit une terrasse vraiment plane), leurs collisions et l'état de leurs commandes, sans
 * moteur de rendu. L'image est dans `src/rendu/monuments.ts`.
 */
import places from '../../content/monuments-places.json';
import donnees from '../../content/monuments.json';
import { MONUMENTS } from '../config/valeurs';
import { type Quat, qConj, qRot } from '../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import type { Forme } from './forme/formes';
import { type Groupe, valeurEn } from './mecanismes';

export type NomMonument = keyof typeof SITES_MONUMENTS;

/** Le lieu que chacun domine. */
export const SITES_MONUMENTS = {
  /** Deux branches qui répondent au Chant. */
  diapason_geant: 'di1',
  /** Au crépuscule, là où passe le vent de l'étoile. */
  girouette: 'li5',
  cadran: 'pe3',
  /** Un sablier pour la cendre. */
  entonnoir: 'ce1',
  /** Il bat à côté de l'horloge qui recule. */
  pendule: 're6',
  orgue: 'so9',
  /** Parmi les métiers géants : un pont qui s'ouvre et se ferme. */
  compas: 'ou8',
  /** Phare de la nuit de Grésil. */
  toupie_phare: 'gs2',
  /** Des sphères de basalte qui descendent et remontent. */
  chapelet: 'es4',
  /** Là où l'on saute déjà trop loin. */
  sas_gravite: 'ha2',
  /** Repère du Hamac, visible de partout. */
  balise_eclipse: 'os12',
} as const;

export const NOMS_MONUMENTS = Object.keys(SITES_MONUMENTS) as NomMonument[];

type P3 = readonly number[];
const vec = (a: P3): Vec3 => v3(a[0]!, a[1]!, a[2]!);

export type Solide =
  | { forme: 'boite'; centre: P3; demi: P3; quat: P3 }
  | { forme: 'cylindre'; a: P3; b: P3; rayon: number };

export interface Commande {
  nom: string;
  geste: string;
  poignee: P3;
  mode: 'maintien' | 'bascule' | 'impulsion';
  temps_s: number;
}

export interface DonneesMonument {
  titre: string;
  periode_s: number;
  hauteur_m: number;
  rayon_m: number;
  groupes: readonly (Groupe & { pilote?: string })[];
  commandes: readonly Commande[];
  collisions: readonly Solide[];
  /** Solides présents seulement quand une commande est entre `de` et `a`. */
  collisions_par_etat?: readonly {
    commande: string;
    de: number;
    a: number;
    formes: readonly Solide[];
  }[];
  /** Plancher porté par le groupe `nacelle`. */
  nacelle?: { plancher_m: number; demi: P3; centre: P3 };
}

export const DONNEES_MONUMENTS = donnees as unknown as Record<NomMonument, DonneesMonument>;

/** Une commande arrêtée par une autre : le cliquet fermé tient le cabestan. */
const BLOQUE: Record<string, { par: string; seuil: number }> = {
  pousser_cabestan: { par: 'cliquet', seuil: 0.5 },
};

export interface MonumentPose {
  nom: NomMonument;
  corps: string;
  lieu: string;
  p: Vec3;
  haut: Vec3;
  /** Côté des commandes, tourné vers le lieu. */
  face: Vec3;
  rayon: number;
  hauteur: number;
}

/** Terrasse plane taillée dans le relief : plan à `r` du centre, fondu entre deux angles. */
export interface Aplat {
  dir: Vec3;
  r: number;
  dedans: number;
  dehors: number;
  /** Pente la plus forte du raccord. */
  raide: number;
  /** La même, du seul côté de `d` : un talus derrière une maison ne gêne pas devant. */
  raideVers?: (d: Vec3) => number;
}

export interface Terrain extends Forme {
  rayon: number;
  hauteur(d: Vec3, t: number): number;
  hauteurSansCreusements(d: Vec3, t: number): number;
  aplanir(a: Aplat): void;
}

/** Place trouvée par `tools/monuments/placer.ts` : directions, rayon de la terrasse, raccord. */
export interface PlaceMonument {
  corps: string;
  lieu: string;
  dir: P3;
  /** Du centre de l'astre au plan de la terrasse (m). */
  r: number;
  face: P3;
  fondu_m: number;
  raide: number;
}

/** Dessus de la dalle (m) : le plus grand solide plat au ras du sol. On l'enterre à fleur. */
export function dalle(def: DonneesMonument): number {
  let mieux = { aire: 0, y: 0 };
  for (const s of def.collisions) {
    const [y, aire] =
      s.forme === 'boite'
        ? [
            s.centre[1]! + s.demi[1]!,
            Math.abs(s.quat[3]!) > 0.999 ? s.demi[0]! * s.demi[2]! * 4 : 0,
          ]
        : [Math.max(s.a[1]!, s.b[1]!), s.a[0] === s.b[0] ? Math.PI * s.rayon ** 2 : 0];
    if (y > 0.05 && y < 0.6 && aire > mieux.aire) mieux = { aire, y };
  }
  return mieux.y;
}

/** Pose tous les monuments et taille leurs terrasses. À appeler avant tout maillage du relief. */
export function dresserMonuments(forme: (corps: string) => Forme | undefined): MonumentPose[] {
  return (Object.entries(places) as unknown as [NomMonument, PlaceMonument][]).flatMap(
    ([nom, l]) => {
      const f = forme(l.corps);
      if (!f || !('aplanir' in f)) return [];
      const sol = f as Terrain;
      const def = DONNEES_MONUMENTS[nom];
      const haut = normalize(vec(l.dir));
      const bord = Math.atan((def.rayon_m + 2) / l.r);
      sol.aplanir({
        dir: haut,
        r: l.r,
        dedans: bord,
        dehors: bord + l.fondu_m / l.r,
        raide: l.raide,
      });
      const p = scale(haut, l.r - Math.max(0, dalle(def) - 0.05));
      const avant = sol.exclureVegetation?.bind(sol);
      const vide = def.rayon_m + 2.5;
      sol.exclureVegetation = (q) => length(sub(q, p)) < vide || (avant?.(q) ?? false);
      const face = normalize(vec(l.face));
      return [{ nom, corps: l.corps, lieu: l.lieu, p, haut, face, rayon: def.rayon_m, hauteur: def.hauteur_m }]; // prettier-ignore
    },
  );
}

/** Point du modèle (x à droite, y en haut, z devant) → repère du corps. Le jeu est main gauche. */
export function versCorps(m: MonumentPose, [x = 0, y = 0, z = 0]: P3): Vec3 {
  const X = cross(m.haut, m.face);
  return add(m.p, add(scale(X, -x), add(scale(m.haut, y), scale(m.face, z))));
}

export function versModele(m: MonumentPose, p: Vec3): Vec3 {
  const d = sub(p, m.p);
  return v3(-dot(d, cross(m.haut, m.face)), dot(d, m.haut), dot(d, m.face));
}

function sdSolide(q: Vec3, s: Solide): number {
  if (s.forme === 'boite') {
    const [x, y, z, w] = s.quat;
    const l = qRot(qConj({ x: x!, y: y!, z: z!, w: w! } as Quat), sub(q, vec(s.centre)));
    const d = v3(Math.abs(l.x) - s.demi[0]!, Math.abs(l.y) - s.demi[1]!, Math.abs(l.z) - s.demi[2]!); // prettier-ignore
    return (
      Math.hypot(Math.max(d.x, 0), Math.max(d.y, 0), Math.max(d.z, 0)) +
      Math.min(Math.max(d.x, d.y, d.z), 0)
    );
  }
  const a = vec(s.a);
  const axe = sub(vec(s.b), a);
  const L = length(axe);
  const u = scale(axe, 1 / L);
  const d = sub(q, a);
  const h = dot(d, u);
  const r = length(sub(d, scale(u, h))) - s.rayon;
  const v = Math.max(-h, h - L);
  return Math.hypot(Math.max(r, 0), Math.max(v, 0)) + Math.min(Math.max(r, v), 0);
}

/** Un monument en marche : ses commandes, de 0 à 1, et ce qu'elles déplacent. */
export class Monument {
  readonly def: DonneesMonument;
  /** Position de chaque commande. */
  readonly u = new Map<string, number>();
  private readonly but = new Map<string, 0 | 1>();
  private readonly sens = new Map<string, 1 | -1>();
  /** Commandes qui reviennent d'elles-mêmes au départ : on peut tourner sans fin. */
  private readonly rondes: ReadonlySet<string>;

  constructor(readonly pose: MonumentPose) {
    this.def = DONNEES_MONUMENTS[pose.nom];
    this.rondes = new Set(
      this.def.commandes
        .filter((c) =>
          this.def.groupes.every((g) => {
            if (g.pilote !== c.nom) return true;
            const d = g.cles.at(-1)![1] - g.cles[0]![1];
            const tours = d / (2 * Math.PI);
            return g.type === 'tourne'
              ? Math.abs(tours - Math.round(tours)) < 0.002
              : Math.abs(d) < 0.002;
          }),
        )
        .map((c) => c.nom),
    );
    this.reinitialiser();
  }

  reinitialiser(): void {
    for (const c of this.def.commandes) this.u.set(c.nom, 0);
    this.but.clear();
    this.sens.clear();
  }

  private bloquee(nom: string): boolean {
    const b = BLOQUE[nom];
    return !!b && (this.u.get(b.par) ?? 0) > b.seuil;
  }

  /** Commande à portée de main et sous le regard. `oeil` et `regard` : repère du corps. */
  offre(oeil: Vec3, regard: Vec3): Commande | null {
    if (length(sub(oeil, this.pose.p)) > this.pose.rayon + 4) return null;
    let mieux: { c: Commande; note: number } | null = null;
    for (const c of this.def.commandes) {
      const d = sub(versCorps(this.pose, c.poignee), oeil);
      const loin = length(d);
      if (loin > MONUMENTS.main_m) continue;
      const vise = dot(d, regard) / Math.max(loin, 1e-6);
      if (vise < 0.35) continue;
      const note = vise - loin * 0.12;
      if (!mieux || note > mieux.note) mieux = { c, note };
    }
    return mieux?.c ?? null;
  }

  texte(c: Commande): string {
    if (this.bloquee(c.nom)) return 'retenu par le cliquet';
    return c.mode === 'maintien' ? `${c.geste} : tenir` : c.geste;
  }

  /** La touche d'action vient d'être pressée. */
  agir(c: Commande): void {
    const u = this.u.get(c.nom)!;
    if (c.mode === 'bascule') this.but.set(c.nom, (this.but.get(c.nom) ?? 0) ? 0 : 1);
    else if (c.mode === 'impulsion') {
      if (u === 0) this.but.set(c.nom, 1);
    } else if (!this.rondes.has(c.nom))
      this.sens.set(c.nom, u >= 1 ? -1 : u <= 0 ? 1 : (this.sens.get(c.nom) ?? 1));
  }

  /** `tenue` : commande que le joueur garde en main. */
  avancer(dt: number, tenue: string | null): void {
    for (const c of this.def.commandes) {
      const u = this.u.get(c.nom)!;
      const pas = dt / c.temps_s;
      if (c.mode === 'maintien') {
        if (tenue !== c.nom || this.bloquee(c.nom)) continue;
        const v = u + pas * (this.sens.get(c.nom) ?? 1);
        this.u.set(c.nom, this.rondes.has(c.nom) ? v % 1 : Math.max(0, Math.min(1, v)));
      } else {
        const but = this.but.get(c.nom) ?? 0;
        if (u === but) continue;
        const v = but > u ? Math.min(but, u + pas) : Math.max(but, u - pas);
        // Une impulsion achevée se réarme.
        if (c.mode === 'impulsion' && v === 1) {
          this.u.set(c.nom, 0);
          this.but.set(c.nom, 0);
        } else this.u.set(c.nom, v);
      }
    }
  }

  /** Part du cycle d'un groupe : l'heure, ou la commande qui le pilote. */
  valeur(g: Groupe & { pilote?: string }, t: number): number {
    const u =
      !g.pilote || g.pilote === 'temps'
        ? (((t / this.def.periode_s) % 1) + 1) % 1
        : (this.u.get(g.pilote) ?? 0);
    return valeurEn(g, u);
  }

  sdf(p: Vec3, t: number): number {
    const { hauteur, rayon, haut } = this.pose;
    const milieu = add(this.pose.p, scale(haut, hauteur / 2));
    const boule = length(sub(p, milieu)) - Math.hypot(hauteur / 2 + 2, rayon + 2);
    if (boule > 1) return boule;
    const q = versModele(this.pose, p);
    let s = Infinity;
    for (const x of this.def.collisions) s = Math.min(s, sdSolide(q, x));
    for (const e of this.def.collisions_par_etat ?? []) {
      const u = this.u.get(e.commande) ?? 0;
      if (u >= e.de && u <= e.a) for (const x of e.formes) s = Math.min(s, sdSolide(q, x));
    }
    const n = this.def.nacelle;
    if (n) {
      const g = this.def.groupes.find((x) => x.nom === 'nacelle')!;
      const y = n.plancher_m + this.valeur(g, t) - 0.2;
      const quat = [0, 0, 0, 1];
      s = Math.min(s, sdSolide(q, { forme: 'boite', centre: [n.centre[0]!, y, n.centre[1]!], demi: [n.demi[0]!, 0.2, n.demi[1]!], quat })); // prettier-ignore
    }
    return s;
  }

  /** Part du poids que l'on garde ici : le sas l'allège, une moitié par manivelle. */
  poids(p: Vec3): number {
    if (this.pose.nom !== 'sas_gravite') return 1;
    const q = versModele(this.pose, p);
    if (Math.abs(q.x) > 5.5 || Math.abs(q.z) > 13 || q.y < 1.5 || q.y > 13) return 1;
    const k = Math.max(0, Math.min(1, q.z / 3 + 0.5));
    const u =
      (this.u.get('manivelle_entree') ?? 0) * k + (this.u.get('manivelle_sortie') ?? 0) * (1 - k);
    return 1 - u * (1 - MONUMENTS.poidsMin);
  }
}
