import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { lireFoyers } from '../../src/content/schemaGestes';
import { verifier } from '../../src/monde/batir/verifier';
import { Monde } from '../../src/monde/monde';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { type Vec3, add, length, scale, sub, v3 } from '../../src/physics/vec3';
import { FOYERS } from '../../src/config/valeurs';
import type { Bati } from '../../src/monde/batir/batis';
import { Accueil } from '../../src/pnj/foyers/accueil';
import { DEHORS_LE_SOIR } from '../../src/pnj/foyers/dehors';
import { allumeurDe } from '../../src/pnj/foyers/soiree';
import { maisonDe } from '../../src/pnj/foyers/interieur';
import { Portier, horaires } from '../../src/pnj/foyers/portes';
import { GESTES_FOYERS } from '../../src/pnj/foyers/gestes';
import { type Retouches, appliquer, delaiPrise, paume } from '../../src/pnj/gestes/pose';
import { OS_GESTE, Pose, type Squelette, compose } from '../../src/pnj/gestes/squelette';
import { type Habitant, peupler } from '../../src/pnj/habitants';
import { Journees } from '../../src/pnj/journee';
import { Reseau, versPoint } from '../../src/pnj/reseau';
import { aller, marcher } from '../monde/visite';
import { clips, ossature } from './ossature';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8'));
const u = lire('universe.json') as Universe;
const monde = new Monde(u);
const osier = monde.formes.get('osier')!;
const batis = osier.batis!;
const village = monde.formes.village!;
const { foyers } = lireFoyers(lire('pnj/foyers.json'));
const NEUVES = batis.tous.filter((b) => /^(panier|logis)-/.test(b.id));

const reseau = new Reseau();
const journees = new Journees(
  reseau,
  village,
  peupler((a, b) => reseau.trajet(a, b).longueur),
);
const gens = journees.habitants.filter((h) => !h.fixe);
/** Ceux qui passent la soirée chez eux ; les autres ont un rôle dans le dernier soir (EVO-18d). */
const rentrent = gens.filter((h) => !DEHORS_LE_SOIR.has(h.id));
/** Il chante sur la place jusqu'à 19:02 et habite loin : il rentre le dernier, sans dîner. */
const DERNIER = 'villageois_36';
/** Heure où chacun est dedans : l'un écoutait Raphia jusqu'au bout, l'autre chantait. */
const DEDANS: Readonly<Record<string, number>> = { villageois_39: 1246, [DERNIER]: 1285 };
const qui = (id: string): Habitant => journees.habitants.find((h) => h.id === id)!;
const pieds = (h: Habitant, t: number): Vec3 => versPoint(village, journees.routines.a(h, t).p);
const portier = new Portier(batis, journees.passages);
/** Hauteur h au-dessus d'un point du corps. */
const haut = (p: Vec3, h: number): Vec3 => add(p, scale(p, h / length(p)));

