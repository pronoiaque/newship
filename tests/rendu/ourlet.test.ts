import { describe, expect, it } from 'vitest';
import { OURLET } from '../../src/config/valeurs';
import { traduire } from '../../src/rendu/materiaux/ourlet';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { coucher, pan, rubans } from '../../src/rendu/ourlet';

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

describe('Ourlet : le pan qui tombe', () => {
  const monde = new Monde(universe as unknown as Universe);
  const f = monde.formes.get('ourlet')!;
  const o = f.ouvragesOurlet!;
  const p = o.puits[1]!;
  const n = 7 * 41 * 3;
  const lit = coucher(p, (d) => f.hauteur!(d, 0));
  const etat = (t: number): Float32Array => {
    const out = new Float32Array(3 * n);
    rubans(o, p, t, lit, out);
    return out;
  };
  const rayon = (q: Float32Array, i: number): number => Math.hypot(q[3 * i]!, q[3 * i + 1]!, q[3 * i + 2]!); // prettier-ignore

  it('part de l’anneau, à la place exacte du pan', () => {
    const q = etat(p.lacher.tLacher);
    for (let i = 0; i < n; i++) {
      expect(rayon(q, i)).toBeGreaterThan(A.dedans_m);
      expect(rayon(q, i)).toBeLessThan(A.dehors_m);
    }
  });

  it('se couche sur le sol autour du puits, et n’y bouge plus', () => {
    const [q, r] = [etat(p.lacher.tImpact + 60), etat(p.lacher.tImpact + 200)];
    const d = p.lacher.dir;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [q[3 * i]!, q[3 * i + 1]!, q[3 * i + 2]!];
      const l = rayon(q, i);
      const sol = f.rayon + f.hauteur!({ x: x / l, y: y / l, z: z / l }, 800);
      expect(Math.abs(l - sol)).toBeLessThan(1);
      const loin = Math.acos((x * d.x + y * d.y + z * d.z) / l) * f.rayon;
      expect(loin).toBeGreaterThan(OURLET.puits.rayon_m);
      expect(loin).toBeLessThan(140);
      expect(Math.abs(r[3 * i]! - x)).toBeLessThan(0.01);
    }
  });

  it('ne saute jamais, et coûte moins de deux millisecondes par image', () => {
    let avant = etat(p.lacher.tLacher - 0.05);
    let pas = 0;
    const cout: number[] = [];
    for (let t = p.lacher.tLacher; t < p.lacher.tImpact + 12; t += 1 / 30) {
      const t0 = performance.now();
      const q = etat(t);
      cout.push(performance.now() - t0);
      for (let i = 0; i < n; i += 5) pas = Math.max(pas, Math.hypot(q[3 * i]! - avant[3 * i]!, q[3 * i + 1]! - avant[3 * i + 1]!, q[3 * i + 2]! - avant[3 * i + 2]!)); // prettier-ignore
      avant = q;
    }
    expect(pas).toBeLessThan(6);
    cout.sort((a, b) => a - b);
    expect(cout[cout.length >> 1]).toBeLessThan(2);
  });
});
