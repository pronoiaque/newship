import { beforeEach, describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { OURLET_DEMEURES } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { lieuAPortee, poserLieux } from '../../src/jeu/lieux';
import type { Bati } from '../../src/monde/batir/batis';
import { verifier } from '../../src/monde/batir/verifier';
import { Monde } from '../../src/monde/monde';
import { NB_PORTES_CITE } from '../../src/monde/mondes/ourletCite';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const ourlet = monde.formes.get('ourlet')!;
const o = ourlet.ouvragesOurlet!;
const batis = ourlet.batis!;
const { plans, cite, etapes } = o.demeures;
const lieux = poserLieux(monde.univers, monde);
const lieu = (id: string): Vec3 => lieux.find((l) => l.id === id)!.p;
const puits = (id: 'ou4' | 'ou6') => o.puits.find((p) => p.lacher.id === id)!;
const DT = 1 / 60;
const alt = (p: Vec3): number => length(p) - ourlet.rayon;
const plat = (v: Vec3, n: Vec3): Vec3 => sub(v, scale(n, dot(v, n)));

beforeEach(() => batis.reinitialiser());

function attendre(j: Joueur, t: number, duree: number): number {
  const fin = t + duree;
  for (; t < fin && !j.mort; t += DT) {
    j.pas(DT, t, commandesJoueurNeutres());
    batis.garder(j.etat.p, 0.3, 1.2, t);
  }
  return t;
}

function suivre(
  j: Joueur,
  points: readonly Vec3[],
  t0: number,
  options: { courir?: boolean; max?: number; pres?: number } = {},
): number {
  const max = options.max ?? 90;
  const pres = options.pres ?? 0.35;
  let t = t0;
  for (const but of points) {
    for (;;) {
      const d = plat(sub(but, j.etat.p), j.haut);
      if (length(d) < pres) break;
      if (j.mort || t > t0 + max) return t;
      j.cap = normalize(d);
      const c = commandesJoueurNeutres();
      c.deplacement.y = Math.min(1, length(d) * 3);
      c.courir = options.courir ?? true;
      j.pas(DT, t, c);
      batis.garder(j.etat.p, 0.3, 1.2, t);
      t += DT;
    }
  }
  return t;
}

function allerDans(
  j: Joueur,
  b: Bati,
  de: string,
  vers: string,
  t0: number,
  options: { courir?: boolean } = {},
): number {
  const ch = b.chemin(de, vers);
  expect(ch, `${b.id} : ${de} → ${vers}`).not.toBeNull();
  let t = t0;
  for (const p of ch!.portes) {
    const porte = b.porte(p);
    if (!porte.veutOuvrir(t)) porte.manier(t);
  }
  t = attendre(j, t, 2.2);
  for (const q of ch!.points) {
    const w = b.versCorps(q);
    for (let i = 0; i < 6 / DT; i++) {
      const d = plat(sub(w, j.etat.p), j.haut);
      const dy = dot(sub(w, j.etat.p), j.haut);
      if (length(d) < 0.28 && Math.abs(dy) < 0.22) break;
      j.cap = length(d) > 0.02 ? normalize(d) : j.cap;
      const c = commandesJoueurNeutres();
      c.deplacement.y = Math.min(1, length(d) * 3);
      c.courir = options.courir ?? dy <= 0.12;
      // Une marche tisserande (> 0,35 m) demande un saut franc.
      if (dy > 0.12 && j.auSol) c.sauter = true;
      j.pas(DT, t, c);
      batis.garder(j.etat.p, 0.3, 1.2, t);
      t += DT;
    }
  }
  return t;
}

const descendrePuits = (id: 'ou4' | 'ou6', t0: number): { j: Joueur; t: number } => {
  const p = puits(id);
  const rampe = Array.from({ length: 40 }, (_, i) => p.surRampe(((p.long + 2) * i) / 39));
  const entree = id === 'ou4' ? etapes.plans : etapes.cite;
  const j = new Joueur(monde, 'ourlet', p.point(p.depart, 38, p.bouche + 0.3));
  let t = attendre(j, t0, 1);
  t = suivre(j, [...rampe, ...entree], t, { max: 120, pres: 0.8 });
  return { j, t };
};

describe('Ourlet : les demeures tisserandes (EVO-17e)', () => {
  it('les deux plans sont sains et la Cité a trop de portes pour une visite hâtive', () => {
    expect(verifier(plans.c.plan)).toEqual([]);
    expect(verifier(cite.c.plan)).toEqual([]);
    expect(cite.portes.length).toBe(NB_PORTES_CITE);
    expect(cite.portes.length).toBeGreaterThanOrEqual(14);
    expect(cite.c.plan.pieces.length).toBeGreaterThanOrEqual(15);
    expect(plans.portes.length).toBe(2);
    expect(plans.c.plan.pieces.length).toBe(3);
  });

  it('aucune paroi de grotte ne coupe les murs des deux bâtiments', () => {
    const cr = ourlet.creusements!;
    const testerBoite = (b: Bati, pts: readonly Vec3[]): void => {
      for (const q of pts) {
        const w = b.versCorps(q);
        expect(cr.percee(w), `${b.id} ${JSON.stringify(q)}`).toBeLessThan(-0.2);
      }
    };
    testerBoite(plans, [
      v3(13.4, 0, -2.4),
      v3(13.4, 0, 2.4),
      v3(13.4, 4.5, 0),
      v3(-8, 0, 0),
      v3(0, 9.2, 0),
      v3(0, 0, -8),
      v3(0, 0, 8),
      v3(-5.6, 5.2, -5.6),
      v3(-5.6, 5.2, 5.6),
    ]);
    testerBoite(cite, [
      v3(13.4, 0, -6.2),
      v3(13.4, 0, 6.2),
      v3(13.4, 6.4, -6.2),
      v3(13.4, 6.4, 6.2),
      v3(-6.2, 0, -13.4),
      v3(-6.2, 6.4, -13.4),
      v3(1.9, 6.4, -13.4),
      v3(-4.2, 7.6, 4.2),
      v3(4.2, 7.6, 4.2),
    ]);
  });

  it('on entre dans ou7 (la Cité enfouie) après 17:30, jamais avant', () => {
    const p6 = puits('ou6');
    // Avant 17:30 (t = 1040 s < 1050 s) : le bouchon bloque à la surface.
    const avant = descendrePuits('ou6', 1000);
    expect(avant.j.mort).toBeNull();
    expect(alt(avant.j.etat.p)).toBeGreaterThan(-12);
    expect(cite.piece(add(avant.j.etat.p, scale(avant.j.haut, 0.5)))).toBeNull();
    expect(lieuAPortee(lieux, 'ourlet', avant.j.etat.p)?.id).not.toBe('ou7');

    // Après 17:30 (t = 1059 s) : on descend, on entre, on atteint la placette et le secret ou7.
    const apres = descendrePuits('ou6', p6.lacher.tImpact + 9);
    expect(apres.j.mort).toBeNull();
    expect(alt(apres.j.etat.p)).toBeCloseTo(p6.fond, 0);
    expect(length(sub(apres.j.etat.p, cite.versCorps(v3(14.8, 0.02, 0))))).toBeLessThan(2.5);

    let t = allerDans(apres.j, cite, 'dehors', 'devant-ou7', apres.t);
    expect(cite.piece(add(apres.j.etat.p, scale(apres.j.haut, 0.5)))).toBe('placette');
    expect(length(sub(apres.j.etat.p, lieu('ou7')))).toBeLessThan(3);
    expect(lieuAPortee(lieux, 'ourlet', apres.j.etat.p)?.id).toBe('ou7');

    // On franchit aussi la seconde rue couverte et l'on entre dans une maison.
    t = allerDans(apres.j, cite, 'devant-ou7', 'rue-f-nord', t);
    expect(cite.piece(add(apres.j.etat.p, scale(apres.j.haut, 0.5)))).toBe('rue-feutre');
    t = allerDans(apres.j, cite, 'rue-f-nord', 'm6-rdc', t);
    expect(cite.piece(add(apres.j.etat.p, scale(apres.j.haut, 0.5)))).toBe('m6-bas');
    t = allerDans(apres.j, cite, 'm6-rdc', 'rue-a-est', t);
    t = allerDans(apres.j, cite, 'rue-a-est', 'm1-rdc', t);
    expect(cite.piece(add(apres.j.etat.p, scale(apres.j.haut, 0.5)))).toBe('m1-bas');
    t = allerDans(apres.j, cite, 'm1-rdc', 'm1-chambre', t);
    expect(cite.piece(add(apres.j.etat.p, scale(apres.j.haut, 0.5)))).toBe('m1-haut');
    expect(cite.versPlan(apres.j.etat.p).y).toBeGreaterThan(OURLET_DEMEURES.cite.etage_m - 0.15);
    expect(apres.j.mort).toBeNull();
    // Toujours avant la supernova (22:00 = 1320 s).
    expect(t).toBeLessThan(1320);
  }, 60_000);

  it('on entre dans ou5 (la Salle des plans) après 06:30, jamais avant, et l’on monte en galerie', () => {
    const p4 = puits('ou4');
    // Avant 06:30 (t = 340 s < 390 s) : bloqué à la surface.
    const avant = descendrePuits('ou4', 340);
    expect(avant.j.mort).toBeNull();
    expect(alt(avant.j.etat.p)).toBeGreaterThan(-12);
    expect(plans.piece(add(avant.j.etat.p, scale(avant.j.haut, 0.5)))).toBeNull();

    // Après 06:30 : entrée, antichambre, salle ronde, secret ou5, galerie en hauteur.
    const apres = descendrePuits('ou4', p4.lacher.tImpact + 9);
    expect(apres.j.mort).toBeNull();
    expect(alt(apres.j.etat.p)).toBeCloseTo(p4.fond, 0);

    let t = allerDans(apres.j, plans, 'dehors', 'antichambre', apres.t);
    expect(plans.piece(add(apres.j.etat.p, scale(apres.j.haut, 0.5)))).toBe('antichambre');
    t = allerDans(apres.j, plans, 'antichambre', 'devant-ou5', t);
    expect(plans.piece(add(apres.j.etat.p, scale(apres.j.haut, 0.5)))).toBe('salle-ronde');
    expect(lieuAPortee(lieux, 'ourlet', apres.j.etat.p)?.id).toBe('ou5');

    // On grimpe l'escalier tisserand marche par marche jusqu'à la galerie en hauteur.
    t = allerDans(apres.j, plans, 'devant-ou5', 'escalier.bas', t);
    const { rayon_m, galerie_m } = OURLET_DEMEURES.plans;
    const rMil = (5.7 + (rayon_m - 0.14)) / 2;
    const nMarches = Math.round((galerie_m - 0.02) / OURLET_DEMEURES.marche_m);
    const marcheH = (galerie_m - 0.02) / nMarches;
    const marches = Array.from({ length: nMarches }, (_, k) => {
      const a = ((25 + ((145 - 25) * (k + 0.5)) / nMarches) * Math.PI) / 180;
      return v3(rMil * Math.cos(a), 0.02 + (k + 1) * marcheH, rMil * Math.sin(a));
    });
    for (const q of [
      ...marches,
      v3(6.4 * Math.cos((175 * Math.PI) / 180), galerie_m, 6.4 * Math.sin((175 * Math.PI) / 180)),
    ]) {
      const w = plans.versCorps(q);
      for (let i = 0; i < 4 / DT; i++) {
        const d = plat(sub(w, apres.j.etat.p), apres.j.haut);
        const dy = dot(sub(w, apres.j.etat.p), apres.j.haut);
        if (length(d) < 0.3 && Math.abs(dy) < 0.15) break;
        apres.j.cap = length(d) > 0.02 ? normalize(d) : apres.j.cap;
        const c = commandesJoueurNeutres();
        c.deplacement.y = Math.min(1, length(d) * 3);
        c.sauter = dy > 0.12 && apres.j.auSol;
        apres.j.pas(DT, t, c);
        batis.garder(apres.j.etat.p, 0.3, 1.2, t);
        t += DT;
      }
    }
    t = allerDans(apres.j, plans, 'galerie-ouest', 'galerie-nord', t);
    expect(plans.piece(add(apres.j.etat.p, scale(apres.j.haut, 0.5)))).toBe('galerie');
    expect(plans.versPlan(apres.j.etat.p).y).toBeGreaterThan(
      OURLET_DEMEURES.plans.galerie_m - 0.15,
    );
    expect(apres.j.mort).toBeNull();
    expect(t).toBeLessThan(1320);
  }, 60_000);
});
