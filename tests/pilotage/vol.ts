import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { dirLatLon } from '../../src/monde/forme/formes';
import { Monde } from '../../src/monde/monde';
import { qRegard } from '../../src/physics/quat';
import { add, cross, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { versMonde } from '../../src/physique/repere';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';
import type { EtatPilote } from '../../src/pilotage/etats';
import { ShipAutopilotService } from '../../src/pilotage/service';

export const monde = new Monde(universe as unknown as Universe);
export const H = 1 / 60;

/** La Nasse posée sur un astre (alt = 0) ou au-dessus. */
export function nasse(corps: string, t: number, alt = 0): Vaisseau {
  const sol = monde.formes.poser(corps, dirLatLon(20, 40), t);
  const s = normalize(sol);
  const q = qRegard(normalize(cross(s, v3(0, 1, 0.1))), s);
  const v = new Vaisseau(monde, { corps, p: add(sol, scale(s, alt + 3)), v: v3(), q });
  v.vol = alt ? 'APPROCHE' : 'POSE';
  v.assistance = false;
  return v;
}

export interface Bilan {
  duree: number;
  t: number;
  etats: EtatPilote[];
  /** Plus grand dépassement du point d'arrêt (m) et plus petite distance à la surface d'un tiers. */
  depasse: number;
  frole: number;
  vMax: number;
  corps: Set<string>;
}

/** Vole jusqu'à `fin` (ou `max` secondes) et relève ce qui compte. */
export function voler(
  p: ShipAutopilotService,
  v: Vaisseau,
  t0: number,
  max: number,
  fin: (b: Bilan) => boolean = () => p.lecture.etat === 'SETTLE',
  tiers: string[] = [],
): Bilan {
  const b: Bilan = {
    duree: 0,
    t: t0,
    etats: [],
    depasse: 0,
    frole: Infinity,
    vMax: 0,
    corps: new Set(),
  };
  const c = commandesNeutres();
  for (let i = 0; b.duree < max; i++) {
    v.pas(H, b.t, p.pas(H, b.t, v, c));
    b.t += H;
    b.duree += H;
    const l = p.lecture;
    if (b.etats[b.etats.length - 1] !== l.etat) b.etats.push(l.etat);
    b.depasse = Math.max(b.depasse, -l.reste_m);
    b.vMax = Math.max(b.vMax, l.rapprochement_ms);
    b.corps.add(v.etat.corps);
    if (i % 15 === 0)
      for (const id of tiers) {
        const w = versMonde(monde, v.etat.corps, v.etat.p, b.t);
        const d = length(sub(monde.rails.position(id, b.t), w)) - monde.rails.rayon(id, b.t);
        b.frole = Math.min(b.frole, d);
      }
    if (fin(b)) break;
  }
  return b;
}
