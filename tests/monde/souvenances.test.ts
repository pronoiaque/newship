import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { beforeEach, describe, expect, it } from 'vitest';
import contenu from '../../content/souvenances.json';
import universe from '../../content/universe.json';
import { SOUVENANCES as S } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { lireSouvenances } from '../../src/content/schemaSouvenances';
import { poserLieux } from '../../src/jeu/lieux';
import { Monde } from '../../src/monde/monde';
import { NB_POINTS, filVide, tracer } from '../../src/monde/souvenances/fil';
import { GESTES_SOUVENANCE, cibles } from '../../src/monde/souvenances/gestes';
import type { Lecteur } from '../../src/monde/souvenances/place';
import { CORPS, poser } from '../../src/monde/souvenances/squelette';
import { type Silhouette, Souvenances } from '../../src/monde/souvenances/souvenances';
import type { SceneMuette } from '../../src/monde/souvenances/types';
import { type Support, placerSupports } from '../../src/monde/supports';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { qConj, qRot } from '../../src/physics/quat';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { VueSouvenances } from '../../src/rendu/souvenances';

const monde = new Monde(universe as unknown as Universe);
const fichier = lireSouvenances(contenu);
const supports = placerSupports(poserLieux(monde.univers, monde), (c) => monde.formes.get(c));
const support = (lieu: string): Support => supports.find((s) => s.lieu === lieu)!;
const graine = monde.formes.get('graine')!.graine!;
const jouees = fichier.scenes.filter((s) => s.etat === 'jouée');
const scene = (lieu: string): SceneMuette => jouees.find((s) => s.lieu === lieu)!;
const DT = 1 / 60;
let souv: Souvenances;

beforeEach(() => {
  souv = new Souvenances({ forme: (c) => monde.formes.get(c), supports }, fichier);
  graine.reinitialiser();
});

const lecteur = (j: Joueur): Lecteur => ({ corps: j.etat.corps, p: j.etat.p, oeil: j.oeil(), regard: j.regard() }); // prettier-ignore

/** Tourne le vrai joueur vers un point. */
function regarder(j: Joueur, but: Vec3): void {
  const v = sub(but, j.oeil());
  const h = dot(v, j.haut);
  const plat = sub(v, scale(j.haut, h));
  if (length(plat) > 0.05) j.cap = normalize(plat);
  j.site = Math.atan2(h, length(plat));
}

/** Le vrai joueur, debout sur ce sol, le regard vers `but`. */
function debout(corps: string, p: Vec3, haut: Vec3, but: Vec3): Joueur {
  const j = new Joueur(monde, corps, add(p, scale(haut, 0.05)));
  j.poserSur(corps, add(p, scale(haut, 0.05)));
  j.haut = haut;
  regarder(j, but);
  return j;
}

/** Une image de jeu : le joueur marche vers `but`, les Souvenances suivent. */
function image(j: Joueur, t: number, but: Vec3 | null, enLecture = false): void {
  const c = commandesJoueurNeutres();
  if (but) {
    regarder(j, add(but, scale(j.haut, 1.4)));
    c.deplacement.y = 1;
  }
  if (!enLecture) j.pas(DT, t, c);
  souv.pas(DT, t, lecteur(j), enLecture);
}

/** Marche jusqu'à ce que `fini`, ou `max` secondes ; rend l'heure. */
function marcher(
  j: Joueur,
  t0: number,
  but: () => Vec3 | null,
  max: number,
  fini = (): boolean => false,
): number {
  // prettier-ignore
  let t = t0;
  for (let i = 0; i < max / DT && !fini(); i++) image(j, (t += DT), but());
  return t;
}

const voir = (id: string): Silhouette | undefined => souv.visibles.find((x) => x.id === id);

/** Place d'un point d'une scène dans le corps. */
const dans = (sc: SceneMuette, x: number, y: number, z: number): Vec3 => {
  const r = souv.repere(sc)!;
  return add(r.p, qRot(r.q, v3(x, sc.sol_m + y, z)));
};
/** Le joueur dans une scène, tourné vers un autre de ses points. */
const temoin = (sc: SceneMuette, [x, z]: [number, number], [bx, bz]: [number, number]): Joueur =>
  debout(sc.corps, dans(sc, x, 0, z), qRot(souv.repere(sc)!.q, v3(0, 1)), dans(sc, bx, 1.5, bz));

