import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { length, normalize, scale } from '../../src/physics/vec3';
import { CRANS, cransAtteints } from '../../src/rendu/diegese/contraintes';
import { GLSL, WGSL, noyer } from '../../src/rendu/soufflet';
import { VueCorps, budget } from '../../src/rendu/vueCorps';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('soufflet')!;
const o = f.respirant!;

describe('Soufflet : le dessin', () => {
  it('la nappe et l’iris sont dessinés là où le jeu les met', () => {
    const scene = new Scene(new NullEngine());
    const vue = new VueCorps(scene, f, ['#888888'], true);
    const cam = scale(normalize(o.valve.centre), f.rayon + 60);
    for (const t of [225, 340]) {
      for (let i = 0; i < 3; i++) {
        Object.assign(budget, { restantMs: 400 });
        vue.mettreAJour(cam, t, 200);
      }
      // Les huit coins d'une lame sont à la surface de son champ de contact (ou sous une voisine).
      for (let i = 0; i < 12; i++) {
        const lame = scene.getMeshByName(`iris-lame-${i}`) as Mesh;
        const q = lame.rotationQuaternion!;
        const m = Matrix.Compose(Vector3.One(), q, lame.position);
        const pos = lame.getVerticesData(VertexBuffer.PositionKind)!;
        for (let k = 0; k < pos.length; k += 3) {
          const p = Vector3.TransformCoordinates(new Vector3(pos[k], pos[k + 1], pos[k + 2]), m);
          expect(o.valve.sdf({ x: p.x, y: p.y, z: p.z }, t)).toBeLessThan(0.02);
        }
      }
      // Un pan de nappe sous la caméra, et sa boîte englobante à l'altitude de la nappe.
      const pans = scene.meshes.filter((m) => m.name.startsWith('balises-nappe-') && m.isEnabled());
      const n = o.respiration.nappe(normalize(cam), t);
      expect(pans.length > 0).toBe(true);
      for (const p of pans) {
        const b = p.getBoundingInfo().boundingBox.center.add((p.parent as Mesh).position);
        const d = { x: b.x, y: b.y, z: b.z };
        expect(length(d) - f.rayon).toBeCloseTo(o.respiration.nappe(normalize(d), t), 0);
      }
      expect(n).toBeLessThan(60);
    }
  });

  it('le shader refait mot pour mot le calcul de la nappe, dans les deux langages', () => {
    expect(GLSL.vertexSource).toContain('maree.x + (maree.y + maree.z * mu) * mu');
    expect(WGSL.vertexSource).toContain('uniforms.maree.x + (uniforms.maree.y + uniforms.maree.z * mu) * mu'); // prettier-ignore
    for (const s of [GLSL.fragmentSource, WGSL.fragmentSource])
      expect(s).not.toMatch(/\b(LET|FN|V3|U\.|IN\.)/);
  });

  it('sous la nappe, on voit à quinze mètres ; au-dessus, rien ne change', () => {
    const scene = { fogDensity: 0.002, fogColor: new Color3(1, 1, 1) } as unknown as Scene;
    noyer(scene, -1, 1);
    expect(scene.fogDensity).toBe(0.002);
    noyer(scene, 10, 1);
    expect(Math.exp(-((15 * scene.fogDensity) ** 2))).toBeCloseTo(0.05, 2);
  });

  it('la visière craque six fois avant de céder', () => {
    expect([0, 0.1, 0.5, 1].map(cransAtteints)).toEqual([0, 1, 3, CRANS.length]);
  });
});
