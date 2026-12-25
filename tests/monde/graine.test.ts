import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { GRAINE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import {
  eclairementGraine,
  largeurPassageSeuil,
  projeterSurMetier,
  sanglesCocon,
  sdSangle,
} from '../../src/monde/mondes/graine';
import { place } from '../../src/monde/mondes/ouvragesGraine';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { graviteLocale } from '../../src/physique/repere';

const monde = new Monde(universe as unknown as Universe);
const { rails } = monde;
const f = monde.formes.get('graine')!;
const o = f.graine!;
const DT = 1 / 120;
const PAROI = GRAINE.paroi_m;

/** Plus large jour (m) entre les sangles, à mi-épaisseur : au Seuil, et partout ailleurs. */
function jours(t: number): { seuil: number; ailleurs: number } {
  const s = sanglesCocon(rails, t);
  const r = PAROI + GRAINE.epaisseurFermee_m / 2;
  let [seuil, ailleurs] = [0, 0];
  for (let a = 0; a < Math.PI; a += 0.0005) {
    let d = Infinity;
    for (const x of s) d = Math.min(d, sdSangle(r * Math.sin(a), r * Math.cos(a), x));
    if (a < 0.08) seuil = Math.max(seuil, 2 * d);
    else ailleurs = Math.max(ailleurs, 2 * d);
  }
  return { seuil, ailleurs };
}

/** Suit des points à pied, vraie physique, et saute s'il cale ; rend l'heure d'arrivée, ou null. */
function suivre(j: Joueur, points: readonly Vec3[], t0: number, allure = 1): number | null {
  let [t, cale] = [t0, 0];
  for (const but of points) {
    let pres = Infinity;
    const fin = t + 12;
    for (;;) {
      const d = sub(but, j.etat.p);
      const plan = sub(d, scale(j.haut, dot(d, j.haut)));
      if (length(plan) < 0.6) break;
      if (t > fin || j.mort) return null;
      const c = commandesJoueurNeutres();
      j.cap = normalize(plan);
      c.deplacement.y = allure;
      cale = length(plan) > pres - 0.4 * allure * DT ? cale + DT : 0;
      pres = length(plan);
      c.sauter = cale > 0.4;
      j.pas(DT, t, c);
      t += DT;
    }
  }
  return t;
}

/** Part du temps passée au sol, et plus haut décollement, une fois lancé. */
function mesurer(j: Joueur): { auSol(): number; leve: number } {
  let [n, sol] = [0, 0];
  const m = { auSol: () => sol / Math.max(1, n - 60), leve: 0 };
  const pas = j.pas.bind(j);
  j.pas = (...a) => {
    pas(...a);
    if (++n <= 60) return;
    if (j.auSol) sol++;
    m.leve = Math.max(m.leve, PAROI - length(j.etat.p));
  };
  return m;
}

function dedans(p: Vec3): Joueur {
  const j = new Joueur(monde, 'graine', p);
  j.haut = scale(normalize(p), -1);
  return j;
}

describe('Graine : le cocon', () => {
  it('l’éclairement est celui de la fiche', () => {
    expect(eclairementGraine(rails, 900)).toBeLessThan(4.6);
    expect(Math.abs(eclairementGraine(rails, 1140) - 4.6)).toBeLessThan(0.5);
    expect(Math.abs(eclairementGraine(rails, 1215) - 6.9)).toBeLessThan(0.5);
    expect(Math.abs(eclairementGraine(rails, 1290) - 6)).toBeLessThan(0.5);
  });

  it('60 anneaux ; aucun passage de plus d’un mètre avant 19:00 ni après 21:30', () => {
    const p = o.pieces(1215);
    expect(p.sangles.length + p.cordes.length).toBe(60);
    for (const t of [0, 300, 900, 1139, 1140, 1290, 1291, 1319]) {
      const j = jours(t);
      expect(j.seuil, `Seuil à ${t}`).toBeLessThan(1);
      expect(j.ailleurs, `ailleurs à ${t}`).toBeLessThan(1);
      expect(largeurPassageSeuil(rails, t)).toBeLessThan(1);
    }
  });

  it('entre les deux, le Seuil fait plus de six mètres, et lui seul laisse passer', () => {
    for (const t of [1160, 1170, 1215, 1275]) expect(jours(t).seuil).toBeGreaterThan(6);
    // Même au milieu du geste, nulle part un corps de 0,6 m ne passe entre deux brins.
    for (let t = 1140; t <= 1156; t += 0.5) expect(jours(t).ailleurs, `${t}`).toBeLessThan(0.55);
    for (let t = 1279; t <= 1291; t += 0.5) expect(jours(t).ailleurs, `${t}`).toBeLessThan(0.55);
  });

  it('le geste est continu : d’une image à l’autre, rien ne saute', () => {
    for (const [a, b] of [
      [1139, 1157],
      [1279, 1291.5],
    ] as const)
      // prettier-ignore
      for (let t = a; t < b; t += 1 / 30) {
        const [x, y] = [sanglesCocon(rails, t), sanglesCocon(rails, t + 1 / 30)];
        x.forEach((s, i) => {
          const d = Math.hypot(s.rho - y[i]!.rho, s.y - y[i]!.y) + Math.abs(s.w - y[i]!.w);
          expect(d, `anneau ${i} à ${t}`).toBeLessThan(0.25);
        });
      }
  });

  it('le champ de contact ne surestime jamais la distance', () => {
    let n = 7;
    const h = (): number => ((n = (n * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let i = 0; i < 20000; i++) {
      const p = v3(h() * 62, h() * 62, h() * 62);
      const q = add(p, scale(normalize(v3(h(), h(), h())), 0.3));
      // Si q est hors matière à sa distance annoncée, p ne peut être plus loin que d(q) + 0,3.
      const [a, b] = [o.sdf(p, 1200), o.sdf(q, 1200)];
      if (b < 0.05) expect(a, JSON.stringify(p)).toBeLessThan(0.36);
    }
  });
});

describe('Graine : la pesanteur', () => {
  const g = (p: Vec3): Vec3 =>
    graviteLocale(monde, { corps: 'graine', p, v: v3(), q: { x: 0, y: 0, z: 0, w: 1 } }, 1215);

  it('nulle au centre, vers la paroi dedans, au plus 2,5 m/s²', () => {
    expect(length(g(v3()))).toBeLessThan(0.05);
    for (const d of [v3(1, 0, 0), v3(0, 1, 0), normalize(v3(1, -1, 1))])
      for (const r of [10, 24, 40, 56.9]) {
        const a = g(scale(d, r));
        expect(dot(a, d)).toBeGreaterThan(0);
        expect(length(a)).toBeLessThan(2.5);
      }
  });

  it('dehors, elle attire toujours', () => {
    const a = g(v3(0, 62, 0));
    expect(a.y).toBeLessThan(-5);
  });

  it('on entre à pied par le Seuil, on se retourne, on se pose dedans sans blessure', () => {
    const j = new Joueur(monde, 'graine', place(58.4, 9 / PAROI, 0));
    let t = 1170;
    for (; t < 1180; t += DT) {
      const c = commandesJoueurNeutres();
      const d = sub(v3(-6, 56.5, 0), j.etat.p);
      const plan = sub(d, scale(j.haut, dot(d, j.haut)));
      if (length(plan) > 0.5) {
        j.cap = normalize(plan);
        c.deplacement.y = 1;
      }
      j.pas(DT, t, c);
    }
    expect(j.mort).toBeNull();
    expect(j.blessure).toBe(0);
    expect(j.auSol).toBe(true);
    expect(length(j.etat.p)).toBeLessThan(PAROI + 0.05);
    expect(dot(j.haut, normalize(j.etat.p))).toBeLessThan(-0.99);
  });

  it('on marche sur la face interne et sur le dos du cocon sans rebondir, au pas et en courant', () => {
    const tour = (r: number): Vec3[] =>
      Array.from({ length: 13 }, (_, i) => place(r, 0.6 + i * 0.15, 1));
    for (const r of [PAROI, 58.2])
      for (const allure of [1, 0.4]) {
        const [points, dans] = [tour(r), r === PAROI];
        const j = dans ? dedans(points[0]!) : new Joueur(monde, 'graine', points[0]!);
        const m = mesurer(j);
        expect(suivre(j, points, 1175, allure), `r ${r}, allure ${allure}`).not.toBeNull();
        expect(m.auSol(), `r ${r}, allure ${allure}`).toBeGreaterThan(dans ? 0.95 : 0.8);
        if (dans) expect(m.leve).toBeLessThan(0.1);
        expect(j.blessure).toBe(0);
      }
  });

  it('resté dans le passage à 21:30, on est repoussé d’un côté, jamais broyé', () => {
    for (const r of [56.6, 57.4, 58.4]) {
      const j = new Joueur(monde, 'graine', v3(1.5, r, 0));
      if (r < 57.2) j.haut = v3(0, -1, 0);
      for (let t = 1284; t < 1293; t += DT) j.pas(DT, t, commandesJoueurNeutres());
      expect(j.mort, `r ${r}`).toBeNull();
      expect(o.sdf(j.etat.p, 1293), `r ${r}`).toBeGreaterThan(-0.05);
    }
  });
});

describe('Graine : le Métier', () => {
  it('chaque perle est à la place que donne Rails, à toute heure', () => {
    for (const t of [0, 7.3, 612.5, 899, 1140, 1215.25, 1319]) {
      const perles = new Map(o.tissu.perles(t).map((x) => [x.id, x.p]));
      for (const id of rails.ids) {
        if (!rails.visible(id, t)) continue;
        const [p, q] = [perles.get(id)!, projeterSurMetier(rails.position(id, t))];
        expect(Math.hypot(p.x - q.x, p.z - q.z), `${id} à ${t}`).toBeLessThan(1e-6);
      }
    }
  });

  it('le tissu avance avec l’heure : rien de l’avenir ne se montre ni ne se touche', () => {
    const { tissu } = o;
    expect(tissu.tisses(0)).toBe(0);
    for (const t of [30, 612, 1215]) {
      const n = tissu.tisses(t);
      expect(tissu.brins[n - 1]!.t).toBeLessThanOrEqual(t);
      expect(tissu.brins[n]!.t).toBeGreaterThan(t);
    }
    // Un brin tissé se touche ; le même, une minute avant, n'existe pas.
    const b = tissu.brins.find((x) => x.id === 'derive' && x.t === 1200)!;
    const p = scale(add(b.a, b.b), 0.5);
    expect(tissu.sdf(p, 1201)).toBeLessThan(0);
    expect(tissu.sdf(p, 1100)).toBeGreaterThan(0);
  });

  it('Cendre s’arrête à 15:00 dans l’étoffe', () => {
    const fil = o.tissu.brins.filter((b) => b.id === 'cendre');
    expect(Math.max(...fil.map((b) => b.t))).toBeLessThanOrEqual(900);
    expect(o.tissu.perles(1000).some((x) => x.id === 'cendre')).toBe(false);
  });

  it('le joueur y laisse son fil, une place par seconde, effacé au réveil', () => {
    const { tissu } = o;
    tissu.effacer();
    for (let t = 0; t < 60; t += 1 / 60) tissu.noter(t, rails.position('osier', t));
    expect(tissu.trace.length).toBeGreaterThanOrEqual(59);
    expect(tissu.trace.length).toBeLessThanOrEqual(60);
    const { p, t } = tissu.trace[30]!;
    const q = tissu.place('osier', t);
    expect(length(sub(p, q))).toBeLessThan(1e-6);
    o.reinitialiser();
    expect(tissu.trace).toHaveLength(0);
  });
});

describe('Graine : les lieux de la paroi', () => {
  const lieu = o.lieux;

  it('on arrive à pied dans chaque lieu, depuis l’équateur, et l’on y tient debout', () => {
    for (const id of ['gr3', 'gr4', 'gr5', 'gr6']) {
      const but = lieu.get(id)!;
      const az = Math.atan2(but.z, but.x);
      const th = Math.acos(but.y / PAROI);
      const de = id === 'gr5' ? th + 0.2 : th - 0.25;
      const pas = Array.from({ length: 5 }, (_, i) => place(PAROI, de + ((th - de) * (i + 1)) / 5, az)); // prettier-ignore
      const j = dedans(place(PAROI, de, az));
      expect(suivre(j, pas, 1175), id).not.toBeNull();
      expect(length(sub(j.etat.p, but)), id).toBeLessThan(2);
      expect(j.blessure).toBe(0);
    }
  });

  it('dans le Cocon intérieur, on circule entre les brins, d’un bout à l’autre', () => {
    const { brins } = o.chambres;
    // L'allée entre deux brins épais, au ras de la paroi.
    const allee = brins[1]!.map((b, i) => {
      const c = brins[2]![i]!;
      return scale(normalize(add(b.a, c.a)), PAROI);
    });
    const j = dedans(allee[0]!);
    expect(suivre(j, allee.slice(1), 1175)).not.toBeNull();
    expect(j.blessure).toBe(0);
  });

  it('tout ce qui est dessiné se touche', () => {
    const { fils, motifs, brins } = o.chambres;
    for (const s of [...o.fils, ...fils, ...motifs.flat(), ...brins.flat()]) {
      const m = scale(add(s.a, s.b), 0.5);
      if (length(m) < 60) expect(o.sdf(m, 1215)).toBeLessThan(0);
    }
    for (const b of o.passerelles) expect(o.sdf(b.c, 1215)).toBeLessThan(0);
  });
});
