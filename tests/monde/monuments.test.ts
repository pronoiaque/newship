import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import {
  DONNEES_MONUMENTS,
  Monument,
  NOMS_MONUMENTS,
  type NomMonument,
  SITES_MONUMENTS,
  dalle,
  versCorps,
  versModele,
} from '../../src/monde/monuments';
import { poserLieux } from '../../src/jeu/lieux';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;
const debut = performance.now();
const monde = new Monde(u);
const construit = performance.now() - debut;
const lieux = poserLieux(u, monde);
const un = (nom: NomMonument): Monument =>
  new Monument(monde.monuments.find((m) => m.nom === nom)!);
const tenir = (m: Monument, c: string, s: number): void => {
  for (let i = 0; i < s * 30; i++) m.avancer(1 / 30, c);
};

describe('monuments', () => {
  it('les onze sont dressés, avec leur modèle', () => {
    expect(monde.monuments.map((m) => m.nom)).toEqual(NOMS_MONUMENTS);
    for (const n of NOMS_MONUMENTS)
      expect(existsSync(new URL(`../../public/assets/monuments/${n}.glb`, import.meta.url)), n).toBe(true); // prettier-ignore
    expect(construit).toBeLessThan(6000);
  });

  it.each(NOMS_MONUMENTS)('%s : terrasse plane, à l’écart du lieu et des autres', (nom) => {
    const m = monde.monuments.find((x) => x.nom === nom)!;
    const f0 = monde.formes.get(m.corps)!;
    const f = f0.sec ?? f0;
    for (let i = 0; i < 24; i++)
      for (const part of [0, 0.5, 1]) {
        const a = (i / 24) * 2 * Math.PI;
        const q = versCorps(m, [
          Math.cos(a) * m.rayon * part,
          dalle(DONNEES_MONUMENTS[nom]),
          Math.sin(a) * m.rayon * part,
        ]);
        expect(Math.abs(f.sdf(q, 0)), `sol à ${part} R`).toBeLessThan(0.4);
        const tete = add(q, scale(m.haut, 5));
        expect(f.sdf(tete, 0), 'rien au-dessus').toBeGreaterThan(1.5);
      }
    for (const l of lieux)
      if (l.corps === m.corps && u.lieux.find((x) => x.id === l.id)!.position)
        expect(length(sub(l.p, m.p)), l.id).toBeGreaterThan(m.rayon + 9);
    const l = lieux.find((x) => x.id === SITES_MONUMENTS[nom])!;
    expect(length(sub(l.p, m.p))).toBeLessThan(m.rayon + 110);
  });

  it('modèle et astre : aller et retour', () => {
    const m = monde.monuments[3]!;
    const q = versModele(m, versCorps(m, [3, 2, -5]));
    expect(q.x).toBeCloseTo(3);
    expect(q.y).toBeCloseTo(2);
    expect(q.z).toBeCloseTo(-5);
  });

  it('chaque commande s’atteint debout, à côté d’elle', () => {
    for (const p of monde.monuments) {
      const m = new Monument(p);
      for (const c of m.def.commandes) {
        const main = versCorps(p, c.poignee);
        let ok = false;
        for (let i = 0; i < 24 && !ok; i++)
          for (const r of [0.8, 1.2, 1.6, 2]) {
            const a = (i / 24) * 2 * Math.PI;
            const base = versCorps(p, [c.poignee[0]! + Math.cos(a) * r, 0, c.poignee[2]! + Math.sin(a) * r]); // prettier-ignore
            // Descend jusqu'au plancher, puis regarde la poignée.
            let y = c.poignee[1]! + 1;
            const sol = (k: number): number => m.sdf(add(base, scale(p.haut, k)), 0);
            if (sol(y) < 0.3) continue;
            while (y > -0.5 && sol(y) > 0.05) y -= 0.05;
            const oeil = add(base, scale(p.haut, y + 1.05));
            if (sol(y + 0.6) < 0.25 || sol(y + 1.1) < 0.2) continue;
            if (m.offre(oeil, normalize(sub(main, oeil)))?.nom === c.nom) ok = true;
          }
        expect(ok, `${p.nom} : ${c.nom}`).toBe(true);
      }
    }
  });

  it('maintien : la roue du compas tourne sans fin, la manivelle va et revient', () => {
    const c = un('compas');
    tenir(c, 'roue', 84 * 1.25);
    expect(c.u.get('roue')).toBeCloseTo(0.25, 1);
    const s = un('sas_gravite');
    const mani = s.def.commandes[0]!;
    s.agir(mani);
    tenir(s, mani.nom, 12);
    expect(s.u.get(mani.nom)).toBe(1);
    s.agir(mani);
    tenir(s, mani.nom, 5);
    expect(s.u.get(mani.nom)).toBeCloseTo(0.5, 1);
    for (let i = 0; i < 60; i++) s.avancer(1 / 30, null);
    expect(s.u.get(mani.nom)).toBeCloseTo(0.5, 1);
  });

  it('bascule et impulsion', () => {
    const e = un('entonnoir');
    const vanne = e.def.commandes[0]!;
    e.agir(vanne);
    tenir(e, '', 10);
    expect(e.u.get('vanne')).toBe(1);
    e.agir(vanne);
    tenir(e, '', 10);
    expect(e.u.get('vanne')).toBe(0);
    const d = un('diapason_geant');
    d.agir(d.def.commandes[0]!);
    tenir(d, '', 6);
    expect(d.u.get('frapper')).toBeCloseTo(0.5, 1);
    tenir(d, '', 7);
    expect(d.u.get('frapper')).toBe(0);
  });

  it('le cliquet fermé retient le cabestan', () => {
    const g = un('girouette');
    g.agir(g.def.commandes.find((c) => c.nom === 'cliquet')!);
    tenir(g, '', 1);
    tenir(g, 'pousser_cabestan', 5);
    expect(g.u.get('pousser_cabestan')).toBe(0);
  });

  it('le pont du compas ne porte que bras fermés ; la nacelle du pendule monte', () => {
    const c = un('compas');
    const milieu = versCorps(c.pose, [0, 13.4, 0]);
    expect(c.sdf(milieu, 0)).toBeGreaterThan(0.5);
    tenir(c, 'roue', 42);
    expect(c.sdf(milieu, 0)).toBeLessThan(0.4);
    const p = un('pendule');
    const plancher = (y: number): number => p.sdf(versCorps(p.pose, [5.5, y, 0]), 0);
    expect(plancher(0.65)).toBeLessThan(0.05);
    p.agir(p.def.commandes[0]!);
    tenir(p, '', 40);
    const g = p.def.groupes.find((x) => x.nom === 'nacelle')!;
    const haut = p.valeur(g, 0);
    expect(haut).toBeGreaterThan(5);
    expect(plancher(0.65 + haut)).toBeLessThan(0.05);
  });

  it('dans le sas, la manivelle ôte presque tout le poids, et seulement là', () => {
    const s = un('sas_gravite');
    const dedans = versCorps(s.pose, [0, 4, 9]);
    expect(s.poids(dedans)).toBe(1);
    s.agir(s.def.commandes[0]!);
    tenir(s, 'manivelle_entree', 11);
    expect(s.poids(dedans)).toBeLessThan(0.1);
    expect(s.poids(versCorps(s.pose, [0, 4, -9]))).toBe(1);
    expect(s.poids(versCorps(s.pose, [0, 4, 30]))).toBe(1);
  });

  it('le joueur marche sur la dalle et bute sur le monument', () => {
    const m = un('balise_eclipse');
    const pose = m.pose;
    const j = new Joueur(monde, pose.corps, versCorps(pose, [0, 1, pose.rayon + 4]));
    j.obstacle = (_, p) => m.sdf(p, 0);
    j.cap = scale(pose.face, -1);
    const c = { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } };
    for (let i = 0; i < 60 * 8; i++) j.pas(1 / 60, i / 60, c);
    expect(j.mort).toBeNull();
    const q = versModele(pose, j.etat.p);
    expect(Math.hypot(q.x, q.z)).toBeLessThan(pose.rayon);
    expect(m.sdf(add(j.etat.p, scale(j.haut, 0.5)), 0)).toBeGreaterThan(0.1);
    expect(dot(sub(j.etat.p, pose.p), pose.haut)).toBeGreaterThan(0.2);
    void v3;
  });
});
