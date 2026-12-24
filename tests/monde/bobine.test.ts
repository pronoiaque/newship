import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { PETITS } from '../../src/config/valeurs';
import type { Corde } from '../../src/monde/mondes/petitsCorps';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur } from '../../src/physique/joueur';
import { graviteLocale } from '../../src/physique/repere';
import { attendre, marcher } from './scaphandre';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('bobine')!;
if (f.petit?.genre !== 'bobine') throw new Error('Bobine sans ses cordes');
const { cordes, rappel } = f.petit;
const corde = (nom: string): Corde => cordes.find((c) => c.nom === nom)!;
const etapes = Array.from({ length: 6 }, (_, i) => f.creusements!.etapes[`noeud-${i}`]!);

/** Pose un scaphandre debout, laisse passer deux secondes. */
function poser(p: Vec3, t = 0): { j: Joueur; t: number } {
  const j = new Joueur(monde, 'bobine', p);
  return { j, t: attendre(j, t, 2) };
}

describe('Bobine : les fils', () => {
  it('chaque corde dessinée est celle que l’on touche', () => {
    for (const c of cordes)
      for (let i = 0; i < c.points.length; i += 7) {
        const d = f.sdf(c.points[i]!, 0);
        expect(d, c.nom).toBeLessThan(-c.rayon * 0.9);
      }
  });

  it('l’Écheveau est un nœud d’une trentaine de mètres, d’une seule corde', () => {
    const pts = corde('echeveau').points;
    const large = Math.max(...pts.flatMap((a) => pts.map((b) => length(sub(a, b)))));
    expect(large + 2 * PETITS.bobine.echeveau.corde_m).toBeGreaterThan(27);
    expect(large + 2 * PETITS.bobine.echeveau.corde_m).toBeLessThan(33);
  });

  it('le fil de rappel suit Osier, sans jamais balayer le sol', () => {
    const n = normalize(rappel.tete);
    for (let t = 0; t < 1320; t += 10) expect(dot(rappel.vers(t), n)).toBeGreaterThan(0.13);
  });
});

describe('Bobine : le Nœud premier, avec le vrai scaphandre', () => {
  it('on descend à pied jusqu’à bo2, et l’on en ressort', () => {
    const { j, t } = poser(add(etapes[0]!, scale(normalize(etapes[0]!), 0.5)));
    const aller = marcher(j, t, etapes.slice(1, 3));
    expect(aller).toMatchObject({ arrive: true });
    expect(f.creusements!.percee(j.oeil())).toBeLessThan(0);
    const retour = marcher(j, aller.t, [etapes[1]!, etapes[0]!]);
    expect(retour).toMatchObject({ arrive: true });
    expect(j.blessure).toBe(0);
    expect(j.jetpack).toBeGreaterThan(11);
  });

  it('on pousse jusqu’à la Chambre d’écheveau, on y suit un fil, on ressort', () => {
    const { j, t } = poser(add(etapes[2]!, scale(normalize(etapes[2]!), 0.3)));
    const aller = marcher(j, t, etapes.slice(3));
    expect(aller).toMatchObject({ arrive: true });
    const fil = corde('chambre-0').points;
    const dedans = marcher(j, aller.t, [fil[1]!], { rayon: 2.2 });
    expect(dedans).toMatchObject({ arrive: true });
    const retour = marcher(j, dedans.t, [etapes[5]!, etapes[4]!, etapes[3]!, etapes[2]!], { rayon: 2 }); // prettier-ignore
    expect(retour).toMatchObject({ arrive: true });
    expect(j.mort).toBeNull();
  });
});

describe('Bobine : la pesanteur le long des fils', () => {
  it('on fait le tour de l’Écheveau : tête en bas, sans tomber', () => {
    const pts = corde('echeveau').points;
    const n = normalize(f.ancres!.get('bo1')!);
    const haut = pts.indexOf(pts.reduce((a, p) => (length(p) > length(a) ? p : a)));
    const { j, t } = poser(add(pts[haut]!, scale(n, 1.8)));
    let bas = 1;
    let loin = 0;
    const route = Array.from({ length: 24 }, (_, i) => pts[(haut + 2 * (i + 1)) % pts.length]!);
    const r = marcher(j, t, route, {
      rayon: 2.6,
      suivi: () => {
        bas = Math.min(bas, dot(j.haut, n));
        loin = Math.max(loin, Math.min(...pts.map((p) => length(sub(p, j.etat.p)))));
      },
    });
    expect(r).toMatchObject({ arrive: true });
    expect(bas).toBeLessThan(-0.5);
    expect(loin).toBeLessThan(4);
  });

  it('du pôle, on monte à pied jusqu’au grand fil', () => {
    const m = corde('montee').points;
    const { j, t } = poser(add(scale({ x: 0, y: -1, z: 0 }, length(m[0]!) + 2.6), { x: 1.8, y: 0, z: 0 })); // prettier-ignore
    const r = marcher(j, t, m.slice(1), { rayon: 3.4 });
    expect(r).toMatchObject({ arrive: true });
    expect(length(j.etat.p)).toBeGreaterThan(165);
    expect(length(graviteLocale(monde, j.etat, r.t))).toBeGreaterThan(2);
  });
});
