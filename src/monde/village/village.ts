import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { type Quat, qMul, qRot } from '../../physics/quat';
import { Composite, englobante, type PrimitiveMonde } from '../forme/composites';
import { Combe, distancePolyligne } from './combe';
import { type Emplacement, type PlanVillage, planClaie } from './plan';
import { type PrefabDef, pieds, prefab, quat, vec } from './prefabs';
import { RepereCombe } from './repere';
import { VILLAGE } from '../../config/valeurs';
import { type PropPlace, type TerrainVillage, disposer } from './disposition';

/** Un prefab posé : repère du prefab → repère du corps. */
export interface PosePrefab {
  id: string;
  type: Emplacement['type'] | 'prop';
  quartier: string;
  def: PrefabDef;
  /** Origine du prefab (repère du corps). */
  origine: Vec3;
  /** Rotation du prefab vers le corps. */
  q: Quat;
  echelle: number;
  /** Position dans la combe (m). */
  x: number;
  z: number;
}

/** Quaternion d'une base orthonormée directe (colonnes a, b, c = images de x, y, z). */
export function quatBase(a: Vec3, b: Vec3, c: Vec3): Quat {
  const m00 = a.x,
    m10 = a.y,
    m20 = a.z,
    m01 = b.x,
    m11 = b.y,
    m21 = b.z,
    m02 = c.x,
    m12 = c.y,
    m22 = c.z;
  const tr = m00 + m11 + m22;
  let x: number, y: number, z: number, w: number;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = 0.25 * s;
    x = (m21 - m12) / s;
    y = (m02 - m20) / s;
    z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  const l = Math.hypot(x, y, z, w);
  return { x: x / l, y: y / l, z: z / l, w: w / l };
}

/** Point du prefab (repère du prefab) dans le repère du corps. */
export const versCorps = (p: PosePrefab, local: Vec3): Vec3 =>
  add(p.origine, qRot(p.q, scale(local, p.echelle)));

/**
 * Le village de Claie posé sur la forme d'Osier (EVO-06 S2) : repère de la combe, combe, prefabs
 * posés (hauteur, orientation), collisions composites. Pure et déterministe : la même instance
 * sert au rendu, au contact, à la marchabilité et aux lieux.
 */
export class Village {
  readonly repere: RepereCombe;
  readonly combe: Combe;
  readonly plan: PlanVillage;
  readonly poses: PosePrefab[] = [];
  private readonly terrainProps: TerrainVillage;
  private propsCache: { disposition: PropPlace[]; props: PosePrefab[] } | null = null;

  /**
   * Props disposés par seed (S3), posés comme des prefabs. Calculés à la première demande : le
   * worker des tuiles n'en a pas besoin (les props n'entrent pas dans le champ).
   */
  get props(): PosePrefab[] {
    return this.disposer().props;
  }

  /** Disposition brute (quartier, prop, rotation) des props. */
  get disposition(): PropPlace[] {
    return this.disposer().disposition;
  }

  private readonly reserves: { x: number; z: number; r: number; talus: number }[] = [];
  /** Une demeure ou son talus occupe-t-elle ce point ? Les habitants n'y tracent pas de sentier. */
  bati(x: number, z: number): boolean {
    return this.reserves.some((r) => Math.hypot(x - r.x, z - r.z) < r.talus);
  }
  /** Terrain pris par une demeure (EVO-17) : aucun prop à moins de `r`, aucun sentier de `talus`. */
  reserver(places: readonly { x: number; z: number; r: number; talus: number }[]): void {
    this.reserves.push(...places);
    this.propsCache = null;
  }

  private disposer(): { disposition: PropPlace[]; props: PosePrefab[] } {
    if (this.propsCache) return this.propsCache;
    const disposition = disposer(this.terrainProps).filter((d) =>
      this.reserves.every((r) => Math.hypot(d.x - r.x, d.z - r.z) > r.r),
    );
    const props: PosePrefab[] = [];
    for (const d of disposition) {
      const b = this.repere.base(d.x, d.z);
      const a = add(scale(b.e1, Math.cos(d.rot)), scale(b.e2, Math.sin(d.rot)));
      props.push({
        id: d.id,
        type: 'prop',
        quartier: d.quartier,
        def: d.def,
        origine: scale(b.n, this.rayon + d.base),
        q: quatBase(a, b.n, cross(a, b.n)),
        echelle: d.echelle,
        x: d.x,
        z: d.z,
      });
    }
    this.propsCache = { disposition, props };
    return this.propsCache;
  }
  readonly composite: Composite;
  private readonly parId = new Map<string, PosePrefab>();

