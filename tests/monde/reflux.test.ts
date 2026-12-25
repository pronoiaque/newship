import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { JOUEUR, REFLUX } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { poserLieux } from '../../src/jeu/lieux';
import { type Piece, poseEn } from '../../src/monde/mobiles';
import { Monde } from '../../src/monde/monde';
import { placerSupport } from '../../src/monde/supports';
import { qRot } from '../../src/physics/quat';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  sub,
  v3,
} from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const f = monde.formes.get('reflux')!;
const o = f.reflux!;
const { pont, cite, cirque, horloge } = o.sol;
const DT = 1 / 60;
const lieux = poserLieux(u, monde).filter((l) => l.corps === 'reflux');
const lieu = (id: string): Vec3 => lieux.find((l) => l.id === id)!.p;
const alt = (p: Vec3): number => length(p) - 400;

const coins = (x: Piece, t: number, marge = 0): Vec3[] => {
  const { p, q } = poseEn(x, t);
  const out: Vec3[] = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      for (const c of [-1, 1])
        out.push(add(p, qRot(q, v3(a * (x.demi.x + marge), b * (x.demi.y + marge), c * (x.demi.z + marge))))); // prettier-ignore
  return out;
};

/** De combien deux boîtes s'enfoncent l'une dans l'autre (m), par les axes séparateurs. */
function penetration(a: Piece, b: Piece, t: number): number {
  const [pa, pb] = [poseEn(a, t), poseEn(b, t)];
  const d = sub(pb.p, pa.p);
  if (length(d) > length(a.demi) + length(b.demi)) return 0;
  const axes = (q: typeof pa.q): Vec3[] => [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)].map((e) => qRot(q, e)); // prettier-ignore
  const [A, B] = [axes(pa.q), axes(pb.q)];
  const essais = [...A, ...B, ...A.flatMap((x) => B.map((y) => cross(x, y)))];
  let min = Infinity;
  for (const e of essais) {
    const l = length(e);
    if (l < 1e-3) continue;
    const n = scale(e, 1 / l);
    const r = (X: Vec3[], h: Vec3): number => Math.abs(dot(X[0]!, n)) * h.x + Math.abs(dot(X[1]!, n)) * h.y + Math.abs(dot(X[2]!, n)) * h.z; // prettier-ignore
    min = Math.min(min, r(A, a.demi) + r(B, b.demi) - Math.abs(dot(d, n)));
    if (min <= 0) return 0;
  }
  return min;
}

/** Marche ou court vers les points l'un après l'autre. Rend le joueur et l'heure d'arrivée. */
function suivre(j: Joueur, pts: readonly Vec3[], t0: number, tMax: number, courir = true): number {
  let k = 0;
  let t = t0;
  for (; t < tMax && !j.mort && k < pts.length; t += DT) {
    const v = sub(pts[k]!, j.etat.p);
    const plat = sub(v, scale(j.haut, dot(v, j.haut)));
    if (length(plat) < 1.2) {
      k++;
      continue;
    }
    j.cap = normalize(plat);
    j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 }, courir });
  }
  return k === pts.length ? t : Infinity;
}
const surPont = (x: number, z = 0): Vec3 => pont.pt(x, z, 0.1);

