import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Universe } from '../../src/content/schema';
import { lireReactions } from '../../src/content/schemaGestes';
import { REACTIONS, SOIR } from '../../src/config/valeurs';
import { Monde } from '../../src/monde/monde';
import { Marchabilite } from '../../src/monde/chemins/marchabilite';
import { qIdentite, qRegard } from '../../src/physics/quat';
import { type Vec3, add, distance, dot, normalize, scale, sub, v3 } from '../../src/physics/vec3'; // prettier-ignore
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';
import { GESTES_ECRITS } from '../../src/pnj/gestes/catalogue';
import { appliquer, avancement, paume } from '../../src/pnj/gestes/pose';
import { Pose, type Squelette, compose } from '../../src/pnj/gestes/squelette';
import { type Habitant, peupler, vitesseMarche } from '../../src/pnj/habitants';
import { Journees, type Moment, orienter } from '../../src/pnj/journee';
import { avancementOuvrage } from '../../src/pnj/metiers';
import { Fil, type Proposition, arbitrer, avecEcart, suspend } from '../../src/pnj/priorite';
import { type Reactions, vivreEnsemble } from '../../src/pnj/reactions';
import { faitsDuCiel } from '../../src/pnj/reactions/ciel';
import { Appuis, Champ } from '../../src/pnj/reactions/terrain';
import { type Faits, caractereDe } from '../../src/pnj/reactions/types';
import { DEHORS_LE_SOIR } from '../../src/pnj/foyers/dehors';
import { type PointSentier, Reseau, versPoint } from '../../src/pnj/reseau';
import { DT, viser } from '../monde/scaphandre';
import { clips, ossature } from './ossature';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8'));
const univers = lire('universe.json') as Universe;
const monde = new Monde(univers);
const village = monde.formes.village!;
const reseau = new Reseau();
const fichier = lireReactions(lire('pnj/reactions.json'));
const PAS = 1 / 20;

/** Le village sans écran : mêmes règles que `VueHabitants.mettreAJour`, habitant par habitant. */
class Claie {
  readonly journees = new Journees(
    reseau,
    village,
    peupler((a, b) => reseau.trajet(a, b).longueur),
  );
  readonly ecarts: Reactions = vivreEnsemble(monde, this.journees, reseau);
  readonly mobiles = this.journees.habitants.filter((h) => !h.fixe);
  readonly vus = new Map<
    string,
    { corps: string; p: Vec3; avant: Vec3; moment: Moment | null; fil: Fil; r: Proposition | null }
  >();
  t = -1;

  constructor() {
    for (const h of this.mobiles)
      this.vus.set(h.id, { corps: 'osier', p: v3(0, 1, 0), avant: v3(0, 0, 1), moment: null, fil: new Fil(), r: null }); // prettier-ignore
  }

  image(t: number, f: Partial<Faits> = {}, parle: string | null = null): void {
    const dt = this.t < 0 ? 0 : Math.min(1, Math.max(0, t - this.t));
    this.t = t;
    this.ecarts.vivre(t, { nasse: null, joueur: null, lampe: false, cornet: false, ...f });
    for (const h of this.mobiles) {
      const a = this.vus.get(h.id)!;
      if (parle === h.id) this.ecarts.retenir(h.id);
      a.r = this.ecarts.source(h, t, a);
      const m = avecEcart(this.journees.a(h, a.fil.heure(t)), a.r);
      const choix = arbitrer([parle === h.id ? { source: 'parler' } : null, a.r, m]);
      a.fil.avancer(dt, suspend(choix.source));
      a.moment = m;
      a.p = versPoint(village, m.etat.p);
      a.avant = orienter(village, m.etat.p, m.etat.dir).avant;
    }
  }
  qui(id: string): Habitant {
    return this.mobiles.find((h) => h.id === id)!;
  }
  p(id: string): PointSentier {
    return this.vus.get(id)!.moment!.etat.p;
  }
}

const plat = (a: readonly number[], b: readonly number[]): number =>
  Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
const joueurVu = (j: Joueur): Faits['joueur'] => ({
  corps: j.etat.corps,
  p: j.etat.p,
  oeil: j.oeil(),
  regard: j.regard(),
  v: j.etat.v,
});
const enL_air = (p: PointSentier, dessus: number, pose = false): Faits['nasse'] => ({
  corps: 'osier',
  p: versPoint(village, [p[0], p[1], p[2] + dessus]),
  pose,
});

let marche: Marchabilite;
let squelette: Squelette;
let fond: Awaited<ReturnType<typeof clips>>;
beforeAll(async () => {
  marche = new Marchabilite(village);
  squelette = await ossature('jonc');
  fond = await clips();
});

