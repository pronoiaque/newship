import type { Monde } from '../../monde/monde';
import { Evenements } from '../../monde/evenements';
import { qConj, qRot } from '../../physics/quat';
import { type Vec3, dot, normalize, scale, sub } from '../../physics/vec3';
import { dirLatLon } from '../../monde/forme/repereCorps';
import type { Quand } from './types';

/** Un fait du ciel : même heure à chaque boucle, quoi que fasse le joueur. */
export interface FaitDuCiel {
  t: number;
  quand: Quand;
  /** Direction où regarder, dans le repère d'Osier. */
  dir: (t: number) => Vec3;
}

/** Au-dessous de cette hauteur, la combe cache l'astre (sinus). */
const HORIZON = 0.12;

/** Ce que l'on voit et entend depuis Claie : pans d'Ourlet, coucher et lever, chant du puits. */
export function faitsDuCiel(monde: Monde): FaitDuCiel[] {
  const { rails } = monde;
  const zenith = monde.formes.village!.repere.dir(0, 0);
  const vers =
    (astre: string) =>
    (t: number): Vec3 =>
      qRot(
        qConj(rails.rotation('osier', t)),
        normalize(sub(rails.position(astre, t), rails.position('osier', t))),
      );
  const out: FaitDuCiel[] = [];
  const evenements = new Evenements(rails);
  for (const e of evenements.rendezVous())
    if (e.corps === 'ourlet' && dot(vers('ourlet')(e.t), zenith) > HORIZON)
      out.push({ t: e.t, quand: 'eclat', dir: vers('ourlet') });

  const soleil = vers('veilleuse');
  const fin = Number(rails.def('veilleuse').mecanique.supernova_s ?? 1320);
  // Le puits répète le Chant de Diapason ; on tend l'oreille de son côté.
  const os3 = monde.univers.lieux.find((l) => l.id === 'os3')?.position;
  const puits = os3 ? dirLatLon(os3.lat, os3.lon) : null;
  const versPuits = puits && normalize(sub(puits, scale(zenith, dot(puits, zenith))));
  let haut = dot(soleil(0), zenith) > 0;
  let chante = evenements.chant(0);
  for (let t = 1; t < fin; t++) {
    const h = dot(soleil(t), zenith) > 0;
    if (h !== haut) out.push({ t, quand: 'lumiere', dir: soleil });
    haut = h;
    const c = evenements.chant(t);
    if (c && !chante && versPuits) out.push({ t, quand: 'puits', dir: () => versPuits });
    chante = c;
  }
  return out.sort((a, b) => a.t - b.t);
}