describe('chacun a un chez-soi', () => {
  it('les 47 habitants de Claie ont une maison, un lit et une place à table, à eux seuls', () => {
    const vus = foyers.flatMap((f) => f.membres.map((m) => m.habitant));
    expect(new Set(vus).size).toBe(47);
    expect(vus.length).toBe(47);
    for (const f of foyers) {
      const b = batis.bati(f.maison)!;
      expect(b, f.maison).toBeDefined();
      const genres = new Map(b.c.places.map((p) => [p.id, p.genre]));
      for (const m of f.membres) {
        expect(genres.get(m.lit!), `${m.habitant} : ${m.lit}`).toBe('lit');
        expect(genres.get(m.siege!), `${m.habitant} : ${m.siege}`).toBe('assise');
        if (m.borde) expect(f.membres.map((x) => x.habitant)).toContain(m.borde);
      }
      for (const k of ['lit', 'siege'] as const)
        expect(new Set(f.membres.map((m) => m[k])).size, `${f.id} : ${k}`).toBe(f.membres.length);
      expect(f.membres.filter((m) => m.role === 'cuisine').length, f.id).toBe(1);
    }
  });

  it.each(NEUVES.map((b) => b.id))(
    '%s : le plan est sain, posé sur le plancher du village',
    (id) => {
      const b = batis.bati(id)!;
      expect(verifier(b.c.plan)).toEqual([]);
      for (const n of b.c.noeuds) {
        if (n.id === 'entree.av') continue;
        const p = b.versCorps(v3(...n.p));
        const haut = scale(p, 1 / length(p));
        expect(Math.abs(village.composite.sdf(add(p, scale(haut, 0.02)))), n.id).toBeLessThan(0.09);
      }
    },
  );

  it.each(NEUVES.map((b) => b.id))('%s : le vrai joueur entre, fait le tour et ressort', (id) => {
    batis.reinitialiser();
    const b = batis.bati(id)!;
    const seuil = id === 'logis-hune' ? 'seuil' : 'entree.av';
    const j = new Joueur(monde, 'osier', v3(0, 400));
    j.poserSur('osier', b.versCorps(add(v3(...b.c.noeuds.find((n) => n.id === seuil)!.p), v3(0, 0.05))));
    const pieds = (): Vec3 => b.versPlan(j.etat.p);
    let t = 300;
    let ici = seuil;
    for (const n of b.c.plan.noeuds) {
      t = aller(b, j, ici, n.id, t);
      ici = n.id;
      expect(length(sub(pieds(), v3(...n.p))), n.id).toBeLessThan(0.35);
    }
    expect(b.piece(add(j.etat.p, scale(j.haut, 0.5)))).not.toBeNull();
    aller(b, j, ici, seuil, t);
    expect(j.blessure).toBe(0);
    batis.reinitialiser();
  }); // prettier-ignore
});

