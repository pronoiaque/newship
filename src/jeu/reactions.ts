import type { Vec3 } from '../physics/vec3';
import type { Joueur } from '../physique/joueur';
import type { Vaisseau } from '../physique/vaisseau';
import type { Habitant } from '../pnj/habitants';
import type { VueHabitants } from '../rendu/habitants';

/** Dit au village ce qu'il voit et entend du joueur, puis laisse parler ceux du dernier soir (EVO-18d). */
export function suivreReactions(
  vue: VueHabitants,
  t: number,
  /** Le joueur, s'il est à pied et hors de la Nasse. */
  aPied: Joueur | null,
  v: Vaisseau,
  bruit: { lampe: boolean; cornet: boolean; silence: boolean },
  dire: (h: Habitant, texte: string) => void,
): void {
  const nasse = { corps: v.etat.corps, p: v.etat.p, pose: v.vol === 'POSE' };
  const e = aPied?.etat;
  vue.ecarts.vivre(t, {
    nasse,
    joueur: aPied && e ? { corps: e.corps, p: e.p, oeil: aPied.oeil(), regard: aPied.regard(), v: e.v } : null, // prettier-ignore
    lampe: bruit.lampe,
    cornet: bruit.cornet,
  });
  if (!e || e.corps !== 'osier' || !bruit.silence) return;
  const ou = (id: string): Vec3 | null => vue.avatars.find((a) => a.h.id === id)?.p ?? null;
  const r = vue.journees.soir?.replique(t, e.p, ou);
  const h = r && vue.avatars.find((a) => a.h.id === r.habitant)?.h;
  if (h) dire(h, r.texte);
}
