import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { GRESIL } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { lieuAPortee, poserLieux } from '../../src/jeu/lieux';
import { Monde } from '../../src/monde/monde';
import { SCENES } from '../../src/monde/mondes/gresil';
import { qRot } from '../../src/physics/quat';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const lieux = poserLieux(u, monde);
const DT = 1 / 60;

describe('Grésil : les Fresques de lumière', () => {
  const f = monde.formes.get('gresil')!;
  const fr = f.fresques!;
  const gs2 = lieux.find((l) => l.id === 'gs2')!.p;

  it('les traits ne se voient que de 10:00 à 12:00, sur les cinq stèles', () => {
    expect(SCENES).toHaveLength(GRESIL.steles);
    fr.steles.forEach((_, i) => {
      for (const t of [0, 300, 599, 721, 900, 1300]) expect(fr.eclat(i, t)).toBe(0);
      const ks = Array.from({ length: 121 }, (_, k) => fr.eclat(i, 600 + k));
      expect(Math.max(...ks), `stèle ${i}`).toBeGreaterThan(0.8);
    });
    // Deux stèles n'ont pas la même courbe : la lumière les prend l'une après l'autre.
    const debut = fr.steles.map((_, i) => {
      for (let t = 600; t <= 720; t += 0.5) if (fr.eclat(i, t) > 0.75) return t;
      return NaN;
    });
    expect(new Set(debut).size).toBeGreaterThan(1);
  });

  it('au jour, l’étoile est au ras de l’horizon des Fresques', () => {
    for (let t = 600; t <= 720; t += 10) {
      const h = (Math.asin(dot(fr.soleil(t), normalize(gs2))) * 180) / Math.PI;
      expect(h).toBeGreaterThan(3);
      expect(h).toBeLessThan(16);
    }
  });

  it('une stèle est pleine : le scaphandre bute dessus, et lit devant elle', () => {
    const s = fr.steles[2]!;
    const p = add(s.pied, scale(s.f, 5));
    const j = new Joueur(monde, 'gresil', monde.formes.poser('gresil', normalize(p), 610));
    j.auSol = true;
    for (let t = 610; t < 618; t += DT) {
      const v = sub(s.pied, j.etat.p);
      j.cap = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
      j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
    }
    const devant = dot(sub(j.etat.p, s.pied), s.f);
    expect(devant).toBeGreaterThan(GRESIL.epais_m / 2);
    expect(devant).toBeLessThan(1.2);
    expect(lieuAPortee(lieux, 'gresil', j.etat.p)?.id).toBe('gs2');
  });
});

describe('La Balise', () => {
  const f = monde.formes.get('balise')!;
  const axe = (t: number): Vec3 => qRot(monde.rails.rotation('balise', t), v3(0, 0, 1));
  const ecart = (t: number): number => {
    const vers = normalize(sub(monde.rails.position('graine', t), monde.rails.position('balise', t))); // prettier-ignore
    return (Math.acos(Math.min(1, dot(axe(t), vers))) * 180) / Math.PI;
  };

  it('tout le bâtiment pivote, sans à-coup, et n’a la Graine dans l’axe qu’à 20:30', () => {
    expect(ecart(0)).toBeGreaterThan(60);
    expect(ecart(600)).toBeGreaterThan(20);
    expect(ecart(1230)).toBeLessThan(0.1);
    expect(ecart(1315)).toBeGreaterThan(5);
    for (let t = 0; t < 1319; t += 5)
      expect(Math.acos(Math.min(1, dot(axe(t), axe(t + 1))))).toBeLessThan(0.003);
  });

  it('elle n’émet qu’à partir de 20:30', () => {
    const e = f.emetteur!;
    for (const t of [0, 1100, 1229.9]) expect(e.emission(t)).toBe(0);
    expect(e.emission(1234)).toBe(1);
    expect(e.annonce(1165)).toBe(0);
    expect(e.annonce(1200)).toBeGreaterThan(0.2);
  });

  it('on flotte dans la tour creuse, d’un bout à l’autre, pendant qu’elle tourne', () => {
    const j = new Joueur(monde, 'balise', v3(0, 0, -100));
    j.haut = v3(0, 1, 0);
    j.cap = v3(0, 0, 1);
    let t = 600;
    while (t < 660 && j.etat.p.z < 95 && !j.mort) {
      const pousse = j.etat.v.z < 6 ? 1 : 0;
      j.pas(DT, (t += DT), { ...commandesJoueurNeutres(), jetpack: v3(0, 0, pousse) });
    }
    expect(j.mort).toBeNull();
    expect(j.etat.corps).toBe('balise');
    expect(j.etat.p.z).toBeGreaterThan(90);
  });

  it('chaque lieu est contre la matière, à la bonne place', () => {
    for (const l of lieux.filter((x) => x.corps === 'balise'))
      expect(Math.abs(f.sdf(l.p, 0)), l.id).toBeLessThan(1);
    const [a, b] = ['ba2', 'ba4'].map((id) => lieux.find((l) => l.id === id)!.p) as [Vec3, Vec3];
    expect(length(sub(a, b))).toBeGreaterThan(14);
  });
});
