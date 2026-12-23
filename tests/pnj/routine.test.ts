import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { lirePnj } from '../../src/content/schemaPnj';
import { Monde } from '../../src/monde/monde';
import { Marchabilite } from '../../src/monde/chemins/marchabilite';
import { peupler, vitesseMarche } from '../../src/pnj/habitants';
import { repondre } from '../../src/pnj/dialogue';
import { Reseau, versPoint } from '../../src/pnj/reseau';
import { Routines } from '../../src/pnj/routine';
import { poserLieux } from '../../src/jeu/lieux';
import { length, sub } from '../../src/physics/vec3';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8'));
const u = lire('universe.json') as Universe;
const monde = new Monde(u);
const village = monde.formes.village!;
const reseau = new Reseau();
const longueur = (a: string, b: string): number => reseau.trajet(a, b).longueur;
const habitants = peupler(longueur);
const routines = new Routines(reseau, village, habitants);
const mobiles = habitants.filter((h) => !h.fixe);

describe('habitants', () => {
  it('pnj.json respecte son schéma ; chaque habitant a son modèle', () => {
    expect(() => lirePnj(lire('pnj.json'))).not.toThrow();
    for (const h of habitants)
      expect(
        existsSync(
          new URL(`../../public/assets/personnages/habitants/${h.modele}.glb`, import.meta.url),
        ),
        h.modele,
      ).toBe(true);
  });

  it('les 9 personnages nommés présents dans l’univers sont incarnés', () => {
    const attendus = u.personnages.filter((p) => !p.absente).map((p) => p.id);
    expect(
      habitants
        .filter((h) => h.nomme)
        .map((h) => h.id)
        .sort(),
    ).toEqual(attendus.sort());
    expect(habitants.length).toBe(49);
  });

  it('chaque rumeur se dit de vive voix, sans que l’habitant se nomme lui-même', () => {
    for (const p of u.personnages.filter((x) => !x.absente)) {
      const h = habitants.find((x) => x.id === p.id)!;
      expect(Object.keys(h.paroles).sort(), p.id).toEqual([...p.donne].sort());
      for (const t of Object.values(h.paroles)) expect(t).not.toContain(p.nom.split(' ').at(-1)!);
    }
  });

  it('même seed, même journée : la position à t donné ne dépend de rien d’autre', () => {
    const b = peupler(longueur);
    const r2 = new Routines(new Reseau(), village, b);
    for (const t of [1319, 0, 700, 333])
      mobiles.forEach((h) => {
        const k = b.find((x) => x.id === h.id)!;
        expect(r2.a(k, t)).toEqual(routines.a(h, t));
      });
  });

  it('les sentiers sont praticables d’un bout à l’autre', () => {
    const m = new Marchabilite(village);
    let hors = 0;
    let n = 0;
    for (const a of reseau.d.aretes) {
      if (a.ascenseur) continue;
      for (let i = 1; i < a.pts.length; i++) {
        const [p, q] = [a.pts[i - 1]!, a.pts[i]!];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let s = 0; s <= l; s += 0.5) {
          const k = l ? s / l : 0;
          const c = versPoint(village, [
            p[0] + (q[0] - p[0]) * k,
            p[1] + (q[1] - p[1]) * k,
            p[2] + (q[2] - p[2]) * k,
          ]);
          n++;
          if (m.proche(c, 1) < 0) hors++;
        }
      }
    }
    expect(n).toBeGreaterThan(1000);
    expect(hors).toBe(0);
  });

  it('personne ne se téléporte, ni ne marche dans un mur ou sous terre', () => {
    let dansMur = 0;
    let n = 0;
    for (const h of mobiles) {
      const v = vitesseMarche(h);
      let avant = versPoint(village, routines.a(h, 0).p);
      for (let t = 1; t < 1320; t++) {
        const e = routines.a(h, t);
        const p = versPoint(village, e.p);
        expect(length(sub(p, avant)), `${h.id} à ${t} s`).toBeLessThan(v * 2.6 + 0.6);
        avant = p;
        if (t % 10) continue;
        n++;
        const c = village.repere.dir(e.p[0], e.p[1]);
        const buste = { x: p.x + c.x * 0.6, y: p.y + c.y * 0.6, z: p.z + c.z * 0.6 };
        if (village.composite.sdf(buste) < 0.05) dansMur++;
      }
    }
    expect(dansMur / n).toBeLessThan(0.01);
  });

  it('à l’arrêt, deux habitants ne se tiennent jamais au même endroit', () => {
    for (let t = 0; t < 1320; t += 15) {
      const ps = mobiles
        .map((h) => ({ id: h.id, e: routines.a(h, t) }))
        .filter((x) => x.e.vitesse === 0 && x.e.lieu !== 'ascenseur');
      for (let i = 0; i < ps.length; i++)
        for (let k = i + 1; k < ps.length; k++) {
          const [a, b] = [ps[i]!.e.p, ps[k]!.e.p];
          expect(
            Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
            `${ps[i]!.id} et ${ps[k]!.id} (${ps[i]!.e.lieu}) à ${t} s`,
          ).toBeGreaterThan(0.6);
        }
    }
  });

  it('chaque nommé de Claie passe par son lieu et y reste au moins une minute', () => {
    const lieux = poserLieux(u, monde);
    for (const h of mobiles.filter((x) => x.nomme)) {
      const id = u.personnages.find((p) => p.id === h.id)!.lieu;
      const l = lieux.find((x) => x.id === id)!;
      let s = 0;
      for (let t = 0; t < 1320; t += 5) {
        const p = versPoint(village, routines.a(h, t).p);
        if (length(sub(p, l.p)) < 25) s += 5;
      }
      expect(s, `${h.id} près de ${id}`).toBeGreaterThanOrEqual(60);
    }
  });

  it('dialogue : chaque rumeur est livrée une fois, puis on bavarde ; rien si un savoir manque', () => {
    const h = habitants.find((x) => x.id === 'clisse')!;
    const donne = u.personnages.find((p) => p.id === 'clisse')!.donne;
    const su = new Set<string>();
    const dire = (peut: boolean, n: number) =>
      repondre(
        h,
        donne,
        (id) => su.has(id),
        (id) => `« ${id} »`,
        peut,
        n,
        100,
      );
    expect(dire(false, 0).apprend).toBeNull();
    donne.forEach((d, n) => {
      const r = dire(true, n);
      expect(r.texte).toBe(h.paroles[d]);
      expect(r.apprend).toBe(d);
      su.add(d);
    });
    for (let n = 0; n < 12; n++) {
      const r = dire(true, n);
      expect(r.apprend).toBeNull();
      expect(r.texte.length).toBeGreaterThan(3);
    }
  });
});
