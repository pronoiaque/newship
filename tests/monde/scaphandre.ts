/** Le vrai scaphandre, conduit par ses seules commandes : partagé par les tests des petits corps. */
import { type Vec3, cross, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { type CommandesJoueur, type Joueur, commandesJoueurNeutres } from '../../src/physique/joueur'; // prettier-ignore

export const DT = 1 / 60;

/** Commandes qui tournent la tête vers `but` (lacet et site), sans avancer. */
export function viser(j: Joueur, but: Vec3): CommandesJoueur {
  const c = commandesJoueurNeutres();
  const d = sub(but, j.oeil());
  const plat = sub(d, scale(j.haut, dot(d, j.haut)));
  if (length(plat) < 1e-3) return c;
  const u = normalize(plat);
  c.lacet = Math.atan2(dot(j.haut, cross(j.cap, u)), dot(j.cap, u));
  c.site = Math.atan2(dot(d, j.haut), length(plat)) - j.site;
  return c;
}

export interface Trajet {
  t: number;
  arrive: boolean;
  reste: number;
}

/** Marche de point en point ; `reste` : distance au point manqué. */
export function marcher(
  j: Joueur,
  t0: number,
  points: readonly Vec3[],
  o: {
    rayon?: number;
    delai?: number;
    courir?: boolean;
    suivi?: (j: Joueur, t: number) => void;
  } = {},
): Trajet {
  let t = t0;
  for (const [i, q] of points.entries()) {
    const fin = t + (o.delai ?? 60);
    const pres = (): number => length(sub(q, j.etat.p));
    while (pres() > (o.rayon ?? 1.5)) {
      if (t > fin || j.mort) return { t, arrive: false, reste: i + pres() / 1000 };
      const c = viser(j, q);
      c.deplacement.y = 1;
      c.courir = o.courir ?? false;
      j.pas(DT, t, c);
      t += DT;
      o.suivi?.(j, t);
    }
  }
  return { t, arrive: true, reste: 0 };
}

export function attendre(j: Joueur, t0: number, duree: number): number {
  const n = Math.round(duree / DT);
  for (let i = 0; i < n; i++) j.pas(DT, t0 + i * DT, commandesJoueurNeutres());
  return t0 + n * DT;
}
