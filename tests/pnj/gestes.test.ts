import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { lireFoyers, lireMetiers, lireReactions, lireScenes } from '../../src/content/schemaGestes';
import { PNJ } from '../../src/config/valeurs';
import { fabriquerOutil } from '../../src/modeles/outils';
import { Monde } from '../../src/monde/monde';
import { distance, v3 } from '../../src/physics/vec3';
import { GESTES_ECRITS } from '../../src/pnj/gestes/catalogue';
import { OUTILS } from '../../src/pnj/gestes/outils';
import {
  type Couche,
  type Retouches,
  appliquer,
  avancement,
  delaiPrise,
  paume,
  verifierGeste,
} from '../../src/pnj/gestes/pose';
import { Pose, type Squelette, compose } from '../../src/pnj/gestes/squelette';
import type { Cote, Geste } from '../../src/pnj/gestes/types';
import { type Habitant, peupler, vitesseMarche } from '../../src/pnj/habitants';
import { type EtapeSource, Journees, etapesEcrites } from '../../src/pnj/journee';
import { Fil, arbitrer, suspend } from '../../src/pnj/priorite';
import { DEHORS_LE_SOIR } from '../../src/pnj/foyers/dehors';
import { Reseau, versPoint } from '../../src/pnj/reseau';
import { clips, ossature } from './ossature';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8'));
const village = new Monde(lire('universe.json') as Universe).formes.village!;
const reseau = new Reseau();
const peuple = (): Habitant[] => peupler((a, b) => reseau.trajet(a, b).longueur);
const jours = (e?: EtapeSource[]): Journees => new Journees(reseau, village, peuple(), e);
const journees = jours();
const qui = (id: string, j = journees): Habitant => j.habitants.find((h) => h.id === id)!;

const TRESSEUSE = 'villageois_8';
const PORTEUR = 'villageois_1';

let squelette: Squelette;
let fond: Awaited<ReturnType<typeof clips>>;
beforeAll(async () => {
  squelette = await ossature('jonc');
  fond = await clips();
});

const calme: Retouches = {
  profil: { tempo: 1, amplitude: 1, voute: 0 },
  regard: [0, 0],
};
const couche = (g: Geste, outil: string, t: number, duree = 60): Couche => ({
  geste: g,
  t,
  reste: duree - t,
  outil: OUTILS[outil],
});

/** Écart entre la paume et la prise de l'objet que tient cette main (m). */
function ecart(
  pose: Pose,
  objet: NonNullable<ReturnType<typeof appliquer>>,
  outil: string,
  c: Cote,
) {
  const p = OUTILS[outil]!.prises[c]!.p;
  return distance(compose(objet, { p: v3(...p), q: { x: 0, y: 0, z: 0, w: 1 } }).p, paume(pose, c));
}

