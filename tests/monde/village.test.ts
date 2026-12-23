import { describe, expect, it, beforeAll } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { VILLAGE } from '../../src/config/valeurs';
import { dirLatLon } from '../../src/monde/forme/formes';
import { Composite, englobante } from '../../src/monde/forme/composites';
import { Marchabilite } from '../../src/monde/chemins/marchabilite';
import { pieds, vec } from '../../src/monde/village/prefabs';
import { versCorps, type Village } from '../../src/monde/village/village';
import { poserLieux } from '../../src/jeu/lieux';
import { type Vec3, cross, dot, length, normalize, scale, sub, add } from '../../src/physics/vec3';
import { alea } from '../../src/monde/forme/bruit';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const v = monde.formes.village as Village;
const osier = monde.formes.get('osier')!;
const R = v.rayon;
/** Hauteur au-dessus du sol d'un point du corps. */
const auDessus = (p: Vec3): number => {
  const r = length(p);
  const l = v.repere.local(scale(p, 1 / r));
  return r - R - v.sol(l.x, l.z);
};

describe('Claie : combe et plan de masse (EVO-06 S2)', () => {
  it('le village existe, centré sur le lieu du réveil', () => {
    expect(v).toBeTruthy();
    const l = u.lieux.find((x) => x.id === v.plan.centre.lieu)!;
    expect(u.boucle.reveil.lieu).toBe(v.plan.centre.lieu);
    expect(l.position).toEqual({ lat: v.plan.centre.lat, lon: v.plan.centre.lon });
  });

  it('la combe est une cuvette de ~25 m sous la crête', () => {
    const fond = v.sol(0, 0);
    let crete = -Infinity;
    for (let a = 0; a < 12; a++)
      crete = Math.max(
        crete,
        v.sol(Math.cos(a) * VILLAGE.rayonCombe_m, Math.sin(a) * VILLAGE.rayonCombe_m),
      );
    const moyenne =
      [0, 1, 2, 3, 4, 5].reduce((s, a) => s + v.sol(Math.cos(a) * 110, Math.sin(a) * 110), 0) / 6;
    expect(moyenne - fond).toBeGreaterThan(18);
    expect(crete - fond).toBeLessThan(45);
  });

  it("l'eau de la rivière ne remonte jamais vers l'amont et reste sous ses berges", () => {
    const c = v.combe;
    for (let s = 1; s < c.longueurRiviere; s++)
      expect(c.niveauEau(s)).toBeLessThanOrEqual(c.niveauEau(s - 1) + 1e-9);
    for (let s = 0; s < c.longueurRiviere; s += 5) {
      const [x, z] = c.pointRiviere(s);
      expect(v.sol(x, z)).toBeLessThan(c.niveauEau(s));
    }
  });

  it('la SDF composite reste 1-lipschitzienne (prefabs et écorce)', () => {
    const r = alea(7);
    let pire = 0;
    let pireEcorce = 0;
    for (let i = 0; i < 4000; i++) {
      const p = v.poses[Math.floor(r() * v.poses.length)]!;
      const a = add(p.origine, { x: (r() - 0.5) * 20, y: (r() - 0.5) * 20, z: (r() - 0.5) * 20 });
      const d = normalize({ x: r() - 0.5, y: r() - 0.5, z: r() - 0.5 });
      const b = add(a, scale(d, 0.05 + r() * 1.5));
      const k1 = Math.abs(v.composite.sdf(a) - v.composite.sdf(b)) / length(sub(a, b));
      const k2 = Math.abs(osier.sdf(a, 0) - osier.sdf(b, 0)) / length(sub(a, b));
      pire = Math.max(pire, k1);
      pireEcorce = Math.max(pireEcorce, k2);
    }
    expect(pire).toBeLessThanOrEqual(1.0001);
    // L'écorce est un champ de hauteur multiplié par un facteur fixe : exact à 2 % près (le relief
    // brut d'Osier, hors combe, atteint lui-même des pentes de 0,9).
    expect(pireEcorce).toBeLessThanOrEqual(1.02);
  });

  it('le champ composite est exact sous la marge (comparé au minimum brut)', () => {
    const brut = new Composite(v.composite.primitives as never, 1e6, 1e6);
    const r = alea(3);
    for (let i = 0; i < 500; i++) {
      const p = v.poses[Math.floor(r() * v.poses.length)]!;
      const q = add(p.origine, { x: (r() - 0.5) * 10, y: r() * 8, z: (r() - 0.5) * 10 });
      const d = brut.sdf(q);
      expect(v.composite.sdf(q)).toBeCloseTo(Math.min(d, VILLAGE.margeComposite_m), 9);
    }
  });

  it('aucun prefab flottant ni enterré au-delà de la tolérance', () => {
    for (const p of v.poses) {
      const ps = pieds(p.def);
      if (!ps.length || p.type === 'passerelle' || p.type === 'pont') continue;
      for (const f of ps) {
        const h = auDessus(versCorps(p, f));
        expect(h, `${p.id} flotte`).toBeLessThanOrEqual(VILLAGE.flottementMax_m);
        expect(-h, `${p.id} enterré`).toBeLessThanOrEqual(VILLAGE.enfouissementMax_m);
      }
    }
  });

  it('aucune interpénétration entre prefabs non liés', () => {
    const lies = new Set<string>();
    for (const e of v.plan.emplacements) {
      if (e.de && e.vers) for (const o of [e.de, e.vers]) lies.add([e.id, o].sort().join('|'));
      if (e.sur) lies.add([e.id, e.sur.split(':')[0]!].sort().join('|'));
    }
    const prims = v.composite.primitives;
    const boites = prims.map(englobante);
    for (let i = 0; i < prims.length; i++)
      for (let j = i + 1; j < prims.length; j++) {
        const a = prims[i]!;
        const b = prims[j]!;
        if (a.source === b.source || lies.has([a.source, b.source].sort().join('|'))) continue;
        const A = boites[i]!;
        const B = boites[j]!;
        const sep =
          A.max.x < B.min.x ||
          B.max.x < A.min.x ||
          A.max.y < B.min.y ||
          B.max.y < A.min.y ||
          A.max.z < B.min.z ||
          B.max.z < A.min.z;
        if (sep) continue;
        // Boîtes qui se touchent : on vérifie au centre de l'intersection.
        const c = {
          x: (Math.max(A.min.x, B.min.x) + Math.min(A.max.x, B.max.x)) / 2,
          y: (Math.max(A.min.y, B.min.y) + Math.min(A.max.y, B.max.y)) / 2,
          z: (Math.max(A.min.z, B.min.z) + Math.min(A.max.z, B.max.z)) / 2,
        };
        const solo = (p: typeof a) => new Composite([p], 1e6, 1e6).sdf(c);
        expect(Math.max(solo(a), solo(b)), `${a.source} ⟂ ${b.source}`).toBeGreaterThan(
          -VILLAGE.interpenetrationMax_m,
        );
      }
  });

  it("l'aire du vaisseau, au réveil, est libre", () => {
    const lieux = poserLieux(u, monde);
    const h = lieux.find((l) => l.id === 'os12')!;
    const n = normalize(h.p);
    const t1 = normalize(cross(n, { x: 0, y: 1, z: 0 }));
    const sol = monde.formes.poser('osier', add(n, scale(t1, 22 / R)), 0);
    for (const p of v.poses) {
      const d = length(sub(p.origine, sol));
      expect(d, p.id).toBeGreaterThan(VILLAGE.aireVaisseau_m);
    }
  });

  it('les lieux du village sont rattachés à leur site', () => {
    const lieux = poserLieux(u, monde);
    for (const s of v.plan.sites) {
      const l = lieux.find((x) => x.id === s.lieu)!;
      expect(length(sub(l.p, v.pointSol(0, 0))), s.lieu).toBeLessThan(
        VILLAGE.rayonCombe_m * 1.3 + 60,
      );
    }
    const hune = lieux.find((l) => l.id === 'os1')!;
    expect(auDessus(hune.p)).toBeGreaterThan(40);
  });

  it('la collision coïncide avec le visuel à 5 cm près (planchers)', () => {
    let n = 0;
    for (const p of v.poses) {
      const solo = new Composite(
        v.composite.primitives.filter((x) => x.source === p.id) as never,
        1e6,
        1e6,
      );
      for (const s of p.def.sols) {
        const q = versCorps(p, vec(s));
        const up = normalize(q);
        // Uniquement les points posés sur une primitive (pas les décors sans collision).
        const d = solo.sdf(q);
        if (Math.abs(d) > 0.3 || solo.sdf(add(q, scale(up, -(d + 0.02)))) > 0.005) continue;
        n++;
        expect(Math.abs(d), `${p.id} ${s.join(',')}`).toBeLessThanOrEqual(
          VILLAGE.toleranceVisuel_m,
        );
      }
    }
    expect(n).toBeGreaterThan(50);
  });

  it('budget de draw calls du village', () => {
    // Rendu par secteurs (1 + 8 × 2) : un maillage par nom de matériau et par secteur affiché.
    const noms = new Set<string>();
    for (const p of [...v.poses, ...v.props]) for (const n of p.def.nomsMateriaux) noms.add(n);
    const dc = noms.size * 17 + 1 /* eau */ + 6 /* faune */ + 3; /* brises */
    expect(dc).toBeLessThanOrEqual(VILLAGE.budgetDrawCalls);
  });
});

