import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { GROUPES, maillerBati } from '../../src/modeles/batir';
import { fabriquerBati, tamponsBati } from '../../src/modeles/batirAtelier';
import { Monde } from '../../src/monde/monde';

const univers = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;

describe('maisons maillées dans un Worker', () => {
  const monde = new Monde(univers);

  it('la maison du Worker est celle que l’on maillait ici, au triangle près', () => {
    const f = fabriquerBati(monde, { id: 7, corps: 'osier', bati: 'maison-temoin' });
    const ici = maillerBati(monde.formes.get('osier')!.batis!.bati('maison-temoin')!);
    expect(f.id).toBe(7);
    for (const g of GROUPES) {
      expect([...f.groupes[g].indices]).toEqual(ici[g].indices);
      expect(f.groupes[g].positions).toEqual(Float32Array.from(ici[g].positions));
      expect(f.groupes[g].couleurs.length).toBe((f.groupes[g].positions.length / 3) * 4);
    }
    // Chaque tampon ne part qu'une fois : le navigateur refuse un double transfert.
    expect(new Set(tamponsBati(f)).size).toBe(GROUPES.length * 5);
  });

  it('un bâtiment inconnu est une erreur, pas une maison vide', () => {
    expect(() => fabriquerBati(monde, { id: 1, corps: 'osier', bati: 'nulle-part' })).toThrow();
  });
});
