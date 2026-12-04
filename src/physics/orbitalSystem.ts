import type { BodyDef } from '../world/systemDef';
import { centralAccel, type LoiGravite, type SourceGravite } from './gravity';
import { demiGrandAxePourPeriastre, etatDepuisElements } from './orbits';
import { type EtatVerlet, verletStep } from './verlet';
import {
  type Vec3,
  add,
  clone,
  cross,
  lerp,
  normalize,
  rotateX,
  scale,
  sub,
  length,
  v3,
} from './vec3';

const DEG = Math.PI / 180;
const UP: Vec3 = { x: 0, y: 1, z: 0 };

type Mode = 'centre' | 'dynamique' | 'cinematique';

export interface BodyState {
  readonly def: BodyDef;
  readonly mode: Mode;
  /** État relatif au parent (corps dynamiques). */
  etat: EtatVerlet | null;
  /** Gravité du parent, la seule que subit ce corps (attraction restreinte, §5). */
  parentMu: number;
  parentLoi: LoiGravite;
  world: Vec3;
  prevWorld: Vec3;
}

/**
 * Système héliocentrique hiérarchique.
 * - L'étoile est fixe à l'origine du monde physique (double précision).
 * - **Attraction restreinte** : une planète ne subit que l'étoile, une lune que sa planète.
 *   Chaque corps dynamique est intégré **relativement à son parent** (Verlet).
 * - Les corps cinématiques (stations, Navette, Bulle, Fanal) suivent une trajectoire imposée,
 *   justifiée par le lore.
 */
export class OrbitalSystem {
  readonly bodies: BodyState[];
  private readonly byId = new Map<string, BodyState>();
  time = 0;

  constructor(defs: readonly BodyDef[]) {
    const defsById = new Map(defs.map((d) => [d.id, d]));
    const ordered = ordreParentsDabord(defs);
    this.bodies = [];
    for (const def of ordered) {
      const parent = def.parents[0] ? defsById.get(def.parents[0]) : undefined;
      const o = def.orbite;
      const mode: Mode =
        o === null
          ? 'centre'
          : o.type === 'kepler' || o.type === 'kepler_periastre'
            ? 'dynamique'
            : 'cinematique';
      const state: BodyState = {
        def,
        mode,
        etat: null,
        parentMu: parent?.mu ?? 0,
        parentLoi: parent?.loi ?? 'aucune',
        world: v3(),
        prevWorld: v3(),
      };
      if (mode === 'dynamique' && o && parent) {
        let a: number;
        let e: number;
        let nu: number;
        if (o.type === 'kepler_periastre') {
          a = demiGrandAxePourPeriastre(parent.mu, o.periastre_s);
          e = o.e;
          nu = 180; // départ à l'aphélie
        } else if (o.type === 'kepler') {
          a = o.a;
          e = o.e ?? 0;
          nu = o.nu_deg;
        } else {
          throw new Error('inatteignable');
        }
        const { pos, vel } = etatDepuisElements(
          parent.mu,
          parent.loi,
          a,
          e,
          nu,
          o.omega_deg,
          o.incl_deg,
        );
        state.etat = { pos, vel, acc: centralAccel(pos, parent.mu, parent.loi) };
      }
      this.bodies.push(state);
      this.byId.set(def.id, state);
    }
    this.updateWorld();
    for (const b of this.bodies) b.prevWorld = clone(b.world);
  }

  get(id: string): BodyState {
    const b = this.byId.get(id);
    if (!b) throw new Error(`Corps inconnu : ${id}`);
    return b;
  }

  /** Avance d'un pas fixe `h` (secondes de jeu). */
  step(h: number): void {
    for (const b of this.bodies) b.prevWorld = b.world;
    for (const b of this.bodies) {
      if (b.mode !== 'dynamique' || !b.etat) continue;
      const mu = b.parentMu;
      const loi = b.parentLoi;
      verletStep(b.etat, h, (p) => centralAccel(p, mu, loi));
    }
    this.time += h;
    this.updateWorld();
  }

  /** Position de rendu interpolée entre les deux derniers pas (alpha ∈ [0, 1[). */
  renderPosition(id: string, alpha: number): Vec3 {
    const b = this.get(id);
    return lerp(b.prevWorld, b.world, alpha);
  }

  /** Les sources de gravité que subissent le vaisseau et le joueur (tous les corps). */
  gravitySources(): SourceGravite[] {
    return this.bodies
      .filter((b) => b.def.loi !== 'aucune' && b.def.mu > 0)
      .map((b) => ({ position: b.world, mu: b.def.mu, loi: b.def.loi }));
  }

  private updateWorld(): void {
    for (const b of this.bodies) b.world = this.computeWorld(b);
  }

  private computeWorld(b: BodyState): Vec3 {
    const o = b.def.orbite;
    if (o === null) return v3();
    const parentWorld = this.get(b.def.parents[0]!).world;
    switch (o.type) {
      case 'kepler':
      case 'kepler_periastre':
        return add(parentWorld, b.etat!.pos);
      case 'fixe':
        return add(parentWorld, {
          x: o.r * Math.cos(o.angle_deg * DEG),
          y: o.y ?? 0,
          z: o.r * Math.sin(o.angle_deg * DEG),
        });
      case 'cercle': {
        const phi = o.phase_deg * DEG + (2 * Math.PI * this.time) / o.periode_s;
        let rel = rotateX(
          { x: o.r * Math.cos(phi), y: 0, z: o.r * Math.sin(phi) },
          (o.incl_deg ?? 0) * DEG,
        );
        if (o.balancement) {
          const bob =
            o.balancement.amplitude * Math.sin((2 * Math.PI * this.time) / o.balancement.periode_s);
          rel = add(rel, { x: 0, y: bob, z: 0 });
        }
        return add(parentWorld, rel);
      }
      case 'huit': {
        const pa = this.get(o.autour[0]).world;
        const pb = this.get(o.autour[1]).world;
        const ab = sub(pb, pa);
        const d = length(ab);
        const axe = normalize(ab);
        const perp = normalize(cross(axe, UP));
        const mid = scale(add(pa, pb), 0.5);
        const theta = (2 * Math.PI * this.time) / o.periode_s;
        const demi = d / 2 + o.marge;
        return add(
          add(mid, scale(axe, demi * Math.cos(theta))),
          scale(perp, o.largeur * Math.sin(2 * theta)),
        );
      }
    }
  }
}

/** Trie les corps pour que chaque parent (et les deux pôles de la Navette) précède ses dépendants. */
function ordreParentsDabord(defs: readonly BodyDef[]): BodyDef[] {
  const byId = new Map(defs.map((d) => [d.id, d]));
  const deps = (d: BodyDef): string[] => {
    const o = d.orbite;
    return o?.type === 'huit' ? [...d.parents, ...o.autour] : d.parents;
  };
  const out: BodyDef[] = [];
  const etat = new Map<string, 'en_cours' | 'fait'>();
  const visite = (d: BodyDef): void => {
    const s = etat.get(d.id);
    if (s === 'fait') return;
    if (s === 'en_cours') throw new Error(`Cycle de parents autour de ${d.id}`);
    etat.set(d.id, 'en_cours');
    for (const p of deps(d)) {
      const pd = byId.get(p);
      if (!pd) throw new Error(`Parent inconnu ${p} pour ${d.id}`);
      visite(pd);
    }
    etat.set(d.id, 'fait');
    out.push(d);
  };
  defs.forEach(visite);
  return out;
}
