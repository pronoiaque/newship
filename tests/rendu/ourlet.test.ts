import { describe, expect, it } from 'vitest';
import { OURLET } from '../../src/config/valeurs';
import { traduire } from '../../src/rendu/materiaux/ourlet';
import { pan } from '../../src/rendu/ourlet';

const A = OURLET.anneau;

describe('Ourlet : le dessin de l’anneau', () => {
  it('un pan couvre exactement le secteur qui porte ombre', () => {
    const p = pan().positions as number[];
    let [dedans, dehors, angle, creux] = [Infinity, 0, 0, 0];
    for (let i = 0; i < p.length; i += 3) {
      const r = Math.hypot(p[i]!, p[i + 2]!);
      dedans = Math.min(dedans, r);
      dehors = Math.max(dehors, r);
      angle = Math.max(angle, Math.abs(Math.atan2(p[i + 2]!, p[i]!)));
      creux = Math.max(creux, Math.abs(p[i + 1]!));
    }
    expect(dedans).toBeCloseTo(A.dedans_m, -1);
    expect(dehors).toBeCloseTo(A.dehors_m, -1);
    expect((angle * 360) / Math.PI).toBeCloseTo(A.pan_deg, 0);
    expect(creux).toBeLessThan(5);
  });

  it('un seul texte pour les deux langues, sans reste', () => {
    const s = 'LET V3 a = V3(1.0, 0.0, 0.0) * U.x.y + IN.v; LET V4 b = LIRE(p.zy / 3.0);';
    expect(traduire(s, false)).toBe('vec3 a = vec3(1.0, 0.0, 0.0) * x.y + v; vec4 b = texture2D(trameO, p.zy / 3.0);'); // prettier-ignore
    expect(traduire(s, true)).toBe('var a = vec3f(1.0, 0.0, 0.0) * uniforms.x.y + fragmentInputs.v; var b = textureSample(trameO, trameOSampler, p.zy / 3.0);'); // prettier-ignore
  });
});
