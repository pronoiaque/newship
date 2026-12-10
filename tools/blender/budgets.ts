/**
 * Écrit tools/blender/budgets.json depuis src/config/valeurs.ts (ASSETS), pour que les scripts
 * Blender de pcob appliquent exactement les budgets vérifiés en CI. Un test garde la synchronisation.
 *
 * Usage : npx tsx tools/blender/budgets.ts
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS } from '../../src/config/valeurs';

export function budgetsBlender(): string {
  return `${JSON.stringify(
    {
      _source: 'généré depuis src/config/valeurs.ts (ASSETS) par tools/blender/budgets.ts',
      triangles: ASSETS.triangles,
      texturePx: ASSETS.texturePx,
      materiauxMax: ASSETS.materiauxMax,
      echelle: { vannier_m: 1.2, porteHauteur_m: 1.5, porteLargeur_m: 0.8 },
    },
    null,
    2,
  )}\n`;
}

if (process.argv[1]?.endsWith('budgets.ts')) {
  const f = join(dirname(fileURLToPath(import.meta.url)), 'budgets.json');
  writeFileSync(f, budgetsBlender());
  console.log(`${f} écrit.`);
}
