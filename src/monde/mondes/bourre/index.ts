import { batirDevidoir } from './devidoir';
import { batirFuseau } from './fuseau';
import type { Outil } from './outil';
import { batirRouet } from './rouet';

/** L'outil géant qu'est ce corps de la Bourre. */
export function batirOutil(id: 'fuseau' | 'devidoir' | 'rouet', periode_s: number | null): Outil {
  if (id === 'fuseau') return batirFuseau(periode_s ?? 30);
  return id === 'rouet' ? batirRouet(periode_s ?? 60) : batirDevidoir();
}
