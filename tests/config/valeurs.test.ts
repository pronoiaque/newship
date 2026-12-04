import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as valeurs from '../../src/config/valeurs';

/** Lignes « | `CLE.chemin` | valeur | … » de docs/VALEURS.md. */
const md = readFileSync(new URL('../../docs/VALEURS.md', import.meta.url), 'utf8');
const lignes = [...md.matchAll(/^\| `([A-Z_]+(?:\.[a-z_]+)*)` \| ([-0-9.]+) \|/gm)].map((m) => ({
  cle: m[1]!,
  valeur: Number(m[2]),
}));

const lire = (cle: string): unknown =>
  cle
    .split('.')
    .reduce<unknown>(
      (o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined),
      valeurs,
    );

describe('VALEURS.md ⇄ src/config/valeurs.ts', () => {
  it('le document déclare des valeurs', () => {
    expect(lignes.length).toBeGreaterThan(30);
  });

  it.each(lignes)('$cle = $valeur', ({ cle, valeur }) => {
    expect(lire(cle)).toBeCloseTo(valeur, 9);
  });
});
