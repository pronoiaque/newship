/**
 * Petits chantiers de Reflux (EVO-10) : les échafaudages dressés à 19:00 contre les piles du Pont, et
 * la dalle gravée qui passe et repasse devant re1 en portant les heures du Pont.
 */
import { ECHAFAUD, GRAVURE, REFLUX } from '../../config/valeurs';
import { type Vec3, add, normalize, scale, v3 } from '../../physics/vec3';
import { qAxeAngle, qMul, qRot } from '../../physics/quat';
import type { Piece, Pose, Trajet } from '../mobiles';
import type { Site } from './solReflux';

const porte = (de: Pose, a: Pose, t0: number, duree: number, leve_m: number): Trajet => ({ genre: 'porte', t0, t1: t0 + duree, de, a, haut: normalize(add(de.p, a.p)), leve_m }); // prettier-ignore

/**
 * Six étages de bois contre chaque pile, dressés du bas vers le haut à partir de `debut`, puis rendus
 * au fond de la gorge dans l'ordre inverse. Un plancher sur deux est décalé : on descend par les trous.
 * `sol` : hauteur du terrain.
 */
export function echafaudages(s: Site, sol: (d: Vec3) => number, debut: number): Piece[] {
  const E = ECHAFAUD;
  const fond = -REFLUX.gorge.profond_m;
  const e = E.bois_m / 2;
  // Du sol au tablier : poteaux, traverses et planchers se partagent la hauteur.
  const etage = -fond / E.etages;
  const poteau = v3(e, (etage - E.bois_m) / 2, e);
  // Les premiers s'enfoncent : le fond de la gorge garde les empreintes des pierres parties.
  const pied = v3(e, poteau.y + E.pied_m / 2, e);
  const traverse = v3(E.large_m / 2, e, e);
  const plancher = v3(E.plancher_m / 2, E.planche_m / 2, E.profond_m / 2 + e);
  const debout = qAxeAngle(v3(0, 0, 1), Math.PI / 2);
  /** Le dépôt, au fond de la gorge : chaque bois a sa place, à plat. */
  const depot = (x: number, z: number, demi: Vec3, couche: boolean): Pose => {
    const d = s.dir(x, z);
    const q = s.aplomb(x, z);
    return { p: scale(d, s.R + sol(d) + (couche ? demi.x : demi.y) - 0.02), q: couche ? qMul(q, debout) : q }; // prettier-ignore
  };
  const ordre: { demi: Vec3; de: Pose; a: Pose }[] = [];
  let longs = 0;
  let plats = 0;
  const poser = (demi: Vec3, pile: number, p: Vec3): void => {
    const plat = demi === plancher;
    const k = plat ? plats++ : longs++;
    const cote = k % 2 ? 1 : -1;
    const rang = k >> 1;
    const de = plat
      ? depot(cote * 9, E.depot_z_m - 1 - rang * 2.2, demi, false)
      : depot(cote * 3.2, E.depot_z_m - rang * 0.42, demi, demi === poteau || demi === pied);
    const q = s.aplomb(pile, 0);
    ordre.push({ demi, de, a: { p: add(s.pt(pile, 0, fond), qRot(q, p)), q } });
  };
  for (let i = 0; i < E.etages; i++)
    for (const pile of [-REFLUX.pont.piles_m, REFLUX.pont.piles_m]) {
      const [y, h] = [i * etage, (i + 1) * etage];
      const x = E.large_m / 2 - 1.25 * E.bois_m;
      const zs = [-E.recul_m, -E.recul_m - E.profond_m];
      for (const z of zs)
        for (const c of [-1, 1])
          poser(i ? poteau : pied, pile, v3(c * x, y + poteau.y - (i ? 0 : E.pied_m / 2), z));
      for (const z of zs) poser(traverse, pile, v3(0, h - e, z));
      // Le plancher tient entre les poteaux de l'étage du dessus.
      const bord = (x - e - 0.02 - plancher.x) * (i % 2 ? -1 : 1);
      poser(plancher, pile, v3(bord, h + plancher.y, -E.recul_m - E.profond_m / 2));
    }
  return ordre.map(({ demi, de, a }, k) => ({
    site: 'echafaud',
    matiere: 'bois',
    demi,
    depart: de,
    trajets: [
      porte(de, a, debut + k * E.pas_s, E.trajet_s, 4),
      porte(a, de, E.fin_s + (ordre.length - 1 - k) * E.pas_s, E.trajet_s, 4),
    ],
  }));
}

/** Une dalle dressée va et vient d'un côté à l'autre de re1, sans jamais y toucher. */
export function dalleGravee(s: Site, sol: (d: Vec3) => number): Piece {
  const G = GRAVURE;
  const demi = v3(...G.demi_m);
  const bout = (x: number): Pose => {
    const d = s.dir(x, G.z_m);
    return { p: scale(d, s.R + sol(d) + demi.y - 0.08), q: s.aplomb(x, G.z_m) };
  };
  const [a, b] = [bout(-G.course_m), bout(G.course_m)];
  const trajets: Trajet[] = [];
  for (let k = 0; G.premiere_s + k * G.pas_s + G.passage_s < 1320; k++) {
    const [de, vers] = k % 2 ? [b, a] : [a, b];
    trajets.push(porte(de, vers, G.premiere_s + k * G.pas_s, G.passage_s, G.leve_m));
  }
  return { site: 'gravure', matiere: 'gravee', demi, depart: a, trajets };
}
