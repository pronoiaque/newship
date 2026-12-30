import type { Village } from '../../monde/village/village';
import type { PointSentier, Reseau } from '../reseau';
import { type SceneEcrite } from './donnees';
import { bouts } from './duo';

/**
 * Ajoute au réseau les places des scènes : le centre `<scène>`, les places `<scène>.<nom>`, et pour
 * deux porteurs `<scène>.<habitant>.depart` et `.arrivee`. On y vient à pied depuis un sentier, et
 * aucun autre trajet ne s'en trouve raccourci.
 */
export function poserPlaces(
  reseau: Reseau,
  village: Pick<Village, 'sol'>,
  scenes: readonly SceneEcrite[],
): void {
  for (const s of scenes) {
    const premiere = s.cercle ? Object.keys(s.cercle.places)[0] : `${s.duo?.porteurs[0]}.depart`;
    if (reseau.d.noeuds[`${s.id}.${premiere}`]) continue;
    if (reseau.d.noeuds[s.id]) throw new Error(`scène ${s.id} : ce nom est déjà celui d'un lieu`);
    if (s.cercle) {
      const { pres, centre, places, ouvert } = s.cercle;
      const p0 = reseau.point(pres);
      // Un seuil en haut d'un escalier : on couperait à travers les marches.
      if (Math.abs(p0[2] - village.sol(p0[0], p0[1])) > 0.3)
        throw new Error(`scène ${s.id} : ${pres} n'est pas au sol`);
      const ici = (dx: number, dz: number): PointSentier => {
        const [x, z] = [p0[0] + centre[0] + dx, p0[1] + centre[1] + dz];
        return [x, z, village.sol(x, z)];
      };
      // Le sol monte et descend entre deux points : le chemin le suit.
      const droit = (a: PointSentier, b: PointSentier): PointSentier[] => {
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
        return Array.from({ length: n + 1 }, (_, i) => {
          if (i === 0) return a;
          if (i === n) return b;
          const [x, z] = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
          return [x, z, village.sol(x, z)];
        });
      };
      reseau.relier(pres, s.id, droit(p0, ici(0, 0)));
      const l = Object.entries(places).map(
        ([nom, [x, z]]) => [`${s.id}.${nom}`, ici(x, z)] as const,
      );
      l.forEach(([id, p], i) => {
        reseau.relier(pres, id, droit(p0, p));
        if (ouvert) for (const [autre, q] of l.slice(0, i)) reseau.relier(autre, id, droit(q, p));
      });
    }
    if (s.duo)
      for (const b of bouts(reseau, s.duo)) {
        reseau.relier(s.duo.depuis, `${s.id}.${b.id}.depart`, b.depart);
        reseau.relier(`${s.id}.${b.id}.depart`, `${s.id}.${b.id}.arrivee`, b.route);
        reseau.relier(s.duo.vers, `${s.id}.${b.id}.arrivee`, b.arrivee);
      }
  }
}
