import fichier from '../../../content/itineraires.json';
import { CREUSEMENTS } from '../../config/valeurs';
import { type Vec3, add, dot, length, scale, sub } from '../../physics/vec3';
import type { FichierItineraires } from './itineraires';

/**
 * Couloirs des itinéraires : ni plante ni objet décoratif à moins de `degagement_m` d'un tracé.
 * Ne sert qu'à la pose des décors : le champ de collision, lui, ne dépend pas des itinéraires
 * (ils en sont déduits).
 */
const CASE = 8;
const cle = (x: number, y: number, z: number): string =>
  `${Math.floor(x / CASE)},${Math.floor(y / CASE)},${Math.floor(z / CASE)}`;

/** Tous les points des sentiers d'un corps (repère du corps). */
export function pointsDesSentiers(corps: string): Vec3[] {
  return (fichier as unknown as FichierItineraires).itineraires
    .filter((it) => it.corps === corps)
    .flatMap((it) => it.troncons.flatMap((t) => t.pts.map(([x, y, z]) => ({ x, y, z }) as Vec3)));
}

export function couloirs(corps: string): (p: Vec3) => boolean {
  const d = CREUSEMENTS.degagement_m;
  const cases = new Map<string, [Vec3, Vec3][]>();
  for (const it of (fichier as unknown as FichierItineraires).itineraires) {
    if (it.corps !== corps) continue;
    for (const t of it.troncons) {
      if (t.transport) continue;
      for (let i = 1; i < t.pts.length; i++) {
        const [a, b] = [t.pts[i - 1]!, t.pts[i]!].map(([x, y, z]) => ({ x, y, z })) as [Vec3, Vec3];
        // Cases touchées par la boîte du segment, élargie du dégagement.
        const [x0, x1] = [Math.min(a.x, b.x) - d, Math.max(a.x, b.x) + d];
        const [y0, y1] = [Math.min(a.y, b.y) - d, Math.max(a.y, b.y) + d];
        const [z0, z1] = [Math.min(a.z, b.z) - d, Math.max(a.z, b.z) + d];
        for (let x = Math.floor(x0 / CASE); x <= Math.floor(x1 / CASE); x++)
          for (let y = Math.floor(y0 / CASE); y <= Math.floor(y1 / CASE); y++)
            for (let z = Math.floor(z0 / CASE); z <= Math.floor(z1 / CASE); z++) {
              const k = `${x},${y},${z}`;
              const l = cases.get(k);
              if (l) l.push([a, b]);
              else cases.set(k, [[a, b]]);
            }
      }
    }
  }
  return (p) => {
    for (const [a, b] of cases.get(cle(p.x, p.y, p.z)) ?? []) {
      const ab = sub(b, a);
      const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
      if (length(sub(p, add(a, scale(ab, t)))) < d) return true;
    }
    return false;
  };
}
