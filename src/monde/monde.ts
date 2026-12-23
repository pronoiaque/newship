import type { Universe } from '../content/schema';
import { buildBodyDefs, type BodyDef } from '../world/systemDef';
import type { Vec3 } from '../physics/vec3';
import { Rails } from './rails';
import { Evenements } from './evenements';
import { Champ } from './champ';
import { Formes, dirLatLon } from './forme/formes';

/** Le monde physique complet : rails, événements, formes et champ. Indépendant du rendu. */
export class Monde {
  readonly defs: BodyDef[];
  readonly rails: Rails;
  readonly ev: Evenements;
  readonly formes: Formes;
  readonly champ: Champ;

  constructor(readonly univers: Universe) {
    this.defs = buildBodyDefs(univers.corps);
    this.rails = new Rails(this.defs, univers.boucle.duree_s);
    this.ev = new Evenements(this.rails);
    const spots = new Map<string, Vec3[]>();
    const dirs = new Map<string, Vec3>();
    for (const l of univers.lieux) {
      if (!l.position) continue;
      const tab = spots.get(l.corps) ?? [];
      tab.push(dirLatLon(l.position.lat, l.position.lon));
      spots.set(l.corps, tab);
      dirs.set(l.id, dirLatLon(l.position.lat, l.position.lon));
    }
    this.formes = new Formes(this.defs, this.rails, this.ev, spots, dirs);
    this.champ = new Champ(this.rails, this.ev, this.formes);
  }
}
