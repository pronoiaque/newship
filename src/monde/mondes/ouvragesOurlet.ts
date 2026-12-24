/** Ourlet (EVO-11) : le sol, les puits, la Galerie des métiers et ce qui s'y dresse. */
import { OURLET } from '../../config/valeurs';
import type { Vec3 } from '../../physics/vec3';
import type { Ecorce } from '../forme/formes';
import type { Rails } from '../rails';
import { AnneauOurlet } from './anneauOurlet';
import { SolOurlet } from './ourlet';

export class OuvragesOurlet {
  constructor(readonly sol: SolOurlet) {}
}

/** Donne à l'écorce nue d'Ourlet son étoffe, ses puits et ses lieux. */
export function batirOurlet(e: Ecorce, lieux: ReadonlyMap<string, Vec3>, rails: Rails): void {
  const R = e.rayon;
  const sol = new SolOurlet(new AnneauOurlet(rails, R), R);
  e.etoffe = sol;
  e.ouvragesOurlet = new OuvragesOurlet(sol);
  e.modeleur = (d, h) => sol.modeler(d, h);
  e.facteur = OURLET.plis.facteur;
  for (const [id, d] of lieux) if (id.startsWith('ou')) sol.proteger(d, 12);
  (e as { rayonEnglobant: number }).rayonEnglobant += OURLET.onde.hauteur_m;
  // Le même sol sans l'onde : c'est lui qu'on maille, et où l'on pose ce qui ne bouge pas.
  e.sec = Object.create(e) as Ecorce;
  e.houle = (d, t) => sol.onde(d, t);
  Object.defineProperty(e.sec, 'houle', { value: undefined });
}
