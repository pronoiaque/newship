import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { OURLET } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { lieuAPortee, poserLieux } from '../../src/jeu/lieux';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, cross, distance, dot, length, normalize, scale, sub } from '../../src/physics/vec3'; // prettier-ignore
import { qRegard } from '../../src/physics/quat';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('ourlet')!;
const o = f.ouvragesOurlet!;
const R = f.rayon;
const lieux = poserLieux(monde.univers, monde);
const lieu = (id: string): Vec3 => lieux.find((l) => l.id === id)!.p;
const [ou4, ou2, ou6] = o.puits as [(typeof o.puits)[0], (typeof o.puits)[0], (typeof o.puits)[0]];
const DT = 1 / 60;
const alt = (p: Vec3): number => length(p) - R;
const surLaBouche = (p: typeof ou2, x = 0): Vec3 => p.point(p.depart, x, p.bouche + 0.3);

function suivre(j: Joueur, points: readonly Vec3[], t0: number, max = 100, pres = 1.2): number {
  let t = t0;
  for (const but of points)
    for (;;) {
      const v = sub(but, j.etat.p);
      const plat = sub(v, scale(j.haut, dot(v, j.haut)));
      if (length(plat) < pres) break;
      if (j.mort || t > t0 + max) return t;
      const c = commandesJoueurNeutres();
      j.cap = normalize(plat);
      c.deplacement = { x: 0, y: 1 };
      c.courir = true;
      j.pas(DT, t, c);
      t += DT;
    }
  return t;
}
const attendre = (j: Joueur, t: number, fin: number): number => {
  for (; t < fin && !j.mort; t += DT) j.pas(DT, t, commandesJoueurNeutres());
  return t;
};

describe('Ourlet : les puits datés (A-29)', () => {
  it('à 11:59 ou2 est un sol plein ; à 12:01, soixante mètres de vide', () => {
    for (const p of o.puits) {
      const l = p.lacher;
      const [dessus, dedans, bord] = [0.5, -30, -1].map((h, i) => p.point(p.depart, i === 2 ? 25 : 18, p.bouche + h)); // prettier-ignore
      expect(f.sdf(dessus!, l.tImpact - 60)).toBeLessThan(0.8);
      expect(f.sdf(dedans!, l.tImpact - 60)).toBeLessThan(-3);
      expect(f.sdf(dedans!, l.tImpact + 60)).toBeGreaterThan(2);
      expect(f.sdf(bord!, l.tImpact - 1)).toBeLessThan(0);
      // Quarante-cinq mètres de large, soixante de profondeur.
      const large = [0, 1].map((k) => {
        let r = 15;
        while (f.sdf(p.point(p.depart + 2.4 + k * Math.PI, r, p.bouche - 20), l.tImpact + 60) > 0) r += 0.1; // prettier-ignore
        return r;
      });
      expect(large[0]! + large[1]!).toBeGreaterThan(43);
      expect(large[0]! + large[1]!).toBeLessThan(47);
      expect(p.bouche - p.fond).toBe(60);
    }
  });

  it('le sol dessiné ne change pas à la chute : rien à remailler', () => {
    for (const p of o.puits)
      for (const x of [0, 20, 40])
        expect(f.sec!.sdf(p.point(1, x, p.bouche - 3), p.lacher.tImpact - 9)).toBe(
          f.sec!.sdf(p.point(1, x, p.bouche - 3), p.lacher.tImpact + 9),
        );
  });

  it('le champ des puits reste prudent', () => {
    let pire = 0;
    for (let i = 0; i < 60; i++) {
      const a = i * 2.39;
      const p = ou2.point(a, 17 + (i % 11), ou2.fond + 3 + ((i * 7) % 55));
      const s = f.sdf(p, 900);
      if (s < 0.4) continue;
      let vrai = 9;
      for (let k = 0; k < 90; k++) {
        const y = 1 - (2 * (k + 0.5)) / 90;
        const b = k * 2.39996;
        const d = {
          x: Math.sqrt(1 - y * y) * Math.cos(b),
          y,
          z: Math.sqrt(1 - y * y) * Math.sin(b),
        };
        for (let m = 0.2; m < Math.min(vrai, s * 1.3); m += 0.15)
          if (f.sdf(add(p, scale(d, m)), 900) < 0) {
            vrai = m;
            break;
          }
      }
      pire = Math.max(pire, s / vrai);
    }
    expect(pire).toBeLessThan(1.1);
  });
});

