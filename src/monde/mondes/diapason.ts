/** Ce qui est posé sur Diapason et dans sa cavité (EVO-08). */
import { DIAPASON } from '../../config/valeurs';
import { type Vec3, add, cross, normalize, scale } from '../../physics/vec3';
import { alea, hachage } from '../forme/bruit';
import { dirLatLon } from '../forme/repereCorps';
import type { Croute } from './croute';
import { type Ouvrage, type Segment, Structures } from './structures';

/** Pieds des Racines sur la face interne (latitude, longitude). La première part sous la Faille. */
export const PIEDS_RACINES: readonly (readonly [number, number])[] = [
  [6, -98],
  [-38, -20],
  [48, 40],
  [-12, 120],
  [62, -170],
  [-58, 160],
];

/** Filaments de lumière tendus de la face interne au Cœur : une courbe lente, qu'on suit à pied. */
export function racinesDeLumiere(c: Croute): Structures {
  const N = 26;
  const ouvrages: Ouvrage[] = PIEDS_RACINES.map(([lat, lon], i) => {
    const r = alea(hachage(`racine-${i}`));
    const d = dirLatLon(lat, lon);
    const u = normalize(
      cross(Math.abs(d.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, d),
    );
    const v = cross(d, u);
    const pied = c.R + c.interne(d) + 1;
    const phase = r() * 6.283;
    const ecart = 14 + 12 * r();
    const pt = (k: number): Vec3 => {
      const rayon = pied + (DIAPASON.coeur_m - 1 - pied) * k;
      // Droite aux deux bouts : on y monte de plain-pied.
      const a = ecart * Math.sin(Math.PI * k) ** 2;
      const t = phase + 4.2 * k;
      return add(scale(d, rayon), add(scale(u, a * Math.cos(t)), scale(v, a * Math.sin(t))));
    };
    const segments: Segment[] = [];
    for (let k = 0; k < N; k++)
      segments.push({
        a: pt(k / N),
        b: pt((k + 1) / N),
        ra: DIAPASON.racine_m,
        rb: DIAPASON.racine_m,
        matiere: 'lueur',
      });
    // Épatement au pied : une racine s'étale dans le cristal.
    for (let j = 0; j < 5; j++) {
      const a = phase + (j / 5) * 6.283;
      const au = add(scale(u, Math.cos(a) * 7), scale(v, Math.sin(a) * 7));
      segments.push({
        a: pt(0.02),
        b: add(scale(d, pied + 1), au),
        ra: 0.8,
        rb: 0.35,
        matiere: 'lueur',
      });
    }
    const centre = pt(0.5);
    const rayon = Math.max(
      ...segments.flatMap((s) =>
        [s.a, s.b].map((q) => Math.hypot(q.x - centre.x, q.y - centre.y, q.z - centre.z) + 1.2),
      ),
    );
    return { nom: `racine-${i}`, centre, rayon, segments };
  });
  return new Structures(ouvrages, c.R);
}

/** di10 : au pied de la première Racine, juste hors de sa pesanteur, là où ses filets s'étalent. */
export function ancresCavite(c: Croute): Map<string, Vec3> {
  const [lat, lon] = PIEDS_RACINES[0]!;
  const n = dirLatLon(lat, lon);
  const est = normalize(cross(n, { x: 0, y: 1, z: 0 }));
  const nord = cross(est, n);
  let mieux = { p: n, loin: 0 };
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    const u = add(scale(est, 12.5 * Math.cos(a)), scale(nord, 12.5 * Math.sin(a)));
    const p = c.poserDedans(normalize(add(scale(n, c.R), u)), 0);
    const loin = c.racines!.aPortee(scale(p, 1 - 1 / c.R), 20);
    if (loin > mieux.loin) mieux = { p, loin };
  }
  return new Map([['di10', mieux.p]]);
}