/** Contrôle indépendant du code testé : la grille où marche le joueur, et le lit de la rivière. */
function verifierSol(p: PointSentier, quoi: string): void {
  // Au-delà de la combe, la grille du joueur s'arrête : il reste le sol et les planchers.
  if (Math.hypot(p[0], p[1]) < marche.demi - 1)
    expect(marche.proche(versPoint(village, p), 0.8), `${quoi} : hors du sol praticable`).toBeGreaterThanOrEqual(0); // prettier-ignore
  const sol = village.sol(p[0], p[1]);
  if (Math.abs(p[2] - sol) < 0.2)
    expect(village.combe.surRiviere(p[0], p[1]).d, `${quoi} : dans l’eau`).toBeGreaterThan(5);
  else expect(village.composite.sdf(versPoint(village, p)), `${quoi} : dans le vide`).toBeLessThan(0.2); // prettier-ignore
}

describe('réactions : les données', () => {
  it('le fichier est valide, chaque geste existe, chaque caractère a sa réaction', () => {
    const quand = new Set(fichier.reactions.map((r) => r.quand));
    expect(quand.size).toBe(10);
    for (const r of fichier.reactions)
      if (r.geste) expect(GESTES_ECRITS[r.geste], r.id).toBeDefined();
    const c = new Claie();
    const caracteres = new Set(c.mobiles.map(caractereDe));
    expect(caracteres.size).toBe(5);
    for (const q of ['decollage', 'nasse_pres', 'bouscule', 'lampe', 'travail', 'cornet'])
      for (const k of caracteres)
        expect(
          fichier.reactions.some((r) => r.quand === q && (!r.qui || r.qui.includes(k))),
          `${q}, ${k}`,
        ).toBe(true);
  });
  it('le soir commence avec l’avertissement de la Veilleuse', () => {
    expect(monde.rails.def('veilleuse').mecanique.avertissement_s).toBe(SOIR.debut_s);
  });
});

describe('réactions : jamais dans le vide, l’eau ou un mur', () => {
  it('s’écarter, de partout et dans tous les sens', () => {
    const appuis = new Appuis(village);
    const c = new Claie();
    let bouges = 0;
    let serres = 0;
    for (const h of c.mobiles)
      for (let t = 5; t < 1200; t += 85) {
        const p = c.journees.a(h, t).etat.p;
        if (appuis.pied(...p) === null) continue;
        for (let k = 0; k < 4; k++) {
          const a = k * 1.7 + t;
          const centre: [number, number] = [p[0] + 2.5 * Math.cos(a), p[1] + 2.5 * Math.sin(a)];
          const pts = appuis.fuir(p, centre, REACTIONS.recul_m, 1);
          if (!pts) {
            serres++;
            continue;
          }
          bouges++;
          for (const q of pts.slice(1)) verifierSol(q, `${h.id} à ${t} s`);
        }
      }
    expect(bouges).toBeGreaterThan(1500);
    expect(serres).toBeGreaterThan(0);
  });

  it('sur la Hune, à 48 m du sol, personne ne passe le bord', () => {
    const appuis = new Appuis(village);
    const p = reseau.point('hune');
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12;
      const pts = appuis.fuir(p, [p[0] + Math.cos(a), p[1] + Math.sin(a)], 30, 0.1) ?? [p];
      for (const q of pts) expect(Math.abs(q[2] - p[2])).toBeLessThan(1);
      verifierSol(pts[pts.length - 1]!, `hune ${k}`);
    }
  });

  it('au bord de la rivière, on recule le long de la berge, pas dedans', () => {
    const appuis = new Appuis(village);
    const { combe } = village;
    let n = 0;
    for (let u = 0; u < combe.longueurRiviere; u += 7) {
      const [rx, rz] = combe.pointRiviere(u);
      for (let k = 0; k < 8; k++) {
        const [x, z] = [rx + 6.5 * Math.cos(k * 0.785), rz + 6.5 * Math.sin(k * 0.785)];
        const p: PointSentier = [x, z, village.sol(x, z)];
        if (Math.hypot(x, z) > 100 || appuis.sur(...p) === null) continue;
        n++;
        // La Nasse arrive du côté de la terre : tout pousse vers l'eau.
        const centre: [number, number] = [x + (x - rx) * 0.4, z + (z - rz) * 0.4];
        for (const q of appuis.fuir(p, centre, REACTIONS.recul_m, 0.5) ?? [])
          expect(combe.surRiviere(q[0], q[1]).d).toBeGreaterThan(5.4);
      }
    }
    expect(n).toBeGreaterThan(20);
  });
});

