import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { brutVide, maillerElement } from '../../src/monde/mondes/bourre/maillage';
import { Paroi } from '../../src/monde/mondes/bourre/tournage';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  sub,
  v3,
} from '../../src/physics/vec3';

const u = JSON.parse(readFileSync('content/universe.json', 'utf8')) as Universe;
const monde = new Monde(u);

describe('Pièces tournées : on touche ce qu’on voit', () => {
  it.each(['fuseau', 'devidoir', 'rouet'])(
    '%s : chaque triangle est sur la matière, tourné vers le vide',
    (id) => {
      const o = monde.formes.get(id)!.outil!;
      let triangles = 0;
      for (const g of o.groupes)
        for (const e of g.elements) {
          const b = brutVide();
          maillerElement(b, e);
          triangles += b.indices.length / 3;
          const P = (i: number): Vec3 => v3(b.positions[i * 3]!, b.positions[i * 3 + 1]!, b.positions[i * 3 + 2]!); // prettier-ignore
          const pas = Math.max(1, Math.floor(b.indices.length / 3 / 400));
          for (let t = 0; t < b.indices.length / 3; t += pas) {
            const [p, q, r] = [0, 1, 2].map((k) => P(b.indices[t * 3 + k]!)) as [Vec3, Vec3, Vec3];
            const c = scale(add(p, add(q, r)), 1 / 3);
            const n0 = cross(sub(r, p), sub(q, p));
            if (length(n0) < 1e-4) continue;
            expect(Math.abs(e.distance(c)), `${g.nom} ${e.matiere}`).toBeLessThan(e instanceof Paroi ? 0.13 : 0.3); // prettier-ignore
            // Le sens du triangle (horaire vu du dehors, comme Babylon) est celui de ses normales.
            const i0 = b.indices[t * 3]!;
            const n = v3(b.normales[i0 * 3]!, b.normales[i0 * 3 + 1]!, b.normales[i0 * 3 + 2]!);
            expect(dot(normalize(n0), n), `${g.nom} ${e.matiere}`).toBeGreaterThan(0);
            if (e instanceof Paroi) expect(e.distance(add(c, scale(n, 0.12)))).toBeGreaterThan(0);
          }
        }
      expect(triangles).toBeGreaterThan(5000);
      expect(triangles).toBeLessThan(300_000);
    },
  );
});
