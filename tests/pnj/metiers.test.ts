import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { lireMetiers } from '../../src/content/schemaGestes';
import { fabriquerOutil } from '../../src/modeles/outils';
import { Etabli } from '../../src/modeles/objets/kit';
import { Monde } from '../../src/monde/monde';
import { distance, v3 } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { GESTES_ECRITS } from '../../src/pnj/gestes/catalogue';
import { OUTILS } from '../../src/pnj/gestes/outils';
import {
  type Couche,
  appliquer,
  delaiLeve,
  delaiPrise,
  paume,
  verifierGeste,
} from '../../src/pnj/gestes/pose';
import { Pose, type Squelette, compose } from '../../src/pnj/gestes/squelette';
import { peupler } from '../../src/pnj/habitants';
import { Journees } from '../../src/pnj/journee';
import {
  CONTACTS_OUTILS,
  METIERS,
  METIERS_PAR_QUARTIER,
  METIER_PAR_GESTE,
  OUVRAGES,
  avancementOuvrage,
  quartierDePoint,
  stadeOuvrage,
} from '../../src/pnj/metiers';
import { Reseau, versPoint } from '../../src/pnj/reseau';
import { clips, ossature } from './ossature';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8'));
const univers = lire('universe.json') as Universe;
const monde = new Monde(univers);
const village = monde.formes.village!;
const reseau = new Reseau();
const habitants = peupler((a, b) => reseau.trajet(a, b).longueur);
const journees = new Journees(reseau, village, habitants);
const mobiles = journees.habitants.filter((h) => !h.fixe);
const fichierMetiers = lireMetiers(lire('pnj/metiers.json'));

let squelette: Squelette;
let fond: Awaited<ReturnType<typeof clips>>;
beforeAll(async () => {
  squelette = await ossature('jonc');
  fond = await clips();
});

const profils = [
  { tempo: 1, amplitude: 1, voute: 0 },
  { tempo: 0.62, amplitude: 1.35, voute: 0.32 },
  { tempo: 1.35, amplitude: 0.7, voute: -0.05 },
] as const;

const bbox = (e: Etabli) => {
  const pts = [...e.m.parts.values()].flatMap((d) => d.positions);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pts.length; i += 3)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, pts[i + k]!);
      max[k] = Math.max(max[k]!, pts[i + k]!);
    }
  return { min, max };
};

const triangles = (e: Etabli): number =>
  [...e.m.parts.values()].reduce((s, d) => s + d.indices.length / 3, 0);

describe('EVO-18b — les 17 métiers de Claie', () => {
  it('définit 10 métiers de village et 7 métiers nommés valides et légers', () => {
    expect(METIERS.filter((m) => m.village)).toHaveLength(10);
    expect(METIERS.filter((m) => !m.village)).toHaveLength(7);
    for (const m of METIERS) {
      const g = GESTES_ECRITS[m.geste];
      expect(g, m.geste).toBeDefined();
      expect(verifierGeste(g!, OUTILS), m.geste).toEqual([]);
      const tool = fabriquerOutil(m.outil);
      const b = bbox(tool);
      expect(Math.abs(b.min[1]!), m.outil).toBeLessThan(0.02);
      for (let k = 0; k < 3; k++) expect(b.max[k]! - b.min[k]!, m.outil).toBeLessThan(0.6);
      expect(triangles(tool), m.outil).toBeLessThanOrEqual(m.outil === 'ebauche' ? 850 : 250);

      const ouv = OUVRAGES[m.ouvrage];
      expect(ouv, m.ouvrage).toBeDefined();
      expect(ouv!.stades).toBeGreaterThanOrEqual(4);
      for (const p of [0, 0.5, 1]) {
        const eo = new Etabli(1);
        ouv!.faire(eo, p);
        const bo = bbox(eo);
        expect(Math.abs(bo.min[1]!), `${m.ouvrage}@${p}`).toBeLessThan(0.02);
        expect(triangles(eo), `${m.ouvrage}@${p}`).toBeLessThanOrEqual(650);
      }
    }
  });

  it('chaque personnage nommé de Claie exerce son métier à son lieu et horaire', () => {
    const attendus: Record<string, { geste: string; lieu: string; t: number }> = {
      jonc: { geste: 'reparer_nasse', lieu: 'rampe', t: 100 },
      clisse: { geste: 'epousseter', lieu: 'musee', t: 500 },
      alfa: { geste: 'cueillir', lieu: 'combe_saules', t: 100 },
      raphia: { geste: 'preparer_recit', lieu: 'place_3', t: 100 },
      jute: { geste: 'regler_moteur', lieu: 'rampe_pied', t: 100 },
      chanvre: { geste: 'observer_ciel', lieu: 'hune', t: 100 },
      liane: { geste: 'pecher', lieu: 'gue', t: 120 },
    };
    for (const [id, a] of Object.entries(attendus)) {
      const h = mobiles.find((x) => x.id === id)!;
      const m = journees.a(h, a.t);
      expect(m.source, id).toBe('metier');
      expect(m.etat.lieu, id).toBe(a.lieu);
      expect(m.couche?.geste.id, id).toBe(a.geste);
    }
  });
});