/** Une vraie Nasse, au-dessus de (x, z). */
function nasseA(x: number, z: number, dessus: number, vol: Vaisseau['vol'] = 'APPROCHE'): Vaisseau {
  const p = versPoint(village, [x, z, village.sol(x, z) + dessus]);
  const haut = normalize(p);
  const avant = orienter(village, [x, z, 0], [0, 1]).avant;
  const v = new Vaisseau(monde, { corps: 'osier', p, v: v3(), q: qRegard(avant, haut) });
  v.vol = vol;
  return v;
}
const nasseVue = (v: Vaisseau): Faits['nasse'] => ({
  corps: v.etat.corps,
  p: v.etat.p,
  pose: v.vol === 'POSE',
});

describe('réactions : la vraie Nasse', () => {
  it('elle descend sur la place : on recule et l’on proteste ; posée, les enfants accourent ; puis chacun reprend', () => {
    const c = new Claie();
    const [x0, z0] = [4, -13];
    let t = 780;
    const v = nasseA(x0, z0, 16);
    const enfants = c.mobiles.filter((h) => caractereDe(h) === 'enfant');
    const vues = new Map<string, Set<string>>();
    const venus = new Set<string>();
    let posee = Infinity;
    const avant = new Map<string, PointSentier>();
    for (; t < 880; t += PAS) {
      for (let k = 0; k < 3; k++) v.pas(PAS / 3, t + (k * PAS) / 3, commandesNeutres());
      if (v.vol === 'POSE' && posee === Infinity) posee = t;
      c.image(t, { nasse: nasseVue(v) });
      for (const h of c.mobiles) {
        const q = c.ecarts.enCours(h.id);
        const p = c.p(h.id);
        const l = avant.get(h.id);
        // Personne ne saute d'un endroit à l'autre, écart ou pas.
        if (l) expect(plat(p, l), `${h.id} à ${t.toFixed(1)} s`).toBeLessThan(vitesseMarche(h) * PAS * 2.6 + 0.16); // prettier-ignore
        avant.set(h.id, p);
        if (!q) continue;
        vues.set(q, (vues.get(q) ?? new Set()).add(h.id));
        if (c.vus.get(h.id)!.r?.place) verifierSol(p, `${h.id}, ${q} à ${t.toFixed(1)} s`);
        const d = plat(p, [x0, z0]);
        if (q === 'nasse_posee' && d < REACTIONS.rond_m + 1.5) venus.add(h.id);
      }
    }
    expect(posee).toBeLessThan(840);
    expect(vues.get('nasse_pres')?.size ?? 0).toBeGreaterThan(0);
    expect(venus.size).toBeGreaterThan(0);
    for (const id of venus) expect(enfants.map((h) => h.id)).toContain(id);
    // Tout est rentré dans l'ordre : la journée, à la même heure, comme si de rien n'était.
    for (; t < 1100; t += 0.5) c.image(t, { nasse: nasseVue(v) });
    c.image(c.t, { nasse: nasseVue(v) });
    for (const h of c.mobiles) {
      if (c.ecarts.enCours(h.id)) continue;
      expect(c.vus.get(h.id)!.fil.retard, h.id).toBeLessThan(25);
      if (c.vus.get(h.id)!.fil.retard === 0)
        expect(c.p(h.id), h.id).toEqual(c.journees.a(h, c.t).etat.p);
    }
  });

  it('elle décolle : on lève la tête, on salue, et les yeux la suivent', () => {
    const c = new Claie();
    const v = nasseA(0, 0, 3);
    let t = 300;
    while (v.vol !== 'POSE') v.pas(DT, (t += DT), commandesNeutres());
    c.image(t, { nasse: nasseVue(v) });
    const cmd = commandesNeutres();
    cmd.poussee = v3(0, 1, 0);
    const saluent = new Map<string, string>();
    for (const fin = t + 8; t < fin; t += PAS) {
      for (let k = 0; k < 3; k++) v.pas(PAS / 3, t, cmd);
      c.image(t, { nasse: nasseVue(v) });
      for (const h of c.mobiles) {
        const { r } = c.vus.get(h.id)!;
        if (c.ecarts.enCours(h.id) !== 'decollage' || !r) continue;
        if (r.couche) saluent.set(h.id, r.couche.geste.id);
        expect(r.oeil).toBe(v.etat.p);
      }
    }
    expect(v.vol).not.toBe('POSE');
    expect(saluent.size).toBeGreaterThan(12);
    expect(new Set(saluent.values()).size).toBeGreaterThanOrEqual(3);
  });

  it('une Nasse qui reste au-dessus d’une place finit par ne plus retenir personne', () => {
    const c = new Claie();
    const id = 'villageois_8';
    const p = c.journees.a(c.qui(id), 300).etat.p;
    let ailleurs = 0;
    let outilAuSol = false;
    for (let t = 300; t < 480; t += PAS) {
      c.image(t, { nasse: t < 420 ? enL_air(p, 6) : enL_air([500, 500, 0], 300) });
      const { r, moment } = c.vus.get(id)!;
      if (!r) continue;
      ailleurs = Math.max(ailleurs, plat(c.p(id), p));
      // Hors de sa main, l'ébauche attend par terre ; jamais dans les deux à la fois.
      const tenu = !!moment!.couche && avancement(moment!.couche).tenu;
      expect(tenu).toBe(!r.depose);
      if (r.depose) {
        outilAuSol = true;
        expect(distance(r.depose.place.p, versPoint(village, p))).toBeLessThan(0.6);
      }
    }
    expect(ailleurs).toBeGreaterThan(5);
    expect(outilAuSol).toBe(true);
    // Revenu où sa journée le veut : à son ouvrage, ou déjà à la leçon de tressage (EVO-18c).
    const la = c.journees.a(c.qui(id), c.vus.get(id)!.fil.heure(c.t)).etat.p;
    expect(plat(c.p(id), la)).toBeLessThan(0.01);
  });

  it('les enfants : le chemin contourne ce qui gêne, et chacun a sa place', () => {
    const appuis = new Appuis(village);
    let trouves = 0;
    for (const lieu of ['place_1', 'gue', 'berge', 'moulin', 'allee', 'jardins', 'crete']) {
      const b = reseau.point(lieu);
      const champ = new Champ(appuis, b);
      while (!champ.fini) champ.avancer(500);
      for (let k = 0; k < 40; k++) {
        const [r, a] = [8 + k * 0.6, k * 2.39996];
        const [x, z] = [b[0] + r * Math.cos(a), b[1] + r * Math.sin(a)];
        const pts = champ.chemin([x, z, village.sol(x, z)]);
        if (!pts) continue;
        trouves++;
        for (const q of pts.slice(1)) verifierSol(q, `${lieu} ${k}`);
        expect(plat(pts[pts.length - 1]!, b)).toBeLessThan(REACTIONS.rond_m + 1.3);
      }
    }
    expect(trouves).toBeGreaterThan(80);
  });
});

