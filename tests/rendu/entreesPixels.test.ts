import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * WebGPU n'accepte que 16 entrées par pixel, `front_facing` compris. Le matériau standard de Babylon,
 * avec ombres, brume et couleurs, en prend déjà 13. À la 17e, l'image entière devient noire, sans que
 * WebGL2 ne montre rien : Lisière et Cendre l'ont été.
 */
describe('Entrées des pixels', () => {
  const dossier = 'src/rendu/materiaux/';
  // Seuls les greffons s'ajoutent au matériau standard ; un shader autonome a ses 16 entrées à lui.
  const greffons = readdirSync(dossier).filter((f) =>
    readFileSync(dossier + f, 'utf8').includes('extends MaterialPluginBase'),
  );
  it.each(greffons)('%s ajoute deux valeurs au plus au matériau standard', (f) => {
    const code = readFileSync(dossier + f, 'utf8');
    const noms = [...code.matchAll(/varying (?:(?:vec[234]|float) )?(v\w+)/g)].map((m) => m[1]);
    expect(new Set(noms).size, [...new Set(noms)].join(', ')).toBeLessThanOrEqual(2);
  });
});
