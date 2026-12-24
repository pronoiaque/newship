import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Universe } from '../../src/content/schema';
import universeJson from '../../content/universe.json';
import { Monde } from '../../src/monde/monde';
import { VueCorps, budget } from '../../src/rendu/vueCorps';

describe('Tuiles d’écorce', () => {
  it('ne libère jamais un ancêtre des tuiles affichées (pas de trou sous un joueur immobile)', () => {
    const scene = new Scene(new NullEngine());
    const monde = new Monde(universeJson as unknown as Universe);
    const forme = monde.formes.get('lisiere')!;
    const vue = new VueCorps(scene, forme, ['#888888'], true);
    const cam = { x: 0, y: forme.rayon * 1.3, z: 0 };
    const image = (): number => {
      Object.assign(budget, { restantMs: Infinity });
      vue.mettreAJour(cam, 0, 300);
      return vue.affichees;
    };
    const stable = image();
    expect(stable).toBeGreaterThan(6);
    // À partir de là, plus aucune construction : une tuile libérée à tort ne reviendrait pas.
    for (let i = 0; i < 780; i++) {
      Object.assign(budget, { restantMs: 0 });
      vue.mettreAJour(cam, 0, 300);
      if (vue.affichees !== stable) throw new Error(`image ${i} : ${vue.affichees} ≠ ${stable}`);
    }
  }, 120_000); // 20 s seul ; bien plus quand la machine travaille à côté.
});
