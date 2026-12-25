import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { OMBRELLE, VAISSEAU } from '../../src/config/valeurs';
import { poserLieux } from '../../src/jeu/lieux';
import { Monde } from '../../src/monde/monde';
import { zVoile } from '../../src/monde/mondes/ombrelle';
import { rayonOmbrePleine } from '../../src/monde/ombres';
import { qRegard, qRot } from '../../src/physics/quat';
import { distance, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';

const monde = new Monde(universe as unknown as Universe);
const { rails } = monde;
const f = monde.formes.get('ombrelle')!;
const om = f.ombrelle!;
const D = (universe as unknown as Universe).boucle.duree_s;
const DT = 1 / 30;
const lieu = new Map(poserLieux(monde.univers, monde).map((l) => [l.id, l.p]));

/** Rayon maximal (m) sur +X à z = 156 où `om.eclairement` reste strictement nul. */
function rayonOmbreDichotomie(t: number): number {
  let lo = 0;
  let hi: number = OMBRELLE.voileRayon_m;
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi);
    if (om.eclairement(v3(mid, 0, OMBRELLE.nacelle_m), t) === 0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

describe('L’Ombrelle : place et orientation', () => {
  it('est à 3 200 m de côté et 3 200 m de haut, voile tournée vers la Veilleuse', () => {
    const p = rails.position('ombrelle', 0);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(3200, 3);
    expect(p.y).toBeCloseTo(3200, 3);
    expect(length(p)).toBeCloseTo(Math.hypot(3200, 3200), 3);
    // Sur toute la boucle, −Z pointe droit vers la Veilleuse.
    for (let t = 0; t <= D; t += 120) {
      const q = rails.rotation('ombrelle', t);
      const versEtoile = normalize(v3(-p.x, -p.y, -p.z));
      expect(dot(qRot(q, v3(0, 0, -1)), versEtoile)).toBeCloseTo(1, 9);
    }
  });

  it('aucun corps n’en approche à moins de 1 000 m sur toute la boucle', () => {
    const pOm = rails.position('ombrelle', 0);
    let minSurface = Infinity;
    let proche = '';
    for (const id of rails.ids) {
      if (id === 'ombrelle' || id === 'veilleuse') continue;
      for (let t = 0; t <= D; t += 1) {
        if (!rails.visible(id, t)) continue;
        const p = rails.position(id, t);
        const dCentre = distance(pOm, p);
        const dSurface = dCentre - rails.rayon(id, t) - OMBRELLE.voileRayon_m;
        if (dSurface < minSurface) {
          minSurface = dSurface;
          proche = `${id} à ${t}s`;
        }
        expect(dCentre, `${id} à ${t}s`).toBeGreaterThan(1000);
      }
    }
    expect(minSurface, proche).toBeGreaterThan(2800);
  });

  it('reproduit les rayons d’ombre pleine du tableau à ±1 m près', () => {
    const dE = length(rails.position('ombrelle', 0));
    const table: readonly [number, number][] = [
      [0, 55],
      [17 * 60, 50],
      [18 * 60, 44],
      [20 * 60, 28],
      [21 * 60 + 59, 14],
    ];
    for (const [t, attendu] of table) {
      const rE = rails.rayon('veilleuse', t);
      const analytique = rayonOmbrePleine(OMBRELLE.voileRayon_m, rE, dE, OMBRELLE.nacelle_m);
      const unique = rayonOmbreDichotomie(t);
      expect(Math.abs(analytique - attendu), `analytique t=${t}s`).toBeLessThanOrEqual(1);
      expect(Math.abs(unique - attendu), `eclairement t=${t}s`).toBeLessThanOrEqual(1);
    }
  });
});

describe('L’Ombrelle : voile, déchirure, lieux et champ', () => {
  it('la déchirure de 9 m (om9) laisse passer un rai de feu sans toucher om14', () => {
    // Pile derrière la déchirure (0, 112, 0), plein soleil.
    expect(om.eclairement(v3(0, OMBRELLE.dechirureDist_m, 2), 0)).toBeGreaterThan(0.9);
    // Juste à côté, derrière la toile pleine (om1 et ancre om9), ombre totale.
    expect(om.eclairement(lieu.get('om1')!, 0)).toBe(0);
    expect(om.eclairement(lieu.get('om9')!, 0)).toBe(0);
    // Le trou existe dans le champ physique de la voile (on peut le traverser).
    expect(f.sdf(v3(0, OMBRELLE.dechirureDist_m, 0), 0)).toBeGreaterThan(3.5);
    // La toile existe bien autour du trou.
    expect(f.sdf(v3(0, 80, zVoile(80)), 0)).toBeLessThan(0);
  });

  it('les lieux om1, om9, om5, om14 et om2 reposent sur une surface solide et libre au-dessus', () => {
    for (const id of ['om1', 'om9', 'om5', 'om14', 'om2']) {
      const p = lieu.get(id)!;
      expect(Math.abs(f.sdf(p, 0)), `${id} au sol`).toBeLessThan(1.0);
      expect(f.sdf(v3(p.x, p.y, p.z - 1.4), 0), `${id} dégagé`).toBeGreaterThan(0.2);
    }
  });

  it('le champ ne surestime jamais la distance à la paroi', () => {
    let faux = 0;
    let total = 0;
    for (let i = 0; i < 4000; i++) {
      const h = (k: number): number => (((Math.sin(i * 12.989 + k * 78.233) * 43758.5) % 1) + 1) % 1; // prettier-ignore
      const p = v3((h(1) - 0.5) * 260, (h(2) - 0.5) * 260, -15 + h(3) * 190);
      const s = f.sdf(p, 0);
      if (s < 1) continue;
      const u = normalize(v3(h(4) - 0.5, h(5) - 0.5, h(6) - 0.5));
      for (const k of [0.4, 0.85]) {
        total++;
        if (f.sdf(sub(p, scale(u, -s * k)), 0) < -0.05) faux++;
      }
    }
    expect(total).toBeGreaterThan(1000);
    expect(faux / total).toBeLessThan(0.002);
  });
});

describe('L’Ombrelle : vrai Joueur et vraie Nasse', () => {
  it('un vrai Joueur survit dans om14 jusqu’à la fin (21:59)', () => {
    const p0 = lieu.get('om14')!;
    const j = new Joueur(monde, 'ombrelle', v3(p0.x, p0.y, p0.z - 0.3));
    j.haut = v3(0, 0, -1);
    for (let t = 0; t <= 1319; t += 1) {
      j.pas(1 / 10, t, commandesJoueurNeutres());
      expect(j.mort, `t=${t}s`).toBeNull();
      expect(j.brulure, `t=${t}s`).toBe(0);
    }
    // Même au bord intérieur de la salle (rayon 7,8 m) à 21:59, le Joueur ne brûle pas.
    const bord = new Joueur(monde, 'ombrelle', v3(7.5, 0, OMBRELLE.nacelle_m - 0.3));
    bord.haut = v3(0, 0, -1);
    for (let k = 0; k < 20 / DT; k++) bord.pas(DT, 1300, commandesJoueurNeutres());
    expect(bord.mort).toBeNull();
    expect(bord.brulure).toBe(0);
  });

  it('hors de l’ombre, le Joueur brûle et meurt de soleil', () => {
    const j = new Joueur(monde, 'ombrelle', v3(OMBRELLE.bras_m - 1, 0, OMBRELLE.nacelle_m - 0.3));
    j.haut = v3(0, 0, -1);
    let t = 1200;
    while (!j.mort && t < 1260) {
      j.pas(DT, t, commandesJoueurNeutres());
      t += DT;
    }
    expect(j.mort).toBe('soleil');
    expect(j.brulure).toBe(1);
  });

  it('la Nasse posée sur le Quai d’ombre (om2) reste froide avant 18:00 puis chauffe après 18:00', () => {
    const v = new Vaisseau(monde, {
      corps: 'ombrelle',
      p: v3(OMBRELLE.quai_m, 0, OMBRELLE.nacelle_m - VAISSEAU.rayonCoque),
      v: v3(),
      q: qRegard(v3(0, 1, 0), v3(0, 0, -1)),
    });
    v.vol = 'POSE';
    // Avant 17:00 : encore dans l'ombre pleine (50 m > 44 m).
    for (let t = 960; t < 1020; t += 0.5) v.suivreSol(0.5, t);
    expect(v.chaleur).toBe(0);
    expect(v.vol).toBe('POSE');
    // À partir de 18:00 : le bord de l'ombre franchit om2 (44 m), la Nasse chauffe.
    for (let t = 1080; t < 1180; t += 0.5) v.suivreSol(0.5, t);
    expect(v.chaleur).toBeGreaterThan(0);
    // Laissée au soleil à 20:00 (28 m < 44 m), elle finit détruite.
    for (let t = 1200; t < 1260 && v.degats < 1; t += 0.1) v.pas(0.1, t, commandesNeutres());
    expect(v.vol).toBe('IMPACT');
    expect(v.chaleur).toBe(1);
  });

  it('en approche spatiale devant la voile, la Nasse ne brûle pas encore', () => {
    const v = new Vaisseau(monde, {
      corps: 'ombrelle',
      p: v3(70, 120, -200),
      v: v3(),
      q: qRegard(v3(0, 0, 1), v3(0, 1, 0)),
    });
    for (let t = 390; t < 410; t += 0.1) v.pas(0.1, t, commandesNeutres());
    expect(v.chaleur).toBe(0);
    expect(v.degats).toBe(0);
  });
});
