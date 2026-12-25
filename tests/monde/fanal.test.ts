import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { PETITS } from '../../src/config/valeurs';
import { poserLieux } from '../../src/jeu/lieux';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { graviteLocale } from '../../src/physique/repere';
import { DT, viser } from './scaphandre';

const univers = universe as unknown as Universe;
const monde = new Monde(univers);
const f = monde.formes.get('fanal')!;
const ecole = f.ecole!;
const milieu = (j: Joueur): Vec3 => add(j.etat.p, scale(j.haut, 0.6));
const F = PETITS.fanal;

/** Scaphandre à portée de la perche `i`, immobile, réservoir vide. */
function eleve(i: number): Joueur {
  const b = ecole.perches[i]!;
  const j = new Joueur(monde, 'fanal', add(b.p, { x: 0, y: -0.6 + (i ? 0.7 : -0.7), z: 0 }));
  j.haut = { x: 0, y: 1, z: 0 };
  j.cap = { x: 1, y: 0, z: 0 };
  return j;
}

/** De perche en perche, en visant la suivante des yeux ; jamais de jetpack. */
function traverser(
  depart: number,
  sens: 1 | -1,
): {
  t: number;
  anneaux: Set<number>;
  j: Joueur;
  depense: number;
} {
  const j = eleve(depart);
  const fin = sens > 0 ? ecole.perches.length - 1 : 0;
  const anneaux = new Set<number>();
  let i = depart;
  let repos = 0;
  let depense = 0;
  let t = 100;
  while (i !== fin && t < 400 && !j.mort) {
    const but = ecole.perches[i + sens]!.p;
    const c = viser(j, but);
    // On ne pousse que d'une main posée ; on lâche en arrivant, la barre freine.
    // Comme au clavier : en l'air, « avancer » demande aussi la moitié des gaz (jeu.ts).
    if (j.tient && repos <= 0) [c.deplacement.y, c.jetpack.z] = [1, 0.5];
    repos -= DT;
    if (sens > 0) j.jetpack = 0;
    const [avant, plein] = [milieu(j), j.jetpack];
    j.pas(DT, t, c);
    depense += Math.max(0, plein - j.jetpack);
    t += DT;
    ecole.anneaux.forEach((a, k) => {
      const [u, v] = [avant, milieu(j)].map((q) => dot(sub(q, a.p), a.axe)) as [number, number];
      if (u < 0 !== v < 0 && length(sub(milieu(j), a.p)) < F.anneau_m) anneaux.add(k);
    });
    if (j.tient && length(sub(milieu(j), but)) < 2.6) {
      i += sens;
      repos = 0.8;
    }
  }
  return { t: t - 100, anneaux, j, depense };
}

describe('Fanal : l’école d’apesanteur', () => {
  it('on n’y pèse rien, partout et à toute heure', () => {
    for (let t = 0; t < 1320; t += 33)
      for (const { p } of [...ecole.perches, ...ecole.anneaux]) {
        const e = { corps: 'fanal', p, v: { x: 0, y: 0, z: 0 }, q: { x: 0, y: 0, z: 0, w: 1 } };
        expect(length(graviteLocale(monde, e, t))).toBeLessThan(0.06);
      }
  });

  it('le vrai scaphandre la traverse de bas en haut sans carburant, par tous les anneaux', () => {
    const { t, anneaux, j } = traverser(0, 1);
    expect(length(sub(milieu(j), ecole.perches.at(-1)!.p))).toBeLessThan(3);
    expect(anneaux.size).toBe(ecole.anneaux.length);
    expect(j.blessure).toBe(0);
    expect(t).toBeLessThan(120);
  });

  it('et revient par le même chemin, réservoir plein, sans une goutte dépensée', () => {
    const { j, depense } = traverser(ecole.perches.length - 1, -1);
    expect(length(sub(milieu(j), ecole.perches[0]!.p))).toBeLessThan(3);
    expect(depense).toBe(0);
  });

  it('loin des barres, on dérive : seul le jetpack change le cap', () => {
    const j = eleve(0);
    j.etat.p = { x: 0, y: 14, z: 6 };
    j.etat.v = { x: 0.5, y: 0, z: 0 };
    const c = { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 }, courir: true };
    for (let i = 0; i < 180; i++) j.pas(DT, 100 + i * DT, c);
    expect(j.tient).toBe(false);
    expect(length(sub(j.etat.v, { x: 0.5, y: 0, z: 0 }))).toBeLessThan(0.2);
  });

  it('qui vise de travers heurte un anneau, s’y tient, et en repart sans gaz', () => {
    const a = ecole.anneaux[2]!;
    const large = normalize(cross(a.axe, { x: 0, y: 1, z: 0 }));
    const j = eleve(2);
    j.etat.p = add(
      add(a.p, scale(large, F.anneau_m)),
      add(scale(a.axe, -3), { x: 0, y: -0.6, z: 0 }),
    );
    j.etat.v = scale(a.axe, 3);
    j.jetpack = 0;
    let t = 100;
    for (let i = 0; i < 180; i++, t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.tient).toBe(true);
    expect(length(j.etat.v)).toBeLessThan(0.1);
    // On vise la perche suivante en passant par le milieu de l'anneau.
    const but = ecole.perches[3]!.p;
    for (let i = 0; i < 900 && length(sub(milieu(j), but)) > 2.5; i++, t += DT) {
      const passe = dot(sub(milieu(j), a.p), a.axe) > 0.5;
      const c = viser(j, passe ? but : add(a.p, scale(a.axe, 2)));
      if (j.tient) c.deplacement.y = 1;
      j.jetpack = 0;
      j.pas(DT, t, c);
    }
    expect(length(sub(milieu(j), but))).toBeLessThan(2.6);
  });

  it('perdu contre la paroi, réservoir vide, on repart en poussant dessus', () => {
    const j = eleve(0);
    const u = { x: Math.cos(Math.PI / 6), y: 0, z: Math.sin(Math.PI / 6) };
    j.etat.p = scale(u, 28);
    j.etat.v = scale(u, 2);
    j.jetpack = 0;
    let t = 100;
    for (let i = 0; i < 600; i++, t += DT) j.pas(DT, t, commandesJoueurNeutres());
    expect(j.tient).toBe(true);
    for (let i = 0; i < 120; i++, t += DT) {
      const c = viser(j, { x: 0, y: 14, z: 0 });
      if (j.tient) c.deplacement.y = 1;
      j.jetpack = 0;
      j.pas(DT, t, c);
    }
    expect(length(j.etat.v)).toBeGreaterThan(2);
  });

  it('tenir une barre remplit le jetpack', () => {
    const j = eleve(3);
    j.jetpack = 0;
    for (let i = 0; i < 120; i++) j.pas(DT, 100 + i * DT, commandesJoueurNeutres());
    expect(j.tient).toBe(true);
    expect(j.jetpack).toBeGreaterThan(3);
  });

  it('rien ne bouche la route : l’air est libre d’une perche à l’autre', () => {
    for (let i = 0; i + 1 < ecole.perches.length; i++) {
      const [a, b] = [ecole.perches[i]!.p, ecole.perches[i + 1]!.p];
      for (let k = 0.15; k <= 0.85; k += 0.05)
        expect(f.sdf(add(a, scale(sub(b, a), k)), 0)).toBeGreaterThan(0.8);
    }
  });

  it('chaque lieu a sa forme : la flamme, la nacelle, l’antenne sont à portée de vue', () => {
    for (const l of poserLieux(univers, monde).filter((x) => x.corps === 'fanal'))
      expect(f.sdf(l.p, 0), l.id).toBeLessThan(8);
  });
});