const fil = filVide();
/** De combien le fil entre dans la matière, au pire (m, négatif). */
const marge = (x: Silhouette, t: number): number => {
  const f = monde.formes.get(x.corps)!;
  let [pire, centre, libre] = [0, v3(), 0];
  for (const p of points(x)) {
    // Le champ ne surestime jamais : autour d'un point libre, toute la boule l'est.
    if (length(sub(p, centre)) < libre) continue;
    [centre, libre] = [p, f.sdf(p, t)];
    pire = Math.min(pire, libre);
  }
  return pire;
};
/** Points visibles du fil, dans le repère du corps. */
function points(x: Silhouette): Vec3[] {
  tracer(x.cibles, x.fil, fil);
  const r: Vec3[] = [];
  for (let i = 0; i < NB_POINTS; i++)
    if (fil.k[i]! > 0.05)
      r.push(add(x.p, qRot(x.q, v3(fil.p[3 * i], fil.p[3 * i + 1], fil.p[3 * i + 2]))));
  return r;
}

describe('Souvenances : la silhouette', () => {
  const phase = (t: number): Parameters<typeof cibles>[1] => ({ t, u: (t % 10) / 10, pas: 0.6 * t, tourne: 0.5 }); // prettier-ignore

  it('les membres gardent leur longueur, quel que soit le geste', () => {
    for (const g of GESTES_SOUVENANCE)
      for (let t = 0; t < 12; t += 0.4) {
        const s = poser(cibles(g, phase(t)));
        for (const i of [0, 1] as const) {
          const l = (a: Vec3, b: Vec3): number => length(sub(a, b));
          expect(l(s.epaules[i], s.coudes[i]), g).toBeCloseTo(CORPS.bras, 3);
          expect(l(s.coudes[i], s.mains[i]), g).toBeCloseTo(CORPS.avantBras, 3);
          expect(l(s.hanches[i], s.genoux[i]), g).toBeCloseTo(CORPS.cuisse, 3);
          expect(l(s.genoux[i], s.pieds[i]), g).toBeCloseTo(CORPS.tibia, 3);
        }
      }
  });

  it('un seul fil : continu, de 2,6 à 3 m de haut, les pieds au sol, sans à-coup', () => {
    const avant = new Float32Array(3 * NB_POINTS);
    for (const g of GESTES_SOUVENANCE) {
      for (let t = 0.5; t < 9; t += 1 / 30) {
        const e = { tisse: 1, defait: 0, t, graine: 1, ancre: v3(0, 2, -2), taille: 2.8 };
        const { p, k } = tracer(cibles(g, phase(t)), e, fil);
        let [haut, bas, trou, bond] = [0, 9, 0, 0];
        for (let i = 0; i < NB_POINTS; i++) {
          const [x, y, z] = [p[3 * i]!, p[3 * i + 1]!, p[3 * i + 2]!];
          haut = Math.max(haut, y);
          bas = Math.min(bas, y);
          if (i && k[i]! > 0.05 && k[i - 1]! > 0.05)
            trou = Math.max(trou, Math.hypot(x - p[3 * i - 3]!, y - p[3 * i - 2]!, z - p[3 * i - 1]!)); // prettier-ignore
          const v = Math.hypot(x - avant[3 * i]!, y - avant[3 * i + 1]!, z - avant[3 * i + 2]!);
          bond = Math.max(bond, v);
        }
        expect(bas, `${g} à ${t} s : sous le sol`).toBeGreaterThan(0);
        // D'une épaule à la main, d'une nuque à la tête, il va au plus court.
        expect(trou, `${g} à ${t} s : fil rompu`).toBeLessThan(0.62);
        if (g !== 'assis') expect(haut, g).toBeGreaterThan(2.6);
        expect(haut, g).toBeLessThan(3.05);
        // Aucun point ne bouge de plus de 20 cm en un trentième de seconde.
        if (t > 0.55 && g !== 'couper') expect(bond, `${g} à ${t} s`).toBeLessThan(0.2);
        avant.set(p);
      }
    }
  });

  it('elle se tisse depuis son attache, et se défait tout entière', () => {
    const c = cibles('attendre', phase(1));
    const visibles = (tisse: number, defait: number): number[] => {
      tracer(c, { tisse, defait, t: 1, graine: 2, ancre: v3(0, 2, -2), taille: 2.8 }, fil);
      return [...fil.k].flatMap((x, i) => (x > 0.05 ? [i] : []));
    };
    expect(visibles(0, 0)).toEqual([]);
    const moitie = visibles(0.5, 0);
    expect(moitie[0]).toBe(0);
    expect(moitie.length).toBeGreaterThan(0.3 * NB_POINTS);
    expect(moitie.at(-1)).toBeLessThan(0.7 * NB_POINTS);
    expect(visibles(1, 0).length).toBe(NB_POINTS);
    expect(visibles(1, 0.5).length).toBeLessThan(0.9 * NB_POINTS);
    expect(visibles(1, 1)).toEqual([]);
  });

  it('un seul dessin par silhouette, retiré quand elle disparaît', () => {
    const moteur = new NullEngine();
    const s3d = new Scene(moteur);
    const racine = new TransformNode('corps', s3d);
    const vue = new VueSouvenances(s3d, () => racine);
    const sc = scene('li11');
    for (let s = 0; s < 4; s += 0.2) souv.pas(0, sc.debut_s + s, null, false);
    vue.mettreAJour(souv.visibles, () => dans(sc, 3, 1.6, 0));
    expect(s3d.meshes.length).toBe(sc.figures.length);
    vue.mettreAJour([], () => v3());
    expect(s3d.meshes.length).toBe(0);
    moteur.dispose();
  });
});