/** Le vrai joueur, posé à `d` mètres d'un habitant, du côté où celui-ci regarde. */
function devant(c: Claie, id: string, t: number, d: number): Joueur {
  const { etat } = c.journees.a(c.qui(id), t);
  const { avant } = orienter(village, etat.p, etat.dir);
  const p = add(versPoint(village, etat.p), scale(avant, d));
  const u = normalize(p);
  const l = village.repere.local(u);
  return new Joueur(monde, 'osier', scale(u, village.rayon + village.sol(l.x, l.z) + 0.05));
}
const tete = (c: Claie, id: string): Vec3 => {
  const p = c.vus.get(id)!.p;
  return add(p, scale(normalize(p), 0.98 * c.qui(id).echelle));
};
/** Quelqu'un, dehors et sur le sol, à qui ces conditions vont. */
function trouver(c: Claie, t: number, ok: (h: Habitant, m: Moment) => boolean): string {
  const appuis = new Appuis(village);
  const h = c.mobiles.find((x) => {
    const m = c.journees.a(x, t);
    const fin = c.journees.a(x, t + 25);
    const [px, pz, h0] = m.etat.p;
    return (
      m.etat.vitesse === 0 && plat(m.etat.p, fin.etat.p) < 0.01 && ok(x, m) &&
      Math.abs(village.sol(px, pz) - h0) < 0.1 && !!appuis.droit(m.etat.p, px + 5, pz).entier && !!appuis.droit(m.etat.p, px - 5, pz).entier
    ); // prettier-ignore
  });
  if (!h) throw new Error('personne ne convient');
  return h.id;
}