describe('Claie : marchabilité (A*)', () => {
  let m: Marchabilite;
  beforeAll(() => {
    m = new Marchabilite(v);
  }, 120_000);

  it('chaque porte est accessible depuis le Hamac', () => {
    const lieux = poserLieux(u, monde);
    const depart = m.proche(lieux.find((l) => l.id === 'os12')!.p, 1.5);
    expect(depart).toBeGreaterThanOrEqual(0);
    const vu = m.atteignables(depart);
    const portes = m.portes();
    expect(portes.length).toBeGreaterThan(15);
    const manquees: string[] = [];
    for (const p of portes) {
      const n = m.proche(p.approche, 0.75);
      if (n < 0 || !vu[n]) manquees.push(p.ref);
    }
    expect(manquees).toEqual([]);
  }, 120_000);

  it('A* trouve un chemin du Hamac à la Hune (par l’ascenseur)', () => {
    const lieux = poserLieux(u, monde);
    const a = m.proche(lieux.find((l) => l.id === 'os12')!.p, 1.5);
    const b = m.proche(v.ancre('hune:ANC_porte_1').p, 2);
    expect(b).toBeGreaterThanOrEqual(0);
    const c = m.chemin(a, b);
    expect(c).not.toBeNull();
    expect(dot(normalize(m.position(c![c!.length - 1]!)), normalize(m.position(b)))).toBeCloseTo(
      1,
      6,
    );
  }, 120_000);
});

void dirLatLon;