describe('Souvenances : les gestes', () => {
  it('Ourdisse, Trame et Lisse se distinguent par ce que font leurs mains', () => {
    const suivre = (
      g: 'tendre' | 'hesiter' | 'enrouler',
    ): { ecart: number; course: number; joint: boolean } => {
      // prettier-ignore
      let [ecart, course, joint] = [0, 0, true];
      let avant: Vec3 | null = null;
      for (let t = 0; t < 7; t += 0.05) {
        const c = cibles(g, { t, u: 0, pas: 0, tourne: 0 });
        const s = poser(c);
        ecart = Math.max(ecart, length(sub(s.mains[0], s.mains[1])));
        if (avant) course += length(sub(s.mains[1], avant));
        avant = s.mains[1];
        if (c.plein.includes(0)) joint = false;
      }
      return { ecart, course, joint };
    };
    // Un fil tendu de plus d'un mètre ; deux bouts jamais noués ; une main qui tourne sans fin.
    const [o, t, l] = [suivre('tendre'), suivre('hesiter'), suivre('enrouler')];
    expect(o.ecart).toBeGreaterThan(1.2);
    expect(o.joint && l.joint).toBe(true);
    expect(t.joint).toBe(false);
    expect(l.course).toBeGreaterThan(4 * Math.max(o.course, t.course));
  });

  it('même seconde, même geste', () => {
    for (const g of GESTES_SOUVENANCE) {
      const f = { t: 4.37, u: 0.4, pas: 2.1, tourne: 0.3 };
      expect(cibles(g, f)).toEqual(cibles(g, f));
    }
  });
});

describe('Souvenances : une douzaine, pas davantage', () => {
  it('six écrits et six scènes ; les trois voix y sont', () => {
    expect(fichier.noeuds.length).toBe(6);
    expect(fichier.scenes.length).toBe(6);
    expect(new Set(fichier.noeuds.map((n) => n.voix)).size).toBe(3);
    expect(fichier.noeuds.filter((n) => n.exception).map((n) => n.lieu)).toEqual(['gr2']);
    for (const n of fichier.noeuds) expect(support(n.lieu), n.lieu).toBeDefined();
  });

  it('une scène jouée a son lieu et son bâtiment ; les autres attendent la Bulle', () => {
    for (const s of fichier.scenes) {
      expect(support(s.lieu).corps, s.id).toBe(s.corps);
      if (s.etat === 'jouée') expect(souv.repere(s), s.id).not.toBeNull();
    }
    const attente = fichier.scenes.filter((s) => s.etat === 'en attente');
    expect(attente.map((s) => s.lieu)).toEqual(['bu4', 'bu8']);
    for (const s of attente) {
      souv.pas(DT, s.debut_s, null, false);
      souv.pas(DT, s.debut_s + 5, null, false);
      expect(souv.visibles).toEqual([]);
    }
  });
});

