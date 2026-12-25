/**
 * Bâtiments posés sur un astre (EVO-17) : contact, portes, échelles, et ce que l'on voit du dedans.
 * Accroche d'un astre : `poserBatis(e, [{ plan, dir, vers }])`, une fois son relief terminé.
 */
import { BATIR } from '../../config/valeurs';
import { type Quat, qConj, qRot } from '../../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import type { Aplat } from '../monuments';
import { type PlanCompile, compiler, pieceEn, versAngle } from './compiler';
import { Porte } from './portes';
import { type Boite, type Prim, boiteDe, ecartBoite, sdPrim } from './prims';
import type { Plan } from './types';

export interface PoseBati {
  /** Origine du plan (repère du corps). */
  p: Vec3;
  /** Du plan vers le corps. */
  q: Quat;
}

/** Au-delà de la boule du bâtiment, sa borne suffit (m). */
const LOIN = 2;

export class Bati {
  readonly c: PlanCompile;
  readonly portes: readonly Porte[];
  private readonly inv: Quat;
  private readonly centre: Vec3;
  /** Formes que l'on touche, et leurs boîtes ; rang de la dernière trouvée. */
  private readonly touches: readonly Prim[];
  private readonly boites: readonly Boite[];
  private proche = 0;

  constructor(
    plan: Plan,
    readonly pose: PoseBati,
  ) {
    this.c = compiler(plan);
    this.portes = this.c.portes.map((p) => new Porte(p));
    this.touches = this.c.prims.filter((p) => p.seulement !== 'dessin');
    this.boites = this.touches.map(boiteDe);
    this.inv = qConj(pose.q);
    this.centre = this.versCorps(this.c.centre);
  }

  get id(): string {
    return this.c.plan.id;
  }

  versCorps(p: Vec3): Vec3 {
    return add(this.pose.p, qRot(this.pose.q, p));
  }

  versPlan(p: Vec3): Vec3 {
    return qRot(this.inv, sub(p, this.pose.p));
  }

  /** Distance à la boule du bâtiment (négative dedans). */
  loin(p: Vec3): number {
    return length(sub(p, this.centre)) - this.c.rayon;
  }

  sdf(p: Vec3, t: number): number {
    const loin = this.loin(p);
    if (loin > LOIN) return loin;
    // Passage continu de la borne au vrai champ : la borne remonte à mesure que l'on entre.
    return Math.min(2 * LOIN - loin, this.sdfPlan(this.versPlan(p), t));
  }

  /** Le même champ, dans le repère du plan. `portes: false` : comme si elles étaient ôtées. */
  sdfPlan(q: Vec3, t: number, portes = true): number {
    const { touches, boites } = this;
    // La forme la plus proche du dernier point lu l'est souvent du suivant : elle écarte les autres.
    let mieux = this.proche;
    let s = touches.length ? sdPrim(touches[mieux]!, q) : Infinity;
    for (let i = 0; i < touches.length; i++) {
      const b = boites[i]!;
      if (i === this.proche || q.y - b.haut.y >= s || b.bas.y - q.y >= s) continue;
      if (q.x - b.haut.x >= s || b.bas.x - q.x >= s || q.z - b.haut.z >= s || b.bas.z - q.z >= s) continue; // prettier-ignore
      if (ecartBoite(b, q) >= s) continue;
      const d = sdPrim(touches[i]!, q);
      if (d < s) [s, mieux] = [d, i];
    }
    this.proche = mieux;
    if (portes) for (const p of this.portes) s = Math.min(s, p.sdf(q, t));
    return s;
  }

  porte(nom: string): Porte {
    const p = this.portes.find((x) => x.nom === nom);
    if (!p) throw new Error(`${this.id} : porte inconnue « ${nom} »`);
    return p;
  }

  /** Pièce où se trouve ce point du corps, ou null. */
  piece(p: Vec3): string | null {
    return pieceEn(this.c.plan, this.versPlan(p));
  }