describe('les trajets entrent dans les maisons', () => {
  it('personne ne traverse un mur ni une porte fermée, de toute la boucle', () => {
    batis.reinitialiser();
    let dedans = 0;
    for (const h of gens)
      for (let t = 0; t < 1320; t += 0.4) {
        const e = journees.routines.a(h, t);
        if (e.vitesse === 0 && e.lieu.endsWith('.lit')) continue;
        const p = versPoint(village, e.p);
        for (const b of batis.tous) {
          if (b.loin(p) > 0.3) continue;
          dedans++;
          for (const k of [0.5, 0.85]) {
            const q = haut(p, k);
            const s = Math.min(b.sdf(q, t), village.composite.sdf(q));
            expect(s, `${h.id} à ${t.toFixed(1)} s, ${b.id}`).toBeGreaterThan(0.06);
          }
        }
      }
    expect(dedans).toBeGreaterThan(10_000);
  });

  it('chaque porte est grande ouverte quand on la passe, et refermée derrière', () => {
    // Le logis de la hune n'a pas de porte.
    for (const h of rentrent.filter((x) => !/^(clisse|chanvre)$/.test(x.id))) expect(journees.passages.some((x) => x.habitant === h.id), h.id).toBe(true);
    for (const x of journees.passages) {
      const [m, n] = x.porte.split('/') as [string, string];
      const porte = batis.bati(m)!.porte(n);
      expect(porte.ouverture(x.seuil), `${x.habitant}, ${x.porte}`).toBe(1);
      const tenue = journees.passages.some((y) => y.porte === x.porte && y !== x && y.de < x.a + 3 && y.a > x.a);
      if (!tenue) expect(porte.ouverture(x.a + 1), x.porte).toBe(0);
    }
    for (const b of batis.tous) for (const p of b.portes) if (p.horaires.length) expect(p.ouverture(1319)).toBe(0);
  }); // prettier-ignore

  it('on tient la porte à qui arrive juste derrière', () => {
    const p = (de: number) => ({ habitant: 'x', porte: 'm/entree', de, seuil: de + 1, a: de + 2 });
    expect(horaires([p(10), p(12.5), p(30)], 0.7)).toEqual([
      { t: 10, ouvrir: true },
      { t: 14.5, ouvrir: false },
      { t: 30, ouvrir: true },
      { t: 32, ouvrir: false },
    ]);
  });

  it('deux habitants se croisent dans l’escalier des cinq bols sans se bloquer', () => {
    const b = batis.bati('maison-cinq-bols')!;
    const [un, deux] = [qui('villageois_6'), qui('villageois_19')];
    const y = (h: Habitant, t: number): number => b.versPlan(pieds(h, t)).y;
    let croise = NaN;
    for (let t = 1100; t < 1200; t += 0.05) {
      const dans = [un, deux].every((h) => y(h, t) > 0.3 && y(h, t) < 2.1);
      if (dans && y(un, t) <= y(deux, t) && y(un, t + 0.05) > y(deux, t + 0.05)) croise = t;
    }
    expect(croise).toBeGreaterThan(1100);
    for (let t = croise - 4; t < croise + 4; t += 0.05)
      expect(length(sub(pieds(un, t), pieds(deux, t))), `${t}`).toBeGreaterThan(0.42);
    // Chacun arrive où il allait, à l'heure.
    expect(journees.routines.a(un, 1170)).toMatchObject({ lieu: `${b.id}/lit-b.chevet`, vitesse: 0 });
    expect(journees.routines.a(deux, 1170)).toMatchObject({ lieu: `${b.id}/table-tabouret3.assise`, vitesse: 0 });
  }); // prettier-ignore

  it('à l’heure du retour, chacun est chez lui, puis dans son lit', () => {
    for (const f of foyers)
      for (const m of f.membres) {
        const h = qui(m.habitant);
        if (DEHORS_LE_SOIR.has(h.id)) {
          expect(maisonDe(journees.routines.a(h, 1240).lieu), h.id).toBeNull();
          continue;
        }
        for (let t: number = DEDANS[h.id] ?? FOYERS.dedans_s; t < 1320; t += 1) {
          expect(maisonDe(journees.routines.a(h, t).lieu), `${h.id} à ${t} s`).toBe(f.maison);
          expect(batis.bati(f.maison)!.piece(haut(pieds(h, t), 0.3)), `${h.id} à ${t} s`).not.toBeNull();
        }
        const fin = journees.a(h, 1319);
        expect(fin.etat).toMatchObject({ lieu: `${f.maison}/${m.lit}`, vitesse: 0 });
        expect(fin.couche?.geste.dort, h.id).toBe(true);
      }
  }); // prettier-ignore

  const maison = 'panier-maison_8';
  const devant = (b: Bati, id: string): Vec3 => b.versCorps(add(v3(...b.c.noeuds.find((n) => n.id === id)!.p), v3(0, 0.05))); // prettier-ignore

  it('le vrai joueur bute sur la porte fermée, et entre derrière celui qui l’ouvre', () => {
    batis.reinitialiser();
    const b = batis.bati(maison)!;
    const x = journees.passages.filter((y) => y.porte === `${maison}/entree`).sort((p, q) => p.de - q.de)[0]!; // prettier-ignore
    const but = b.versCorps(v3(1.1, 0, 0));
    const essai = (t: number): boolean => {
      const j = new Joueur(monde, 'osier', v3(0, 400));
      j.poserSur('osier', devant(b, 'entree.av'));
      marcher(b, j, but, t, 1.4);
      return b.piece(haut(j.etat.p, 0.5)) !== null;
    };
    expect(essai(x.de - 5)).toBe(false);
    expect(essai(x.seuil - 0.2)).toBe(true);
    expect(b.porte('entree').intacte).toBe(true);
  });

  it('un retardataire, ou qui trouve la porte refermée par le joueur, la rouvre et la referme', () => {
    batis.reinitialiser();
    const porte = batis.bati(maison)!.porte('entree');
    const siens = journees.passages.filter((y) => y.porte === `${maison}/entree`);
    const x = [...siens].sort((p, q) => q.de - p.de)[0]!;
    const retard = 40;
    const suivre = (de: number, a: number): void => {
      for (let t = de; t < a; t += 1 / 30)
        portier.suivre(t, (id) => (id === x.habitant ? t - retard : t));
    };
    suivre(x.a + 5, x.de + retard - 0.1);
    expect(porte.ouverture(x.de + retard - 0.1)).toBe(0);
    suivre(x.de + retard, x.seuil + retard);
    expect(porte.ouverture(x.seuil + retard)).toBe(1);
    suivre(x.seuil + retard, x.a + retard + 0.1);
    expect(porte.ouverture(x.a + retard + 1)).toBe(0);

    batis.reinitialiser();
    portier.reinitialiser();
    porte.ordonner(x.de + 0.05, false);
    portier.suivre(x.de + 0.1, () => x.de + 0.1);
    expect(porte.ouverture(x.seuil)).toBe(1);
    batis.reinitialiser();
    portier.reinitialiser();
  });
});