describe('Souvenances : près d’un écrit', () => {
  const HEURES: Record<string, number> = { es5: 100, ou3: 800, so14: 60, om13: 100, li7: 600 };
  /** Le vrai joueur devant le support, à `d` mètres, de côté de `a` degrés. */
  const devant = (s: Support, d: number, a = 0): Joueur => {
    const [c, k] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
    const cote = v3(s.haut.y * s.face.z - s.haut.z * s.face.y, s.haut.z * s.face.x - s.haut.x * s.face.z, s.haut.x * s.face.y - s.haut.y * s.face.x); // prettier-ignore
    const p = add(s.p, add(scale(s.face, d * c), scale(cote, d * k)));
    return debout(s.corps, p, s.haut, add(s.p, scale(s.haut, 0.9)));
  };

  it.each(Object.keys(HEURES))('%s : l’auteur se tisse à côté, sans toucher à rien', (lieu) => {
    const s = support(lieu);
    const t = HEURES[lieu]!;
    for (const [d, a] of [
      [1.2, 0],
      [2, -60],
      [2, 60],
      [2.8, 0],
    ] as const) {
      // prettier-ignore
      souv.reinitialiser();
      const j = devant(s, d, a);
      souv.lire(lieu, lecteur(j), t);
      image(j, t, null, true);
      const id = `${lieu}-auteur`;
      expect(voir(id), `${d} m, ${a}°`).toBeDefined();
      for (let i = 0; i < 4 / DT; i++) image(j, t, null, true);
      const x = voir(id)!;
      expect(x.fil.tisse).toBeGreaterThan(1);
      expect(x.fil.defait).toBe(0);
      expect(length(sub(x.p, j.etat.p))).toBeGreaterThan(S.naissance_m);
      // Devant le lecteur, mais à côté de la page (39° de part et d'autre du regard, ou presque).
      const v = sub(x.p, j.etat.p);
      const plat = normalize(sub(v, scale(j.haut, dot(v, j.haut))));
      const angle = (Math.acos(dot(plat, j.cap)) * 180) / Math.PI;
      expect(angle).toBeGreaterThan(35);
      expect(angle).toBeLessThan(60);
      expect(marge(x, t), `${d} m, ${a}°`).toBeGreaterThan(-0.05);
    }
  });

  it('elle reste le temps du message, puis se défait', () => {
    const j = devant(support('es5'), 2);
    souv.lire('es5', lecteur(j), 100);
    for (let i = 0; i < 30 / DT; i++) image(j, 100, null, true);
    expect(voir('es5-auteur')!.fil.defait).toBe(0);
    const t = marcher(j, 100, () => null, S.reste_s - 0.2);
    expect(voir('es5-auteur')!.fil.defait).toBe(0);
    marcher(j, t, () => null, S.detissage_s + 0.3);
    expect(voir('es5-auteur')).toBeUndefined();
  });

  it('approchée, elle s’effiloche ; relire ne la rend pas ; la boucle suivante, si', () => {
    const s = support('es5');
    const j = devant(s, 2);
    souv.lire('es5', lecteur(j), 100);
    for (let i = 0; i < 2 / DT; i++) image(j, 100, null, true);
    const p = voir('es5-auteur')!.p;
    let t = marcher(
      j,
      100,
      () => p,
      6,
      () => length(sub(j.etat.p, p)) < S.effiloche_m,
    );
    expect(length(sub(j.etat.p, p))).toBeLessThan(S.effiloche_m);
    // Elle ne retient personne : on passe à travers.
    t = marcher(j, t, () => p, S.effiloche_s + 0.1);
    expect(voir('es5-auteur')).toBeUndefined();
    expect(length(sub(j.etat.p, p))).toBeLessThan(0.6);
    const relire = devant(s, 2);
    souv.lire('es5', lecteur(relire), t);
    image(relire, t, null, true);
    expect(voir('es5-auteur')).toBeUndefined();
    souv.reinitialiser();
    souv.lire('es5', lecteur(relire), 100);
    image(relire, 100, null, true);
    expect(voir('es5-auteur')).toBeDefined();
  });

  it('un écrit sans auteur désigné ne montre personne', () => {
    const j = devant(support('es3') ?? support('os2'), 2);
    souv.lire('es3', lecteur(j), 100);
    image(j, 100, null, true);
    expect(souv.visibles).toEqual([]);
  });
});

