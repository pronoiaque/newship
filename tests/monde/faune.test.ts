import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { FAUNE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { BETES, type NomBete, maillageBete } from '../../src/modeles/faune';
import { Curieux, TERRIERS } from '../../src/monde/faune/curieux';
import { NID_REFLUX, nueeReflux, nueeSoufflet } from '../../src/monde/faune/nuee';
import { BASSINS, Banc } from '../../src/monde/faune/poissons';
import { Troupeau } from '../../src/monde/faune/trouvhs';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { Monde } from '../../src/monde/monde';
import {
  type Vec3,
  add,
  distance,
  dot,
  length,
  normalize,
  scale,
  sub,
} from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const forme = (id: string) => monde.formes.get(id)!;
const DUREE = monde.univers.boucle.duree_s;
const lieux = (corps: string): Vec3[] =>
  monde.univers.lieux
    .filter((l) => l.corps === corps && l.position)
    .map((l) => dirLatLon(l.position!.lat, l.position!.lon));
/** Distance au sol (m) au plus proche lieu ou monument. */
const ecart = (corps: string, p: Vec3): number => {
  const [d, R] = [normalize(p), forme(corps).rayon];
  const arc = (q: Vec3): number => Math.acos(Math.min(1, dot(d, normalize(q)))) * R;
  return Math.min(
    ...lieux(corps).map(arc),
    ...monde.monuments.filter((m) => m.corps === corps).map((m) => arc(m.p) - m.rayon),
  );
};
const indices = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

describe('le soir des bêtes', () => {
  it('commence à l’avertissement de la Veilleuse', () => {
    const v = monde.univers.corps.find((c) => c.id === 'veilleuse')!;
    expect(FAUNE.soir_s).toBe(Number(v.mecanique.avertissement_s));
  });
});

describe.each([0, 1, 2])('trouvhs de Lisière, troupeau %i', (rang) => {
  const f = forme('lisiere');
  const tr = new Troupeau(f, rang);
  const n = FAUNE.trouvhs.nombre;

  it('restent dans la bande vivable, sur un sol dégelé, toute la boucle', () => {
    for (let t = 0; t <= DUREE; t += 7)
      for (const i of indices(n)) {
        const m = f.givre!.moment(tr.bete(i, t).haut, t);
        expect(m.phase, `bête ${i} à ${t} s`).toBe('bande');
        expect(m.givre).toBeLessThan(0.02);
      }
  });

  it('ont les pattes au sol, et ne se téléportent jamais', () => {
    let max = 0;
    for (const i of indices(n)) {
      let avant = tr.bete(i, 0).p;
      for (let t = 0.25; t <= DUREE; t += 0.25) {
        const b = tr.bete(i, t);
        max = Math.max(max, distance(avant, b.p) / 0.25);
        avant = b.p;
        if (t % 9 === 0)
          expect(Math.abs(length(b.p) - f.rayon - f.hauteur!(b.haut, t))).toBeLessThan(0.3);
      }
    }
    expect(max).toBeLessThan(4);
  });

  it('ne se marchent pas dessus, et passent au large des lieux', () => {
    for (let t = 0; t <= DUREE; t += 5) {
      const p = indices(n).map((i) => tr.bete(i, t).p);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < i; j++) expect(distance(p[i]!, p[j]!)).toBeGreaterThan(2.4);
      expect(ecart('lisiere', tr.centre(t))).toBeGreaterThan(35);
    }
  });

  it('se couchent le dernier soir', () => {
    for (const i of indices(n)) {
      expect(tr.bete(i, FAUNE.soir_s).couche).toBe(0);
      expect(tr.bete(i, 1245).couche).toBe(1);
    }
  });

  it('broutent un pré qui ne pousse que là où l’on peut vivre', () => {
    for (const t of [0, 300, 700, 1100, 1300]) {
      const pre = tr.pre(t);
      expect(pre.length).toBeGreaterThan(150);
      expect(pre.length).toBeLessThanOrEqual(FAUNE.mpoutochj.max);
      for (const x of pre) expect(f.givre!.moment(normalize(x.p), t).phase).toBe('bande');
    }
  });
});

