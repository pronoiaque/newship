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

/** Lieux de la cavité : ils n'ont pas de latitude dans le contenu, la croûte les cache. */
export function ancresCavite(c: Croute): Map<string, Vec3> {
  const [lat, lon] = PIEDS_RACINES[0]!;
  return new Map([
    // Le Cœur, entre deux Racines.
    ['di3', scale(dirLatLon(24, -60), DIAPASON.coeur_m)],
    // À quelques pas de l'endroit où la Faille vous dépose.
    ['di9', c.poserDedans(dirLatLon(2, -106.6), 0)],
    ['di10', c.poserDedans(dirLatLon(lat - 1.7, lon - 0.6), 0)],
    ['di11', c.poserDedans(dirLatLon(-24, -78), 0)],
  ]);
}