describe('Ourlet : de ou2 à ou3', () => {
  const partir = (t: number): { j: Joueur; fin: number; bas: number } => {
    const j = new Joueur(monde, 'ourlet', surLaBouche(ou2, 38));
    const t1 = suivre(j, o.etapes.rampe, attendre(j, t, t + 1), 60);
    const bas = alt(j.etat.p);
    const fin = suivre(j, [...o.etapes.galerie, lieu('ou3')], t1, 200);
    return { j, fin, bas };
  };

  it('après 12:00 : la rampe, la galerie, la nef, en courant', () => {
    const { j, fin, bas } = partir(735);
    expect(j.mort).toBeNull();
    expect(bas).toBeCloseTo(ou2.fond, 0);
    expect(distance(j.etat.p, lieu('ou3'))).toBeLessThan(3);
    expect(lieuAPortee(lieux, 'ourlet', j.etat.p)?.id).toBe('ou3');
    expect(fin - 735).toBeLessThan(140);
  });

  it('avant 12:00 : le même parcours reste à la surface', () => {
    const { j } = partir(500);
    expect(j.mort).toBeNull();
    expect(alt(j.etat.p)).toBeGreaterThan(-12);
    expect(lieuAPortee(lieux, 'ourlet', j.etat.p)?.id).not.toBe('ou3');
    expect(distance(j.etat.p, lieu('ou3'))).toBeGreaterThan(40);
  });

  it('on remonte aussi', () => {
    const j = new Joueur(monde, 'ourlet', add(lieu('ou2'), scale(normalize(lieu('ou2')), 0.3)));
    const but = surLaBouche(ou2, 40);
    suivre(j, [...[...o.etapes.rampe].reverse(), but], attendre(j, 800, 801), 90);
    expect(j.mort).toBeNull();
    expect(distance(j.etat.p, but)).toBeLessThan(3);
  });

  it('les fonds de ou4 et ou6 s’ouvrent à leur heure', () => {
    for (const p of [ou4, ou6]) {
      const j = new Joueur(monde, 'ourlet', surLaBouche(p, 38));
      const pas = Array.from({ length: 40 }, (_, i) => p.surRampe(((p.long + 1) * i) / 39));
      suivre(j, [...pas, lieu(p.lacher.id)], attendre(j, p.lacher.tImpact + 9, p.lacher.tImpact + 10), 60); // prettier-ignore
      expect(j.mort).toBeNull();
      expect(distance(j.etat.p, lieu(p.lacher.id))).toBeLessThan(3);
    }
  });

  it('douze métiers de quinze mètres dans une nef de quatre-vingt-dix', () => {
    const m = o.structures.ouvrages.filter((x) => x.nom.startsWith('metiers-'));
    const hauts = m.flatMap((x) => x.segments).filter((s) => s.ra === 0.3 && s.matiere === 'mat');
    expect(hauts.length).toBe(24);
    for (const s of hauts) {
      expect(alt(s.b) - alt(s.a)).toBeCloseTo(15.4, 1);
      // Dressés dans le vide de la nef, pas dans la roche.
      expect(f.creusements!.percee(scale(s.b, 1 - 0.3 / R))).toBeLessThan(0);
    }
  });
});