describe('Souvenances : les scènes muettes', () => {
  /** Où l'on se tient d'ordinaire dans chaque lieu, et ce que l'on regarde. */
  const TEMOINS: Record<string, [[number, number], [number, number]]> = {
    li11: [[3.1, 0.2], [-1.75, 0]],
    ou7: [[-2.4, 0.2], [2, 0]],
    ba5: [[-1, -0.2], [2.6, -0.1]],
    ca11: [[0.8, 0.3], [1.6, -4.3]],
  }; // prettier-ignore

  it.each(jouees.map((s) => [s.lieu, s] as const))(
    '%s : même heure, même pose, à chaque boucle',
    (_, sc) => {
      // prettier-ignore
      const boucle = (depuis: number): Map<string, Silhouette> => {
      souv.reinitialiser();
      const vus = new Map<string, Silhouette>();
      // Un autre rythme d'images n'y change rien.
      for (let t = sc.debut_s - 1; t < sc.debut_s + 13.5; t += depuis) souv.pas(depuis, t, null, false); // prettier-ignore
      souv.pas(DT, sc.debut_s + 13.5, null, false);
      for (const x of souv.visibles) vus.set(x.id, structuredClone(x));
      return vus;
    };
      const une = boucle(1 / 60);
      expect(une.size).toBe(sc.figures.length);
      expect(boucle(1 / 17)).toEqual(une);
    },
  );

  it.each(jouees.map((s) => [s.lieu, s] as const))('%s : aucun fil ne traverse un mur ni le sol', (_, sc) => { // prettier-ignore
    for (let s = 0; s < sc.duree_s; s += 0.25) {
      const t = sc.debut_s + s;
      souv.pas(DT, t, null, false);
      for (const x of souv.visibles) expect(marge(x, t), `${x.id} à ${s} s`).toBeGreaterThan(-0.05);
    }
  }, 30_000); // prettier-ignore

  it.each(jouees.map((s) => [s.lieu, s] as const))(
    '%s : le vrai joueur, sur place, les voit toutes naître à plus de 3 m',
    (lieu, sc) => {
      // prettier-ignore
      const [ici, la] = TEMOINS[lieu]!;
      const j = temoin(sc, ici, la);
      const nees = new Set<string>();
      marcher(
        j,
        sc.debut_s - 0.5,
        () => null,
        4,
        () => {
          for (const x of souv.visibles) {
            if (!nees.has(x.id)) expect(length(sub(x.p, j.etat.p)), x.id).toBeGreaterThan(S.naissance_m); // prettier-ignore
            nees.add(x.id);
          }
          return false;
        },
      );
      expect(j.mort).toBeNull();
      expect(nees.size).toBe(sc.figures.length);
    },
  );

  it('à la table de li11, rien ne naît contre le joueur ; il recule, et la famille se tisse', () => {
    const sc = scene('li11');
    const j = temoin(sc, [0.9, 0.3], [-1.75, 0]);
    let t = marcher(j, sc.debut_s - 0.5, () => null, 3);
    const pres = sc.figures.filter((f) => length(sub(souv.figure(sc, f, 0)!.p, j.etat.p)) < S.naissance_m); // prettier-ignore
    expect(pres.length).toBeGreaterThan(1);
    for (const f of pres) expect(voir(`${sc.id}-${f.id}`), f.id).toBeUndefined();
    // À reculons, sans la quitter des yeux.
    const c = { ...commandesJoueurNeutres(), deplacement: { x: 0, y: -1 } };
    for (let i = 0; i < 1.2 / DT; i++) {
      j.pas(DT, (t += DT), c);
      souv.pas(DT, t, lecteur(j), false);
    }
    marcher(j, t, () => null, 0.5);
    expect(voir(`${sc.id}-parente`)).toBeDefined();
  });

  it('rien ne naît dans le dos du joueur, tout près', () => {
    const sc = scene('li11');
    const dos = temoin(sc, [2.6, 0], [4, 0]);
    marcher(dos, sc.debut_s - 0.5, () => null, 3);
    expect(souv.visibles).toEqual([]);
  });

  it('l’approcher la défait, elle seule ; la boucle suivante la rend', () => {
    const sc = scene('li11');
    const j = temoin(sc, [3.1, 0.2], [-1.75, 0]);
    const id = `${sc.id}-parente`;
    let t = marcher(j, sc.debut_s - 0.1, () => null, 2.5);
    expect(voir(id)!.fil.defait).toBe(0);
    const but = voir(id)!.p;
    t = marcher(
      j,
      t,
      () => but,
      5,
      () => length(sub(j.etat.p, but)) < S.effiloche_m - 0.1,
    );
    t = marcher(j, t, () => null, S.effiloche_s + 0.1);
    expect(t).toBeLessThan(sc.debut_s + 8);
    expect(voir(id)).toBeUndefined();
    expect(voir(`${sc.id}-aine`)!.fil.defait).toBe(0);
    // Elle ne revient pas, même quand on s'éloigne.
    const loin = temoin(sc, [3.1, 0.2], [-1.75, 0]);
    marcher(loin, t, () => null, 3);
    expect(voir(id)).toBeUndefined();
    souv.reinitialiser();
    marcher(temoin(sc, [3.1, 0.2], [-1.75, 0]), sc.debut_s - 0.1, () => null, 3);
    expect(voir(id)!.fil.defait).toBe(0);
  });
});

