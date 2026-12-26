import { beforeEach, describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { lieuAPortee, poserLieux } from '../../src/jeu/lieux';
import type { Bati } from '../../src/monde/batir/batis';
import { verifier } from '../../src/monde/batir/verifier';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const balise = monde.formes.get('balise')!;
const batis = balise.batis!;
const emission = batis.bati('balise-emission')!;
const veille = batis.bati('balise-veille')!;
const lieux = poserLieux(monde.univers, monde);
const lieu = (id: string): Vec3 => lieux.find((l) => l.id === id)!.p;
const DT = 1 / 60;

beforeEach(() => batis.reinitialiser());

/** Pilote le vrai Joueur en apesanteur vers un point du repère du bâtiment. */
function volerVers(j: Joueur, b: Bati, butPlan: Vec3, t0: number, max_s = 12): number {
  const but = b.versCorps(add(butPlan, v3(0, 0.25)));
  let t = t0;
  for (let i = 0; i < max_s / DT; i++) {
    const d = sub(but, j.etat.p);
    const dist = length(d);
    if (dist < 0.35) {
      j.etat.v = v3();
      return t;
    }
    const dir = scale(d, 1 / dist);
    const vSouhaitee = scale(dir, Math.min(3.5, dist * 2));
    const accel = sub(vSouhaitee, j.etat.v);
    const l = length(accel);
    const force = l > 0.01 ? scale(accel, Math.min(1, l / 4) / l) : v3();
    // Le jetpack s'exprime dans le repère de la caméra : droite = cross(haut, cap), haut, avant = cap.
    const haut = v3(0, 1, 0);
    const cap = v3(0, 0, 1);
    j.haut = haut;
    j.cap = cap;
    j.pas(DT, (t += DT), { ...commandesJoueurNeutres(), jetpack: v3(force.x, force.y, force.z) });
    batis.garder(j.etat.p, 0.3, 1.2, t);
  }
  return t;
}

function attendre(j: Joueur, t: number, duree_s: number): number {
  for (let i = 0; i < duree_s / DT; i++) {
    j.etat.v = v3();
    j.pas(DT, (t += DT), commandesJoueurNeutres());
    batis.garder(j.etat.p, 0.3, 1.2, t);
  }
  return t;
}

function visiter(j: Joueur, b: Bati, de: string, vers: string, t0: number): number {
  const ch = b.chemin(de, vers);
  expect(ch, `${b.id} : ${de} → ${vers}`).not.toBeNull();
  let t = t0;
  for (const p of ch!.portes) {
    const porte = b.porte(p);
    if (!porte.veutOuvrir(t)) porte.manier(t);
  }
  t = attendre(j, t, 2);
  for (const q of ch!.points) {
    t = volerVers(j, b, q, t, 10);
  }
  return t;
}

describe('La Balise : Salle d’émission (ba2) et Chambre de veille (ba5)', () => {
  it('les deux plans sont sains', () => {
    expect(verifier(emission.c.plan)).toEqual([]);
    expect(verifier(veille.c.plan)).toEqual([]);
    expect(emission.portes).toHaveLength(2);
    expect(veille.portes).toHaveLength(1);
  });

  it('l’axe central de la tour reste dégagé pour le vol et le faisceau', () => {
    for (let z = -80; z <= 80; z += 4) {
      expect(balise.sdf(v3(0, 0, z), 600), `z=${z}`).toBeGreaterThan(1.5);
    }
  });

  it('les secrets ba2 et ba5 sont posés sur le plancher de leur salle', () => {
    for (const [id, b, piece] of [
      ['ba2', emission, 'emission'],
      ['ba5', veille, 'veille'],
    ] as const) {
      const p = lieu(id);
      expect(b.piece(add(p, v3(0, 0.5))), id).toBe(piece);
      expect(Math.abs(balise.sdf(p, 0)), id).toBeLessThan(0.2);
    }
  });

  it('le vrai joueur visite toute la Balise (ba2 et ba5) et ressort vivant', () => {
    // 1. Entrée, traversée et sortie de la Salle d'émission (ba2).
    const j = new Joueur(monde, 'balise', emission.versCorps(v3(-7.0, 0.25, 0)));
    j.haut = v3(0, 1, 0);
    let t = visiter(j, emission, 'dehors-entree', 'devant-ba2', 600);
    expect(emission.piece(add(j.etat.p, v3(0, 0.5)))).toBe('emission');
    expect(lieuAPortee(lieux, 'balise', j.etat.p)?.id).toBe('ba2');
    t = visiter(j, emission, 'devant-ba2', 'dehors-vide', t);
    expect(emission.piece(add(j.etat.p, v3(0, 0.5)))).toBeNull();
    expect(emission.versPlan(j.etat.p).x).toBeGreaterThan(5.8);
    expect(j.mort).toBeNull();

    // 2. Entrée, visite (fenêtre panoramique + secret ba5) et sortie de la Chambre de veille (ba5).
    j.etat.p = veille.versCorps(v3(0, 0.25, 5.2));
    j.etat.v = v3();
    t = visiter(j, veille, 'dehors', 'fenetre', t);
    expect(veille.piece(add(j.etat.p, v3(0, 0.5)))).toBe('veille');
    t = visiter(j, veille, 'fenetre', 'devant-ba5', t);
    expect(lieuAPortee(lieux, 'balise', j.etat.p)?.id).toBe('ba5');
    // Regarde droit vers le vide (−Z) par la fenêtre ouverte.
    const versVide = normalize(
      sub(veille.versCorps(v3(4, 1.5, 0)), veille.versCorps(v3(0, 1.5, 0))),
    );
    expect(dot(versVide, v3(0, 0, -1))).toBeGreaterThan(0.99);
    visiter(j, veille, 'devant-ba5', 'dehors', t);
    expect(veille.piece(add(j.etat.p, v3(0, 0.5)))).toBeNull();
    expect(j.mort).toBeNull();
  }, 60_000);
});