describe('EVO-18b — outils en main, contact et établis', () => {
  it('aucun outil ne saute à la saisie ni ne quitte la main sur les 3 profils', () => {
    const pose = new Pose(squelette);
    for (const m of METIERS) {
      const g = GESTES_ECRITS[m.geste]!;
      const [rx, ry, rz] = g.saisie!.repos;
      for (const profil of profils) {
        for (const t of [delaiPrise(g) + 1e-3, 30 - delaiPrise(g) - 1e-3]) {
          fond(pose, 'attente', t);
          const c: Couche = { geste: g, t, reste: 30 - t, outil: OUTILS[m.outil] };
          const o = appliquer(pose, c, { profil, regard: [0, 0] })!;
          expect(distance(o.p, v3(rx, ry, rz)), `${m.geste} v=${profil.voute}`).toBeLessThan(0.03);
        }
        for (let t = delaiLeve(g) + 0.4; t < delaiLeve(g) + g.duree + 0.4; t += 0.15) {
          fond(pose, 'attente', t);
          const c: Couche = { geste: g, t, reste: 30 - t, outil: OUTILS[m.outil] };
          const o = appliquer(pose, c, { profil, regard: [0, 0] })!;
          pose.calculer(true);
          const p = g.porteuse!;
          const pr = OUTILS[m.outil]!.prises[p]!.p;
          expect(
            distance(compose(o, { p: v3(...pr), q: { x: 0, y: 0, z: 0, w: 1 } }).p, paume(pose, p)),
            `${m.geste}@${t.toFixed(2)}`,
          ).toBeLessThan(1e-6);
        }
      }
    }
  });

  it('aucun outil ne flotte ni ne traverse son établi ni le sol', () => {
    const pose = new Pose(squelette);
    const calme = { profil: profils[0]!, regard: [0, 0] as const };
    for (const c of CONTACTS_OUTILS) {
      const g = GESTES_ECRITS[c.geste]!;
      const ouv = c.ouvrage ? OUVRAGES[c.ouvrage]! : undefined;
      const e = fabriquerOutil(c.outil);
      const pts = [...e.m.parts.values()].flatMap((d) => d.positions);
      const cibleW = ouv?.place
        ? v3(
            ouv.place.pos[0] + ouv.place.cible[0],
            ouv.place.pos[1] + ouv.place.cible[1],
            ouv.place.pos[2] + ouv.place.cible[2],
          )
        : v3(0, 0.02, 0.4);
      let minContact = Infinity;
      for (let t = delaiLeve(g) + 0.1; t <= delaiLeve(g) + g.duree + 0.1; t += 0.05) {
        fond(pose, 'attente', t);
        const o = appliquer(pose, { geste: g, t, reste: 30 - t, outil: OUTILS[c.outil] }, calme)!;
        const pw = compose(o, { p: v3(...c.pointe), q: { x: 0, y: 0, z: 0, w: 1 } }).p;
        minContact = Math.min(minContact, distance(pw, cibleW));
        for (let i = 0; i < pts.length; i += 3) {
          const w = compose(o, { p: v3(pts[i]!, pts[i + 1]!, pts[i + 2]!), q: { x: 0, y: 0, z: 0, w: 1 } }).p; // prettier-ignore
          expect(w.y, `${c.geste} sol à ${t.toFixed(2)} s`).toBeGreaterThanOrEqual(-0.02);
          if (!ouv?.place) continue;
          for (const b of ouv.place.solides) {
            const bx = b.minX + ouv.place.pos[0];
            const bX = b.maxX + ouv.place.pos[0];
            const by = b.minY + ouv.place.pos[1];
            const bY = b.maxY + ouv.place.pos[1];
            const bz = b.minZ + ouv.place.pos[2];
            const bZ = b.maxZ + ouv.place.pos[2];
            if (w.x > bx && w.x < bX && w.y > by && w.y < bY && w.z > bz && w.z < bZ) {
              const pen = Math.min(w.x - bx, bX - w.x, w.y - by, bY - w.y, w.z - bz, bZ - w.z);
              expect(pen, `${c.geste} traverse établi à ${t.toFixed(2)} s`).toBeLessThanOrEqual(
                c.penetrationMax_m,
              );
            }
          }
        }
      }
      expect(minContact, `${c.geste} flotte`).toBeLessThanOrEqual(c.contactMax_m);
    }
  });

  it('aucun établi posé ne se chevauche dans Claie', () => {
    const poses = journees.ouvrages.filter((o) => !o.enMain && o.place);
    expect(poses.length).toBeGreaterThanOrEqual(40);
    for (let i = 0; i < poses.length; i++)
      for (let k = i + 1; k < poses.length; k++)
        expect(
          distance(poses[i]!.place!.p, poses[k]!.place!.p),
          `${poses[i]!.id} vs ${poses[k]!.id}`,
        ).toBeGreaterThanOrEqual(0.5);
  });
});