describe('Souvenances : celle de la Graine', () => {
  const gr2 = support('gr2');
  /** Descend la passerelle qui mène au nœud, puis va vers lui. */
  const venir = (t0: number): { j: Joueur; t: number } => {
    const chemin = [...graine.chemins].sort((a, b) => length(sub(a.at(-1)!, gr2.p)) - length(sub(b.at(-1)!, gr2.p)))[0]!; // prettier-ignore
    const j = new Joueur(monde, 'graine', chemin.at(-4)!);
    j.haut = scale(normalize(chemin.at(-4)!), -1);
    let t = t0;
    for (const p of [...chemin.slice(-3), gr2.p])
      t = marcher(
        j,
        t,
        () => p,
        12,
        () => length(sub(j.etat.p, p)) < 1.2,
      );
    expect(length(sub(j.etat.p, gr2.p))).toBeLessThan(1.3);
    return { j, t };
  };
  /** Vers où regarde la tête : cosinus avec la direction du joueur. */
  const versLui = (x: Silhouette, j: Joueur): number => {
    const o = normalize(qRot(qConj(x.q), sub(j.oeil(), add(x.p, scale(j.haut, 2.4)))));
    return dot(qRot(poser(x.cibles).qTete, v3(0, 0, 1)), o);
  };

  it('sans les trois accords, il n’y a personne, et aucune tête ne tourne', () => {
    const { j, t } = venir(1200);
    marcher(j, t, () => null, 10);
    expect(voir('graine')).toBeUndefined();
    expect(souv.teteTournee).toBe(false);
  });

  it('les accords réunis, elle tourne la tête vers le joueur, une seule fois', () => {
    graine.leverVoile(1190);
    const { j, t: arrivee } = venir(1200);
    let t = arrivee;
    const x = voir('graine')!;
    expect(x).toBeDefined();
    expect(length(sub(x.p, j.etat.p))).toBeGreaterThan(S.naissance_m);
    expect(marge(x, t)).toBeGreaterThan(-0.05);
    // Le joueur la regarde ; elle lève les yeux de son ouvrage.
    let [montees, avant, mieux] = [0, false, -1];
    const { tourne_s, garde_s } = S.graine;
    for (let i = 0; i < (2 * tourne_s + garde_s + 20) / DT; i++) {
      regarder(j, add(x.p, scale(x.p, -2 / length(x.p))));
      image(j, (t += DT), null);
      const vers = versLui(voir('graine')!, j);
      mieux = Math.max(mieux, vers);
      if (vers > 0.9 && !avant) montees++;
      avant = vers > 0.9;
    }
    expect(souv.teteTournee).toBe(true);
    expect(mieux).toBeGreaterThan(0.97);
    expect(montees).toBe(1);
    expect(avant).toBe(false);
    expect(t).toBeLessThan(1290);
  });

  it('à la boucle suivante, sans les accords, elle n’est plus là', () => {
    graine.leverVoile(1190);
    venir(1200);
    expect(voir('graine')).toBeDefined();
    graine.reinitialiser();
    souv.reinitialiser();
    venir(1200);
    expect(voir('graine')).toBeUndefined();
    expect(souv.teteTournee).toBe(false);
  });
});
