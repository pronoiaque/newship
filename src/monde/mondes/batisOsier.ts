/** Demeures d'Osier (EVO-17) : où elles se dressent. Leurs plans sont dans `src/monde/batir/`. */
import { BATIR } from '../../config/valeurs';
import type { Vec3 } from '../../physics/vec3';
import { type Batis, type Chantier, type Terrain, poserBatis } from '../batir/batis';
import { MAISON_TEMOIN } from '../batir/temoin';
import type { Plan } from '../batir/types';
import { ATELIER_JONC } from '../batir/vanniers/atelier';
import { MAISON_CORDERIE, MAISON_FAMILLE, MAISON_TROUVAILLES } from '../batir/vanniers/maisons';
import type { Village } from '../village/village';

interface Demeure {
  plan: Plan;
  /** Place dans la combe (m), et point que regarde l'entrée. */
  x: number;
  z: number;
  vers: [number, number];
  /** Rayon au sol (m) ; hauteur du seuil au-dessus du rayon d'Osier. */
  rayon_m?: number;
  h?: number;
  raccord_m?: number;
}

const DEMEURES: readonly Demeure[] = [
  // Sur le gradin du haut, dans l'alignement de la maison 6 : 20 m au moins de tout sentier.
  { plan: MAISON_TEMOIN, x: 76, z: -16, vers: [77, 12] },
  // Au levant, au-dessus de la maison 7 : de quoi étendre le linge.
  { plan: MAISON_FAMILLE, x: 96, z: 54, vers: [80, 76], rayon_m: 5.6 },
  // Au couchant, près du Moulin des brises : on y voit tout ce que le vent apporte.
  { plan: MAISON_TROUVAILLES, x: -93, z: -54, vers: [-52, -58], rayon_m: 4.7 },
  // Au bord du plateau, à deux pas de la Rampe : ses cordes y servent.
  { plan: MAISON_CORDERIE, x: -27, z: 108, vers: [-3, 92], rayon_m: 5.8 },
  // Sur le plateau, au-dessus de la maison de Jonc.
  { plan: ATELIER_JONC, x: -56, z: 98, vers: [-40, 107], rayon_m: 5.9 },
];

export function batirOsier(e: Terrain, v: Village, _lieux: ReadonlyMap<string, Vec3>): Batis {
  const chantiers: Chantier[] = DEMEURES.map((d) => ({
    plan: d.plan,
    dir: v.repere.dir(d.x, d.z),
    vers: v.pointSol(...d.vers),
    rayon_m: d.rayon_m,
    h: d.h,
    raccord_m: d.raccord_m,
  }));
  const b = poserBatis(e, chantiers);
  // Ni table ni panier semé par le village dans les murs ou devant la porte.
  v.reserver(
    DEMEURES.map((d, i) => {
      const r = d.rayon_m ?? b.tous[i]!.c.emprise;
      return {
        x: d.x,
        z: d.z,
        r: r + (d.rayon_m ? 0.8 : 1.5),
        talus: r + BATIR.tour_m + (d.raccord_m ?? BATIR.raccord_m),
      };
    }),
  );
  return b;
}
