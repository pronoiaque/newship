import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { CARENE, JOUEUR } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import { PASSAGES, basCarene, surFace } from '../../src/monde/mondes/carene';
import { ArbreBlocs } from '../../src/monde/forme/blocs';
import { Monde } from '../../src/monde/monde';
import { qRegard, qRot } from '../../src/physics/quat';
import { type Vec3, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('carene')!;
const e = f.epave!;
const TOUR = e.tour_s;
const DT = 1 / 60;
const lieu = new Map(poserLieux(monde.univers, monde).map((l) => [l.id, l.p]));
const { demi_m: D } = CARENE;

/** Marche vers `but` ; saute quand un meuble arrête. Rend l'heure ; s'arrête à la mort ou à `fin`. */
function aller(j: Joueur, but: Vec3, t: number, fin: number, pres = 1.2): number {
  let bloque = 0;
  while (t < fin && !j.mort) {
    const v = sub(but, j.etat.p);
    const plat = sub(v, scale(j.haut, dot(v, j.haut)));
    if (length(plat) < pres) break;
    const c = commandesJoueurNeutres();
    j.cap = normalize(plat);
    c.deplacement = { x: 0, y: 1 };
    c.sauter = bloque > 0.4 && j.auSol;
    const avant = j.etat.p;
    j.pas(DT, t, c);
    bloque = length(sub(j.etat.p, avant)) < 0.02 ? bloque + DT : Math.max(0, bloque - DT / 2);
    t += DT;
  }
  return t;
}
/** Attend sur place, en se laissant porter d'une face à l'autre. */
function attendre(j: Joueur, t: number, fin: number): number {
  for (; t < fin && !j.mort; t += DT) j.pas(DT, t, commandesJoueurNeutres());
  return t;
}

describe('Carène : la coque roule, pas la pesanteur', () => {
  it('un tour en six minutes, sans à-coup ; nul point de la coque ne dépasse 3 m/s', () => {
    expect(TOUR).toBe(360);
    let max = 0;
    for (let t = 0; t < 1320; t += 13.7)
      for (let a = 0; a < 6.28; a += 0.2) {
        const p = v3(D.x * Math.cos(a), D.y * Math.sin(a), 100);
        const [q0, q1] = [t, t + 0.1].map((x) => qRot(monde.rails.rotation('carene', x), p)) as [Vec3, Vec3]; // prettier-ignore
        max = Math.max(max, length(sub(q1, q0)) / 0.1);
      }
    expect(max).toBeLessThan(3);
    expect(max).toBeGreaterThan(2.5);
  });

  it('le bas est fixe dans l’espace, à 4 m/s², et le plafond est le sol trois minutes plus tard', () => {
    const p = v3(1, 0, -200);
    const monde0 = qRot(monde.rails.rotation('carene', 0), f.graviteLocale!(p, 0, 1));
    for (let t = 0; t < 1320; t += 17) {
      const g = f.graviteLocale!(p, t, 1);
      expect(length(g)).toBeCloseTo(4, 5);
      expect(length(sub(qRot(monde.rails.rotation('carene', t), g), monde0))).toBeLessThan(1e-6);
    }
    expect(basCarene(180, TOUR).y).toBeCloseTo(1, 6);
  });

  it('à tout instant, une face au moins de chaque salle penche de 45° au plus', () => {
    for (let t = 0; t < TOUR; t += 1) {
      const bas = basCarene(t, TOUR);
      const faces = [0, 1, 2, 3].map((k) => dot(bas, surFace(k as 0 | 1 | 2 | 3, 1, 0, 0)));
      expect(Math.max(...faces)).toBeGreaterThan(Math.cos(Math.PI / 4) - 1e-6);
    }
  });

  it('on marche sur chaque face de la coursive à son heure', () => {
    [0, 90, 180, 270].forEach((t0, k) => {
      const p = surFace(k as 0 | 1 | 2 | 3, 2, 0, -200);
      const j = new Joueur(monde, 'carene', p);
      j.haut = scale(basCarene(t0, TOUR), -1);
      const t = attendre(j, t0, t0 + 2);
      expect(j.auSol && !j.glisse).toBe(true);
      const z = j.etat.p.z;
      aller(j, surFace(k as 0 | 1 | 2 | 3, 4, 0, -170), t, t0 + 12);
      expect(j.etat.p.z - z).toBeGreaterThan(25);
      // Les pieds sont bien sur cette face-là.
      expect(dot(j.etat.p, surFace(k as 0 | 1 | 2 | 3, 1, 0, 0))).toBeCloseTo(4, 0);
      expect(j.mort).toBeNull();
    });
  });

  it('nulle chute à travers une salle et la coursive ne tue', () => {
    let pire = 0;
    for (const s of e.salles)
      for (const dz of [-8, 0, 8, s.porte - s.z]) {
        const dir = normalize(surFace(s.face, -1, 0, 0));
        for (const v of [-3, 0, 3]) {
          let q = surFace(s.face, 14, v, s.z + dz);
          let d = 0;
          while (d < 60 && f.sdf(q, 0) > 0.3) {
            const pas = Math.max(0.3, f.sdf(q, 0));
            q = sub(q, scale(dir, -pas));
            d += pas;
          }
          pire = Math.max(pire, d);
        }
      }
    console.log('chute la plus haute', pire.toFixed(1), 'm');
    expect(Math.sqrt(2 * CARENE.gravite_ms2 * pire)).toBeLessThan(JOUEUR.atterrissageMort);
  });

  it('de ca1 à ca14, à pied, sans jetpack ni chute mortelle, en moins de deux tours', () => {
    const j = new Joueur(monde, 'carene', lieu.get('ca1')!);
    j.haut = v3(0, 0, -1);
    let choc = 0;
    const suivi = (t: number): number => {
      choc = Math.max(choc, j.dernierAtterrissage);
      return t;
    };
    let t = suivi(attendre(j, 0, 3));
    expect(j.auSol).toBe(true);
    const FIN = 2 * TOUR;
    t = suivi(aller(j, v3(0, 0, CARENE.poupe_m + 6), t, FIN));
    // Chaque cloison ne s'ouvre qu'au ras d'une face : on attend devant qu'elle devienne le sol.
    PASSAGES.slice(0, 3).forEach((face, s) => {
      const z = CARENE.poupe_m + (s + 1) * CARENE.section_m;
      const heure = face * 90;
      const devant = (t2: number): Vec3 => add2(scale(basCarene(t2, TOUR), 4), z - 5);
      while (!j.mort && t < heure - 22) t = suivi(aller(j, devant(t), t, Math.min(FIN, t + 1), 0.6)) + 0; // prettier-ignore
      t = suivi(attendre(j, t, heure - 20));
      t = suivi(aller(j, surFace(face, 4, 0, z - 4), t, FIN, 0.6));
      t = suivi(aller(j, surFace(face, 4, 0, z + 4), t, FIN, 0.6));
      expect({ s, mort: j.mort, passe: j.etat.p.z > z + 2 }).toEqual({
        s,
        mort: null,
        passe: true,
      });
    });
    // Le puits est couché : on le suit entre les chicanes, vers le bas de la coque.
    t = suivi(aller(j, v3(-4, 0, 0), t, FIN));
    for (let i = 0; i < 8; i++)
      t = suivi(aller(j, v3(-4, -6 - 12 * i, (i + 1) % 2 ? -2.4 : 2.4), t, FIN));
    t = suivi(aller(j, lieu.get('ca14')!, t, FIN));
    expect(j.mort).toBeNull();
    expect(length(sub(j.etat.p, lieu.get('ca14')!))).toBeLessThan(3);
    expect(t).toBeLessThan(FIN);
    expect(choc).toBeLessThan(JOUEUR.atterrissageMort);
    expect(j.blessure).toBe(0);
    console.log('arrivée', t.toFixed(0), 's ; choc max', choc.toFixed(1), 'm/s ; air', j.o2.toFixed(0)); // prettier-ignore
  });

  it('la Nasse se pose d’elle-même au quai, sur l’axe, et n’en bouge plus', () => {
    const v = new Vaisseau(monde, {
      corps: 'carene',
      p: v3(14, 0, CARENE.poupe_m - 14),
      v: v3(0, 0, 1),
      q: qRegard(v3(0, 1, 0), v3(0, 0, -1)),
    });
    v.vol = 'APPROCHE';
    const posee = (): boolean => v.vol === 'POSE';
    let t = 0;
    for (; t < 60 && !posee(); t += DT) v.pas(DT, t, commandesNeutres());
    expect(v.vol).toBe('POSE');
    const pose = v.etat.p;
    for (const fin = t + 60; t < fin; t += DT) v.pas(DT, t, commandesNeutres());
    expect(length(sub(v.etat.p, pose))).toBeLessThan(0.1);
    expect(length(sub(pose, v3(14, 0, CARENE.poupe_m)))).toBeLessThan(6);
  });

  it('une outre d’air au moins par section, à portée de la coursive ; point d’air dehors', () => {
    for (let z = CARENE.poupe_m + 4; z < 300; z += 24)
      expect([0, 12, 24].some((d) => f.air!(v3(0, 0, z + d), 0))).toBe(true);
    expect(f.air!(v3(60, 0, 0), 0)).toBe(false);
  });

  it('la poupe reste ouverte, même dessinée de loin', () => {
    const arbre = new ArbreBlocs(f);
    for (const n of [2, 3]) {
      const { gonfle_m } = arbre.config(n);
      for (const [x, y, z] of [[42, 0, -388], [34, 14, -388], [-48, 5, -375], [0, 26, -390]] as const)
        expect(e.bois(v3(x, y, z)), `niveau ${n} ${x},${y},${z}`).toBeGreaterThan(gonfle_m ?? 0); // prettier-ignore
    }
  });

  it('la distance ne ment pas : jamais plus loin que la paroi', () => {
    let n = 0;
    for (let i = 0; i < 12000; i++) {
      const h = (k: number): number => ((Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1 + 1) % 1; // prettier-ignore
      const p = v3((h(1) - 0.5) * 340, (h(2) - 0.5) * 200, (h(3) - 0.5) * 850);
      // Un point sur trois autour de la poupe, où la coque se referme.
      if (i % 3 === 0) p.z = -360 - 60 * h(3);
      const s = f.sdf(p, 0);
      if (s < 1) continue;
      const u = normalize(v3(h(4) - 0.5, h(5) - 0.5, h(6) - 0.5));
      for (const k of [0.3, 0.6, 0.95]) {
        n++;
        expect(f.sdf(sub(p, scale(u, -s * k)), 0)).toBeGreaterThan(-0.05);
      }
    }
    expect(n).toBeGreaterThan(500);
  });
});

function add2(p: Vec3, z: number): Vec3 {
  return v3(p.x, p.y, z);
}
