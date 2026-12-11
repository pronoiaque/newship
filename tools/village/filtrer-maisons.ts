/**
 * Deuxième passe du plan de Claie (après generer-plan.py) : pose réellement chaque maison avec
 * `Village` et retire celles dont un pied s'enterre ou flotte au-delà des tolérances de VILLAGE
 * (le terrain ne dépend pas des maisons : elles n'aplanissent rien).
 *   npx tsx tools/village/filtrer-maisons.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { VILLAGE } from '../../src/config/valeurs';
import { Monde } from '../../src/monde/monde';
import type { Ecorce } from '../../src/monde/forme/formes';
import { dirLatLon } from '../../src/monde/forme/formes';
import { schemaPlan } from '../../src/monde/village/plan';
import { pieds } from '../../src/monde/village/prefabs';
import { Village, versCorps } from '../../src/monde/village/village';
import { length, normalize } from '../../src/physics/vec3';

const CHEMIN = join(
  fileURLToPath(import.meta.url),
  '..',
  '..',
  '..',
  'content',
  'village-claie.json',
);
const brut = JSON.parse(readFileSync(CHEMIN, 'utf8')) as {
  emplacements: { id: string; type: string }[];
};
const plan = schemaPlan.parse(brut);
const monde = new Monde(universe as unknown as Universe);
const e = monde.formes.get('osier') as Ecorce;
const v = new Village(
  dirLatLon(plan.centre.lat, plan.centre.lon),
  e.rayon,
  (d) => e.hauteurAvantModelage(d, 0),
  plan,
);
const retirees: string[] = [];
for (const p of v.poses) {
  if (p.type !== 'maison') continue;
  let pire = 0;
  for (const f of pieds(p.def)) {
    const q = versCorps(p, f);
    const r = length(q);
    const l = v.repere.local(normalize(q));
    const h = r - v.rayon - v.sol(l.x, l.z);
    pire = Math.max(pire, h > VILLAGE.flottementMax_m ? 99 : -h);
  }
  if (pire > VILLAGE.enfouissementMax_m * 0.9) retirees.push(`${p.id} (${pire.toFixed(2)} m)`);
}
const ids = new Set(retirees.map((s) => s.split(' ')[0]));
brut.emplacements = brut.emplacements.filter((x) => !ids.has(x.id));
// L'Atelier de Jonc (os6) : la maison restante la plus proche des Ateliers.
type M = { id: string; type: string; x?: number; z?: number; quartier?: string };
const maisons = (brut.emplacements as M[]).filter((x) => x.type === 'maison');
const atelier = maisons.reduce((a, b) =>
  Math.hypot(a.x! + 30, a.z! - 38) <= Math.hypot(b.x! + 30, b.z! - 38) ? a : b,
);
atelier.id = 'atelier_jonc';
atelier.quartier = 'ateliers';
writeFileSync(CHEMIN, `${JSON.stringify(brut, null, 1)}\n`);
console.log(`maisons retirées : ${retirees.length ? retirees.join(', ') : 'aucune'}`);