  /** L'œil peut-il voir dedans ? Il est à l'intérieur, ou devant une ouverture assez proche. */
  interieurVisible(oeil: Vec3, t: number): boolean {
    if (this.loin(oeil) > BATIR.interieur_m) return false;
    const q = this.versPlan(oeil);
    if (pieceEn(this.c.plan, q)) return true;
    return this.c.ouvertures.some((o) => {
      if (!o.dehors) return false;
      if (o.porte && this.porte(o.porte).ouverture(t) <= 0) return false;
      const d = sub(q, o.c);
      return dot(d, o.dehors) > -0.3 && length(d) < o.taille * BATIR.parTaille;
    });
  }

  /**
   * Chemin d'un nœud (ou d'une place) à un autre, le plus court, avec les portes à ouvrir en route.
   * Null s'il n'y en a pas.
   */
  chemin(de: string, vers: string): { points: Vec3[]; portes: string[] } | null {
    const { noeuds, passages, places } = this.c;
    const pts = new Map(noeuds.map((n) => [n.id, v3(...n.p)]));
    const liens = [...passages];
    // Une place se rejoint depuis le nœud le plus proche de sa pièce.
    for (const x of [de, vers]) {
      if (pts.has(x)) continue;
      const p = places.find((q) => q.id === x);
      if (!p) return null;
      const [px, py, pz] = p.p;
      let mieux = { d: Infinity, id: '' };
      for (const n of noeuds) {
        if (pieceEn(this.c.plan, v3(n.p[0], n.p[1] + 0.3, n.p[2])) !== p.piece) continue;
        const d = Math.hypot(n.p[0] - px, n.p[1] - py, n.p[2] - pz);
        if (d < mieux.d) mieux = { d, id: n.id };
      }
      if (!mieux.id) return null;
      pts.set(x, v3(px, py, pz));
      liens.push({ de: mieux.id, vers: x });
    }
    const cout = new Map([[de, 0]]);
    const par = new Map<string, { de: string; porte?: string | undefined }>();
    const faits = new Set<string>();
    for (;;) {
      let u: string | null = null;
      for (const [k, v] of cout) if (!faits.has(k) && (u === null || v < cout.get(u)!)) u = k;
      if (u === null) return null;
      if (u === vers) break;
      faits.add(u);
      for (const l of liens) {
        const v = l.de === u ? l.vers : l.vers === u ? l.de : null;
        if (v === null || !pts.has(v)) continue;
        const d = cout.get(u)! + length(sub(pts.get(v)!, pts.get(u)!));
        if (d < (cout.get(v) ?? Infinity)) {
          cout.set(v, d);
          par.set(v, { de: u, porte: l.porte });
        }
      }
    }
    const points = [pts.get(vers)!];
    const portes: string[] = [];
    for (let x = vers; x !== de;) {
      const p = par.get(x)!;
      if (p.porte) portes.unshift(p.porte);
      points.unshift(pts.get(p.de)!);
      x = p.de;
    }
    return { points, portes };
  }

  reinitialiser(): void {
    for (const p of this.portes) p.reinitialiser();
  }
}

export class Batis {
  /** Point le plus haut au-dessus du rayon nominal (m). */
  readonly altitudeMax: number;

  constructor(
    readonly tous: readonly Bati[],
    rayon: number,
  ) {
    this.altitudeMax = Math.max(
      0,
      ...tous.map((b) => length(b.versCorps(v3(0, b.c.hauteur))) + 1 - rayon),
    );
  }

  /** Où se pose le secret d'un lieu, s'il est dans un bâtiment : point, verticale, vers le lecteur. */
  secret(lieu: string): { p: Vec3; haut: Vec3; face: Vec3 } | null {
    for (const b of this.tous)
      for (const s of b.c.plan.secrets ?? [])
        if (s.lieu === lieu)
          return {
            p: b.versCorps(v3(...s.p)),
            haut: qRot(b.pose.q, v3(0, 1)),
            face: qRot(b.pose.q, versAngle(s.cap)),
          };
    return null;
  }

  /** Devant l'entrée du bâtiment qui garde ce secret : on y vient sans ouvrir de porte. */
  seuil(lieu: string): Vec3 | null {
    const b = this.tous.find((x) => x.c.plan.secrets?.some((s) => s.lieu === lieu));
    const o = b?.c.ouvertures.find((x) => x.nom === 'entree');
    if (!b || !o?.dehors) return null;
    const p = add(o.c, scale(o.dehors, 1.6));
    return b.versCorps(v3(p.x, 0.02, p.z));
  }