describe('réactions : le vrai Joueur', () => {
  it('il court dans quelqu’un : pas de côté, geste selon le caractère, puis retour', () => {
    const vus = new Set<string>();
    for (const quel of ['enfant', 'doux', 'vif', 'ancien', 'bourru'] as const) {
      const c = new Claie();
      let id = '';
      let t0: number;
      for (t0 = 30; t0 < 1100 && !id; t0 += 10)
        try {
          id = trouver(c, t0, (h, m) => caractereDe(h) === quel && !m.couche);
        } catch {
          /* pas à cette heure-ci */
        }
      if (!id) continue;
      t0 -= 10;
      const ici = c.journees.a(c.qui(id), t0).etat.p;
      const p = versPoint(village, [ici[0] + 5, ici[1], village.sol(ici[0] + 5, ici[1]) + 0.05]);
      const j = new Joueur(monde, 'osier', p);
      let ecart = 0;
      let geste = '';
      let t = t0;
      const but = versPoint(village, [ici[0] - 4, ici[1], ici[2]]);
      for (; t < t0 + 14; t += DT) {
        const cmd = viser(j, but);
        cmd.courir = true;
        cmd.deplacement.y = distance(j.etat.p, but) > 1.5 ? 1 : 0;
        j.pas(DT, t, cmd);
        c.image(t, { joueur: joueurVu(j) });
        if (c.ecarts.enCours(id) !== 'bouscule') continue;
        geste = c.vus.get(id)!.r!.couche?.geste.id ?? geste;
        ecart = Math.max(ecart, plat(c.p(id), ici));
        verifierSol(c.p(id), `${id} bousculé`);
      }
      expect(geste, `${quel} (${id})`).not.toBe('');
      expect(ecart).toBeGreaterThan(0.2);
      expect(ecart).toBeLessThan(2);
      expect(c.ecarts.enCours(id)).toBeNull();
      expect(plat(c.p(id), ici)).toBeLessThan(0.01);
      vus.add(geste);
    }
    expect(vus.size).toBeGreaterThanOrEqual(3);
  });

  it('en marchant, il ne bouscule personne', () => {
    const c = new Claie();
    const j = devant(c, 'villageois_8', 100, 4);
    for (let t = 100; t < 104; t += DT) {
      const cmd = viser(j, versPoint(village, c.journees.a(c.qui('villageois_8'), t).etat.p));
      cmd.deplacement.y = 1;
      j.pas(DT, t, cmd);
      c.image(t, { joueur: joueurVu(j) });
      for (const h of c.mobiles) expect(c.ecarts.enCours(h.id)).not.toBe('bouscule');
    }
  });

  it('sa lampe dans les yeux : la main devant le visage, tant qu’elle dure ; la troisième fois, on lui tourne le dos', () => {
    const c = new Claie();
    const t0 = 600;
    const id = trouver(c, t0, (_, m) => !m.couche);
    const j = devant(c, id, t0, 3);
    let t = t0;
    const eclairer = (s: number, lampe: boolean): number => {
      let gene = 0;
      for (const fin = t + s; t < fin; t += DT) {
        if (c.vus.get(id)!.moment) j.pas(DT, t, viser(j, tete(c, id)));
        c.image(t, { joueur: joueurVu(j), lampe });
        if (c.ecarts.enCours(id) === 'lampe') gene += DT;
      }
      return gene;
    };
    expect(eclairer(0.3, false)).toBe(0);
    expect(eclairer(5, true)).toBeGreaterThan(4);
    expect(c.vus.get(id)!.r?.couche?.geste.id).toBe('ebloui');
    // Éteinte, la gêne passe.
    eclairer(8, false);
    expect(c.ecarts.enCours(id)).toBeNull();
    eclairer(3, true);
    eclairer(8, false);
    eclairer(3, true);
    const a = c.vus.get(id)!;
    expect(c.ecarts.enCours(id)).toBe('lampe');
    expect(dot(a.avant, sub(j.oeil(), a.p))).toBeLessThan(0);
  });

  it('il regarde longtemps travailler : on finit par lever les yeux, sans lâcher l’ouvrage', () => {
    const c = new Claie();
    const id = 'villageois_8';
    const j = devant(c, id, 100, 2.6);
    let debut = Infinity;
    for (let t = 100; t < 118; t += DT) {
      if (c.vus.get(id)!.moment) j.pas(DT, t, viser(j, tete(c, id)));
      c.image(t, { joueur: joueurVu(j) });
      if (c.ecarts.enCours(id) === 'travail') {
        debut = Math.min(debut, t);
        const { r, moment } = c.vus.get(id)!;
        expect(r!.oeil).toBeDefined();
        expect(avancement(moment!.couche!).tenu).toBe(true);
      }
    }
    expect(debut - 100).toBeGreaterThan(REACTIONS.travail_s);
    expect(debut - 100).toBeLessThan(REACTIONS.travail_s + 2);
  });

  it('il joue du cornet : les voisins écoutent, chacun à sa façon, puis retournent à leur journée', () => {
    const c = new Claie();
    const j = devant(c, 'villageois_8', 200, 3);
    const gestes = new Set<string>();
    const debut = new Map<string, number>();
    let max = 0;
    for (let t = 200; t < 235; t += PAS) {
      for (let k = 0; k < 3; k++) j.pas(PAS / 3, t, commandesJoueurNeutres());
      c.image(t, { joueur: joueurVu(j), cornet: t < 230 });
      const l = c.mobiles.filter((h) => c.ecarts.enCours(h.id) === 'cornet');
      max = Math.max(max, l.length);
      for (const h of l) {
        gestes.add(c.vus.get(h.id)!.r?.couche?.geste.id ?? '');
        expect(distance(c.vus.get(h.id)!.p, j.etat.p)).toBeLessThan(REACTIONS.cornet_m + 1);
      }
      // Qui arrive en cours de route écoute à son tour ; personne plus longtemps que prévu.
      for (const h of l) {
        if (!debut.has(h.id)) debut.set(h.id, t);
        expect(t - debut.get(h.id)!, h.id).toBeLessThan(REACTIONS.cornet_s + 3);
      }
    }
    expect(max).toBeGreaterThanOrEqual(3);
    gestes.delete('');
    expect(gestes.size).toBeGreaterThanOrEqual(2);
  });

  it('on lui parle : il reste où sa réaction l’a mené, puis revient', () => {
    const c = new Claie();
    const id = 'villageois_8';
    const p = c.journees.a(c.qui(id), 300).etat.p;
    let ici: PointSentier | null = null;
    for (let t = 300; t < 360; t += PAS) {
      const parle = t > 305 && t < 325 ? id : null;
      c.image(t, { nasse: t < 304 ? enL_air(p, 6) : null }, parle);
      if (!parle) continue;
      if (ici) expect(plat(c.p(id), ici)).toBeLessThan(1e-9);
      ici = c.p(id);
    }
    expect(plat(ici!, p)).toBeGreaterThan(0.5);
    // Revenu où sa journée le veut : à son ouvrage, ou déjà à la leçon de tressage (EVO-18c).
    const la = c.journees.a(c.qui(id), c.vus.get(id)!.fil.heure(c.t)).etat.p;
    expect(plat(c.p(id), la)).toBeLessThan(0.01);
  });
});