describe('Reflux : les pièces mobiles', () => {
  const { pieces } = o.mobiles;

  it('leur position est continue : jamais plus de 40 cm par image', () => {
    let pire = 0;
    for (const x of pieces)
      for (const j of x.trajets)
        for (let t = j.t0 - DT; t < j.t1 + DT; t += DT)
          pire = Math.max(pire, length(sub(poseEn(x, t + DT).p, poseEn(x, t).p)));
    expect(pire).toBeLessThan(0.4);
    expect(pire).toBeGreaterThan(0.3);
  });

  it('un éclat fait une vraie chute, lue à l’envers', () => {
    const j = pieces.find((x) => x.site === 'cite' && x.trajets[0]?.genre === 'chute' && x.trajets[0].t1 === 1319)!.trajets[0]!; // prettier-ignore
    const x = pieces.find((q) => q.trajets[0] === j)!;
    const n = normalize(j.a.p);
    const h = (t: number): number => dot(poseEn(x, t).p, n);
    const e = 0.02;
    // En vol, l'accélération est la pesanteur ; au sommet, la vitesse est nulle.
    for (let t = j.t0 + 0.1; t < j.t1 - REFLUX.glisse_s - 0.1; t += 0.1)
      expect((h(t + e) - 2 * h(t) + h(t - e)) / (e * e)).toBeCloseTo(-REFLUX.chute_ms2, 1);
    const sommet = j.t1 - REFLUX.glisse_s;
    expect(Math.abs(h(sommet) - h(sommet - e)) / e).toBeLessThan(0.2);
  });

  it('l’index rend la même distance qu’un test de toutes les pièces, en en lisant très peu', () => {
    const sd = (x: Piece, p: Vec3, t: number): number => {
      const { p: c, q } = poseEn(x, t);
      const l = qRot({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, sub(p, c));
      const e = [Math.abs(l.x) - x.demi.x, Math.abs(l.y) - x.demi.y, Math.abs(l.z) - x.demi.z];
      return Math.hypot(...e.map((k) => Math.max(k, 0))) + Math.min(Math.max(...e), 0);
    };
    const avant = o.mobiles.lues;
    let n = 0;
    for (let i = 0; i < 260; i++) {
      const s = [cite, pont, cirque, horloge][i % 4]!;
      const p = s.pt(((i * 37) % 90) - 45, ((i * 53) % 80) - 40, ((i * 7) % 26) - (s === pont ? 28 : 0)); // prettier-ignore
      const t = (i * 131.7) % 1320;
      const vrai = Math.min(...pieces.map((x) => sd(x, p, t)));
      const lu = o.mobiles.sdf(p, t);
      if (vrai < 5) expect(lu).toBeCloseTo(vrai, 6);
      expect(lu).toBeLessThan(vrai + 1e-6);
      n++;
    }
    expect((o.mobiles.lues - avant) / n).toBeLessThan(pieces.length / 20);
  });

  it.each([
    ['à la fin de la boucle', 1319.9, ['cite', 'champ', 'horloge']],
    ['quand le Pont est entier', 1000, ['pont', 'champ']],
  ] as const)('aucune pièce posée n’en traverse une autre, %s', (_, t, sites) => {
    const posees = pieces.filter((x) => (sites as readonly string[]).includes(x.site) && !x.tourne && x.trajets.every((j, k) => (k === 0 ? t >= j.t1 : t <= j.t0))); // prettier-ignore
    expect(posees.length).toBeGreaterThan(100);
    let pire = 0;
    for (let i = 0; i < posees.length; i++)
      for (let k = i + 1; k < posees.length; k++)
        if (posees[i]!.site === posees[k]!.site) pire = Math.max(pire, penetration(posees[i]!, posees[k]!, t)); // prettier-ignore
    expect(pire).toBeLessThan(0.05);
  });

  it('aucune ne se pose sans appui', () => {
    const orphelines: string[] = [];
    for (const x of pieces) {
      const j = x.trajets[0];
      if (!j || j.genre === 'bascule') continue;
      const t = j.t1 + 0.001;
      const enPlace = pieces.filter((y) => y !== x && y.site === x.site && (!y.trajets.length || t >= y.trajets[0]!.t1) && length(sub(poseEn(y, t).p, j.a.p)) < 9); // prettier-ignore
      const { p, q } = j.a;
      let tenue = false;
      // Un point juste hors de la pièce, sur n'importe quelle face, est dans un appui ou dans le roc.
      for (let a = -1; a <= 1 && !tenue; a += 0.125)
        for (let b = -1; b <= 1 && !tenue; b += 0.125)
          for (const [k, s] of [
            [0, 1],
            [0, -1],
            [1, -1],
            [1, 1],
            [2, 1],
            [2, -1],
          ] as const) {
            // prettier-ignore
            const m = 0.08;
            const e = [a * x.demi.x, a * x.demi.y, a * x.demi.z];
            e[(k + 1) % 3] = [x.demi.x, x.demi.y, x.demi.z][(k + 1) % 3]! * a;
            e[(k + 2) % 3] = [x.demi.x, x.demi.y, x.demi.z][(k + 2) % 3]! * b;
            e[k] = s * ([x.demi.x, x.demi.y, x.demi.z][k]! + m);
            const w = add(p, qRot(q, v3(e[0], e[1], e[2])));
            const dans = (y: Piece): boolean => {
              const g = poseEn(y, t);
              const l = qRot({ x: -g.q.x, y: -g.q.y, z: -g.q.z, w: g.q.w }, sub(w, g.p));
              return Math.abs(l.x) <= y.demi.x && Math.abs(l.y) <= y.demi.y && Math.abs(l.z) <= y.demi.z; // prettier-ignore
            };
            if (enPlace.some(dans) || f.sec!.sdf(w, 0) < 0) tenue = true;
          }
      if (!tenue) orphelines.push(`${x.site} ${j.genre} ${j.t1.toFixed(0)}`);
    }
    expect(orphelines).toEqual([]);
  });

  it('avant leur départ, elles reposent au sol', () => {
    for (const x of pieces) {
      const j = x.trajets[0];
      // Le Pilier vieillit à l'endroit : ses éclats partent d'en haut.
      if (!j || j.genre === 'tombe') continue;
      const bas = Math.min(...coins(x, 0).map((p) => alt(p) - f.hauteur!(normalize(p), 0)));
      // Près de la Bibliothèque, elles sont en tas : au sol, ou sur une autre.
      const surUneAutre = x.site === 'biblio' && coins(x, 0, -0.03).some((p) => pieces.some((y) => {
        const { p: c, q } = poseEn(y, 0);
        const l = qRot({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, sub(add(p, scale(normalize(p), -0.12)), c));
        return y !== x && y.site === 'biblio' && Math.abs(l.x) < y.demi.x && Math.abs(l.y) < y.demi.y && Math.abs(l.z) < y.demi.z;
      })); // prettier-ignore
      if (!surUneAutre) expect(bas, `${x.site} ${j.t1}`).toBeLessThan(0.1);
      expect(alt(poseEn(x, 0).p) - f.hauteur!(normalize(j.de.p), 0)).toBeGreaterThan(-0.3);
    }
  });
});

describe('Reflux : le Pont à rebours', () => {
  /** Plus long trou du tablier (m), relevé tous les 5 cm sur trois lignes. */
  const trou = (t: number): number => {
    let pire = 0;
    for (const z of [-1.6, 0.4, 1.6]) {
      let vide = 0;
      for (let x = REFLUX.pont.depart_m + 0.2; x < 27; x += 0.05) {
        vide = o.mobiles.sdf(pont.pt(x, z, -0.1), t) > 0 ? vide + 0.05 : 0;
        pire = Math.max(pire, vide);
      }
    }
    return pire;
  };

  it('entier de 15:00 à 19:00, exactement comme pontReflux(t)', () => {
    for (let t = 0; t <= 1320; t += 0.5) expect(o.pontEntier(t), `${t}`).toBe(monde.ev.pontReflux(t)); // prettier-ignore
    for (const t of [899.99, 900, 1140, 1140.01]) expect(o.pontEntier(t)).toBe(monde.ev.pontReflux(t)); // prettier-ignore
  });

  it.each([900, 1020, 1139])('à %d s, aucun trou de plus de 30 cm', (t) => {
    expect(trou(t)).toBeLessThan(0.3);
  });

  it('à 14:30, il en a un ; à 20:00, il n’en reste que les amorces', () => {
    expect(trou(870)).toBeGreaterThan(3);
    expect(trou(1200)).toBeGreaterThan(50);
  });

  it('le vrai joueur le traverse à 15:00 jusque dans la porte', () => {
    const j = new Joueur(monde, 'reflux', surPont(-44));
    const t = suivre(j, [surPont(-36), surPont(0), surPont(30)], 900, 930);
    expect(j.mort).toBeNull();
    expect(t).toBeLessThan(912);
    expect(pont.local(normalize(j.etat.p)).x).toBeGreaterThan(28);
    expect(Math.abs(alt(j.etat.p) - pont.h)).toBeLessThan(0.4);
  });

  it('à 14:30, il tombe par le trou', () => {
    const j = new Joueur(monde, 'reflux', surPont(-44));
    suivre(j, [surPont(-36), surPont(0), surPont(30)], 870, 885);
    expect(j.mort).toBe('chute');
    expect(alt(j.etat.p) - pont.h).toBeLessThan(-20);
  });

  it('on ressort de la gorge à pied, par ses bouts', () => {
    const j = new Joueur(monde, 'reflux', pont.pt(14, 40, 0));
    j.etat.p = scale(pont.dir(14, 40), 400.1 + f.hauteur!(pont.dir(14, 40), 0));
    const pts = [60, 80, 100, 118].map((z) => pont.pt(-8, z));
    expect(suivre(j, pts, 950, 985)).toBeLessThan(985);
    expect(alt(j.etat.p) - pont.h).toBeGreaterThan(-6);
  });
});

describe('Reflux : la Cité et ses dalles', () => {
  it('trente-deux dalles, une toutes les 38 s au moins, à la vitesse d’un treuil', () => {
    expect(o.dalles.length).toBeGreaterThan(24);
    for (const [k, d] of o.dalles.entries()) {
      if (k) expect(d.t0 - o.dalles[k - 1]!.t0).toBeGreaterThan(37);
      expect(d.t1).toBeLessThan(1320);
      expect(d.haut / (d.t1 - d.t0)).toBeLessThan(REFLUX.levage_ms);
    }
  });

  it.each([0, 9, 23, 31])(
    'dalle %d : le joueur debout monte avec elle, au sol, à 5 cm près',
    (k) => {
      const d = o.dalles[k]!;
      const j = new Joueur(monde, 'reflux', add(poseEn(d.piece, d.t0 - 3).p, scale(normalize(d.piece.depart.p), 0.3))); // prettier-ignore
      const n = normalize(d.piece.depart.p);
      let decolle = 0;
      let pire = 0;
      const h0 = alt(j.etat.p);
      for (let t = d.t0 - 3; t < d.t1 + 2; t += DT) {
        j.pas(DT, t, commandesJoueurNeutres());
        if (t < d.t0 - 1) continue;
        const dessus = dot(sub(j.etat.p, poseEn(d.piece, t).p), n) - d.piece.demi.y;
        pire = Math.max(pire, Math.abs(dessus));
        if (!j.auSol) decolle++;
      }
      expect(j.mort).toBeNull();
      expect(j.blessure).toBe(0);
      expect(decolle).toBe(0);
      expect(pire).toBeLessThan(0.05);
      expect(alt(j.etat.p) - h0).toBeGreaterThan(d.haut - 0.4);
    },
  );

  it('on marche sur une dalle qui monte, et l’on en saute avec son élan', () => {
    const d = o.dalles[31]!;
    const n = normalize(d.piece.depart.p);
    const j = new Joueur(monde, 'reflux', add(d.piece.depart.p, scale(n, 0.3)));
    let t = d.t0 - 1;
    const c0 = d.piece.depart;
    const place = (): Vec3 => sub(j.etat.p, poseEn(d.piece, t).p);
    j.cap = qRot(c0.q, v3(0, 0, 1));
    for (; t < d.t0 + 3; t += DT) j.pas(DT, t, commandesJoueurNeutres());
    const avant = place();
    for (const fin = t + 0.3; t < fin; t += DT)
      j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
    const pas = dot(sub(place(), avant), qRot(c0.q, v3(0, 0, 1)));
    expect(pas).toBeGreaterThan(0.8);
    expect(j.auSol).toBe(true);
    j.pas(DT, t, { ...commandesJoueurNeutres(), sauter: true });
    expect(dot(j.etat.v, n)).toBeGreaterThan(JOUEUR.saut + REFLUX.levage_ms - 0.4);
  });

  it('on passe à pied d’un sol de ville à une dalle au repos', () => {
    const d = o.dalles[5]!;
    const l = cite.local(normalize(d.piece.depart.p));
    const j = new Joueur(monde, 'reflux', cite.pt(l.x, l.z + 5, 0.2));
    expect(suivre(j, [d.piece.depart.p], 5, 12, false)).toBeLessThan(12);
  });

  it('elle n’est entière qu’à la dernière minute', () => {
    const pierres = o.mobiles.pieces.filter((x) => x.site === 'cite' && x.matiere === 'craie');
    const reste = (t: number): number => pierres.filter((x) => x.trajets.some((j) => j.t1 > t)).length; // prettier-ignore
    expect(reste(0)).toBeGreaterThan(150);
    expect(reste(1318)).toBe(1);
    expect(reste(1319)).toBe(0);
  });
});

describe('Reflux : le danger des éclats', () => {
  const hautes = o.mobiles.pieces.filter((x) => x.site === 'cite' && x.trajets[0]?.genre === 'chute' && dot(sub(x.trajets[0].a.p, x.trajets[0].de.p), normalize(x.trajets[0].a.p)) > 24); // prettier-ignore

  it('debout sur une pierre qui part de haut, on n’y survit pas', () => {
    const x = hautes[0]!;
    const j = x.trajets[0]!;
    const n = normalize(j.de.p);
    const joueur = new Joueur(monde, 'reflux', add(j.de.p, scale(n, length(x.demi))));
    for (let t = j.t0 - 2; t < j.t0 + 0.2; t += DT) joueur.pas(DT, t, commandesJoueurNeutres());
    expect(joueur.mort).toBe('pierre');
  });

  it('à cinq mètres d’elle, il ne se passe rien', () => {
    const x = hautes[0]!;
    const j = x.trajets[0]!;
    const l = cite.local(normalize(j.de.p));
    const joueur = new Joueur(monde, 'reflux', cite.pt(l.x + 5, l.z, 0.2));
    for (let t = j.t0 - 2; t < j.t0 + 1; t += DT) joueur.pas(DT, t, commandesJoueurNeutres());
    expect(joueur.mort).toBeNull();
    expect(joueur.blessure).toBe(0);
  });
});

describe('Reflux : le Champ de débris et l’Horloge', () => {
  it('une volée de trois pierres toutes les 40 s, toute la boucle', () => {
    const t1 = o.mobiles.pieces.filter((x) => x.site === 'champ' && x.trajets.length).map((x) => x.trajets[0]!.t1); // prettier-ignore
    expect(t1).toHaveLength(96);
    for (let t = 40; t < 1260; t += 40)
      expect(t1.filter((x) => x > t && x <= t + 40)).toHaveLength(3);
  });

  it('on entre à pied dans le cirque', () => {
    const j = new Joueur(monde, 'reflux', cirque.pt(82, 0, 2));
    j.etat.p = scale(cirque.dir(82, 0), 400.1 + f.hauteur!(cirque.dir(82, 0), 0));
    expect(suivre(j, [cirque.pt(40, 0)], 2, 18)).toBeLessThan(18);
  });

  it('les stèles couchées sont les minutes qui restent ; l’aiguille passe au repère à la minute', () => {
    const steles = o.mobiles.pieces.filter((x) => x.trajets[0]?.genre === 'bascule');
    const couchees = (t: number): number => steles.filter((x) => Math.abs(dot(qRot(poseEn(x, t).q, v3(0, 1, 0)), normalize(poseEn(x, t).p))) < 0.5).length; // prettier-ignore
    for (const t of [0, 61, 596, 601, 905, 1261]) expect(couchees(t)).toBe(Math.ceil((1320 - t) / 60)); // prettier-ignore
    const aiguille = o.mobiles.pieces.find((x) => x.tourne)!;
    const c = aiguille.tourne!.centre;
    const cap = (t: number): Vec3 => normalize(sub(poseEn(aiguille, t).p, c));
    expect(dot(cap(0), cap(480))).toBeCloseTo(1, 5);
    // Elle recule : à l'envers de l'aiguille d'une montre, vue d'en haut.
    expect(dot(cross(cap(0), cap(5)), aiguille.tourne!.axe)).toBeLessThan(0);
  });
});

describe('Reflux : l’Archive inversée', () => {
  it('sa galerie reste sous la roche, et rien d’autre n’y mène', () => {
    for (const p of o.archive.galerie.slice(2))
      expect(f.hauteur!(normalize(p), 0) - alt(p)).toBeGreaterThan(6);
    expect(length(sub(lieu('re3'), o.archive.rotonde))).toBeLessThan(0.1);
  });

  it('de la Cité à l’Archive par le Pont, en partant à 15:00', () => {
    const depart = cite.pt(-2, 6, 0.2);
    const j = new Joueur(monde, 'reflux', depart);
    // Par la rue entre deux rangs de tours, puis le long de la gorge jusqu'à la tête du Pont.
    const l = cite.local(normalize(surPont(-46, -16)));
    const rue = l.x > 0 ? 58 : -58;
    const pts = [cite.pt(rue * 0.5, 0), cite.pt(rue, 0), surPont(-46, -16), surPont(-38), surPont(27), ...o.archive.galerie.slice(1)]; // prettier-ignore
    const t = suivre(j, pts, 900, 1139);
    expect(j.mort).toBeNull();
    expect(t).toBeLessThan(1020);
    expect(length(sub(j.etat.p, lieu('re3')))).toBeLessThan(3);
  }, 60000);
});

describe('Reflux : le sol et sa mémoire', () => {
  it('les lieux critiques se posent sur un sol libre, et leurs objets sur ce qui ne bouge pas', () => {
    for (const id of ['re1', 're2', 're3', 're4', 're6']) {
      const l = lieux.find((x) => x.id === id)!;
      const haut = normalize(l.p);
      for (const t of [0, 450, 1000, 1319]) expect(f.sdf(add(l.p, scale(haut, 1)), t), `${id} à ${t}`).toBeGreaterThan(0.5); // prettier-ignore
      const s = placerSupport(f.sec!, l);
      for (let t = 0; t < 1320; t += 15) expect(o.mobiles.sdf(add(s.p, scale(s.haut, 0.6)), t), `support ${id} à ${t}`).toBeGreaterThan(0.3); // prettier-ignore
    }
  });

  it('des terrasses à bord net, mais plus de 85 % du sol se marche', () => {
    let raides = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N;
      const r = Math.sqrt(1 - y * y);
      const d = { x: r * Math.cos(i * 2.399963), y, z: r * Math.sin(i * 2.399963) };
      const a = normalize(cross(d, Math.abs(d.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)));
      const b = cross(d, a);
      const h = (e: Vec3, k: number): number => f.hauteur!(normalize(add(d, scale(e, k / 400))), 0);
      const g = Math.hypot(h(a, 0.3) - h(a, -0.3), h(b, 0.3) - h(b, -0.3)) / 0.6;
      if (g > Math.tan((JOUEUR.penteMarche_deg * Math.PI) / 180)) raides++;
    }
    expect(raides / N).toBeLessThan(0.15);
    expect(raides / N).toBeGreaterThan(0.03);
  });

  it('le champ ne ment pas près des parois de la gorge', () => {
    let faux = 0;
    for (let x = -36; x <= 36; x += 4)
      for (const z of [-90, -40, 0, 30])
        for (let h = -28; h <= 14; h += 6) {
          const p = pont.pt(x, z, h);
          const s = f.sec!.sdf(p, 0);
          if (s < 0.5) continue;
          for (let i = 0; i < 20; i++) {
            const y = 1 - (2 * (i + 0.5)) / 20;
            const r = Math.sqrt(1 - y * y);
            const d = { x: r * Math.cos(i * 2.399963), y, z: r * Math.sin(i * 2.399963) };
            if (f.sec!.sdf(add(p, scale(d, s * 0.9)), 0) < -0.05) faux++;
          }
        }
    expect(faux).toBe(0);
  });

  it('il ne rougeoie qu’à partir de 20:00, en commençant par la face que la supernova frappera', () => {
    const s = o.versSoleil;
    const face = s;
    const dos = scale(s, -1);
    expect(o.chaleur(face, 1199)).toBe(0);
    expect(o.chaleur(face, 1230)).toBeGreaterThan(0.4);
    expect(o.chaleur(dos, 1230)).toBe(0);
    expect(o.chaleur(dos, 1319)).toBeGreaterThan(0.6);
    expect(o.chaleur(cite.n, 1290)).toBeGreaterThan(0.3);
  });

  it('au plus chaud, l’air s’use trois fois plus vite', () => {
    const use = (t: number): number => {
      const d = cirque.dir(82, 0);
      const j = new Joueur(monde, 'reflux', scale(d, 400.2 + f.hauteur!(d, 0)));
      for (let k = 0; k < 60; k++) j.pas(DT, t, commandesJoueurNeutres());
      return JOUEUR.o2_s - j.o2;
    };
    expect(use(1100)).toBeCloseTo(1, 1);
    expect(use(1315)).toBeGreaterThan(2.5);
  });
});