describe('gestes écrits par code', () => {
  it('le catalogue et les fichiers de content/pnj/ sont valides', () => {
    for (const g of Object.values(GESTES_ECRITS)) expect(verifierGeste(g, OUTILS)).toEqual([]);
    expect(() => lireMetiers(lire('pnj/metiers.json'))).not.toThrow();
    expect(() => lireScenes(lire('pnj/scenes.json'))).not.toThrow();
    expect(() => lireReactions(lire('pnj/reactions.json'))).not.toThrow();
    expect(() => lireFoyers(lire('pnj/foyers.json'))).not.toThrow();
  });

  it('un geste mal écrit est refusé, avec ses défauts', () => {
    const g = GESTES_ECRITS.porter!;
    const faux: Geste = { ...g, cles: [g.cles[0]!, { t: 0 }] };
    expect(verifierGeste(faux, OUTILS)).toHaveLength(2);
  });

  it('chaque modèle a la même ossature', async () => {
    for (const m of ['liane', 'villageois_04', 'villageois_16']) {
      const s = await ossature(m);
      s.repos.forEach((l, i) =>
        expect(distance(l.p, squelette.repos[i]!.p), m).toBeLessThan(0.002),
      );
    }
  });

  it('les outils font au plus 0,6 m et reposent sur le sol', () => {
    for (const nom of Object.keys(OUTILS)) {
      const p = [...fabriquerOutil(nom).m.parts.values()].flatMap((d) => d.positions);
      const [min, max] = [0, 1, 2].reduce<[number[], number[]]>(
        ([a, b], k) => {
          const l = p.filter((_, i) => i % 3 === k);
          return [
            [...a, Math.min(...l)],
            [...b, Math.max(...l)],
          ];
        },
        [[], []],
      );
      expect(Math.abs(min[1]!), nom).toBeLessThan(0.02);
      max.forEach((x, k) => expect(x - min[k]!, nom).toBeLessThan(0.6));
    }
  });

  const cas = [
    ['tresser', 'ebauche', 'attente'],
    ['porter', 'panier', 'attente'],
    ['porter', 'panier', 'marche'],
  ] as const;
  const profils = [
    { tempo: 1, amplitude: 1, voute: 0 },
    { tempo: 0.6, amplitude: 1.35, voute: 0.3 },
    { tempo: 1.35, amplitude: 0.7, voute: -0.05 },
  ];

  it.each(cas)(
    '%s, %s en main sur « %s » : une main qui tient reste à moins de 3 cm',
    (nom, outil, clip) => {
      const g = GESTES_ECRITS[nom]!;
      const pose = new Pose(squelette);
      let vus = 0;
      for (const profil of profils)
        for (let t = 0; t < 60; t += 0.05) {
          const c = couche(g, outil, t);
          fond(pose, clip, t);
          const objet = appliquer(pose, c, { profil, regard: [0.4, 0.2] });
          pose.calculer(true);
          expect(objet !== null, `${t}`).toBe(avancement(c).tenu);
          if (!objet) continue;
          vus++;
          const porteuse = g.porteuse!;
          expect(ecart(pose, objet, outil, porteuse)).toBeLessThan(1e-6);
          const autre = porteuse === 'd' ? 'g' : 'd';
          // L'autre main tient aussi, sauf quand le geste l'envoie travailler.
          if (!g.cles[0]!.mains?.[autre])
            expect(ecart(pose, objet, outil, autre), `${nom} à ${t.toFixed(2)} s`).toBeLessThan(
              0.03,
            );
        }
      expect(vus).toBeGreaterThan(1000);
    },
  );

  it.each(cas)('%s, %s : pris et reposé sans saut, sur « %s »', (nom, outil, clip) => {
    const g = GESTES_ECRITS[nom]!;
    const [x, y, z] = g.saisie!.repos;
    const pose = new Pose(squelette);
    // On se baisse à l'arrêt : le fond « marche » ne sert qu'une fois l'objet levé.
    if (clip === 'marche') return;
    for (const profil of profils)
      for (const phase of [0, 0.7, 1.9])
        for (const t of [delaiPrise(g) + 1e-3, 60 - delaiPrise(g) - 1e-3]) {
          fond(pose, clip, t + phase);
          const o = appliquer(pose, couche(g, outil, t), { profil, regard: [0, 0] })!;
          expect(distance(o.p, v3(x, y, z)), `voûte ${profil.voute}`).toBeLessThan(0.03);
        }
  });

  it('assis : bassin sur le tabouret, pieds au sol, main qui tresse au bord du panier', () => {
    const g = GESTES_ECRITS.tresser!;
    const pose = new Pose(squelette);
    let course = 0;
    let avant = v3();
    for (let t = 6; t < 20; t += 0.05) {
      fond(pose, 'attente', t);
      const o = appliquer(pose, couche(g, 'ebauche', t), calme)!;
      pose.calculer(true);
      const m = (os: string) => pose.m[squelette.i(os)]!.p;
      expect(m('pelvis').y).toBeGreaterThan(0.27);
      expect(m('pelvis').y).toBeLessThan(0.34);
      for (const c of ['foot_l', 'foot_r']) expect(m(c).y).toBeCloseTo(0.062, 2);
      const d = paume(pose, 'd');
      expect(distance(d, o.p)).toBeLessThan(0.36);
      expect(distance(d, o.p)).toBeGreaterThan(0.1);
      if (t > 6) course += distance(d, avant);
      avant = d;
    }
    expect(course).toBeGreaterThan(1);
  });

  it('aucun os ne saute d’une image à l’autre, du début à la fin du geste', () => {
    for (const [nom, outil] of [
      ['tresser', 'ebauche'],
      ['porter', 'panier'],
    ] as const) {
      // prettier-ignore
      const pose = new Pose(squelette);
      let avant: Pose['m'] | null = null;
      for (let t = 0; t <= 20; t += 1 / 60) {
        fond(pose, 'attente', 0);
        appliquer(pose, couche(GESTES_ECRITS[nom]!, outil, t, 20), calme);
        pose.calculer(true);
        if (avant)
          pose.m.forEach((m, i) =>
            expect(distance(m.p, avant![i]!.p), `${nom} à ${t.toFixed(2)} s`).toBeLessThan(0.05),
          );
        avant = [...pose.m];
      }
    }
  });
});

