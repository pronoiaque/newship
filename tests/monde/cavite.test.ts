import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { DIAPASON } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { rapport } from '../../src/monde/chant';
import { ID_INTERNE } from '../../src/monde/forme/formes';
import { dirLatLon } from '../../src/monde/forme/repereCorps';
import { rayonCoeur } from '../../src/monde/mondes/cavite';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('diapason')!;
const croute = f.croute!;
const breche = croute.breche!;
const lieu = (id: string): Vec3 => f.ancres!.get(id)!;
const DT = 1 / 60;

/** Le vrai joueur marche vers `but` jusqu'à `fini` ; il saute s'il ne progresse plus. */
function aller(
  j: Joueur,
  t: number,
  but: () => Vec3,
  fini: () => boolean,
  max: number,
  courir = false,
): number {
  // prettier-ignore
  const fin = t + max;
  let repere = j.etat.p;
  let depuis = t;
  for (; t < fin && !j.mort && !fini(); t += DT) {
    const v = sub(but(), j.etat.p);
    const plat = sub(v, scale(j.haut, dot(v, j.haut)));
    if (length(plat) > 0.1) j.cap = normalize(plat);
    let saut = false;
    if (t - depuis > 1) {
      saut = length(sub(j.etat.p, repere)) < 0.8;
      [repere, depuis] = [j.etat.p, t];
    }
    j.pas(DT, t, {
      ...commandesJoueurNeutres(),
      deplacement: { x: 0, y: 1 },
      courir,
      sauter: saut,
    });
  }
  return t;
}
const pres = (j: Joueur, p: Vec3, m: number) => (): boolean => length(sub(j.etat.p, p)) < m;

/** Traverse la Brèche ; rend l'instant de sortie. */
function franchir(j: Joueur, t: number, versDehors: boolean): number {
  const etapes = versDehors ? [0.9, 0.7, 0.5, 0.3, 0.1] : [0.1, 0.3, 0.5, 0.7, 0.9];
  for (const k of etapes) t = aller(j, t, () => breche.paroi(k), pres(j, breche.paroi(k), 1.6), 20);
  const but = versDehors ? lieu('di12') : scale(breche.dir(-9, 0), breche.R + breche.dedans);
  return aller(j, t, () => but, pres(j, but, 2), 20);
}

describe('Diapason : les formes de la cavité', () => {
  it('le Cœur est cannelé, et l’on touche ce rayon', () => {
    let [min, max] = [Infinity, 0];
    for (let i = 0; i < 500; i++) {
      const d = normalize({ x: Math.cos(i), y: Math.sin(i * 0.37) * 0.8, z: Math.sin(i) });
      const r = rayonCoeur(d);
      [min, max] = [Math.min(min, r), Math.max(max, r)];
      expect(f.sdf(scale(d, r + 0.5), 40)).toBeLessThanOrEqual(0.5);
      expect(f.sdf(scale(d, r - 0.2), 40)).toBeLessThan(0);
    }
    expect(max - min).toBeGreaterThan(0.8);
  });

  it('debout sur di3, di9, di10 et di11, le vrai joueur tient et respire à son aise', () => {
    for (const id of ['di3', 'di9', 'di10', 'di11']) {
      const p = lieu(id);
      const j = new Joueur(monde, 'diapason', add(p, scale(f.haut!(p), 0.05)));
      for (let t = 20; t < 30; t += DT) j.pas(DT, t, commandesJoueurNeutres());
      expect(j.mort, id).toBeNull();
      expect(j.auSol, id).toBe(true);
      expect(length(sub(j.etat.p, p)), id).toBeLessThan(1);
    }
  });

  it('on entre à pied dans l’Oculus et dans la Chambre d’écoute', () => {
    for (const id of ['di9', 'di11']) {
      const p = lieu(id);
      const n = normalize(p);
      const u = normalize({ x: n.z, y: 0, z: -n.x });
      const j = new Joueur(monde, 'diapason', croute.poserDedans(normalize(add(n, scale(u, 30 / 400))), 0.05)); // prettier-ignore
      aller(j, 20, () => p, pres(j, p, 1.5), 40);
      expect(j.mort, id).toBeNull();
      expect(length(sub(j.etat.p, p)), id).toBeLessThan(1.5);
    }
  });
});

