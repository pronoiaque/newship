/**
 * Cherche une place à chaque monument et l'écrit dans `content/monuments-places.json`. À relancer si
 * le relief, les lieux, les sentiers ou la taille d'un monument changent :
 *   npx tsx tools/monuments/placer.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { MONUMENTS } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { pointsDesSentiers } from '../../src/monde/chemins/degagement';
import { dirLatLon } from '../../src/monde/forme/formes';
import { Monde } from '../../src/monde/monde';
import {
  DONNEES_MONUMENTS,
  NOMS_MONUMENTS,
  type PlaceMonument,
  SITES_MONUMENTS,
  type Terrain,
} from '../../src/monde/monuments';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  sub,
  v3,
} from '../../src/physics/vec3';

const TOUR = 2 * Math.PI;
const FONDUS = [20, 28, 36];
const u = JSON.parse(readFileSync('content/universe.json', 'utf8')) as Universe;
const monde = new Monde(u, { monuments: false });

const repere = (d: Vec3): [Vec3, Vec3] => {
  const a = normalize(cross(d, Math.abs(d.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)));
  return [a, cross(a, d)];
};
const places: Record<string, PlaceMonument> = {};

for (const nom of NOMS_MONUMENTS) {
  const lieu = u.lieux.find((l) => l.id === SITES_MONUMENTS[nom])!;
  // Cendre : la terrasse se taille dans le sol qui reste après toutes les aubes.
  const astre = monde.formes.get(lieu.corps)!;
  const sol = (astre.epluche ? astre.sec : astre) as Terrain;
  const R = sol.rayon;
  const { rayon_m } = DONNEES_MONUMENTS[nom];
  const c = dirLatLon(lieu.position!.lat, lieu.position!.lon);
  const [e1, e2] = repere(c);
  const h = (d: Vec3): number => sol.hauteurSansCreusements(d, 0);
  const aller = (d: Vec3, [f1, f2]: [Vec3, Vec3], m: number, az: number): Vec3 =>
    add(
      scale(d, Math.cos(m / R)),
      scale(add(scale(f1, Math.cos(az)), scale(f2, Math.sin(az))), Math.sin(m / R)),
    );
  const autres = u.lieux
    .filter((l) => l.corps === lieu.corps && l.position && l.id !== lieu.id)
    .map((l) => dirLatLon(l.position!.lat, l.position!.lon));
  const sentiers = pointsDesSentiers(lieu.corps);
  const essais: { note: number; dir: Vec3; h: number }[] = [];
  for (let loin = rayon_m + MONUMENTS.recul_m; loin <= rayon_m + MONUMENTS.loin_m; loin += 5)
    for (let i = 0; i < 36; i++) {
      const dir = aller(c, [e1, e2], loin, (i / 36) * TOUR);
      const loinDe = (q: Vec3): number => Math.acos(Math.min(1, dot(q, dir) / length(q))) * R;
      if (autres.some((a) => loinDe(a) < rayon_m + MONUMENTS.voisin_m)) continue;
      if (sentiers.some((q) => loinDe(q) < rayon_m + FONDUS[0]! + 5)) continue;
      const f = repere(dir);
      const cotes = [h(dir)];
      let ok = true;
      // Ni grotte, ni ouvrage, ni rivière sous le monument ou au bord.
      for (const m of [rayon_m * 0.5, rayon_m, rayon_m + 8, rayon_m + 18])
        for (let j = 0; j < 8 && ok; j++) {
          const d = aller(dir, f, m, (j / 8) * TOUR + m);
          const y = h(d);
          cotes.push(y);
          ok =
            !sol.exclureVegetation?.(scale(d, R + y)) &&
            Math.abs(sol.hauteur(d, 0) - y) < 0.1 &&
            sol.sdf(scale(d, R + y + 5), 0) > 2;
        }
      if (ok)
        essais.push({
          note: Math.max(...cotes) - Math.min(...cotes),
          dir,
          h: cotes.reduce((a, b) => a + b, 0) / cotes.length,
        });
    }
  let mieux: { raide: number; note: number; dir: Vec3; h: number; fondu: number } | null = null;
  for (const e of essais.sort((a, b) => a.note - b.note).slice(0, 40)) {
    const f = repere(e.dir);
    for (const fondu of FONDUS) {
      if (sentiers.some((q) => Math.acos(Math.min(1, dot(q, e.dir) / length(q))) * R < rayon_m + fondu + 5)) continue; // prettier-ignore
      let raide = 0;
      for (let j = 0; j < 48; j++) {
        let avant = NaN;
        for (let m = rayon_m + 1; m <= rayon_m + fondu + 3; m += 1) {
          const d = aller(e.dir, f, m, (j / 48) * TOUR);
          const w = Math.max(0, Math.min(1, (rayon_m + 2 + fondu - m) / fondu));
          const plan = (R + e.h) / Math.cos(m / R) - R;
          const y = h(d) + (plan - h(d)) * w * w * (3 - 2 * w);
          if (!Number.isNaN(avant)) raide = Math.max(raide, Math.abs(y - avant));
          avant = y;
        }
      }
      if (!mieux || raide < mieux.raide) mieux = { ...e, raide, fondu };
    }
  }
  if (!mieux) throw new Error(`Aucune place pour ${nom} près de ${lieu.id}`);
  const { dir } = mieux;
  const vers = sub(c, dir);
  const face = normalize(sub(vers, scale(dir, dot(vers, dir))));
  const n = (a: Vec3): number[] => [a.x, a.y, a.z].map((x) => +x.toFixed(7));
  places[nom] = {
    corps: lieu.corps,
    lieu: lieu.id,
    dir: n(dir),
    r: +(R + mieux.h).toFixed(3),
    face: n(face),
    fondu_m: mieux.fondu,
    raide: +mieux.raide.toFixed(2),
  };
  console.log(
    `${nom} : ${(Math.acos(dot(c, dir)) * R).toFixed(0)} m de ${lieu.id}, pente ${mieux.raide.toFixed(2)}, raccord ${mieux.fondu} m`,
  );
}
writeFileSync('content/monuments-places.json', JSON.stringify(places, null, 1) + '\n');