describe('réactions : le monde', () => {
  const faits = faitsDuCiel(monde);
  it('les pans d’Ourlet, le coucher, le lever, et le chant du puits', () => {
    const t = (q: string) => faits.filter((f) => f.quand === q).map((f) => f.t);
    expect(t('eclat')).toEqual([390, 720, 1050]);
    expect(t('lumiere')).toHaveLength(2);
    expect(t('puits')[0]).toBe(90);
    expect(t('puits')).toHaveLength(14);
  });
  it('quelques-uns lèvent la tête ou tendent l’oreille, les mêmes à chaque boucle', () => {
    const jouer = (): string[] => {
      const c = new Claie();
      const l: string[] = [];
      for (const f of faits.filter((x) => x.t < 760 && x.t > 80)) {
        c.image(f.t - 0.1);
        for (let t = f.t; t < f.t + 9; t += 0.1) {
          c.image(t);
          for (const h of c.mobiles)
            if (c.ecarts.enCours(h.id) && !l.includes(`${f.quand} ${f.t} ${h.id}`))
              l.push(`${f.quand} ${f.t} ${h.id}`);
        }
      }
      return l;
    };
    const a = jouer();
    expect(jouer()).toEqual(a);
    const n = (q: string) => a.filter((x) => x.startsWith(q)).length;
    expect(n('eclat 390')).toBeGreaterThan(8);
    expect(n('lumiere')).toBeGreaterThan(4);
    expect(n('puits 90')).toBeGreaterThan(1);
    expect(n('puits 90')).toBeLessThan(20);
    expect(a).toContain('puits 180 liane');
  });
  it('une nouvelle boucle ne garde rien de la précédente', () => {
    const c = new Claie();
    const p = c.journees.a(c.qui('villageois_8'), 300).etat.p;
    for (let t = 300; t < 306; t += PAS) c.image(t, { nasse: enL_air(p, 6) });
    expect(c.ecarts.enCours('villageois_8')).toBe('nasse_pres');
    for (const a of c.vus.values()) a.fil.retard = 0;
    c.t = -1;
    c.image(0);
    for (const h of c.mobiles) expect(c.p(h.id)).toEqual(c.journees.a(h, 0).etat.p);
  });
});

