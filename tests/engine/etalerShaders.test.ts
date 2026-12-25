import { describe, expect, it } from 'vitest';
import { FileShaders } from '../../src/engine/etalerShaders';

const souffler = (): Promise<void> => new Promise((r) => setTimeout(r));

/** Un moteur réduit à son cache d'effets : l'initialisation n'est demandée qu'à la création. */
function moteur() {
  const connus = new Map<string, object>();
  const prets: string[] = [];
  const creer = (nom: string) => (init: (() => Promise<void>) | null | undefined) => {
    if (!connus.has(nom)) {
      connus.set(nom, { nom });
      void (init?.() ?? Promise.resolve()).then(() => prets.push(nom));
    }
    return connus.get(nom)!;
  };
  return { creer, prets };
}

describe('shaders étalés', () => {
  it('au chargement, rien n’attend', async () => {
    const f = new FileShaders();
    const m = moteur();
    f.demander(true, undefined, m.creer('a'));
    await souffler();
    expect(m.prets).toEqual(['a']);
    expect(f.enAttente).toBe(0);
  });

  it('objets nouveaux : un shader par image, dans l’ordre des demandes', async () => {
    const f = new FileShaders();
    const m = moteur();
    f.actif = true;
    for (const n of ['a', 'b', 'a', 'c']) f.demander(true, undefined, m.creer(n));
    await souffler();
    expect(m.prets).toEqual([]);
    expect(f.enAttente).toBe(3);
    for (let k = 1; k <= 3; k++) {
      f.avancer();
      await souffler();
      expect(m.prets.length).toBe(k);
    }
    expect(m.prets).toEqual(['a', 'b', 'c']);
    f.avancer();
  });

  it('un objet déjà visible n’attend pas, même un shader déjà en file', async () => {
    const f = new FileShaders();
    const m = moteur();
    f.actif = true;
    f.demander(true, undefined, m.creer('a'));
    f.demander(true, undefined, m.creer('b'));
    f.demander(false, undefined, m.creer('c'));
    f.demander(false, undefined, m.creer('b'));
    await souffler();
    expect([...m.prets].sort()).toEqual(['b', 'c']);
    expect(f.enAttente).toBe(1);
  });
});