describe('EVO-18b — l’ouvrage avance au fil de la boucle', () => {
  it('le panier de la tresseuse est à moitié fait à 5:00 et fini à 15:00', () => {
    const panier = journees.ouvrages.find((o) => o.objetId === 'ebauche-place')!;
    expect(panier).toBeDefined();
    expect(avancementOuvrage(panier, () => 0)).toBe(0);
    const a5 = avancementOuvrage(panier, () => 300);
    const a15 = avancementOuvrage(panier, () => 900);
    expect(a5).toBeGreaterThan(0.42);
    expect(a5).toBeLessThan(0.58);
    expect(stadeOuvrage(panier.type, a5)).toBe(4);
    expect(a15).toBe(1);
    expect(stadeOuvrage(panier.type, a15)).toBe(OUVRAGES[panier.type]!.stades);
  });

  it('chaque ouvrage avance de façon continue, ne recule jamais, et finit avant la boucle', () => {
    expect(journees.ouvrages.length).toBeGreaterThanOrEqual(40);
    for (const o of journees.ouvrages) {
      let prec = 0;
      let progresse = false;
      for (let t = 0; t <= 1320; t += 5) {
        const cur = avancementOuvrage(o, () => t);
        expect(cur, `${o.id} à ${t} s`).toBeGreaterThanOrEqual(prec - 1e-12);
        expect(cur).toBeLessThanOrEqual(1);
        if (cur > prec + 1e-4) progresse = true;
        prec = cur;
      }
      expect(progresse, o.id).toBe(true);
    }
  });
});

