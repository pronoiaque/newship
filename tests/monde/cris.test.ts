import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { placer } from '../../src/audio/faune';
import type { Universe } from '../../src/content/schema';
import {
  type Cri,
  VoixCurieux,
  crisBanc,
  crisNuee,
  crisTroupeau,
} from '../../src/monde/faune/cris';
import { Curieux, TERRIERS } from '../../src/monde/faune/curieux';
import { nueeReflux, nueeSoufflet } from '../../src/monde/faune/nuee';
import { Banc } from '../../src/monde/faune/poissons';
import { Troupeau } from '../../src/monde/faune/trouvhs';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, cross, normalize, scale } from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const forme = (id: string) => monde.formes.get(id)!;
/** Tout ce qui se dit de `de` à `a`, à `ips` images par seconde. */
const ecouter = (f: (t0: number, t1: number) => Cri[], de: number, a: number, ips = 30): Cri[] =>
  Array.from({ length: Math.round((a - de) * ips) }, (_, i) =>
    f(de + i / ips, de + (i + 1) / ips),
  ).flat();
const noms = (c: Cri[]): string[] => [...new Set(c.map((x) => x.nom))].sort();

describe('la voix des bêtes', () => {
  it('les trouvhs appellent, mâchent, et se taisent une fois couchés', () => {
    const tr = new Troupeau(forme('lisiere'));
    const c = ecouter((a, b) => crisTroupeau(tr, a, b), 300, 390);
    expect(noms(c)).toEqual(['mache', 'meugle']);
    expect(c.filter((x) => x.nom === 'meugle')).toHaveLength(14);
    expect(ecouter((a, b) => crisTroupeau(tr, a, b), 1260, 1300).filter((x) => x.nom === 'meugle')).toEqual([]); // prettier-ignore
  });

  it('la même minute sonne pareil à chaque boucle, à toute cadence d’image', () => {
    const tr = new Troupeau(forme('lisiere'));
    const liste = (ips: number) =>
      ecouter((a, b) => crisTroupeau(tr, a, b), 300, 360, ips)
        .filter((x) => x.nom === 'meugle')
        .map((x) => x.hauteur)
        .sort();
    expect(liste(60)).toEqual(liste(20));
    expect(liste(30)).toEqual(liste(30));
  });

  it('la nuée pépie à l’endroit sur Soufflet, à l’envers sur Reflux, et se calme posée', () => {
    const so1 = monde.univers.lieux.find((l) => l.id === 'so1')!.position!;
    const s = nueeSoufflet(forme('soufflet'), dirLatLon(so1.lat, so1.lon));
    const r = nueeReflux(forme('reflux'), monde.univers.boucle.duree_s);
    const jour = ecouter((a, b) => crisNuee(s, a, b), 300, 330);
    expect(noms(jour)).toEqual(['ailes', 'trille']);
    expect(noms(ecouter((a, b) => crisNuee(r, a, b), 300, 330))).toEqual(['ailes', 'trilleEnvers']);
    const nuit = ecouter((a, b) => crisNuee(s, a, b), 1260, 1290);
    expect(noms(nuit)).not.toContain('ailes');
    expect(nuit.length).toBeLessThan(jour.length / 4);
  });

  it('de la Corniche-abri, on entend la nuée à toute heure', () => {
    const so1 = monde.univers.lieux.find((l) => l.id === 'so1')!.position!;
    const [f, d] = [forme('soufflet'), dirLatLon(so1.lat, so1.lon)];
    const nuee = nueeSoufflet(f, d);
    const oreille = { p: scale(d, f.rayon + f.hauteur!(d, 0) + 2), droite: { x: 1, y: 0, z: 0 } };
    for (let t = 20; t < 1180; t += 40) {
      const g = ecouter((a, b) => crisNuee(nuee, a, b), t, t + 8).map((c) => placer(c, oreille)?.gain ?? 0); // prettier-ignore
      expect(Math.max(...g), `à ${t} s`).toBeGreaterThan(0.005);
    }
  });

  it('un poisson qui jaillit replonge, et tout se tait pendant la chute d’un pan', () => {
    const banc = new Banc(forme('ourlet'));
    const chutes = forme('ourlet').etoffe!.anneau.lachers;
    const c = ecouter((a, b) => crisBanc(banc, chutes, a, b), 100, 160);
    const n = (nom: string) => c.filter((x) => x.nom === nom).length;
    expect(n('jaillit')).toBeGreaterThan(5);
    expect(Math.abs(n('jaillit') - n('plonge'))).toBeLessThanOrEqual(6);
    for (const x of chutes) {
      expect(ecouter((a, b) => crisBanc(banc, [], a, b), x.tLacher, x.tImpact).length).toBeGreaterThan(0); // prettier-ignore
      expect(ecouter((a, b) => crisBanc(banc, chutes, a, b), x.tLacher + 0.1, x.tImpact - 0.1)).toEqual([]); // prettier-ignore
    }
  });

  it('les curieux questionnent qui s’approche, s’alarment si l’on court, se taisent avant le Chant', () => {
    const f = forme('diapason');
    const fam = new Curieux(f, TERRIERS[0]);
    const voix = new VoixCurieux(fam);
    const c0 = fam.centre;
    const est = normalize(cross({ x: 0, y: 1, z: 0 }, normalize(c0)));
    const sol = (m: number): Vec3 => {
      const d = normalize(add(c0, scale(est, m)));
      return scale(d, f.rayon + f.hauteur!(d, 0));
    };
    const vivre = (de: number, a: number, ou: (t: number) => number) =>
      ecouter((t0, t1) => {
        fam.pas(t1 - t0, t1, sol(ou(t1)));
        return voix.cris(t0, t1);
      }, de, a); // prettier-ignore
    const chant = f.croute!.chant;
    const libre = (de: number, n: number): number => {
      for (let t = de; ; t += 0.5)
        if (Array.from({ length: 2 * n }, (_, i) => chant.etat(t + i / 2)).every((e) => !e.actif && !e.frisson)) return t; // prettier-ignore
    };
    const t = libre(20, 20);
    expect(noms(vivre(t, t + 15, () => 10))).toContain('question');
    expect(noms(vivre(t + 15, t + 17, (x) => 10 - 8 * (x - t - 15)))).toContain('alarme');
    let fige = t + 17;
    while (!chant.etat(fige).frisson) fige += 0.1;
    vivre(fige - 5, fige + 1, () => 10);
    expect(vivre(fige + 1, fige + 6, () => 10)).toEqual([]);
  });
});

describe('placer un cri', () => {
  const o = { p: { x: 0, y: 0, z: 0 }, droite: { x: 1, y: 0, z: 0 } };
  const a = (x: number, z = 0): Cri => ({ nom: 'meugle', p: { x, y: 0, z }, hauteur: 1, force: 1 });

  it('à gauche, à droite, en face', () => {
    expect(placer(a(10), o)!.pan).toBeCloseTo(0.8);
    expect(placer(a(-10), o)!.pan).toBeCloseTo(-0.8);
    expect(placer(a(0, 10), o)!.pan).toBe(0);
    expect(placer(a(0), o)!.pan).toBe(0);
  });

  it('baisse avec la distance, jusqu’à rien', () => {
    const g = [1, 10, 30, 60, 89].map((d) => placer(a(d), o)!.gain);
    for (let i = 1; i < g.length; i++) expect(g[i]!).toBeLessThan(g[i - 1]!);
    expect(g.at(-1)!).toBeLessThan(0.01 * g[0]!);
    expect(placer(a(90), o)).toBeNull();
  });
});
