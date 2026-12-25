import { aBord } from './mondes/amarres';
import { CHAMPS, SOI } from '../config/valeurs';
import { type Vec3, add, length, scale, sub, v3 } from '../physics/vec3';
import { qConj, qRot } from '../physics/quat';
import type { Rails } from './rails';
import type { Evenements } from './evenements';
import type { Formes } from './forme/formes';

const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Fondu de la zone d'influence : 1 sous SOI_PLEIN·R, 0 au-delà de SOI_FIN·R. */
export function fonduSoi(r: number, R: number): number {
  return 1 - lisse((r / R - SOI.pleinR) / (SOI.finR - SOI.pleinR));
}

/** Rayon de la zone d'influence d'un corps (gravitant ou structure). */
export function rayonSoi(rayon: number, gravitant: boolean): number {
  return rayon * (gravitant ? SOI.finR : SOI.structuresR);
}

/**
 * Champ de gravité ressenti par les **mobiles** (vaisseau, scaphandre) : étoile en 1/r²
 * partout, chaque planète et lune en 1/r dans sa zone d'influence (fondu 10 R → 15 R),
 * plus les champs locaux datés (Harmonique, Fanal, Bobine, Fuseau) définis par les formes.
 */
export class Champ {
  constructor(
    private readonly rails: Rails,
    private readonly ev: Evenements,
    private readonly formes: Formes,
  ) {}

  /** Accélération en un point du monde à l'instant t. */
  en(p: Vec3, t: number): Vec3 {
    let acc = v3();
    let apesanteur = 1;
    /** Ce que ressent le Fanal sur son orbite : on tombe avec lui. */
    let chute = v3();
    for (const id of this.rails.ids) {
      const d = this.rails.def(id);
      if (!this.rails.visible(id, t) || (id === 'navette' && this.rails.amarres?.auRas(t)))
        continue;
      const c = this.rails.position(id, t);
      const rel = sub(p, c);
      const r = Math.max(length(rel), 1);
      if (id === 'fanal') {
        // École d'apesanteur : la gravité s'efface près du Fanal.
        apesanteur = Math.min(
          apesanteur,
          lisse((r - CHAMPS.fanalRayonApesanteur * 0.5) / (CHAMPS.fanalRayonApesanteur * 0.5)),
        );
        if (apesanteur < 1) chute = scale(this.rails.acceleration(id, t), 1 - apesanteur);
        continue;
      }
      // La Graine est creuse : dedans, elle tire vers sa paroi.
      const creux = this.formes.get(id)?.graine;
      if (creux && r < d.rayon) {
        const q = this.rails.rotation(id, t);
        acc = add(acc, qRot(q, creux.gravite(qRot(qConj(q), rel), d.mu)));
        continue;
      }
      if (d.loi === '1/r2' && d.mu > 0) {
        const Rmin = this.rails.rayon(id, t);
        const rr = Math.max(r, Rmin * 0.5);
        acc = add(acc, scale(rel, -d.mu / (rr * rr * r)));
        continue;
      }
      const f = d.loi === 'aucune' ? 1 : fonduSoi(r, d.rayon);
      if (f <= 0) continue;
      let mu = d.mu;
      if (id === 'harmonique') mu *= this.ev.facteurHarmonique(t);
      // Champ local défini par la forme (fils de Bobine, centrifuge de Fuseau, pont de la Carène).
      const forme = this.formes.get(id);
      if (forme?.graviteLocale && r < forme.rayonEnglobant * 1.5) {
        const q = this.rails.rotation(id, t);
        const local = qRot(qConj(q), rel);
        const gl = forme.graviteLocale(local, t, mu);
        acc = add(acc, scale(qRot(q, gl), f));
        continue;
      }
      if (d.loi === 'aucune' || mu <= 0) continue;
      acc = add(acc, scale(rel, (-mu / (r * r)) * f));
    }
    return add(scale(acc, apesanteur), chute);
  }

  /**
   * Corps dominant parmi les zones d'influence qui contiennent le point ; sinon l'étoile.
   * 1. Au ras du sol d'un astre, on lui appartient, quoi qu'il passe à côté (si deux
   *    astres se touchent : le satellite, sinon le plus gros). Sans cette règle, Lisière, à peine plus petite qu'Osier,
   *    capturait le joueur posé sur Osier de 6:20 à 10:20 à chaque boucle.
   * 2. Sinon, entre corps sans lien, celui dont on est le plus enfoncé dans la zone
   *    (distance / rayon de la zone) ; puis on descend vers ses satellites, niveau par niveau.
   */
  dominant(p: Vec3, t: number): string {
    if (aBord(this.rails, this.formes, p, t)) return 'navette';
    const zones: { id: string; x: number }[] = [];
    let sol: string | null = null;
    let rayonSol = 0;
    for (const id of this.rails.ids) {
      const d = this.rails.def(id);
      if (d.type === 'etoile' || !this.rails.visible(id, t)) continue;
      if (id === 'navette' && this.rails.amarres?.auRas(t)) continue;
      const gravitant = d.loi !== 'aucune';
      let soi = rayonSoi(
        gravitant ? d.rayon : (this.formes.get(id)?.rayonEnglobant ?? d.rayon),
        gravitant,
      );
      const pc = this.rails.position(id, t);
      // Une lune (ou la Navette, entre ses deux planètes) ne déborde jamais sur un parent :
      // sa zone s'arrête avant la mi-distance au parent le plus proche.
      for (const parent of d.parents) {
        if (parent === 'veilleuse') continue;
        soi = Math.min(soi, 0.45 * length(sub(pc, this.rails.position(parent, t))));
      }
      const r = length(sub(p, pc));
      if (r >= soi) continue;
      // Un ouvrage debout prolonge le sol : sur l'Aiguille, à 76 m, on est encore sur Escarbille.
      const f = this.formes.get(id);
      const haut = Math.max(f?.structures?.altitudeMax ?? 0, f?.batis?.altitudeMax ?? 0);
      if (gravitant && r < Math.max(d.rayon * SOI.solR, haut && d.rayon + haut + 20)) {
        const satellite = sol !== null && this.descend(id, sol);
        const parent = sol !== null && this.descend(sol, id);
        if (satellite || (!parent && d.rayon > rayonSol)) {
          sol = id;
          rayonSol = d.rayon;
        }
      }
      zones.push({ id, x: r / soi });
    }
    if (sol) return sol;
    // Du corps principal vers ses satellites, niveau par niveau.
    let meilleur = 'veilleuse';
    let reste = zones;
    while (reste.length) {
      const racines = reste.filter((z) => !reste.some((a) => this.descend(z.id, a.id)));
      meilleur = racines.reduce((a, b) => (b.x < a.x ? b : a)).id;
      const choisi = meilleur;
      reste = reste.filter((z) => this.descend(z.id, choisi));
    }
    return meilleur;
  }

  /** `id` est-il un satellite (direct ou non) de `ancetre` ? */
  private descend(id: string, ancetre: string): boolean {
    for (const parent of this.rails.def(id).parents)
      if (parent !== 'veilleuse' && (parent === ancetre || this.descend(parent, ancetre)))
        return true;
    return false;
  }
}