describe('les gestes de la maison', () => {
  let squelette: Squelette;
  let fond: Awaited<ReturnType<typeof clips>>;
  beforeAll(async () => {
    squelette = await ossature('jonc');
    fond = await clips();
  });
  const calme: Retouches = { profil: { tempo: 1, amplitude: 1, voute: 0 }, regard: [0, 0] };
  const siens = (h: Habitant) => (journees.segments.get(h.id) ?? []).filter((s) => s.source === 'foyer');

  it('tous les gestes écrits servent, et chacun a sa soirée', () => {
    const vus = new Set(gens.flatMap((h) => siens(h).map((s) => s.geste.id)));
    for (const g of Object.keys(GESTES_FOYERS)) if (!/offrir|gronder/.test(g)) expect(vus).toContain(g);
    for (const h of rentrent) {
      const g = siens(h).map((s) => s.geste.id);
      if (h.id !== DERNIER) expect(g.some((x) => x.startsWith('manger')), h.id).toBe(true);
      expect(g.at(-1), h.id).toBe('dormir');
    }
  });

  it('les mains tiennent l’objet, le bassin est sur le siège, la tête sur le lit, les pieds jamais sous le sol', () => {
    const pose = new Pose(squelette);
    for (const h of gens)
      for (const s of siens(h)) {
        if (s.geste.corps === 'bras') continue;
        const place = reseau.placeInterieure(journees.routines.a(h, s.de + 0.01).lieu)!;
        const g = s.geste;
        for (const k of [0, 0.25, 0.5, 0.75]) {
          const t = s.de + (s.a - s.de) * 0.4 + k * g.duree;
          const nom = `${h.id}, ${g.id} à ${t.toFixed(1)} s`;
          fond(pose, 'attente', 0);
          const objet = appliquer(pose, journees.a(h, t).couche, calme);
          pose.calculer(true);
          const os = (n: string): Vec3 => pose.m[OS_GESTE.indexOf(n)]!.p;
          for (const c of ['foot_l', 'foot_r'] as const) expect(os(c).y, nom).toBeGreaterThan(0.045);
          if (g.dort) {
            expect(Math.abs(os('Head').y), nom).toBeLessThan(0.2);
            expect(os('Head').z, nom).toBeLessThan(-0.2);
            expect(os('foot_l').z, nom).toBeGreaterThan(0.25);
          } else if (g.assis) {
            const dessus = place.assise![0] / h.echelle;
            expect(os('pelvis').y - dessus, nom).toBeGreaterThan(0.02);
            expect(os('pelvis').y - dessus, nom).toBeLessThan(0.11);
          }
          if (s.objet && s.a - s.de > 4 * delaiPrise(g)) {
            expect(objet, nom).not.toBeNull();
            const c = g.porteuse!;
            const prise = journees.a(h, t).couche!.outil!.prises[c]!.p;
            const p = compose(objet!, { p: v3(...prise), q: { x: 0, y: 0, z: 0, w: 1 } }).p;
            expect(length(sub(p, paume(pose, c))), nom).toBeLessThan(0.03);
          }
        }
      }
  });

  it('un objet attend sur la table ou à côté du siège, et la main l’y prend', () => {
    const pose = new Pose(squelette);
    let vus = 0;
    for (const h of gens)
      for (const s of siens(h)) {
        if (!s.objet || !/manger|lire/.test(s.geste.id)) continue;
        const o = journees.objets.find((x) => x.id === s.objet!.id)!;
        const { avant } = o.tenues.find((x) => x.habitant === h.id && x.pris >= s.de && x.pris < s.a)!;
        const b = batis.bati(maisonDe(journees.routines.a(h, s.de + 0.01).lieu)!)!;
        const vide = (y: number): number => { const q = haut(avant.p, y); return Math.min(b.sdf(q, 0), village.composite.sdf(q)); };
        expect(vide(0.03), `${h.id}, ${s.geste.id}`).toBeGreaterThan(0.01);
        expect(vide(0), `${h.id}, ${s.geste.id}`).toBeLessThan(0.02);
        fond(pose, 'attente', 0);
        const t = s.de + delaiPrise(s.geste);
        const { outil } = journees.a(h, t).couche!;
        appliquer(pose, journees.a(h, t).couche, calme);
        pose.calculer(true);
        const c = s.geste.porteuse!;
        const p = compose(s.objet.avant, { p: v3(...outil!.prises[c]!.p), q: { x: 0, y: 0, z: 0, w: 1 } }).p;
        expect(length(sub(p, paume(pose, c))), `${h.id}, ${s.geste.id}`).toBeLessThan(0.03);
        vus++;
      }
    expect(vus).toBeGreaterThan(45);
  });
}); // prettier-ignore

