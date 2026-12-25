import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, it } from 'vitest';
import { garderLimiteLumieres, limiterLumieres } from '../../src/engine/limiteLumieres';

it('le chargeur glTF ne relève plus la limite de lumières ; le jeu, oui', () => {
  garderLimiteLumieres();
  const scene = new Scene(new NullEngine());
  for (let i = 0; i < 9; i++) new PointLight(`l${i}`, Vector3.Zero(), scene);
  for (const m of [new StandardMaterial('s', scene), new PBRMaterial('p', scene)]) {
    // Ce que fait `glTFLoader` à la fin de chaque chargement.
    m.maxSimultaneousLights = Math.max(m.maxSimultaneousLights, scene.lights.length);
    expect(m.maxSimultaneousLights).toBe(4);
    limiterLumieres(m, 7);
    expect(m.maxSimultaneousLights).toBe(7);
    expect(m.clone('copie')!.maxSimultaneousLights).toBe(7);
    m.maxSimultaneousLights = 6;
    expect(m.maxSimultaneousLights).toBe(6);
  }
});