  constructor(
    centre: Vec3,
    readonly rayon: number,
    /** Hauteur du relief d'Osier avant la combe. */
    base: (d: Vec3) => number,
    plan: PlanVillage = planClaie(),
  ) {
    this.plan = plan;
    this.repere = new RepereCombe(centre, rayon);
    const pads = plan.emplacements
      .filter((e) => e.aplanir_m !== undefined && e.x !== undefined)
      .map((e) => ({ x: e.x!, z: e.z!, r: e.aplanir_m! }));
    this.combe = new Combe(this.repere, plan, base, pads);
    const sol = (x: number, z: number): number =>
      this.combe.hauteur(this.repere.dir(x, z), base(this.repere.dir(x, z)));
    this.sol = sol;
    // 1. Emplacements posés au sol ; 2. ceux tendus entre deux autres (passerelles, ponts).
    for (const e of plan.emplacements) if (!e.de && !e.sur) this.ajouter(this.poserAuSol(e));
    for (const e of plan.emplacements) if (e.sur) this.ajouter(this.poserSur(e));
    for (const e of plan.emplacements) if (e.de) this.ajouter(this.poserEntre(e));
    const prims: PrimitiveMonde[] = [];
    const ajouterCols = (p: PosePrefab): void => {
      for (const c of p.def.cols)
        prims.push({
          forme: c.forme,
          p: versCorps(p, vec(c.t)),
          q: qMul(p.q, quat(c.q)),
          dims: scale(vec(c.dims), p.echelle),
          source: p.id,
        });
    };
    for (const p of this.poses) ajouterCols(p);
    // 3. Props (S3) : disposés plus tard (à la demande) autour des prefabs et de leurs
    // collisions. Ils n'entrent pas dans le champ : il sert aussi au maillage des tuiles du
    // terrain, où une table deviendrait un cylindre d'herbe. Ce sont des décors traversables ;
    // leurs COL_* restent dans les glb pour un futur champ de contact séparé.
    const degager: [number, number][] = [];
    for (const p of this.poses) {
      for (const a of p.def.ancres)
        if (a.nom.startsWith('ANC_porte')) {
          const l = this.repere.local(normalize(versCorps(p, vec(a.t))));
          degager.push([l.x, l.z]);
        }
      for (const c of p.def.cols)
        if (c.nom.includes('pied_rampe')) {
          const l = this.repere.local(normalize(versCorps(p, vec(c.t))));
          degager.push([l.x, l.z]);
        }
    }
    const noeuds = new Map(plan.sentiers.noeuds.map((n) => [n.id, [n.x, n.z] as [number, number]]));
    const chemins: [number, number][][] = [
      ...plan.axes.map((a) => a.points as [number, number][]),
      ...plan.sentiers.aretes.map(([a, b]) => [noeuds.get(a)!, noeuds.get(b)!]),
    ];
    this.chemins = chemins;
    this.degager = degager;
    this.composite = new Composite(prims);
    this.terrainProps = {
      sol,
      rayonCombe: VILLAGE.rayonCombe_m,
      riviere: (x, z) => this.combe.surRiviere(x, z),
      niveauEau: (u) => this.combe.niveauEau(u),
      chemins,
      degager,
      composite: this.composite,
      point: (x, z, h) => scale(this.repere.dir(x, z), this.rayon + h),
    };
    // Masque sans végétation (grille de 1 m) : emprises des prefabs, allées, lit de la rivière.
    const n = this.masqueN;
    const demi = n / 2;
    const marquer = (x: number, z: number) => {
      const i = Math.floor(x + demi);
      const j = Math.floor(z + demi);
      if (i >= 0 && j >= 0 && i < n && j < n) this.masque[j * n + i] = 1;
    };
    for (const p of prims) {
      const { min, max } = englobante(p);
      const coins = [min, max, { x: min.x, y: max.y, z: min.z }, { x: max.x, y: min.y, z: max.z }];
      let x0 = Infinity,
        x1 = -Infinity,
        z0 = Infinity,
        z1 = -Infinity;
      for (const c of coins) {
        const l = this.repere.local(normalize(c));
        x0 = Math.min(x0, l.x);
        x1 = Math.max(x1, l.x);
        z0 = Math.min(z0, l.z);
        z1 = Math.max(z1, l.z);
      }
      if (x1 - x0 > 40 || z1 - z0 > 40) continue;
      for (let x = Math.floor(x0) - 1; x <= x1 + 1; x++)
        for (let z = Math.floor(z0) - 1; z <= z1 + 1; z++) marquer(x, z);
    }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = i - demi + 0.5;
        const z = j - demi + 0.5;
        if (this.combe.surRiviere(x, z).d < 5.5) marquer(x, z);
        else
          for (const a of plan.axes)
            if (distancePolyligne(a.points, x, z).d < 1.3) {
              marquer(x, z);
              break;
            }
      }
  }

  /** Allées et sentiers (x, z) ; points dégagés (portes, pieds de rampe). */
  readonly chemins: [number, number][][];
  readonly degager: [number, number][];

  private readonly masqueN = 300;
  private readonly masque = new Uint8Array(300 * 300);

  /** Pas de végétation ici (point du corps) ? */
  sansVegetation(p: Vec3): boolean {
    const l = this.repere.local(normalize(p));
    const i = Math.floor(l.x + this.masqueN / 2);
    const j = Math.floor(l.z + this.masqueN / 2);
    if (i < 0 || j < 0 || i >= this.masqueN || j >= this.masqueN) return false;
    return this.masque[j * this.masqueN + i] === 1;
  }

  /** Hauteur du sol (au-dessus du rayon nominal) au point (x, z) de la combe. */
  readonly sol: (x: number, z: number) => number;

  private ajouter(p: PosePrefab): void {
    if (this.parId.has(p.id)) throw new Error(`emplacement en double : ${p.id}`);
    this.poses.push(p);
    this.parId.set(p.id, p);
  }

  pose(id: string): PosePrefab {
    const p = this.parId.get(id);
    if (!p) throw new Error(`emplacement inconnu : ${id}`);
    return p;
  }

  /** Point (repère du corps) au sol de la combe. */
  pointSol(x: number, z: number, dessus = 0): Vec3 {
    return scale(this.repere.dir(x, z), this.rayon + this.sol(x, z) + dessus);
  }

  /** Ancrage « emplacement:ANC_nom » → position et rotation dans le repère du corps. */
  ancre(ref: string): { p: Vec3; q: Quat; pose: PosePrefab } {
    const [id, nom] = ref.split(':') as [string, string];
    const pose = this.pose(id);
    const a = pose.def.ancres.find((x) => x.nom === nom);
    if (!a) throw new Error(`ancrage inconnu : ${ref}`);
    return { p: versCorps(pose, vec(a.t)), q: qMul(pose.q, quat(a.q)), pose };
  }

  private poserAuSol(e: Emplacement): PosePrefab {
    const def = prefab(e.prefab);
    const x = e.x!;
    const z = e.z!;
    const b = this.repere.base(x, z);
    const r = (e.rot_deg * Math.PI) / 180;
    const a = add(scale(b.e1, Math.cos(r)), scale(b.e2, Math.sin(r)));
    const c = cross(a, b.n);
    const q = quatBase(a, b.n, c);
    // Sur pieds : la base est posée au plus bas des pieds (les autres s'enfoncent un peu). Le
    // prefab est rigide et le sol s'incurve : chaque pied est projeté exactement sur la combe.
    let hb = this.sol(x, z);
    const ps = pieds(def);
    if (ps.length) {
      // Deux passes : la position horizontale des pieds dépend un peu de la hauteur de la base.
      for (let passe = 0; passe < 2; passe++) {
        const o = scale(b.n, this.rayon + hb);
        let min = Infinity;
        for (const f of ps) {
          const P = add(o, qRot(q, scale(f, e.echelle)));
          const rP = length(P);
          const l = this.repere.local(scale(P, 1 / rP));
          min = Math.min(min, hb + this.sol(l.x, l.z) - (rP - this.rayon));
        }
        hb = min;
      }
    }
    // 1 cm d'ancrage : absorbe l'écart entre le repère tangent et la projection de la combe.
    const origine = scale(b.n, this.rayon + hb - (ps.length ? 0.01 : 0) + e.hauteur_m);
    return {
      id: e.id,
      type: e.type,
      quartier: e.quartier,
      def,
      origine,
      q,
      echelle: e.echelle,
      x,
      z,
    };
  }

  private poserSur(e: Emplacement): PosePrefab {
    const def = prefab(e.prefab);
    const a = this.ancre(e.sur!);
    const r = (e.rot_deg * Math.PI) / 180;
    const q = qMul(a.q, { x: 0, y: Math.sin(r / 2), z: 0, w: Math.cos(r / 2) });
    const origine = add(a.p, scale(normalize(a.p), e.hauteur_m));
    const loc = this.repere.local(normalize(origine));
    return {
      id: e.id,
      type: e.type,
      quartier: e.quartier,
      def,
      origine,
      q,
      echelle: e.echelle,
      x: loc.x,
      z: loc.z,
    };
  }

  private poserEntre(e: Emplacement): PosePrefab {
    const def = prefab(e.prefab);
    const A = this.pose(e.de!);
    const B = this.pose(e.vers!);
    const mid = scale(add(A.origine, B.origine), 0.5);
    const axe = normalize(sub(B.origine, A.origine));
    const radial = normalize(mid);
    const haut = normalize(sub(radial, scale(axe, dot(radial, axe))));
    const gauche = cross(haut, axe);
    const q = quatBase(gauche, haut, axe);
    const loc = this.repere.local(normalize(mid));
    return {
      id: e.id,
      type: e.type,
      quartier: e.quartier,
      def,
      origine: scale(radial, length(mid)),
      q,
      echelle: e.echelle,
      x: loc.x,
      z: loc.z,
    };
  }
}
