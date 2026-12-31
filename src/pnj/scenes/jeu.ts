import type { Habitant } from '../habitants';
import type { Moment } from '../journee';
import type { Reseau } from '../reseau';
import type { Routines } from '../routine';
import type { ScenePrete } from './donnees';
import { porter } from './duo';
import { echanger } from './echange';

/** Les scènes d'une journée : qui est dans laquelle, et ce qu'il y fait. Fonction pure de l'heure. */
export class Scenes {
  private readonly parHabitant = new Map<string, ScenePrete[]>();

  constructor(
    readonly liste: readonly ScenePrete[],
    private readonly reseau: Reseau,
    private readonly routines: Routines,
    private readonly habitant: (id: string) => Habitant,
  ) {
    for (const s of liste)
      for (const id of s.membres) {
        const l = this.parHabitant.get(id) ?? [];
        const autre = l.find((x) => x.de < s.a && x.a > s.de);
        if (autre) throw new Error(`${id} est attendu à la fois dans ${autre.id} et ${s.id}`);
        this.parHabitant.set(id, [...l, s]);
      }
  }

  /** La scène où se trouve quelqu'un à l'heure t. */
  de(id: string, t: number): ScenePrete | undefined {
    return this.parHabitant.get(id)?.find((s) => t >= s.de && t < s.a);
  }

  /** Habille le moment d'un participant : orientation, parole, réaction, charge portée à deux. */
  jouer(h: Habitant, t: number, m: Moment): Moment {
    const s = this.de(h.id, t);
    if (!s) return m;
    const duo = s.duo?.porteurs.includes(h.id) ? s.duo : undefined;
    let { etat, couche } = m;
    if (duo) {
      const porte = porter(this.reseau, duo, h.id, t);
      etat = porte.etat;
      couche = porte.couche ?? couche;
    }
    const assis = !!couche?.geste.siege;
    const fixe = assis || !!duo;
    const e = echanger(s, h.id, t, assis);
    const mainsLibres = !duo && !couche?.outil && etat.vitesse === 0;
    if (!fixe && !couche?.outil && etat.vitesse === 0) {
      // Le corps se tourne vers l'autre, sans tourner le dos au groupe.
      const c = this.reseau.d.noeuds[s.id];
      const centre = c ? unite(c[0] - etat.p[0], c[1] - etat.p[1]) : unite(...etat.dir);
      const q = e.regarde && this.routines.a(this.habitant(e.regarde), t).p;
      const vers = q ? unite(q[0] - etat.p[0], q[1] - etat.p[1]) : centre;
      const k = e.tour ? 0.75 : 0.55;
      const dir: [number, number] = [
        centre[0] * (1 - k) + vers[0] * k,
        centre[1] * (1 - k) + vers[1] * k,
      ];
      etat = {
        ...etat,
        dir: Math.hypot(...dir) > 0.05 ? dir : vers,
        acte: e.tour && !e.dessus ? 'parole' : 'attente',
      };
    }
    // Des mains prises ne gesticulent pas : le visage et la tête suffisent.
    return {
      etat,
      couche,
      source: 'scene',
      part: { scene: s.id, ...e, dessus: mainsLibres ? e.dessus : null, fixe },
    };
  }
}

const unite = (x: number, z: number): [number, number] => {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
};