describe('sansonnets', () => {
  const so = forme('soufflet');
  const resp = so.respirant!.respiration;
  const nuee = nueeSoufflet(so, lieux('soufflet')[0]!);
  const reflux = nueeReflux(forme('reflux'), DUREE);
  const n = FAUNE.nuee.nombre;

  it('ne touchent ni la brume ni la roche', () => {
    for (let t = 0; t < FAUNE.soir_s; t += 11)
      for (let i = 0; i < n; i += 5) {
        const { p } = nuee.oiseau(i, t);
        expect(resp.profondeur(p, t), `oiseau ${i} à ${t} s`).toBeLessThan(-1);
        expect(so.sdf(p, t), `oiseau ${i} à ${t} s`).toBeGreaterThan(0.4);
      }
  });

  it('suivent la marée : haut quand le poumon est plein, dans la gorge quand il est vide', () => {
    const y = (t: number): number => length(nuee.centre(t)) - so.rayon;
    expect(y(230)).toBeGreaterThan(20);
    expect(y(102)).toBeLessThan(-40);
  });

  it('volent sans à-coup, et se posent toutes le dernier soir, hors de la brume', () => {
    for (const x of [nuee, reflux])
      for (let i = 0; i < n; i += 9) {
        let avant = x.oiseau(i, 0).p;
        for (let t = 0.1; t <= DUREE; t += 0.1) {
          const { p } = x.oiseau(i, t);
          expect(distance(avant, p)).toBeLessThan(4.5);
          avant = p;
        }
      }
    for (const i of indices(n)) {
      const b = nuee.oiseau(i, 1244);
      expect(b.pose).toBe(1);
      expect(resp.profondeur(b.p, 1244)).toBeLessThan(0);
    }
  });

  it('sur Reflux, volent à reculons : posées au réveil, en l’air à la fin', () => {
    for (const i of indices(n)) {
      expect(reflux.oiseau(i, 0).pose).toBe(1);
      expect(reflux.oiseau(i, DUREE).pose).toBe(0);
    }
    let recule = 0;
    let total = 0;
    for (let t = 200; t < 1300; t += 13)
      for (let i = 0; i < n; i += 7) {
        const b = reflux.oiseau(i, t);
        const v = sub(reflux.oiseau(i, t + 0.05).p, b.p);
        total++;
        if (dot(v, b.avant) < 0) recule++;
      }
    expect(recule / total).toBeGreaterThan(0.99);
    expect(ecart('reflux', NID_REFLUX)).toBeGreaterThan(50);
  });
});

describe.each([...BASSINS.keys()])('poissons de terre d’Ourlet, banc %i', (k) => {
  const banc = new Banc(forme('ourlet'), BASSINS[k]);

  it('sautent, replongent, et ne restent jamais en l’air', () => {
    for (const i of indices(FAUNE.poissons.nombre)) {
      let haut = 0;
      let sauts = 0;
      let dehors = 0;
      let long = 0;
      for (let t = 0; t < 300; t += 0.05) {
        const { altitude } = banc.poisson(i, t);
        haut = Math.max(haut, altitude);
        if (altitude > 0) {
          if (!dehors) sauts++;
          dehors += 0.05;
        } else dehors = 0;
        long = Math.max(long, dehors);
      }
      expect(haut).toBeGreaterThan(1.5);
      expect(haut).toBeLessThan(3.4);
      expect(sauts).toBeGreaterThan(20);
      expect(long).toBeLessThan(2.5);
    }
  });

  it('nagent sans à-coup et dorment sous l’étoffe le dernier soir', () => {
    for (const i of indices(FAUNE.poissons.nombre)) {
      let avant = banc.poisson(i, 0);
      for (let t = 0.1; t <= DUREE; t += 0.1) {
        const b = banc.poisson(i, t);
        // Les dunes montent et descendent sous eux : ce relief ne compte pas comme un à-coup.
        const relief = Math.abs(length(b.sol) - length(avant.sol));
        expect(distance(avant.p, b.p) - relief).toBeLessThan(1.15);
        avant = b;
        if (t > FAUNE.soir_s + 12) expect(b.altitude).toBeLessThan(-0.6);
      }
    }
    for (const b of BASSINS)
      expect(ecart('ourlet', b)).toBeGreaterThan(FAUNE.poissons.rayon_m + 10);
  });
});