describe('entrer chez les gens', () => {
  /** Le vrai joueur à un nœud du plan ; l'accueil le suit un temps. */
  const visite = (id: string, t0: number) => {
    batis.reinitialiser();
    const b = batis.bati(id)!;
    const dits: { qui: string; texte: string; t: number }[] = [];
    const accueil = new Accueil(batis, journees);
    let t = t0;
    accueil.dire = (h, texte) => dits.push({ qui: h.id, texte, t });
    const j = new Joueur(monde, 'osier', v3(0, 400));
    const a = (n: string, s: number) => {
      j.poserSur('osier', b.versCorps(add(v3(...b.c.noeuds.find((x) => x.id === n)!.p), v3(0, 0.05))));
      const gestes = new Set<string>();
      for (const fin = t + s; t < fin; t += 1 / 30) {
        j.pas(1 / 30, t, commandesJoueurNeutres());
        for (const h of gens) {
          const r = accueil.proposer(h, t, null, j.etat);
          if (r) gestes.add(r.couche!.geste.id);
        }
      }
      return gestes;
    };
    return { b, a, dits };
  };

  it.each(foyers.map((f) => [f.maison, f] as const))('%s : on t’offre un siège, une fois', (id, f) => {
    const { a, dits, b } = visite(id, id === 'logis-hune' ? 1225 : 1236);
    const n = b.c.noeuds.filter((x) => b.c.plan.noeuds.includes(x)).map((x) => x.id);
    const dedans = n.find((x) => b.piece(b.versCorps(add(v3(...b.c.noeuds.find((y) => y.id === x)!.p), v3(0, 0.5)))) !== null && !/reserve|escalier/.test(x))!;
    // Jonc et Jute passent la soirée dehors : leur maison est vide, et sa lanterne reste éteinte.
    if (f.membres.every((m) => DEHORS_LE_SOIR.has(m.habitant))) {
      expect(f.id).toBe('jonc');
      expect(allumeurDe(f)).toBeNull();
      expect(a(dedans, 8).size).toBe(0);
      expect(dits).toEqual([]);
      return;
    }
    expect([...a(dedans, 8)]).toEqual(['offrir']);
    expect(dits.map((d) => d.texte)).toEqual([f.accueil]);
    expect(f.membres.map((m) => m.habitant)).toContain(dits[0]!.qui);
  });

  it('on te gronde dans la réserve, et de nouveau si tu y retournes ; personne si la maison est vide', () => {
    const { a, dits } = visite('maison-cinq-bols', 1215);
    const f = foyers.find((x) => x.maison === 'maison-cinq-bols')!;
    expect([...a('reserve', 6)]).toEqual(['gronder']);
    expect(dits.map((d) => d.texte)).toEqual([f.gronde]);
    a('salle', 1);
    a('reserve', 1);
    expect(dits.length).toBe(2);
    const vide = visite('maison-cinq-bols', 600);
    expect(vide.a('reserve', 3).size).toBe(0);
    expect(vide.dits).toEqual([]);
  });

  it('un dormeur ne répond pas', () => {
    const { a, dits } = visite('panier-maison_6', 1308);
    expect(a('cote-g', 3).size).toBe(0);
    expect(dits).toEqual([]);
  });

  it('chaque maison dit autre chose', () => {
    expect(new Set(foyers.flatMap((f) => [f.accueil, f.gronde])).size).toBe(foyers.length * 2);
    const choses = NEUVES.map((b) => b.c.plan.elements.flatMap((e) => (e.genre === 'objet' ? [e.recette] : [])).sort().join());
    expect(new Set(choses).size).toBe(NEUVES.length);
  });
}); // prettier-ignore