  bati(id: string): Bati | undefined {
    return this.tous.find((b) => b.id === id);
  }

  sdf(p: Vec3, t: number): number {
    let s = Infinity;
    for (const b of this.tous) s = Math.min(s, b.sdf(p, t));
    return s;
  }

  /** Est-on dans une maison, ou à sa porte ? */
  pres(p: Vec3): boolean {
    return this.tous.some((b) => b.loin(p) < 0);
  }

  /**
   * Sur une échelle : la vitesse qu'elle donne, ou null. `voulu` : direction de marche ; vers les
   * barreaux on monte, à l'opposé on descend, immobile on tient.
   */
  grimper(p: Vec3, voulu: Vec3, auSol: boolean): Vec3 | null {
    for (const b of this.tous) {
      if (!b.c.echelles.length || b.loin(p) > 0) continue;
      const q = b.versPlan(p);
      const w = qRot(qConj(b.pose.q), voulu);
      for (const e of b.c.echelles) {
        const d = sub(q, e.pied);
        const devant = -dot(d, e.cap);
        const cote = Math.abs(d.x * e.cap.z - d.z * e.cap.x);
        if (devant < -0.1 || devant > BATIR.prise_m || cote > e.largeur / 2) continue;
        if (d.y < -0.2 || q.y > e.y1 + 0.02) continue;
        const k = dot(w, e.cap);
        if (auSol && k < 0.3) continue;
        // Au pied, un pas de côté lâche l'échelle : on ne reste pas accroché au premier barreau.
        if (Math.abs(k) < 0.3 && d.y < 0.35) continue;
        const v = Math.abs(k) < 0.3 ? 0 : Math.sign(k) * BATIR.echelle_ms;
        return qRot(b.pose.q, add(v3(0, v), scale(e.cap, 0.3)));
      }
    }
    return null;
  }

  /** Une porte qui se referme sur quelqu'un se rouvre. `p` : ses pieds. */
  garder(p: Vec3, rayon: number, hauteur: number, t: number): void {
    for (const b of this.tous) {
      if (b.loin(p) > 1) continue;
      const q = b.versPlan(p);
      for (const x of b.portes) x.garder(q, rayon, hauteur, t);
    }
  }

  /** Porte sous la main : la plus proche de l'œil, à portée, et regardée. */
  porteEnMain(oeil: Vec3, regard: Vec3, t: number): { b: Bati; porte: Porte; p: Vec3 } | null {
    let mieux: { b: Bati; porte: Porte; p: Vec3 } | null = null;
    let dMin: number = BATIR.portee_m;
    for (const b of this.tous) {
      if (b.loin(oeil) > BATIR.portee_m) continue;
      for (const porte of b.portes) {
        // On vise la poignée, ou le milieu du passage quand le battant est rabattu.
        const passage = add(porte.c.c, v3(0, Math.min(0.9, porte.c.h / 2)));
        for (const c of porte.ouverture(t) > 0.5 ? [passage] : [porte.c.poignee, passage]) {
          const p = b.versCorps(c);
          const d = sub(p, oeil);
          const l = length(d);
          if (l >= dMin || (l > 0.5 && dot(d, regard) < 0.75 * l)) continue;
          mieux = { b, porte, p };
          dMin = l;
        }
      }
    }
    return mieux;
  }

  reinitialiser(): void {
    for (const b of this.tous) b.reinitialiser();
  }
}

/** Ce qu'il faut d'un astre pour y bâtir. */
export interface Terrain {
  rayon: number;
  hauteur?(d: Vec3, t: number): number;
  sec?: { hauteur?(d: Vec3, t: number): number } | undefined;
  aplanir?(a: Aplat): void;
  exclureVegetation?: (p: Vec3) => boolean;
  batis?: Batis | undefined;
}

export interface Chantier {
  plan: Plan;
  /** Direction du centre du bâtiment (repère du corps). */
  dir: Vec3;
  /** Point que regarde l'axe +x du plan (repère du corps). */
  vers: Vec3;
  /** Hauteur du sol fini au-dessus du rayon nominal ; par défaut, celle du relief au centre. */
  h?: number | undefined;
  /** Rayon du terrain aplani autour du centre, si l'emprise (large : elle compte les coins) ne convient pas. */
  rayon_m?: number | undefined;
  /** Largeur du raccord avec le relief (m) ; 0 : on ne touche pas au sol. */
  raccord_m?: number | undefined;
}

