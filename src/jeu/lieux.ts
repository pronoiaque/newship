import type { Universe } from '../content/schema';
import { LIEUX } from '../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../physics/vec3';
import type { Monde } from '../monde/monde';
import { dirLatLon } from '../monde/forme/formes';
import { alea, hachage } from '../monde/forme/bruit';

export interface LieuPose {
  id: string;
  corps: string;
  nom: string;
  indice: string;
  interieur: boolean;
  critique: boolean;
  arc: string;
  /** Position dans le repère local du corps (à la surface). */
  p: Vec3;
  /** La Veilleuse : lieux observés en vol (EVO-05 Q-REL-12). */
  observe: boolean;
  personnage: string | null;
}

/**
 * Pose déterministe des 262 lieux sur leurs corps : position lat/lon projetée sur la forme ;
 * les intérieurs (position nulle) reçoivent une ancre déterministe (hachage de l'id), sous forme
 * d'entrée posée sur la surface de la structure.
 */
export function poserLieux(u: Universe, monde: Monde): LieuPose[] {
  const persos = new Map(u.personnages.map((p) => [p.lieu, p.nom]));
  const sites = sitesDuVillage(monde);
  return u.lieux.map((l) => {
    const site = sites.get(l.id);
    if (site)
      return {
        id: l.id,
        corps: l.corps,
        nom: l.nom,
        indice: l.indice,
        interieur: l.interieur,
        critique: l.critique,
        arc: l.arc,
        p: site,
        observe: false,
        personnage: persos.get(l.id) ?? null,
      };
    let dir: Vec3;
    if (l.position) dir = dirLatLon(l.position.lat, l.position.lon);
    else {
      const r = alea(hachage(l.id));
      const lat = (r() - 0.5) * 120;
      const lon = (r() - 0.5) * 360;
      dir = dirLatLon(lat, lon);
    }
    const p = monde.formes.poser(l.corps, dir, 0, true);
    return {
      id: l.id,
      corps: l.corps,
      nom: l.nom,
      indice: l.indice,
      interieur: l.interieur,
      critique: l.critique,
      arc: l.arc,
      p: l.corps === 'veilleuse' ? scale(normalize(dir), monde.rails.def('veilleuse').rayon) : p,
      observe: l.corps === 'veilleuse',
      personnage: persos.get(l.id) ?? null,
    };
  });
}

/**
 * Lieux d'Osier rattachés à leur bâtiment ou à leur site dans Claie (EVO-06 S2) : la Hune, la
 * Rampe, la Place, l'Atelier, le Musée bas, le Hamac… (`content/village-claie.json`, `sites`).
 * Un site désigne un ancrage (`emplacement` + `ancre`), un emplacement, ou un point (x, z) de la
 * combe ; `hauteur_m` s'ajoute au-dessus.
 */
export function sitesDuVillage(monde: Monde): Map<string, Vec3> {
  const v = monde.formes.village;
  const out = new Map<string, Vec3>();
  // Sites creusés ou dressés dans le relief (EVO-06 S5) : fond du Puits, butte, pied de falaise.
  for (const f of monde.formes.tous())
    for (const [lieu, p] of f.creusements?.sites ?? []) out.set(lieu, p);
  // Lieux portés par un ouvrage (l'Aiguille d'Escarbille).
  for (const f of monde.formes.tous()) for (const [lieu, p] of f.ancres ?? []) out.set(lieu, p);
  if (!v) return out;
  for (const s of v.plan.sites) {
    let p: Vec3;
    if (s.emplacement && s.ancre) p = v.ancre(`${s.emplacement}:${s.ancre}`).p;
    else if (s.emplacement) p = v.pose(s.emplacement).origine;
    else p = v.pointSol(s.x ?? 0, s.z ?? 0);
    out.set(s.lieu, add(p, scale(normalize(p), s.hauteur_m)));
  }
  return out;
}

/** Lieu atteint par le joueur (à pied, dans le rayon de découverte). */
export function lieuAPortee(lieux: readonly LieuPose[], corps: string, p: Vec3): LieuPose | null {
  let best: LieuPose | null = null;
  let dmin: number = LIEUX.rayonDecouverte;
  for (const l of lieux) {
    if (l.corps !== corps || l.observe) continue;
    const d = length(sub(l.p, p));
    if (d < dmin) {
      dmin = d;
      best = l;
    }
  }
  return best;
}

/**
 * Lieux de la Veilleuse : observés en vol, à moins de 1500 m d'altitude, dans un cône de 18°
 * autour de la direction du regard.
 */
export function lieuObserve(
  lieux: readonly LieuPose[],
  pLocal: Vec3,
  regard: Vec3,
  rayonEtoile: number,
): LieuPose | null {
  const alt = length(pLocal) - rayonEtoile;
  if (alt > LIEUX.altitudeObservationEtoile) return null;
  const cosMax = Math.cos((LIEUX.angleObservationEtoile_deg * Math.PI) / 180);
  for (const l of lieux) {
    if (!l.observe) continue;
    const cible = scale(normalize(l.p), rayonEtoile);
    const vers = normalize(sub(cible, pLocal));
    if (dot(vers, normalize(regard)) > cosMax) return l;
  }
  return null;
}
