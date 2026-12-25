/**
 * Les demeures de Reflux (EVO-17d) : où elles se dressent, et ce qui y bouge. Leurs plans sont dans
 * `refluxBibliotheque.ts`, `refluxTour.ts` et `refluxMaisons.ts`.
 */
import { DEMEURES_REFLUX } from '../../config/valeurs';
import { type Vec3, add, cross, length, normalize, sub, v3 } from '../../physics/vec3';
import { type Bati, type Terrain, poserBatis } from '../batir/batis';
import type { OuvertureCompilee } from '../batir/compiler';
import type { Piece } from '../mobiles';
import { BIBLIOTHEQUE, LIEU_RE9, pierresBibliotheque } from './refluxBibliotheque';
import { CHAMBRE_LECTURE, LIEU_RE12, MAISON_CITE, repas } from './refluxMaisons';
import { LIEU_RE7, TOUR_ECOUTE, TREMIE_TOUR, claquer } from './refluxTour';
import type { SolReflux } from './solReflux';

/** Rayon du terrain que les pierres de la Bibliothèque occupent (m). */
const CHANTIER_M = 23;

export interface DemeuresReflux {
  biblio: Bati;
  maison: Bati;
  tour: Bati;
  chambre: Bati;
  pieces: Piece[];
  /** Lieux qui se lisent dedans. */
  ancres: [string, Vec3][];
  /** À chaque pas du joueur : les portes de la Tour claquent à son arrivée. */
  approcher(p: Vec3, t: number): void;
  occupe(p: Vec3): boolean;
}

/** À appeler quand le relief est fini, avant de semer les autres pierres. */
export function batirDemeures(
  e: Terrain & { hauteur(d: Vec3, t: number): number },
  sol: SolReflux,
  lieux: ReadonlyMap<string, Vec3>,
): DemeuresReflux {
  const { biblio: B, maison: M } = DEMEURES_REFLUX;
  const { cite } = sol;
  const dir = (id: string): Vec3 => normalize(lieux.get(id)!);
  /** Un point au sud d'une direction : l'entrée le regarde. */
  const devant = (n: Vec3): Vec3 => {
    const p = add(n, cross(n, normalize(cross(v3(0, 1, 0), n))));
    return v3(p.x * e.rayon, p.y * e.rayon, p.z * e.rayon);
  };
  const [biblio, maison, tour, chambre] = poserBatis(e, [
    { plan: BIBLIOTHEQUE, dir: cite.dir(B.x_m, B.z_m), vers: cite.pt(0, B.z_m), raccord_m: 2 },
    { plan: MAISON_CITE, dir: cite.dir(M.x_m, M.z_m), vers: cite.pt(0, M.z_m), raccord_m: 3 },
    { plan: TOUR_ECOUTE, dir: dir('re7'), vers: devant(dir('re7')), raccord_m: 4 },
    { plan: CHAMBRE_LECTURE, dir: dir('re12'), vers: devant(dir('re12')), raccord_m: 4 },
  ]).tous as unknown as [Bati, Bati, Bati, Bati];
  // La rotonde est ouverte vers le haut, la Tour par sa trémie : de là aussi, on voit dedans.
  const ciel = (b: Bati, c: Vec3, taille: number): void => {
    const vues = b.c.ouvertures as OuvertureCompilee[];
    if (!vues.some((o) => o.nom === 'ciel'))
      vues.push({ nom: 'ciel', c, dehors: v3(0, 1, 0), taille, porte: null });
  };
  ciel(biblio, v3(0, B.etage_m, 0), 5.8);
  ciel(tour, TREMIE_TOUR, 2);
  const libre = (d: Vec3): boolean => {
    const { x } = cite.local(d);
    return cite.angle(d) * e.rayon < 74 && x < -48.5;
  };
  const pieces = [...pierresBibliotheque(biblio, e.rayon, (d) => e.hauteur(d, 0), libre), ...repas(maison)]; // prettier-ignore
  return {
    biblio,
    maison,
    tour,
    chambre,
    pieces,
    ancres: [
      ['re9', biblio.versCorps(LIEU_RE9)],
      ['re7', tour.versCorps(LIEU_RE7)],
      ['re12', chambre.versCorps(LIEU_RE12)],
    ],
    approcher: (p, t) => claquer(tour, p, t),
    occupe: (p) =>
      length(sub(p, biblio.pose.p)) < CHANTIER_M ||
      [maison, tour, chambre].some((b) => length(sub(p, b.pose.p)) < b.c.emprise + 2),
  };
}
