import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import type { Forme } from '../../src/monde/forme/formes';
import {
  ArbreBlocs,
  type CleBloc,
  type CleNiveau,
  cleBlocId,
  maillerBloc,
  tailleBloc,
} from '../../src/monde/forme/blocs';
import { Volume } from '../../src/monde/forme/formes';
import { type Maillage, construireTuile } from '../../src/monde/forme/maillage';
import { sdBoite } from '../../src/monde/forme/sdf';
import { fabriquerBloc } from '../../src/monde/forme/tuileAtelier';
import { type Vec3, cross, dot, length, sub, v3 } from '../../src/physics/vec3';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;

function formeSphere(rayon: number): Forme {
  return {
    id: 'sphere-test',
    type: 'volume',
    rayon,
    rayonEnglobant: rayon,
    sdf: (p) => length(p) - rayon,
    couleur: () => [0.7, 0.7, 0.7],
  };
}

/** Arrondit une coordonnée monde au demi-millimètre pour comparer les sommets partagés. */
const cleSommet = (x: number, y: number, z: number): string =>
  `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`;

describe('maillage par blocs 16^3 (B8)', () => {
  it('tourne ses faces dans le même sens que les tuiles d’écorce : vues du dehors, pas du dedans', () => {
    /** Part des triangles dont l'ordre des sommets suit la normale. */
    const suivent = (m: Maillage, triangles = m.indices.length / 3): number => {
      const pt = (i: number): Vec3 => v3(m.positions[i * 3]!, m.positions[i * 3 + 1]!, m.positions[i * 3 + 2]!); // prettier-ignore
      let n = 0;
      for (let i = 0; i < triangles * 3; i += 3) {
        const [a, b, c] = [m.indices[i]!, m.indices[i + 1]!, m.indices[i + 2]!];
        const g = cross(sub(pt(b), pt(a)), sub(pt(c), pt(a)));
        if (dot(g, v3(m.normales[a * 3]!, m.normales[a * 3 + 1]!, m.normales[a * 3 + 2]!)) > 0) n++;
      }
      return n / triangles;
    };
    const tuile = construireTuile(new Monde(u).formes.get('derive')!, { face: 0, niveau: 2, ix: 1, iy: 1 }, 24, 0); // prettier-ignore
    const bloc = maillerBloc(formeSphere(15), { ix: 1, iy: 0, iz: 0 }, 0, { cellules: 8, pas_m: 1.5 })!; // prettier-ignore
    // Le sol de la tuile d'abord ; sa jupe, ensuite, n'a pas de dehors.
    expect(suivent(tuile, 24 * 24 * 2)).toBe(0);
    expect(suivent(bloc)).toBe(0);
  });

  it('ignore les blocs lointains et colle à la sphère analytique', () => {
    const sphere = formeSphere(15);
    const cfg = { cellules: 8, pas_m: 1.5 };
    expect(maillerBloc(sphere, { ix: 5, iy: 0, iz: 0 }, 0, cfg)).toBeNull();

    const m = maillerBloc(sphere, { ix: 1, iy: 0, iz: 0 }, 0, cfg);
    expect(m).not.toBeNull();
    expect(m!.indices.length).toBeGreaterThan(0);
    for (let i = 0; i < m!.positions.length; i += 3) {
      const p = {
        x: m!.positions[i]! + m!.centre.x,
        y: m!.positions[i + 1]! + m!.centre.y,
        z: m!.positions[i + 2]! + m!.centre.z,
      };
      expect(Math.abs(sphere.sdf(p, 0))).toBeLessThan(0.5 * cfg.pas_m);
    }
  });

  /** Chaque arête d'une surface fermée, sans trou ni doublon, appartient à deux triangles. */
  function couture(forme: Forme, cfg: { cellules: number; pas_m: number }, demi: number): void {
    const n = Math.ceil(demi / tailleBloc(cfg));
    const cles: CleBloc[] = [];
    for (let iz = -n; iz < n; iz++)
      for (let iy = -n; iy < n; iy++) for (let ix = -n; ix < n; ix++) cles.push({ ix, iy, iz });
    const aretes = new Map<string, number>();
    for (const cle of cles) {
      const m = maillerBloc(forme, cle, 0, cfg);
      if (!m) continue;
      const clePos = (vi: number): string =>
        cleSommet(
          m.positions[vi * 3]! + m.centre.x,
          m.positions[vi * 3 + 1]! + m.centre.y,
          m.positions[vi * 3 + 2]! + m.centre.z,
        );
      for (let i = 0; i < m.indices.length; i += 3) {
        const tri = [m.indices[i]!, m.indices[i + 1]!, m.indices[i + 2]!] as const;
        for (let e = 0; e < 3; e++) {
          const a = clePos(tri[e]!);
          const b = clePos(tri[(e + 1) % 3]!);
          const cleArete = a < b ? `${a}|${b}` : `${b}|${a}`;
          aretes.set(cleArete, (aretes.get(cleArete) ?? 0) + 1);
        }
      }
    }
    expect(aretes.size).toBeGreaterThan(100);
    expect([...aretes.values()].filter((k) => k !== 2)).toEqual([]);
  }

  it('coud les blocs voisins sans trou ni doublon', () => {
    couture(formeSphere(10), { cellules: 8, pas_m: 1.5 }, 12);
  });

  it('coud aussi des parois posées pile sur la grille, au pas de 0,6 m', () => {
    const boite = (b: Vec3): Forme => ({
      ...formeSphere(20),
      sdf: (p) => sdBoite(p, b),
    });
    // 19,2 m = 32 cellules : les faces tombent sur les nœuds, et sur le bord des blocs.
    couture(boite(v3(19.2, 9.6, 4.8)), { cellules: 16, pas_m: 0.6 }, 25);
  });
});