describe('Diapason : la Brèche du pôle', () => {
  it('le champ ne surestime jamais la distance', () => {
    const h = (i: number): number => {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      return a - Math.floor(a);
    };
    let libres = 0;
    for (let i = 0; i < 2500; i++) {
      const p = scale(breche.dir((h(i) - 0.5) * 40, (h(i + 0.3) - 0.5) * 60), breche.R + 25 - 60 * h(i + 0.6)); // prettier-ignore
      const s = f.sdf(p, 40);
      if (s < 0.05) continue;
      libres++;
      for (let k = 0; k < 6; k++) {
        const u = normalize({ x: h(i + k * 7.1) - 0.5, y: h(i + k * 3.3) - 0.5, z: h(i + k * 5.7) - 0.5 }); // prettier-ignore
        expect(f.sdf(add(p, scale(u, s * 0.97)), 40)).toBeGreaterThan(-0.02);
      }
    }
    expect(libres).toBeGreaterThan(800);
  });

  it('on la traverse à pied dans les deux sens, sans Chant et sans blessure', () => {
    const p = lieu('di12');
    const j = new Joueur(monde, 'diapason', add(p, scale(normalize(p), 0.05)));
    const t = franchir(j, 20, false);
    expect(j.mort).toBeNull();
    expect(croute.dansCavite(j.etat.p)).toBe(true);
    expect(dot(j.haut, normalize(j.etat.p))).toBeLessThan(-0.8);
    const t2 = franchir(j, t, true);
    expect(j.mort).toBeNull();
    expect(length(sub(j.etat.p, p))).toBeLessThan(2.5);
    expect(dot(j.haut, normalize(j.etat.p))).toBeGreaterThan(0.8);
    expect(j.blessure).toBe(0);
    expect(t2 - 20).toBeLessThan(60);
  });

  it('elle ne fond jamais : au plus fort du Chant, le sol tient autour', () => {
    for (const t of [5, 95, 185, 1085, 1265])
      for (const [u, z] of [
        [-8, 0],
        [8, 0],
        [0, 16],
      ] as const) {
        // prettier-ignore
        const d = breche.dir(u, z);
        expect(f.sdf(scale(d, breche.R + breche.dehors - 2), t)).toBeLessThan(-0.5);
      }
  });

  it('les tuiles des deux faces sont percées à son endroit', () => {
    for (const id of ['diapason', ID_INTERNE]) {
      const forme = monde.formes.get(id)!;
      expect(forme.trous!.touche(breche.n, 0.01)).toBe(true);
    }
  });

  it('tomber dedans ne tue pas : on finit debout sur un sol', () => {
    for (const u of [-1, 0, 1]) {
      const j = new Joueur(
        monde,
        'diapason',
        scale(breche.dir(u, 0), breche.R + breche.dehors + 3),
      );
      for (let t = 20; t < 40 && !j.mort; t += DT) j.pas(DT, t, commandesJoueurNeutres());
      expect(j.mort).toBeNull();
      expect(j.auSol).toBe(true);
    }
  });
});

describe('Diapason : le voyage entier', () => {
  it('le Cœur ne fond pas : on y tient pendant tout un Chant', () => {
    const figure = croute.chant.ouverte(95)!;
    let ouvertes = 0;
    for (let i = 0; i < 60; i++) {
      const y = 1 - (2 * (i + 0.5)) / 60;
      const q = Math.sqrt(1 - y * y);
      const d = { x: q * Math.cos(i * 2.4), y, z: q * Math.sin(i * 2.4) };
      // Là où la croûte s'ouvre : c'est là que le Cœur fondait.
      if (rapport(d, figure) < 1.3) continue;
      ouvertes++;
      const j = new Joueur(monde, 'diapason', scale(d, 21));
      for (let t = 88; t < 104 && !j.mort; t += DT) j.pas(DT, t, commandesJoueurNeutres());
      expect(j.mort).toBeNull();
    }
    expect(ouvertes).toBeGreaterThan(5);
  }, 20_000);

  it('par la Faille à 4:30, jusqu’au Cœur (di3), puis dehors par la Brèche (di12), d’un seul souffle', () => {
    const di2 = dirLatLon(
      monde.univers.lieux.find((l) => l.id === 'di2')!.position!.lat,
      monde.univers.lieux.find((l) => l.id === 'di2')!.position!.lon,
    );
    const j = new Joueur(monde, 'diapason', scale(di2, 400 + f.hauteur!(di2, 0) + 0.02));
    j.auSol = true;
    let t = 269;
    for (; t < 283; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(croute.dansCavite(j.etat.p)).toBe(true);
    const seg = croute.racines!.ouvrages[0]!.segments.slice(0, 26);
    const n = normalize(seg[0]!.a);
    const cote = normalize(sub(seg[3]!.b, scale(n, dot(seg[3]!.b, n))));
    const pied = croute.poserDedans(normalize(add(n, scale(cote, 9 / 400))), 0);
    const trace: string[] = [];
    const noter = (nom: string): void => void trace.push(`${nom} ${t.toFixed(0)} s, O₂ ${j.o2.toFixed(0)}, ${j.mort ?? 'vivant'}`); // prettier-ignore
    t = aller(j, t, () => pied, pres(j, pied, 2), 150);
    noter('pied');
    let vise = 2;
    const monter = (): Vec3 => {
      while (vise < 25 && length(sub(j.etat.p, seg[vise]!.b)) < 5) vise++;
      return vise < 25 ? seg[vise]!.b : { x: 0, y: 0, z: 0 };
    };
    t = aller(j, t, monter, () => length(j.etat.p) < DIAPASON.coeur_m + 1, 120);
    noter('Cœur');
    const di3 = lieu('di3');
    t = aller(j, t, () => di3, pres(j, di3, 2), 60);
    noter('di3');
    console.log(trace, length(sub(j.etat.p, di3)));
    expect(length(sub(j.etat.p, di3))).toBeLessThan(2);
    // La Racine 1 aboutit à 250 m de la Brèche : c'est la plus proche.
    const retour = croute.racines!.ouvrages[1]!.segments.slice(0, 26);
    vise = 25;
    const redescendre = (): Vec3 => {
      while (vise > 0 && length(sub(j.etat.p, retour[vise]!.a)) < 5) vise--;
      return retour[vise]!.a;
    };
    const enBas = (): boolean => length(j.etat.p) > 300 && croute.altitude(j.etat.p) < 3;
    t = aller(j, t, redescendre, enBas, 90, true);
    noter('sol');
    const entree = scale(breche.dir(-9, 0), breche.R + breche.dedans);
    t = aller(j, t, () => entree, pres(j, entree, 2), 90, true);
    noter('Brèche');
    t = franchir(j, t, true);
    noter('di12');
    console.log(trace);
    expect(j.mort).toBeNull();
    expect(length(sub(j.etat.p, lieu('di12')))).toBeLessThan(2.5);
    expect(dot(j.haut, normalize(j.etat.p))).toBeGreaterThan(0.8);
  }, 20_000);
});
