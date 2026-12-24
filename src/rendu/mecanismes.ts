/**
 * Mécanismes tisserands à l'écran : le modèle est chargé à l'approche de l'astre, puis chaque
 * groupe de pièces tourne, glisse ou s'étire selon l'heure de la boucle (jamais selon l'image :
 * deux passages à la même heure montrent la même chose).
 */
import type { Scene } from '@babylonjs/core/scene';
import donnees from '../../content/mecanismes.json';
import { MECANISMES } from '../config/valeurs';
import {
  type MecanismePose,
  type Mouvement,
  type NomMecanisme,
  placerMecanismes,
  sdMecanismes,
  valeur,
} from '../monde/mecanismes';
import type { Monde } from '../monde/monde';
import { type Vec3, length, sub } from '../physics/vec3';
import {
  type Machine,
  type MatieresMachine,
  animerMachine,
  matieresMachine,
  monterMachine,
} from './machine';
import type { VueCorps } from './vueCorps';

export const MOUVEMENTS = donnees as unknown as Record<NomMecanisme, Mouvement>;

export class VueMecanismes {
  readonly poses: MecanismePose[];
  private readonly machines = new Map<MecanismePose, Machine | 'attente'>();
  private readonly mats: MatieresMachine;
  private corps = '';
  private ici: MecanismePose[] = [];

  constructor(
    private readonly scene: Scene,
    monde: Monde,
    lieux: readonly { id: string; corps: string; p: Vec3 }[],
  ) {
    this.poses = placerMecanismes(lieux, (c) => monde.formes.get(c), MOUVEMENTS);
    this.mats = matieresMachine(scene, 'mecanisme');
  }

  /** Distance du joueur aux machines de l'astre. */
  sdf(corps: string, p: Vec3): number {
    return corps === this.corps ? sdMecanismes(p, this.ici) : Infinity;
  }

  /** Appelé à chaque image : `vue` = corps proche ou null. */
  mettreAJour(vue: VueCorps | null, t: number): void {
    const id = vue?.forme?.id ?? '';
    if (id !== this.corps) {
      for (const p of this.ici) this.montrer(p, false);
      this.corps = id;
      this.ici = this.poses.filter((p) => p.corps === id);
    }
    if (!vue) return;
    for (const p of this.ici) {
      const proche = length(sub(p.p, vue.camLocal)) < MECANISMES.vue_m;
      if (proche && !this.machines.has(p)) void this.charger(p, vue);
      this.montrer(p, proche);
      const m = this.machines.get(p);
      if (proche && m && m !== 'attente')
        animerMachine(m, (g) => valeur(g, MOUVEMENTS[p.nom].periode_s, t));
    }
  }

  private montrer(p: MecanismePose, oui: boolean): void {
    const m = this.machines.get(p);
    if (m && m !== 'attente' && m.racine.isEnabled(false) !== oui) m.racine.setEnabled(oui);
  }

  private async charger(pose: MecanismePose, vue: VueCorps): Promise<void> {
    this.machines.set(pose, 'attente');
    this.machines.set(
      pose,
      await monterMachine(this.scene, `mecanismes/${pose.nom}.glb`, `mecanisme-${pose.nom}-${pose.lieu}`, pose, vue.racine, this.mats, MOUVEMENTS[pose.nom].groupes), // prettier-ignore
    );
  }
}