/** Une coque mince et des cloisons : ce qui se troue au loin si rien n'est prévu. */
function coqueMince(): Volume {
  const v = new Volume(
    'coque-test',
    60,
    70,
    (p) => {
      const s = Math.abs(sdBoite(p, v3(30, 20, 60))) - 0.4;
      return Math.min(s, sdBoite(p, v3(30, 20, 0.4)));
    },
    ['#444444'],
  );
  v.blocs = { cellules: 16, pas_m: 0.8, epaisseur_m: 0.8 };
  return v;
}

describe('niveaux de détail (ArbreBlocs)', () => {
  const contient = (a: CleNiveau, b: CleNiveau): boolean => {
    const k = 2 ** (a.niveau - b.niveau);
    return (
      a.niveau >= b.niveau &&
      Math.floor(b.ix / k) === a.ix &&
      Math.floor(b.iy / k) === a.iy &&
      Math.floor(b.iz / k) === a.iz
    );
  };
  const lire = (id: string): CleNiveau => {
    const [niveau, reste] = id.split(':') as [string, string];
    const [ix, iy, iz] = reste.split(',').map(Number) as [number, number, number];
    return { niveau: Number(niveau), ix, iy, iz };
  };

  it('affine autour de la caméra sans jamais découvrir ni doubler un endroit', () => {
    const arbre = new ArbreBlocs(coqueMince());
    const prets = new Set<string>();
    const cam = v3(0, 0, 50);
    let tours = 0;
    for (;;) {
      const c = arbre.choisir(cam, 900, 45, (id) => prets.has(id), 0);
      const blocs = c.montrer.map(lire);
      // Aucun bloc montré n'en contient un autre.
      const montres = new Set(c.montrer);
      for (const b of blocs)
        for (let q = b; q.niveau < arbre.niveaux;) {
          q = { niveau: q.niveau + 1, ix: q.ix >> 1, iy: q.iy >> 1, iz: q.iz >> 1 };
          if (montres.has(cleBlocId(q))) throw new Error(`${cleBlocId(q)} contient un bloc montré`);
        }
      if (tours > 0) {
        // Les racines sont là : tout point de la coque est dans un bloc montré.
        for (const q of [v3(30, 0, 50), v3(0, 20, -50), v3(5, 5, 0), v3(-30, -10, 1)]) {
          const L = 12.8;
          const cle = { niveau: 0, ix: Math.floor((q.x - 1e-3) / L), iy: Math.floor(q.y / L), iz: Math.floor(q.z / L) }; // prettier-ignore
          expect(blocs.some((b) => contient(b, cle))).toBe(true);
        }
      }
      if (!c.demander.length) {
        expect(blocs.some((b) => b.niveau === 0)).toBe(true);
        expect(blocs.some((b) => b.niveau > 1)).toBe(true);
        break;
      }
      // Quatre blocs reviennent à la fois, comme en jeu.
      for (const k of c.demander.slice(0, tours ? 4 : 8)) prets.add(cleBlocId(k));
      expect(++tours).toBeLessThan(500);
    }
  });

  it('ne perce pas une paroi mince, même à la plus grosse maille', () => {
    const f = coqueMince();
    const arbre = new ArbreBlocs(f);
    const L = arbre.config(arbre.niveaux).pas_m;
    expect(L).toBeGreaterThan(4 * f.blocs!.epaisseur_m!);
    let aire = 0;
    for (const r of arbre.racines) {
      const m = arbre.mailler(r, 0);
      if (!m) continue;
      const P = (i: number): Vec3 => v3(m.positions[i * 3], m.positions[i * 3 + 1], m.positions[i * 3 + 2]); // prettier-ignore
      for (let i = 0; i < m.indices.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => P(m.indices[i + k]!)) as [Vec3, Vec3, Vec3];
        const [u, v] = [v3(b.x - a.x, b.y - a.y, b.z - a.z), v3(c.x - a.x, c.y - a.y, c.z - a.z)];
        aire += length(v3(u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x)) / 2;
      }
    }
    // Dehors et dedans : au moins l'aire de la boîte, deux fois, moins les arrondis.
    const boite = 8 * (30 * 20 + 20 * 60 + 30 * 60);
    expect(aire).toBeGreaterThan(1.5 * boite);
  });

  it('dessine au plus près ce que touche le contact', () => {
    const f = coqueMince();
    const m = new ArbreBlocs(f).mailler({ niveau: 0, ix: 2, iy: 1, iz: 0 }, 0)!;
    expect(m.indices.length).toBeGreaterThan(300);
    const ecarts: number[] = [];
    for (let i = 0; i < m.positions.length; i += 3)
      ecarts.push(Math.abs(f.sdf(v3(m.positions[i]! + m.centre.x, m.positions[i + 1]! + m.centre.y, m.positions[i + 2]! + m.centre.z), 0))); // prettier-ignore
    ecarts.sort((a, b) => a - b);
    // Les faces sont exactes ; seules les arêtes vives sont un peu rabotées.
    expect(ecarts[Math.floor(ecarts.length * 0.9)]!).toBeLessThan(0.02);
    expect(ecarts.at(-1)!).toBeLessThan(0.35);
  });

  it('se remaille quand la forme change d’état, et le Worker rend le même bloc', () => {
    const monde = new Monde(u);
    const maille = monde.formes.get('maille')!;
    maille.blocs = { cellules: 16, pas_m: 2, epaisseur_m: 7 };
    const arbre = new ArbreBlocs(maille);
    const bloc = arbre.racines[0]!;
    const direct = arbre.mailler(bloc, 0)!;
    const w = fabriquerBloc(monde, { id: 7, corps: 'maille', bloc, t: 0 });
    if ('vide' in w) throw new Error('bloc vide');
    expect(w.id).toBe(7);
    expect(w.positions).toEqual(direct.positions);
    expect(w.indices).toEqual(direct.indices);
    // Entre le noyau et la coque, loin de la passerelle : rien à dessiner.
    expect(fabriquerBloc(monde, { id: 8, corps: 'maille', bloc: { niveau: 0, ix: 1, iy: 1, iz: 0 }, t: 0 })).toEqual({ id: 8, vide: true }); // prettier-ignore
  });
});
