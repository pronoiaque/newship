import { beforeEach, describe, expect, it } from 'vitest';
import { DEMEURES_REFLUX } from '../../src/config/valeurs';
import { verifier } from '../../src/monde/batir/verifier';
import { poseEn } from '../../src/monde/mobiles';
import { BIBLIOTHEQUE, NB_MARCHES, marche, pan } from '../../src/monde/mondes/refluxBibliotheque';
import { qRot } from '../../src/physics/quat';
import { type Vec3, add, length, v3 } from '../../src/physics/vec3';
import { DT, Visiteur, demeures, portes, ruines } from './refluxVisite';

const B = DEMEURES_REFLUX.biblio;
const b = demeures.biblio;
const pierres = ruines.mobiles.pieces.filter((x) => x.site === 'biblio');
const HAUT = 2 * B.etage_m;
/** Quand l'escalier du haut est posé. */
const ENTIERE = B.escalier_haut_s + NB_MARCHES * B.marche_s + 7;
const escalier = (e: 0 | 1): Vec3[] => Array.from({ length: NB_MARCHES }, (_, i) => marche(e, i + 1, true)); // prettier-ignore
/** Du dehors au dernier étage : l'escalier, l'anneau du milieu, l'autre escalier. */
const montee = [v3(4.6, 0.02, 0), v3(3, 0.02, 1.2), ...escalier(0), pan(1, 7), ...escalier(1), pan(2, 13)]; // prettier-ignore

beforeEach(() => portes.reinitialiser());