describe('le dernier soir', () => {
  const c = new Claie();
  const { journees } = c;
  const soir = journees.soir!;

  it('une fonction du temps : arriver au milieu ne change rien', () => {
    const autre = new Claie();
    for (const t of [1290, 1201, 1319, 1244.5, 1230])
      for (const h of c.mobiles)
        expect(autre.journees.a(autre.qui(h.id), t)).toEqual(journees.a(h, t));
  });

  it('rien ne change avant l’avertissement', () => {
    for (const h of c.mobiles)
      for (let t = 0; t < SOIR.debut_s; t += 37) expect(soir.a(h, t)).toBeNull();
  });

  it('personne ne saute, ne court, ne tombe à l’eau ; tout le monde s’arrête et lève les yeux', () => {
    for (const h of c.mobiles) {
      let avant = journees.a(h, 1199).etat.p;
      for (let t = 1199.25; t < 1320; t += 0.25) {
        const { etat } = journees.a(h, t);
        const pas = Math.hypot(...[0, 1, 2].map((i) => etat.p[i]! - avant[i]!));
        expect(pas, `${h.id} à ${t} s`).toBeLessThan(vitesseMarche(h) * 0.25 * 2.6 + 0.05);
        avant = etat.p;
      }
      // Elle finit son panier ; les autres absents vivent leur soirée chez eux (EVO-18e).
      if (h.id === 'villageois_8' || !DEHORS_LE_SOIR.has(h.id)) continue;
      const m = journees.a(h, SOIR.debut_s + SOIR.etalement_s + 0.5);
      expect(m.etat, h.id).toMatchObject({ vitesse: 0, acte: 'regarder' });
      const a = soir.arrivee(h.id)!;
      if (a.chemin.length) {
        expect(a.t, h.id).toBeLessThan(1290);
        verifierSol(a.p, h.id);
        for (let t = SOIR.debut_s; t < a.t; t += 0.5)
          verifierSol(journees.a(h, t).etat.p, `${h.id} à ${t} s`);
      }
    }
  });

  it('à l’arrêt, deux habitants ne sont jamais l’un dans l’autre', () => {
    for (let t = 1240; t < 1320; t += 10) {
      const l = c.mobiles.map((h) => ({ h, e: journees.a(h, t).etat })).filter((x) => !x.e.vitesse);
      l.forEach((a, i) =>
        l.slice(i + 1).forEach((b) => {
          const d = Math.hypot(plat(a.e.p, b.e.p), a.e.p[2] - b.e.p[2]);
          expect(d, `${a.h.id} et ${b.h.id} à ${t} s`).toBeGreaterThan(0.45);
        }),
      );
    }
  });

  it('des mains se prennent, et se touchent vraiment', () => {
    const paires = c.mobiles.filter((h) => soir.mains(h.id));
    expect(paires.length).toBeGreaterThanOrEqual(2 * fichier.soir.mains.length);
    for (const [a, b] of fichier.soir.mains) expect(soir.mains(a)?.avec).toBe(b);
    const pose = new Pose(squelette);
    const main = (h: Habitant, t: number): Vec3 => {
      const m = journees.a(h, t);
      const { haut, avant } = orienter(village, m.etat.p, m.etat.dir);
      fond(pose, 'attente', 0);
      appliquer(pose, m.couche, { profil: h.profil, regard: [0, 0] });
      pose.calculer(true);
      const cote = m.couche!.geste.id.endsWith('_d') ? 'd' : 'g';
      return compose(
        { p: versPoint(village, m.etat.p), q: qRegard(avant, haut) },
        { p: scale(paume(pose, cote), h.echelle), q: qIdentite() },
      ).p;
    };
    for (const h of paires) {
      const m = soir.mains(h.id)!;
      const b = c.qui(m.avec);
      expect(soir.mains(b.id)).toMatchObject({ avec: h.id, de: m.de });
      for (let t = m.de + 3; t < 1320; t += 9)
        expect(distance(main(h, t), main(b, t)), `${h.id} et ${b.id} à ${t} s`).toBeLessThan(0.06);
    }
  });

  it('quelqu’un finit son panier, juste à temps', () => {
    const o = journees.ouvrages.find((x) => x.objetId === 'panier-du-soir')!;
    const a = (t: number): number => avancementOuvrage(o, () => t);
    expect(a(1200)).toBeGreaterThan(0.5);
    expect(a(1200)).toBeLessThan(0.75);
    expect(a(1290)).toBeLessThan(1);
    expect(a(1307)).toBe(1);
  });

  it('un enfant demande pourquoi il fait si chaud ; on ne l’entend que de près, une fois par boucle', () => {
    const liane = c.qui('liane');
    const ou = (t: number) => (id: string) => versPoint(village, journees.a(c.qui(id), t).etat.p);
    const p = versPoint(village, reseau.point('place_3'));
    const loin = versPoint(village, reseau.point('crete'));
    const dites: string[] = [];
    for (let t = 1195; t < 1320; t += 0.1) {
      expect(soir.replique(t, loin, (id) => (id === 'liane' ? ou(t)(id) : null))).toBeNull();
      const r = soir.replique(t, p, ou(t));
      if (r) dites.push(`${r.habitant} ${r.texte}`);
    }
    expect(dites[0]).toContain('pourquoi il fait si chaud');
    expect(new Set(dites).size).toBe(dites.length);
    expect(dites.filter((x) => x.startsWith('villageois_8'))).toHaveLength(2);
    expect(journees.a(liane, 1284).etat.vitesse).toBe(0);
    // Chacun a rejoint sa place avant de parler.
    for (const r of fichier.soir.repliques)
      if (r.habitant === 'villageois_34') expect(journees.a(c.qui('villageois_34'), r.t).etat.lieu).toMatch(/^maison-cinq-bols\//); // prettier-ignore
      else if (r.habitant !== 'villageois_8') expect(soir.arrivee(r.habitant)!.t, r.texte).toBeLessThan(r.t); // prettier-ignore
    // La boucle suivante, il le redemande : il ne sait pas qu'il l'a déjà fait.
    soir.replique(0, p, ou(0));
    expect(soir.replique(1223, p, ou(1223))?.habitant).toBe('liane');
  });

  it('réuni aux foyers : les uns tiennent leur rôle dehors, les autres sont chez eux', () => {
    const roles = new Set(
      [...fichier.soir.tableaux, ...fichier.soir.etapes].map((x) => x.habitant),
    );
    for (const id of [...roles, 'jonc']) expect(DEHORS_LE_SOIR.has(id), id).toBe(true);
    expect(DEHORS_LE_SOIR.size).toBe(roles.size + 1);
    for (const h of c.mobiles)
      for (let t = 1240; t < 1320; t += 5) {
        const { lieu } = journees.a(h, t).etat;
        // L'ancien qui chantait rentre le dernier.
        if (h.id === 'villageois_36' && t < 1285) continue;
        expect(lieu.includes('/'), `${h.id} à ${t} s : ${lieu}`).toBe(!DEHORS_LE_SOIR.has(h.id));
      }
    // Chaque tableau se joue, à sa place, avant la fin.
    for (const x of fichier.soir.tableaux) {
      const { etat } = journees.a(c.qui(x.habitant), 1312);
      expect(etat, x.habitant).toMatchObject({ vitesse: 0, lieu: x.lieu });
      const but = reseau.point(x.lieu);
      const place = [but[0] + (x.ecart?.[0] ?? 0), but[1] + (x.ecart?.[1] ?? 0)];
      expect(plat(etat.p, place), x.habitant).toBeLessThan(0.05);
    }
    // Et chaque phrase se dit, à qui se tient tout près.
    for (const r of fichier.soir.repliques) {
      const ou = (id: string) => versPoint(village, journees.a(c.qui(id), r.t).etat.p);
      soir.replique(0, v3(), () => null);
      const dite = soir.replique(r.t, ou(r.habitant), (id) => (id === r.habitant ? ou(id) : null));
      expect(dite?.texte).toBe(r.texte);
    }
  });

  it('chez soi, on ne traverse pas le mur pour fuir la Nasse ; on ne réveille pas un dormeur', () => {
    const v = new Claie();
    const id = 'villageois_1';
    const h = v.qui(id);
    const lieu = v.journees.a(h, 1150).etat.p;
    for (let t = 1150; t < 1165; t += PAS) {
      v.image(t, { nasse: enL_air(lieu, 5), cornet: true });
      expect(plat(v.p(id), lieu), `${t}`).toBeLessThan(0.01);
    }
  });

  it('même dérangé jusqu’au bout, le village est à l’heure pour son dernier soir', () => {
    const v = new Claie();
    const j = devant(v, 'raphia', 1150, 2);
    const p0 = reseau.point('place_3');
    for (let t = 1050; t < 1200; t += PAS) {
      const cycle = (t - 1050) % 30;
      v.image(t, {
        nasse: enL_air([p0[0] + 3, p0[1] + 3, p0[2]], cycle < 15 ? 8 : 2, cycle >= 15),
        joueur: joueurVu(j),
        lampe: true,
        cornet: cycle > 20,
      });
    }
    for (const h of v.mobiles) {
      expect(v.ecarts.enCours(h.id), h.id).toBeNull();
      expect(v.vus.get(h.id)!.fil.retard, h.id).toBeLessThan(1);
    }
    for (let t = 1200; t < 1212; t += PAS) {
      v.image(t, { nasse: enL_air(p0, 6), lampe: true, cornet: true, joueur: joueurVu(j) });
      for (const h of v.mobiles) expect(v.ecarts.enCours(h.id)).toBeNull();
    }
  });
});

describe('réactions : le coût', () => {
  it('quarante-sept habitants dérangés ensemble tiennent dans le budget du village', () => {
    const c = new Claie();
    const p0 = reseau.point('place_3');
    const j = devant(c, 'villageois_8', 300, 3);
    const temps: number[] = [];
    for (let t = 290; t < 330; t += PAS) {
      const f = {
        nasse: enL_air(p0, t < 310 ? 300 : 2, t >= 310 && t < 322),
        joueur: joueurVu(j),
        lampe: true,
        cornet: t > 300,
      };
      const t0 = performance.now();
      c.ecarts.vivre(t, { ...f });
      for (const h of c.mobiles) c.ecarts.source(h, t, c.vus.get(h.id)!);
      temps.push(performance.now() - t0);
      c.image(t + PAS / 2, f);
    }
    const tri = [...temps].sort((a, b) => a - b);
    const q = (k: number): string => tri[Math.floor(k * (tri.length - 1))]!.toFixed(3);
    console.info(`réactions : médiane ${q(0.5)} ms, 95 % ${q(0.95)} ms, pire ${q(1)} ms par image`);
    expect(tri[Math.floor(tri.length / 2)]!).toBeLessThan(1);
  });
});