describe('journées', () => {
  it('même heure, même pose, quelle que soit la boucle', () => {
    const autre = jours();
    const poser = (j: Journees, id: string, t: number) => {
      const pose = new Pose(squelette);
      const m = j.a(qui(id, j), t);
      fond(pose, 'attente', 0);
      const o = appliquer(pose, m.couche, { profil: qui(id, j).profil, regard: [0, 0] });
      return { p: m.etat.p, dir: m.etat.dir, l: pose.l, o };
    };
    // Dans le désordre : rien ne dépend de ce qui a été demandé avant.
    for (const t of [300, 21, 88, 5, 419, 60, 7.3])
      for (const id of [TRESSEUSE, PORTEUR])
        expect(poser(autre, id, t)).toEqual(poser(journees, id, t));
  });

  it('personne ne saute d’un lieu à l’autre, et la journée reprend', () => {
    for (const id of [TRESSEUSE, PORTEUR]) {
      const h = qui(id);
      let avant = versPoint(village, journees.a(h, 0).etat.p);
      for (let t = 1; t < 1320; t++) {
        const p = versPoint(village, journees.a(h, t).etat.p);
        expect(distance(p, avant), `${id} à ${t} s`).toBeLessThan(vitesseMarche(h) * 2.6 + 0.6);
        avant = p;
      }
      // Le soir, la journée de `pnj.json` cède la place au lit que `foyers.json` lui donne (EVO-18e).
      const f = lireFoyers(lire('pnj/foyers.json')).foyers;
      const lit = f.flatMap((x) => x.membres.map((m) => ({ ...m, maison: x.maison })));
      const mien = lit.find((x) => x.habitant === id)!;
      // La tresseuse finit son panier dehors (EVO-18d).
      if (DEHORS_LE_SOIR.has(id)) {
        expect(journees.a(h, 1319).etat.lieu).not.toContain('/');
        continue;
      }
      expect(journees.a(h, 1319).etat.lieu).toBe(`${mien.maison}/${mien.lit}`);
    }
  });

  it('le panier attend aux jardins, voyage, puis reste sur la place', () => {
    const o = journees.objets.find((x) => x.id === 'panier-jardins')!;
    const { pris, pose } = o.tenues[0]!;
    const a = (t: number) => journees.objet(o, () => t);
    expect(a(0)).toHaveProperty('pose');
    expect(a((pris + pose) / 2)).toEqual({ tenu: PORTEUR });
    const [av, ap] = [a(0), a(1300)] as { pose: { p: ReturnType<typeof v3> } }[];
    expect(distance(av!.pose.p, versPoint(village, reseau.point('jardins')))).toBeLessThan(6);
    expect(distance(ap!.pose.p, versPoint(village, reseau.point('place_1')))).toBeLessThan(6);
    // Posé là où la main le lâche, à 3 cm près.
    const h = qui(PORTEUR);
    const pose3 = new Pose(squelette);
    const t = pose - 1e-3;
    fond(pose3, 'attente', 0);
    const main = appliquer(pose3, journees.a(h, t).couche, { profil: h.profil, regard: [0, 0] })!;
    const monde = compose(journees.repere(h, t), {
      p: v3(main.p.x * h.echelle, main.p.y * h.echelle, main.p.z * h.echelle),
      q: main.q,
    });
    expect(distance(monde.p, ap!.pose.p)).toBeLessThan(0.03);
  });

  it('une scène passe devant un métier, qui reprend après elle', () => {
    const scene: EtapeSource = {
      type: 'poste', source: 'scene', habitant: TRESSEUSE, lieu: 'place_1', de: 200, a: 230, geste: 'porter',
    }; // prettier-ignore
    const metier: EtapeSource = {
      type: 'poste', source: 'metier', habitant: TRESSEUSE, lieu: 'place_3', de: 4, a: 420, geste: 'tresser',
      objet: { id: 'e', outil: 'ebauche' },
    }; // prettier-ignore
    const j = jours([metier, scene]);
    const h = qui(TRESSEUSE, j);
    expect(j.a(h, 100).source).toBe('metier');
    expect(j.a(h, 215)).toMatchObject({ source: 'scene', etat: { lieu: 'place_1', vitesse: 0 } });
    expect(j.a(h, 300).source).toBe('metier');
    const o = j.objets[0]!;
    expect(o.tenues).toHaveLength(2);
    // Reposé et repris au même endroit.
    expect(distance(o.tenues[0]!.apres.p, o.tenues[1]!.avant.p)).toBeLessThan(0.01);
  });

  it('refuse ce qui est impossible : trop tôt, inconnu, portage coupé', () => {
    const p: EtapeSource = {
      type: 'portage', source: 'metier', habitant: PORTEUR, depuis: 'jardins', vers: 'place_1', de: 20,
      geste: 'porter', objet: { id: 'p', outil: 'panier' },
    }; // prettier-ignore
    expect(() => jours([{ ...p, depuis: 'moulin' }])).toThrow(/temps d'arriver/);
    expect(() => jours([{ ...p, geste: 'voler' }])).toThrow(/geste inconnu/);
    expect(() => jours([{ ...p, habitant: 'sisal' }])).toThrow(/sans habitant/);
    const s: EtapeSource = {
      type: 'poste', source: 'scene', habitant: PORTEUR, lieu: 'jardins', de: 25, a: 80, geste: 'porter',
    }; // prettier-ignore
    expect(() => jours([p, s])).toThrow(/ne se coupe pas/);
  });

  it('les étapes écrites pour le jeu se tiennent toutes', () => {
    expect(etapesEcrites().length).toBeGreaterThanOrEqual(2);
    for (const o of journees.objets)
      o.tenues
        .slice(1)
        .forEach((x, i) =>
          expect(distance(x.avant.p, o.tenues[i]!.apres.p), o.id).toBeLessThan(0.05),
        );
  });
});

describe('priorités', () => {
  it('parler, puis réaction, puis scène, puis métier, puis attente', () => {
    const l = (['attente', 'metier', 'scene', 'reaction', 'parler'] as const).map((source) => ({
      source,
    }));
    for (let n = 1; n <= l.length; n++)
      expect(arbitrer(l.slice(0, n)).source).toBe(l[n - 1]!.source);
    expect(arbitrer([null, undefined]).source).toBe('attente');
    expect(l.map((x) => suspend(x.source))).toEqual([false, false, false, true, true]);
  });

  it('après une conversation, l’habitant rattrape sa journée sans sauter', () => {
    const h = qui(PORTEUR);
    const fil = new Fil();
    const dt = 0.1;
    let t = 30;
    let avant = versPoint(village, journees.a(h, t).etat.p);
    // 20 s de conversation, le panier dans les bras.
    for (; t < 50; t += dt) {
      fil.avancer(dt, true);
      expect(journees.a(h, fil.heure(t)).couche?.outil).toBe(OUTILS.panier);
      expect(distance(versPoint(village, journees.a(h, fil.heure(t)).etat.p), avant)).toBeLessThan(
        0.2,
      );
    }
    for (; fil.retard > 0; t += dt) {
      fil.avancer(dt, false);
      const p = versPoint(village, journees.a(h, fil.heure(t)).etat.p);
      expect(distance(p, avant)).toBeLessThan(vitesseMarche(h) * dt * (1 + PNJ.rattrapage) * 2.6);
      avant = p;
    }
    expect(t).toBeLessThan(50 + 20 / PNJ.rattrapage + 1);
    expect(journees.a(h, fil.heure(t))).toEqual(journees.a(h, t));
  });
});
