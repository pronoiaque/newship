import { batirDevidoir } from './devidoir';
import { batirFuseau } from './fuseau';
import type { Vec3 } from '../../../physics/vec3';
import type { Outil } from './outil';
import { batirQuenouille } from './quenouille';
import { batirRouet } from './rouet';

/** L'outil géant qu'est ce corps de la Bourre. */
export function batirOutil(
  id: 'fuseau' | 'devidoir' | 'rouet' | 'quenouille',
  periode_s: number | null,
  lieux: ReadonlyMap<string, Vec3>,
): Outil {
  if (id === 'quenouille') return batirQuenouille(lieux);
  if (id === 'fuseau') return batirFuseau(periode_s ?? 30);
  return id === 'rouet' ? batirRouet(periode_s ?? 60) : batirDevidoir();
}
