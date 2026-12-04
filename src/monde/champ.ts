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
    for (const id of this.rails.ids) {
      const d = this.rails.def(id);
      if (!this.rails.visible(id, t)) continue;
      const c = this.rails.position(id, t);
      const rel = sub(p, c);
      const r = Math.max(length(rel), 1);
      if (id === 'fanal') {
        // École d'apesanteur : la gravité s'efface près du Fanal.
        apesanteur = Math.min(
          apesanteur,
          lisse((r - CHAMPS.fanalRayonApesanteur * 0.5) / (CHAMPS.fanalRayonApesanteur * 0.5)),
        );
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
    return scale(acc, apesanteur);
  }

  /** Corps dominant : la plus petite zone d'influence qui contient le point ; sinon l'étoile. */
  dominant(p: Vec3, t: number): string {
    let meilleur = 'veilleuse';
    let rayonMeilleur = Infinity;
    for (const id of this.rails.ids) {
      const d = this.rails.def(id);
      if (d.type === 'etoile' || !this.rails.visible(id, t)) continue;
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
      if (r < soi && soi < rayonMeilleur) {
        meilleur = id;
        rayonMeilleur = soi;
      }
    }
    return meilleur;
  }
}
