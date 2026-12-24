import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { GRAINE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import {
  eclairementGraine,
  largeurPassageSeuil,
  projeterSurMetier,
  sanglesCocon,
  sdSangle,
} from '../../src/monde/mondes/graine';
import { add, normalize, scale, v3 } from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const { rails } = monde;
const f = monde.formes.get('graine')!;
const o = f.graine!;
const PAROI = GRAINE.paroi_m;

/** Plus large jour (m) entre les sangles, à mi-épaisseur : au Seuil, et partout ailleurs. */
function jours(t: number): { seuil: number; ailleurs: number } {
  const s = sanglesCocon(rails, t);
  const r = PAROI + GRAINE.epaisseurFermee_m / 2;
  let [seuil, ailleurs] = [0, 0];
  for (let a = 0; a < Math.PI; a += 0.0005) {
    let d = Infinity;
    for (const x of s) d = Math.min(d, sdSangle(r * Math.sin(a), r * Math.cos(a), x));
    if (a < 0.08) seuil = Math.max(seuil, 2 * d);
    else ailleurs = Math.max(ailleurs, 2 * d);
  }
  return { seuil, ailleurs };
}

describe('Graine : le cocon', () => {
  it('l’éclairement est celui de la fiche', () => {
    expect(eclairementGraine(rails, 900)).toBeLessThan(4.6);
    expect(Math.abs(eclairementGraine(rails, 1140) - 4.6)).toBeLessThan(0.5);
    expect(Math.abs(eclairementGraine(rails, 1215) - 6.9)).toBeLessThan(0.5);
    expect(Math.abs(eclairementGraine(rails, 1290) - 6)).toBeLessThan(0.5);
  });

  it('60 anneaux ; aucun passage de plus d’un mètre avant 19:00 ni après 21:30', () => {
    const p = o.pieces(1215);
    expect(p.sangles.length + p.cordes.length).toBe(60);
    for (const t of [0, 300, 900, 1139, 1140, 1290, 1291, 1319]) {
      const j = jours(t);
      expect(j.seuil, `Seuil à ${t}`).toBeLessThan(1);
      expect(j.ailleurs, `ailleurs à ${t}`).toBeLessThan(1);
      expect(largeurPassageSeuil(rails, t)).toBeLessThan(1);
    }
  });

  it('entre les deux, le Seuil fait plus de six mètres, et lui seul laisse passer', () => {
    for (const t of [1160, 1170, 1215, 1275]) expect(jours(t).seuil).toBeGreaterThan(6);
    // Même au milieu du geste, nulle part un corps de 0,6 m ne passe entre deux brins.
    for (let t = 1140; t <= 1156; t += 0.5) expect(jours(t).ailleurs, `${t}`).toBeLessThan(0.55);
    for (let t = 1279; t <= 1291; t += 0.5) expect(jours(t).ailleurs, `${t}`).toBeLessThan(0.55);
  });

  it('le geste est continu : d’une image à l’autre, rien ne saute', () => {
    for (const [a, b] of [
      [1139, 1157],
      [1279, 1291.5],
    ] as const)
      // prettier-ignore
      for (let t = a; t < b; t += 1 / 30) {
        const [x, y] = [sanglesCocon(rails, t), sanglesCocon(rails, t + 1 / 30)];
        x.forEach((s, i) => {
          const d = Math.hypot(s.rho - y[i]!.rho, s.y - y[i]!.y) + Math.abs(s.w - y[i]!.w);
          expect(d, `anneau ${i} à ${t}`).toBeLessThan(0.25);
        });
      }
  });

  it('le champ de contact ne surestime jamais la distance', () => {
    let n = 7;
    const h = (): number => ((n = (n * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let i = 0; i < 20000; i++) {
      const p = v3(h() * 62, h() * 62, h() * 62);
      const q = add(p, scale(normalize(v3(h(), h(), h())), 0.3));
      // Si q est hors matière à sa distance annoncée, p ne peut être plus loin que d(q) + 0,3.
      const [a, b] = [o.sdf(p, 1200), o.sdf(q, 1200)];
      if (b < 0.05) expect(a, JSON.stringify(p)).toBeLessThan(0.36);
    }
  });
});

describe('Graine : le Métier', () => {
  it('chaque perle est à la place que donne Rails, à toute heure', () => {
    for (const t of [0, 7.3, 612.5, 899, 1140, 1215.25, 1319]) {
      const perles = new Map(o.tissu.perles(t).map((x) => [x.id, x.p]));
      for (const id of rails.ids) {
        if (!rails.visible(id, t)) continue;
        const [p, q] = [perles.get(id)!, projeterSurMetier(rails.position(id, t))];
        expect(Math.hypot(p.x - q.x, p.z - q.z), `${id} à ${t}`).toBeLessThan(1e-6);
      }
    }
  });
});
