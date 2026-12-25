import { describe, expect, it } from 'vitest';
import { FRIMAS } from '../../src/config/valeurs';
import { Aurores } from '../../src/monde/mondes/aurores';
import { type Vec3, dot, normalize } from '../../src/physics/vec3';
import { poulsShader } from '../../src/rendu/materiaux/frimas';

const a = new Aurores(normalize({ x: 0.26, y: 0.95, z: 0.18 }), 1080);

/** Traduit le texte du shader en JavaScript et le compile. */
function compiler(texte: string): (p: Vec3, t: number) => [number, number] {
  const corps = texte
    .slice(texte.indexOf('{') + 1, texte.lastIndexOf('}'))
    .replace(/float |var /g, 'let ')
    .replace(/vec3f?\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g, '[$1]')
    .replace(/vec2f?\((s, .*)\);/, '[$1];');
  const smoothstep = (x: number, y: number, v: number): number => {
    const k = Math.min(1, Math.max(0, (v - x) / (y - x)));
    return k * k * (3 - 2 * k);
  };
  const pt = (p: Vec3, q: number[]): number => dot(p, { x: q[0]!, y: q[1]!, z: q[2]! });
  const f = new Function('p', 't', 'dot', 'atan', 'atan2', 'floor', 'smoothstep', corps) as (
    ...x: unknown[]
  ) => [number, number];
  return (p, t) => f(p, t, pt, Math.atan2, Math.atan2, Math.floor, smoothstep);
}

describe('Frimas : une seule formule pour l’aurore, le mur dessiné et le contact', () => {
  it.each([
    ['GLSL', false],
    ['WGSL', true],
  ])('le texte %s donne le même mur que le contact', (_, wgsl) => {
    const f = compiler(poulsShader(wgsl, a));
    for (let i = 0; i < 200; i++) {
      const d = normalize({ x: Math.sin(i * 1.7), y: Math.cos(i * 0.9), z: Math.sin(i * 0.31) });
      const t = i * 6.6;
      const [s, k] = f(d, t);
      expect(k).toBeCloseTo(a.pouls(d, t), 3);
      expect(Math.abs(s - a.depuis(d, t)) % 240).toBeLessThan(0.01);
    }
  });

  it('le rideau dessiné est au-dessus du mur qui vient d’atteindre sa hauteur', () => {
    for (let t = 0; t < 1320; t += 77) {
      const l = a.rideau(t);
      const d = { x: a.u.x * Math.cos(l) + a.v.x * Math.sin(l), y: a.u.y * Math.cos(l) + a.v.y * Math.sin(l), z: a.u.z * Math.cos(l) + a.v.z * Math.sin(l) }; // prettier-ignore
      expect(a.depuis(d, t)).toBeCloseTo(FRIMAS.monte_s, 6);
      expect(a.pouls(d, t)).toBeCloseTo(1, 9);
    }
  });
});