describe('Reflux : la Bibliothèque des fins', () => {
  it('le plan est sain, et re9 se lit dans la salle du bas', () => {
    expect(verifier(BIBLIOTHEQUE)).toEqual([]);
    expect(b.piece(add(ruines.ancres.get('re9')!, qRot(b.pose.q, v3(0, 0.5))))).toBe('fins');
  });

  it('un étage manque encore à 18:00 ; à 19:45, tout est en place', () => {
    const posees = (t: number): number => pierres.filter((x) => t >= x.trajets[0]!.t1).length;
    expect(posees(0)).toBe(0);
    expect(posees(B.milieu_s[1] + 60)).toBeLessThan(pierres.length * 0.65);
    expect(posees(1080)).toBeLessThan(pierres.length);
    expect(posees(ENTIERE)).toBe(pierres.length);
    expect(ENTIERE).toBeLessThan(1200);
  });

  it('le vrai joueur, venu du dehors, atteint le dernier étage quand il est bâti', () => {
    const v = new Visiteur(b, v3(7.5, 0.02, 0), ENTIERE);
    for (const p of montee) expect(v.vers(p), `${JSON.stringify(p)} depuis ${JSON.stringify(v.ici)}`).toBe(true); // prettier-ignore
    expect(v.ici.y).toBeGreaterThan(HAUT - 0.1);
    expect(v.j.blessure).toBe(0);
    // En moins d'une minute : il reste le temps de lire avant la fin.
    expect(v.t - ENTIERE).toBeLessThan(60);
    // Et il en redescend par le même chemin.
    for (const p of [...montee].reverse()) expect(v.vers(p), `retour ${JSON.stringify(p)}`).toBe(true); // prettier-ignore
    expect(v.j.blessure).toBe(0);
  });

  it.each([0, 400, 770])('à %i s, il ne quitte pas le rez-de-chaussée', (t) => {
    const v = new Visiteur(b, v3(7.5, 0.02, 0), t);
    let haut = 0;
    for (const p of montee.slice(0, 14)) {
      v.vers(p, 1);
      haut = Math.max(haut, v.ici.y);
    }
    // Un saut sur place : 1,1 m.
    expect(haut).toBeLessThan(1.4);
  });

  it.each([820, 1000, 1100, B.escalier_haut_s - 25])(
    'à %i s, il atteint l’étage du milieu mais pas le dernier',
    (t) => {
      const v = new Visiteur(b, v3(4.6, 0.02, 0), t);
      for (const p of montee.slice(1, 3 + NB_MARCHES)) expect(v.vers(p), JSON.stringify(p)).toBe(true); // prettier-ignore
      let haut = 0;
      for (const p of montee.slice(3 + NB_MARCHES)) {
        v.vers(p, 1);
        haut = Math.max(haut, v.ici.y);
      }
      expect(haut).toBeLessThan(B.etage_m + 1.6);
    },
  );

  it('une marche qui se lève porte celui qui s’y tient, sans le blesser', () => {
    for (const e of [0, 1] as const)
      for (const i of [1, 5, NB_MARCHES]) {
        const t0 = (e ? B.escalier_haut_s : B.escalier_bas_s) + (NB_MARCHES - i) * B.marche_s;
        const v = new Visiteur(b, marche(e, i, false), t0 - 0.5);
        v.attendre(7);
        expect(v.j.blessure).toBe(0);
        expect(length(v3(v.ici.x - marche(e, i, true).x, v.ici.y - marche(e, i, true).y, v.ici.z - marche(e, i, true).z)), `${e}/${i}`).toBeLessThan(0.15); // prettier-ignore
      }
  });

  it('à côté d’une marche qui se lève, on est écarté, jamais pris ni blessé', () => {
    for (const e of [0, 1] as const) {
      const [t0, y] = [e ? B.escalier_haut_s : B.escalier_bas_s, e * B.etage_m];
      for (let i = 1; i <= NB_MARCHES; i += 2)
        for (const r of [3.75, 4.15, 5.4]) {
          // À cheval entre deux marches : l'une part avant l'autre.
          const [p, q] = [marche(e, i, false), marche(e, Math.min(NB_MARCHES, i + 1), false)];
          const a = Math.atan2(p.z + q.z, p.x + q.x);
          const v = new Visiteur(b, v3(r * Math.cos(a), y + (e ? 0.17 : 0.02), r * Math.sin(a)), t0 + (NB_MARCHES - i - 1) * B.marche_s - 0.5); // prettier-ignore
          v.attendre(9);
          const ou = `${e}/${i}/${r} en ${JSON.stringify(v.ici)}`;
          expect(v.j.blessure, ou).toBe(0);
          expect(Math.hypot(v.ici.x, v.ici.z), ou).toBeLessThan(5.8);
          // Il repart vers le vide central, puis dehors.
          expect(v.vers(v3(1.5, 0, 1.2), 5) || v.ici.y < 0.5, ou).toBe(true);
          expect(v.vers(v3(4.6, 0.02, 0)), ou).toBe(true);
        }
    }
  });

  it('aucune pierre en vol n’entre dans une salle : elle ne touche que son propre étage', () => {
    for (const x of pierres) {
      const j = x.trajets[0]!;
      if (j.genre !== 'chute') continue;
      const but = b.versPlan(j.a.p).y;
      // Dessous du plancher de l'étage que la pierre rejoint.
      const plancher = B.etage_m * (but > HAUT - 0.4 ? 2 : 1) - 0.33;
      for (let t = j.t0; t <= j.t1; t += 2 * DT) {
        const { p, q } = poseEn(x, t);
        for (const a of [-1, 0, 1])
          for (const c of [-1, 1])
            for (const d of [-1, 0, 1]) {
              const k = b.versPlan(add(p, qRot(q, v3(a * x.demi.x, c * x.demi.y, d * x.demi.z))));
              if (Math.hypot(k.x, k.z) < 5.8) expect(k.y, `${x.matiere} à ${t.toFixed(1)}`).toBeGreaterThan(plancher); // prettier-ignore
            }
      }
    }
  });

  it('rien ne part de devant l’entrée', () => {
    for (const x of pierres) {
      if (x.trajets[0]!.genre !== 'chute') continue;
      const p = b.versPlan(x.depart.p);
      expect(Math.abs((Math.atan2(p.z, p.x) * 180) / Math.PI)).toBeGreaterThan(B.devant_deg - 8);
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(8);
    }
  });

  it('des étages, on voit encore la salle des fins', () => {
    const oeil = b.versCorps(add(pan(1, 0), v3(0, 1.1)));
    expect(b.interieurVisible(oeil, 1195)).toBe(true);
    expect(b.interieurVisible(b.versCorps(add(pan(2, 0), v3(0, 1.1))), 1195)).toBe(true);
  });
});
