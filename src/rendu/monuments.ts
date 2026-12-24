/** Monuments géants à l'écran : visibles de loin, animés de près. Logique : `monde/monuments.ts`. */
import type { Scene } from '@babylonjs/core/scene';
import { MONUMENTS } from '../config/valeurs';
import type { Groupe } from '../monde/mecanismes';
import { Monument, type MonumentPose } from '../monde/monuments';
import { type Vec3, length, sub } from '../physics/vec3';
import {
  type Machine,
  type MatieresMachine,
  animerMachine,
  matieresMachine,
  monterMachine,
} from './machine';
import type { VueCorps } from './vueCorps';

export class VueMonuments {
  readonly tous: Monument[];
  private readonly machines = new Map<
    Monument,
    Machine<Groupe & { pilote?: string }> | 'attente'
  >();
  private readonly mats: MatieresMachine;

  constructor(
    private readonly scene: Scene,
    readonly poses: readonly MonumentPose[],
  ) {
    this.tous = poses.map((p) => new Monument(p));
    this.mats = matieresMachine(scene, 'monument');
  }

  sur(corps: string): Monument[] {
    return this.tous.filter((m) => m.pose.corps === corps);
  }

  sdf(corps: string, p: Vec3, t: number): number {
    let s = Infinity;
    for (const m of this.tous) if (m.pose.corps === corps) s = Math.min(s, m.sdf(p, t));
    return s;
  }

  poids(corps: string, p: Vec3): number {
    let k = 1;
    for (const m of this.tous) if (m.pose.corps === corps) k *= m.poids(p);
    return k;
  }

  /** Appelé à chaque image : `vue` = corps proche ou null. */
  mettreAJour(vue: VueCorps | null, t: number): void {
    const id = vue?.forme?.id ?? '';
    for (const m of this.tous) {
      const loin = vue && m.pose.corps === id ? length(sub(m.pose.p, vue.camLocal)) : Infinity;
      const vu = loin < MONUMENTS.vue_m;
      let x = this.machines.get(m);
      if (vu && !x) void this.charger(m, vue!);
      x = this.machines.get(m);
      if (!x || x === 'attente') continue;
      if (x.racine.isEnabled(false) !== vu) x.racine.setEnabled(vu);
      if (loin < MONUMENTS.anime_m) animerMachine(x, (g) => m.valeur(g, t));
    }
  }

  private async charger(m: Monument, vue: VueCorps): Promise<void> {
    this.machines.set(m, 'attente');
    const { nom } = m.pose;
    this.machines.set(
      m,
      await monterMachine(this.scene, `monuments/${nom}.glb`, `monument-${nom}`, m.pose, vue.racine, this.mats, m.def.groupes), // prettier-ignore
    );
  }
}