/** Repère d'un bâtiment debout en `p`, son +x vers `vers`. */
export function poseBati(p: Vec3, haut: Vec3, vers: Vec3): PoseBati {
  const y = normalize(haut);
  const d = sub(vers, p);
  const x = normalize(sub(d, scale(y, dot(d, y))));
  return { p, q: quatBase(x, y, cross(x, y)) };
}

/** Pose des bâtiments sur un relief : terrasse plane, végétation écartée, contact. */
export function poserBatis(e: Terrain, chantiers: readonly Chantier[]): Batis {
  const tous = chantiers.map((x) => {
    const n = normalize(x.dir);
    const sol = e.sec?.hauteur ? e.sec : e;
    const h = x.h ?? sol.hauteur?.(n, 0) ?? 0;
    const r = e.rayon + h;
    const raccord = x.raccord_m ?? BATIR.raccord_m;
    const b = new Bati(x.plan, poseBati(scale(n, r), n, x.vers));
    const plat = (x.rayon_m ?? b.c.emprise) + BATIR.tour_m;
    if (raccord > 0 && e.aplanir) {
      // Dénivelé à rattraper : il dit la raideur du raccord.
      let ecart = 0;
      const ecarts: number[] = [];
      const [u, w] = [qRot(b.pose.q, v3(1)), qRot(b.pose.q, v3(0, 0, 1))];
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * 2 * Math.PI;
        const bord = plat + raccord;
        const d = normalize(add(scale(n, r), add(scale(u, bord * Math.cos(a)), scale(w, bord * Math.sin(a))))); // prettier-ignore
        ecarts.push(Math.abs(r / dot(d, n) - e.rayon - (sol.hauteur?.(d, 0) ?? h)));
        ecart = Math.max(ecart, ecarts[k]!);
      }
      const raideDe = (x: number): number => (1.5 * x) / raccord + 0.35;
      // Par secteur de 15°, le plus raide à 30° près.
      const secteurs = ecarts.map((_, k) => raideDe(Math.max(...[-2, -1, 0, 1, 2].map((i) => ecarts[(k + i + 24) % 24]!)))); // prettier-ignore
      const raideVers = (d: Vec3): number => {
        const a = ((Math.atan2(dot(d, w), dot(d, u)) / (2 * Math.PI) + 1) * 24) % 24;
        const [i, f] = [Math.floor(a), a - Math.floor(a)];
        return secteurs[i % 24]! * (1 - f) + secteurs[(i + 1) % 24]! * f;
      };
      e.aplanir({ dir: n, r, dedans: Math.atan(plat / r), dehors: Math.atan(plat / r) + raccord / r, raide: raideDe(ecart), raideVers }); // prettier-ignore
    }
    const avant = e.exclureVegetation?.bind(e);
    e.exclureVegetation = (q) => length(sub(q, b.pose.p)) < plat + 0.5 || (avant?.(q) ?? false);
    return b;
  });
  return (e.batis = new Batis([...(e.batis?.tous ?? []), ...tous], e.rayon));
}

/** Quaternion d'une base orthonormée directe (images de x, y, z). */
function quatBase(a: Vec3, b: Vec3, c: Vec3): Quat {
  const tr = a.x + b.y + c.z;
  const q =
    tr > 0
      ? { w: tr + 1, x: b.z - c.y, y: c.x - a.z, z: a.y - b.x }
      : a.x > b.y && a.x > c.z
        ? { w: b.z - c.y, x: 1 + a.x - b.y - c.z, y: b.x + a.y, z: c.x + a.z }
        : b.y > c.z
          ? { w: c.x - a.z, x: b.x + a.y, y: 1 + b.y - a.x - c.z, z: c.y + b.z }
          : { w: a.y - b.x, x: c.x + a.z, y: c.y + b.z, z: 1 + c.z - a.x - b.y };
  const l = Math.hypot(q.x, q.y, q.z, q.w);
  return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l };
}
