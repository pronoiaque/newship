/** Demeures d'Osier (EVO-17) : où elles se dressent. Leurs plans sont dans `src/monde/batir/`. */
import { type Batis, type Terrain, poserBatis } from '../batir/batis';
import { MAISON_TEMOIN } from '../batir/temoin';
import type { Plan } from '../batir/types';
import type { Village } from '../village/village';

/** Place dans la combe (m), et point que regarde l'entrée. */
const DEMEURES: readonly { plan: Plan; x: number; z: number; vers: [number, number] }[] = [
  // Sur le gradin du haut, dans l'alignement de la maison 6 : 20 m au moins de tout sentier.
  { plan: MAISON_TEMOIN, x: 76, z: -16, vers: [77, 12] },
];

export function batirOsier(e: Terrain, v: Village): Batis {
  const b = poserBatis(
    e,
    DEMEURES.map((d) => ({
      plan: d.plan,
      dir: v.repere.dir(d.x, d.z),
      vers: v.pointSol(...d.vers),
    })),
  );
  // Ni table ni panier semé par le village dans les murs ou devant la porte.
  v.reserver(DEMEURES.map((d, i) => ({ x: d.x, z: d.z, r: b.tous[i]!.c.emprise + 1.5 })));
  return b;
}