describe('EVO-18b — répartition du village et vrai Joueur', () => {
  it('chaque villageois a un métier cohérent avec son quartier (sauf le porteur de 18a)', () => {
    const parHab = new Map<string, typeof fichierMetiers.etapes>();
    for (const e of fichierMetiers.etapes) {
      const l = parHab.get(e.habitant) ?? [];
      l.push(e);
      parHab.set(e.habitant, l);
    }
    for (const h of mobiles.filter((x) => !x.nomme && x.id !== 'villageois_1')) {
      const etapes = parHab.get(h.id) ?? [];
      expect(etapes.length, h.id).toBeGreaterThanOrEqual(1);
      const poste = etapes.find((e) => e.type === 'poste');
      expect(poste, h.id).toBeDefined();
      const q = quartierDePoint(poste!.lieu);
      expect(METIER_PAR_GESTE[poste!.geste], h.id).toBeDefined();
      expect(METIERS_PAR_QUARTIER[q], `${h.id} à ${poste!.lieu}`).toBeDefined();
    }
  });

  it('deux voisins (< 8 m) ne font jamais le même geste en même temps', () => {
    for (let t = 0; t < 1320; t += 5) {
      const actifs = mobiles
        .map((h) => ({ h, m: journees.a(h, t) }))
        .filter((x) => x.m.source === 'metier' && x.m.couche);
      for (let i = 0; i < actifs.length; i++)
        for (let k = i + 1; k < actifs.length; k++) {
          const a = actifs[i]!;
          const b = actifs[k]!;
          if (a.m.couche!.geste.id !== b.m.couche!.geste.id) continue;
          const d = Math.hypot(
            a.m.etat.p[0] - b.m.etat.p[0],
            a.m.etat.p[1] - b.m.etat.p[1],
            a.m.etat.p[2] - b.m.etat.p[2],
          );
          expect(d, `${a.h.id} et ${b.h.id} (${a.m.couche!.geste.id}) à ${t} s`).toBeGreaterThanOrEqual(8); // prettier-ignore
        }
    }
  });

  it('à 10:00 (600 s), plus de la moitié du village travaille et les 10 métiers sont actifs', () => {
    const enMetier = mobiles.filter((h) => journees.a(h, 600).source === 'metier');
    expect(enMetier.length).toBeGreaterThanOrEqual(Math.ceil(mobiles.length / 2));
    for (const t of [25, 300, 600, 900]) {
      const gestes = new Set(
        mobiles
          .map((h) => journees.a(h, t))
          .filter((m) => m.source === 'metier' && m.couche)
          .map((m) => m.couche!.geste.id),
      );
      for (const m of METIERS.filter((x) => x.village)) expect(gestes, `${m.geste} à ${t} s`).toContain(m.geste); // prettier-ignore
    }
  });

  it('le vrai Joueur marche sur la place jusqu’à la tresseuse et observe l’ouvrage', () => {
    const tresseuse = mobiles.find((h) => h.id === 'villageois_8')!;
    const cible = versPoint(village, journees.a(tresseuse, 300).etat.p);
    const depart = versPoint(village, reseau.point('place_1'));
    const haut = village.repere.dir(0, -11);
    const joueur = new Joueur(monde, 'osier', {
      x: depart.x + haut.x * 0.6,
      y: depart.y + haut.y * 0.6,
      z: depart.z + haut.z * 0.6,
    });
    const dt = 1 / 60;
    const cmds = commandesJoueurNeutres();
    cmds.deplacement.y = 1;
    let distMin = Infinity;
    for (let i = 0; i < 240; i++) {
      const vers = {
        x: cible.x - joueur.etat.p.x,
        y: cible.y - joueur.etat.p.y,
        z: cible.z - joueur.etat.p.z,
      };
      const proj = vers.x * joueur.haut.x + vers.y * joueur.haut.y + vers.z * joueur.haut.z;
      const plat = {
        x: vers.x - joueur.haut.x * proj,
        y: vers.y - joueur.haut.y * proj,
        z: vers.z - joueur.haut.z * proj,
      };
      const d = Math.hypot(plat.x, plat.y, plat.z);
      distMin = Math.min(distMin, d);
      if (d < 1.2) break;
      joueur.cap = { x: plat.x / d, y: plat.y / d, z: plat.z / d };
      joueur.pas(dt, 300 + i * dt, cmds);
    }
    expect(distMin).toBeLessThan(1.5);
    expect(joueur.auSol).toBe(true);
    const panier = journees.ouvrages.find((o) => o.objetId === 'ebauche-place')!;
    expect(avancementOuvrage(panier, () => 900)).toBeGreaterThan(
      avancementOuvrage(panier, () => 300),
    );
  });
});