describe('curieux de Diapason', () => {
  const f = forme('diapason');
  const sol = (d: Vec3): Vec3 => {
    const n = normalize(d);
    return scale(n, f.rayon + f.hauteur!(n, 0));
  };
  const vivre = (c: Curieux, de: number, a: number, j: (t: number) => Vec3 | null): void => {
    for (let t = de; t < a; t += 1 / 30) c.pas(1 / 30, t, j(t));
  };
  /** Un point à `m` mètres du terrier. */
  const pres = (c: Curieux, m: number): Vec3 => {
    const est = normalize({ x: c.terrier.z, y: 0, z: -c.terrier.x });
    return sol(add(scale(c.terrier, f.rayon), scale(est, m)));
  };

  it.each([...TERRIERS.keys()])(
    'famille %i : ils viennent en cercle, sans coller, et regardent',
    (k) => {
      const c = new Curieux(f, TERRIERS[k]!);
      const j = pres(c, 14);
      vivre(c, 14, 60, () => j);
      for (const b of c.betes) {
        const d = distance(b.p, j);
        expect(d).toBeGreaterThan(FAUNE.curieux.colle_m);
        expect(d).toBeLessThan(6.5);
        expect(dot(normalize(sub(j, b.p)), normalize(b.avant))).toBeGreaterThan(0.6);
      }
      expect(ecart('diapason', c.terrier)).toBeGreaterThan(30);
    },
  );

  it('détalent si l’on court vers eux', () => {
    const c = new Curieux(f, TERRIERS[0]);
    vivre(c, 14, 20, () => null);
    const de = pres(c, 20);
    const vers = pres(c, 4);
    vivre(c, 20, 22.2, (t) => sol(add(de, scale(sub(vers, de), Math.min(1, (t - 20) / 1.9)))));
    expect(c.betes.filter((b) => b.humeur === 'fuite').length).toBeGreaterThan(3);
  });

  it('se figent huit secondes avant le Chant, oreilles droites, et jusqu’à sa fin', () => {
    const c = new Curieux(f, TERRIERS[0]);
    const j = pres(c, 25);
    const { periode, fenetre } = f.croute!.chant;
    vivre(c, 14, periode - 6.8, (t) => pres(c, 25 - 0.2 * (t - 14)));
    const la = c.betes.map((b) => b.p);
    vivre(c, periode - 6.8, periode + fenetre - 0.1, () => j);
    for (const [i, b] of c.betes.entries()) {
      expect(b.humeur).toBe('fige');
      expect(b.oreilles).toBeGreaterThan(0.95);
      expect(distance(b.p, la[i]!)).toBeLessThan(1e-9);
    }
  });

  it('se serrent le dernier soir, et oublient tout à la boucle suivante', () => {
    const c = new Curieux(f, TERRIERS[1]);
    vivre(c, 1150, 1240, () => null);
    for (const b of c.betes) expect(distance(b.p, sol(c.terrier))).toBeLessThan(1);
    c.pas(1 / 30, 0, null);
    for (const b of c.betes) expect(distance(b.p, sol(c.terrier))).toBeGreaterThan(2);
  });
});

describe('modèles', () => {
  it.each(Object.keys(BETES) as NomBete[])('%s : léger et sain', (nom) => {
    const m = maillageBete(nom);
    expect(m.positions.every(Number.isFinite) && m.normales.every(Number.isFinite)).toBe(true);
    expect(m.teintes.length).toBe(m.positions.length / 3);
    const max = nom.startsWith('sansonnet') ? 130 : nom === 'mpoutochj' ? 100 : 1200;
    expect(m.indices.length / 3).toBeLessThan(max);
  });
});