describe('Ourlet : l’onde et le lest (A-29)', () => {
  it('l’onde file à 25 m/s, lève de cinq mètres au plus, et s’éteint en 50 s', () => {
    const s = f.etoffe!;
    const loin = (m: number): Vec3 => {
      const a = normalize(cross(ou2.lacher.dir, { x: 0.3, y: 1, z: 0 }));
      return add(scale(ou2.lacher.dir, Math.cos(m / R)), scale(a, Math.sin(m / R)));
    };
    const heure = (m: number): number => {
      let [t, h] = [0, 0];
      for (let k = 720; k < 771; k += 0.1) if (s.onde(loin(m), k) > h) [t, h] = [k, s.onde(loin(m), k)]; // prettier-ignore
      return t;
    };
    expect(heure(700) - heure(300)).toBeCloseTo(16, 0);
    for (let k = 700; k < 800; k += 0.5) expect(s.onde(loin(300), k)).toBeLessThanOrEqual(5);
    expect(s.onde(loin(300), 719)).toBe(0);
    expect(s.onde(loin(300), 771)).toBe(0);
  });

  it('elle soulève le joueur, le décolle et le repose vivant', () => {
    const d = ou2.point(ou2.depart + 2, 190, 0);
    const p = scale(normalize(d), R + f.hauteur!(normalize(d), 700) + 0.1);
    const j = new Joueur(monde, 'ourlet', p);
    let t = attendre(j, 719, 720);
    const sol = alt(j.etat.p);
    let [haut, vol, enfonce] = [0, 0, 0];
    for (; t < 745; t += DT) {
      j.pas(DT, t, commandesJoueurNeutres());
      haut = Math.max(haut, alt(j.etat.p) - sol);
      if (!j.auSol) vol += DT;
      enfonce = Math.min(enfonce, f.sdf(add(j.etat.p, scale(j.haut, 0.3)), t));
    }
    expect(j.mort).toBeNull();
    expect(haut).toBeGreaterThan(3);
    expect(vol).toBeGreaterThan(0.3);
    expect(enfonce).toBeGreaterThan(-0.1);
    expect(j.auSol).toBe(true);
  });

  it('sous le pan à l’heure dite, le lest tue ; à cinquante mètres, non', () => {
    const j = new Joueur(monde, 'ourlet', surLaBouche(ou2, 8));
    attendre(j, 717, 721);
    expect(j.mort).toBe('lest');
    const k = new Joueur(monde, 'ourlet', surLaBouche(ou2, 50));
    attendre(k, 717, 724);
    expect(k.mort).toBeNull();
  });

  it('le lest gît au fond, bombé ; on en fait le tour', () => {
    const c = o.lest(ou2, 900);
    expect(alt(c)).toBeCloseTo(ou2.fond - OURLET.lest.enfoui_m, 1);
    expect(f.sdf(ou2.point(0, 0, ou2.fond + 5), 900)).toBeLessThan(0);
    for (let a = 0; a < 6.2; a += 0.3)
      expect(f.sdf(ou2.point(a, 19, ou2.fond + 1.2), 900)).toBeGreaterThan(0.8);
  });
});

describe('Ourlet : la Nasse posée', () => {
  const nasse = (m: number): Vaisseau => {
    const n = normalize(ou2.point(ou2.depart + 2, m, 0));
    const p = scale(n, R + f.hauteur!(n, 700) + 2);
    const v = new Vaisseau(monde, { corps: 'ourlet', p, v: { x: 0, y: 0, z: 0 }, q: qRegard(normalize(cross(n, { x: 0, y: 1, z: 0 })), n) }); // prettier-ignore
    v.vol = 'POSE';
    return v;
  };

  it('l’onde la soulève et la repose à sa place', () => {
    const v = nasse(180);
    const p0 = v.etat.p;
    let haut = 0;
    for (let t = 719; t < 775; t += DT) {
      v.pas(DT, t, commandesNeutres());
      haut = Math.max(haut, length(v.etat.p) - length(p0));
    }
    expect(haut).toBeGreaterThan(3);
    expect(v.vol).toBe('POSE');
    expect(distance(v.etat.p, p0)).toBeLessThan(0.1);
  });

  it('posée sous un pan, elle est perdue', () => {
    const [v, w] = [nasse(20), nasse(45)];
    for (let t = 719; t < 721; t += DT) for (const x of [v, w]) x.pas(DT, t, commandesNeutres());
    expect(v.vol).toBe('IMPACT');
    expect(w.vol).toBe('POSE');
  });
});
