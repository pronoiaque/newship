import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PNJ, SCENES } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { lireScenes } from '../../src/content/schemaGestes';
import { type Oreille, ecouterScenes } from '../../src/jeu/scenes';
import { Marchabilite } from '../../src/monde/chemins/marchabilite';
import { Monde } from '../../src/monde/monde';
import { type Vec3, add, distance, dot, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { qConj, qRot } from '../../src/physics/quat';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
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
import type { Cote } from '../../src/pnj/gestes/types';
import { type Habitant, peupler, vitesseMarche } from '../../src/pnj/habitants';
import { Journees, etapesEcrites } from '../../src/pnj/journee';
import { Fil, arbitrer, suspend } from '../../src/pnj/priorite';
import { Reseau, versPoint } from '../../src/pnj/reseau';
import {
  AXE_PERCHE,
  type Entendu,
  REACTIONS,
  type ScenePrete,
  SuiteScenes,
  TONS,
  allureDuo,
  poserPerche,
  preparer,
  scenesEcrites,
} from '../../src/pnj/scenes';
import { GESTES_SCENES } from '../../src/pnj/scenes/gestes';
import { clips, ossature } from './ossature';

const lire = (f: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8'));
const univers = lire('universe.json') as Universe;
const monde = new Monde(univers);
const village = monde.formes.village!;
const reseau = new Reseau();
const peuple = (r: Reseau): Habitant[] => peupler((a, b) => r.trajet(a, b).longueur);
const journees = new Journees(reseau, village, peuple(reseau));
const scenes = journees.scenes.liste;
const qui = (id: string): Habitant => journees.habitants.find((h) => h.id === id)!;
const scene = (id: string): ScenePrete => scenes.find((s) => s.id === id)!;
const place = (id: string, t: number): Vec3 => versPoint(village, journees.a(qui(id), t).etat.p);
const plat = (a: readonly number[], b: readonly number[]): number =>
  Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

let squelette: Squelette;
let fond: Awaited<ReturnType<typeof clips>>;
beforeAll(async () => {
  squelette = await ossature('jonc');
  fond = await clips();
});

describe('les scènes écrites', () => {
  it('douze à quinze scènes de deux à cinq habitants, toutes jouées', () => {
    const f = lireScenes(lire('pnj/scenes.json'));
    expect(f.scenes.length).toBeGreaterThanOrEqual(12);
    expect(f.scenes.length).toBeLessThanOrEqual(15);
    expect(scenes.map((s) => s.id)).toEqual(f.scenes.map((s) => s.id));
    for (const s of scenes) {
      expect(s.membres.length, s.id).toBeGreaterThanOrEqual(2);
      expect(s.membres.length, s.id).toBeLessThanOrEqual(5);
    }
  });

  it('chacun parle ou réagit, et les phrases tiennent sur le ruban', () => {
    for (const s of scenes) {
      for (const id of s.membres)
        expect(
          s.tours.some((r) => r.habitant === id || r.a === id || r.reagit?.[id]),
          `${id} ne sert à rien dans ${s.id}`,
        ).toBe(true);
      expect(new Set(s.tours.map((r) => r.habitant)).size, s.id).toBeGreaterThanOrEqual(2);
      for (const r of s.tours) {
        expect(r.texte.length, r.texte).toBeLessThanOrEqual(100);
        expect(r.texte).not.toMatch(/['"0-9()]/);
        if (r.ton) expect(TONS, r.texte).toHaveProperty(r.ton);
        for (const x of Object.values(r.reagit ?? {})) expect(REACTIONS, r.texte).toHaveProperty(x);
      }
    }
  });

  it('trois scènes apprennent une rumeur déjà écrite, par celui qui la connaît, dans ses mots', () => {
    const l = scenes.flatMap((s) => s.tours.flatMap((r, i) => (r.apprend ? [{ s, r, i }] : [])));
    expect(l).toHaveLength(3);
    expect(new Set(l.map((x) => x.s.id)).size).toBe(3);
    for (const { r, i } of l) {
      const c = univers.connaissances.find((x) => x.id === r.apprend)!;
      expect(c.type).toBe('rumeur');
      expect(univers.personnages.find((p) => p.id === r.habitant)!.donne).toContain(r.apprend);
      expect(r.texte).toBe(qui(r.habitant).paroles[r.apprend!]);
      // Il faut avoir écouté avant : ce n'est jamais la première phrase entendue.
      expect(i + 1).toBeGreaterThanOrEqual(SCENES.ecoute);
    }
  });

  it('refuse une scène mal écrite, en disant pourquoi', () => {
    const s = scenesEcrites().find((x) => x.id === 'riviere')!;
    const [a, b] = s.repliques!;
    expect(() => preparer({ ...s, repliques: [a!, { ...b!, t: a!.t + 1 }] })).toThrow(/coupe l'autre/); // prettier-ignore
    expect(() => preparer({ ...s, repliques: [{ ...a!, a: 'jonc' }] })).toThrow(/n'y est pas/);
    expect(() => preparer({ ...s, repliques: [{ ...a!, t: 299 }] })).toThrow(/hors de la scène/);
    const [e, f] = s.etapes;
    expect(() => preparer({ ...s, etapes: [e!, { ...f!, de: 255 }] })).toThrow(/à la même heure/);
  });
});

describe('personne n’arrive en retard, ni à deux endroits', () => {
  it('tous les participants sont à leur place à l’heure, venus à pied par les sentiers', () => {
    const m = new Marchabilite(village);
    for (const s of scenes)
      for (const id of s.membres) {
        const h = qui(id);
        const e = journees.a(h, s.de + 0.01).etat;
        const lieu = s.etapes.find((x) => x.habitant === id && x.de === s.de);
        const but = reseau.point((lieu as { lieu: string }).lieu);
        expect(plat(e.p, but), `${id} dans ${s.id}`).toBeLessThan(0.01);
        expect(e.vitesse).toBe(0);
        let avant = place(id, s.de - 150 < 0 ? 0 : s.de - 150);
        for (let t = Math.max(0, s.de - 150) + 0.5; t <= s.a + 60; t += 0.5) {
          const p = place(id, t);
          expect(distance(p, avant), `${id} à ${t} s`).toBeLessThan(vitesseMarche(h) * 1.3 + 0.35);
          avant = p;
          // À l'arrêt avant la scène, il est où il était : à la Hune, ou dans l'ascenseur.
          if (t > s.a || (t < s.de && journees.a(h, t).etat.vitesse === 0)) continue;
          expect(m.proche(p, 1), `${id} hors sentier à ${t} s, ${s.id}`).toBeGreaterThanOrEqual(0);
        }
      }
  });

  it('deux scènes ne se disputent jamais la même personne', () => {
    for (const s of scenes)
      for (const q of scenes)
        if (s !== q && s.de < q.a && q.de < s.a)
          expect(s.membres.filter((id) => q.membres.includes(id)), `${s.id} et ${q.id}`).toEqual([]); // prettier-ignore
    // Et si l'on se trompe, le village refuse de se construire.
    const vole = structuredClone(scenesEcrites()).filter((s) => ['riviere', 'jeu_gue'].includes(s.id)); // prettier-ignore
    const texte = JSON.stringify(vole).replaceAll('villageois_27', 'villageois_40');
    const deux = JSON.parse(texte) as typeof vole;
    const r = new Reseau();
    const etapes = deux.flatMap((s) => s.etapes.map((e) => ({ ...e, source: 'scene' as const })));
    expect(() => new Journees(r, village, peuple(r), etapes, deux)).toThrow(
      /villageois_40|pas le temps/,
    );
  });

  it('à l’arrêt, personne ne se tient dans un autre, ni dans un établi', () => {
    const mobiles = journees.habitants.filter((h) => !h.fixe);
    const etablis = journees.ouvrages.flatMap((o) => (o.place ? [o.place.p] : []));
    for (const s of scenes)
      for (let t = s.de + 1; t < s.a; t += 5) {
        const ps = mobiles
          .map((h) => ({ id: h.id, e: journees.a(h, t).etat }))
          .filter((x) => x.e.vitesse === 0 && x.e.lieu !== 'ascenseur');
        for (const a of ps.filter((x) => s.membres.includes(x.id))) {
          for (const b of ps)
            if (a !== b)
              expect(plat(a.e.p, b.e.p), `${a.id} et ${b.id}, ${s.id} à ${t} s`).toBeGreaterThan(
                0.6,
              );
          for (const p of etablis)
            expect(distance(versPoint(village, a.e.p), p), `${a.id}, ${s.id}`).toBeGreaterThan(0.6);
        }
      }
  });

  it('personne ne joue sa scène dans un meuble, même un meuble sans contact', () => {
    // Distance au sol jusqu'à la boîte du meuble ; négative dedans.
    const ecart = (p: readonly number[], q: (typeof village.props)[number]): number => {
      const sol = versPoint(village, [p[0]!, p[1]!, village.sol(p[0]!, p[1]!)]);
      const l = qRot(qConj(q.q), sub(sol, q.origine));
      const { min, max } = q.def.aabb;
      const dx = Math.max(min[0] * q.echelle - l.x, l.x - max[0] * q.echelle);
      const dz = Math.max(min[2] * q.echelle - l.z, l.z - max[2] * q.echelle);
      return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
    };
    for (const s of scenes.filter((s) => s.cercle)) {
      const places = s.membres.map((id) => journees.a(qui(id), (s.de + s.a) / 2).etat.p);
      for (const [i, p] of places.entries())
        for (const q of village.props)
          if (Math.hypot(q.x - p[0], q.z - p[1]) < 6)
            expect(ecart(p, q), `${s.membres[i]}, ${s.id}, ${q.def.id}`).toBeGreaterThan(0.3);
    }
  });

  it('les places des scènes ne changent aucun autre trajet', () => {
    const nu = new Reseau();
    const l = Object.keys(nu.d.noeuds);
    for (const a of l)
      for (const b of l)
        expect(reseau.trajet(a, b).longueur).toBeCloseTo(nu.trajet(a, b).longueur, 9);
  });

  it('même heure, même scène, quel que soit l’ordre des questions', () => {
    const r = new Reseau();
    const autre = new Journees(r, village, peuple(r));
    for (const s of [...scenes].reverse())
      for (const id of s.membres)
        for (const t of [s.a - 1, s.de + 7.3])
          expect(
            autre.a(
              autre.habitants.find((h) => h.id === id)!,
              t,
            ),
          ).toEqual(journees.a(qui(id), t));
  });
});

describe('de vrais échanges', () => {
  it('on parle à son tour, vers quelqu’un ; les autres regardent celui qui parle, puis réagissent', () => {
    let reactions = 0;
    for (const s of scenes)
      s.tours.forEach((r) => {
        const t = (r.t + r.fin) / 2;
        for (const id of s.membres) {
          const m = journees.a(qui(id), t);
          expect(m.source).toBe('scene');
          if (id !== r.habitant) {
            expect(m.part!.tour).toBeNull();
            expect(m.part!.regarde).toBe(r.habitant);
            continue;
          }
          expect(m.part!.tour?.texte).toBe(r.texte);
          expect(m.part!.regarde).toBe(r.a);
          // Debout, sans rien en main, le corps se tourne vers lui.
          if (m.part!.fixe || m.couche?.outil || m.etat.vitesse > 0) continue;
          const q = journees.a(qui(r.a!), t).etat;
          const v = [q.p[0] - m.etat.p[0], q.p[1] - m.etat.p[1]];
          const cos = (v[0]! * m.etat.dir[0] + v[1]! * m.etat.dir[1]) / Math.hypot(...v) / Math.hypot(...m.etat.dir); // prettier-ignore
          expect(cos, `${id} tourne le dos, ${s.id} : ${r.texte}`).toBeGreaterThan(0.7);
        }
        for (const id of Object.keys(r.reagit ?? {})) {
          const part = journees.a(qui(id), r.fin + 0.2).part!;
          expect(part.dessus !== null || part.tete.some((x) => x !== 0)).toBe(true);
          reactions++;
        }
      });
    expect(reactions).toBeGreaterThan(60);
  });
});

const calme: Retouches = { profil: { tempo: 1, amplitude: 1, voute: 0 }, regard: [0, 0] };
const profils = [
  { tempo: 1, amplitude: 1, voute: 0 },
  { tempo: 0.62, amplitude: 1.35, voute: 0.3 },
  { tempo: 1.35, amplitude: 0.7, voute: -0.05 },
];
const enMain = [
  ['scene_manger', 'scene_bol'],
  ['scene_corde', 'scene_corde'],
  ['scene_perche', 'scene_perche'],
] as const;

describe('les gestes des scènes', () => {
  it('sont valides, et les mains atteignent ce qu’elles visent', () => {
    const pose = new Pose(squelette);
    for (const g of Object.values(GESTES_SCENES)) {
      expect(verifierGeste(g, OUTILS)).toEqual([]);
      if (g.saisie) continue;
      for (const c of g.cles)
        for (const cote of Object.keys(c.mains ?? {}) as Cote[]) {
          fond(pose, 'attente', 0);
          const t = 3 * Math.ceil(2 / g.duree) * g.duree + c.t;
          appliquer(pose, { geste: g, t, reste: 60 }, calme);
          pose.calculer(true);
          const but = c.mains![cote]!.p;
          expect(distance(paume(pose, cote), v3(...but)), `${g.id}, ${cote} à ${c.t} s`).toBeLessThan(0.03); // prettier-ignore
        }
    }
  });

  it.each(enMain)('%s : l’objet ne saute ni ne quitte les mains', (nom, outil) => {
    const g = GESTES_SCENES[nom]!;
    const pose = new Pose(squelette);
    const o = OUTILS[outil]!;
    const [x, y, z] = g.saisie!.repos;
    for (const profil of profils)
      for (let t = 0; t < 30; t += 0.1) {
        const c: Couche = { geste: g, t, reste: 30 - t, outil: o };
        fond(pose, 'attente', t);
        const tenu = appliquer(pose, c, { profil, regard: [0, 0] });
        pose.calculer(true);
        expect(tenu !== null).toBe(avancement(c).tenu);
        if (!tenu) continue;
        for (const cote of ['g', 'd'] as const) {
          const prise = o.prises[cote];
          if (!prise || g.cles[0]!.mains?.[cote]) continue;
          const p = compose(tenu, { p: v3(...prise.p), q: { x: 0, y: 0, z: 0, w: 1 } }).p;
          expect(distance(p, paume(pose, cote)), `${nom} à ${t.toFixed(1)} s`).toBeLessThan(0.03);
        }
      }
    for (const profil of profils)
      for (const t of [delaiPrise(g) + 1e-3, 30 - delaiPrise(g) - 1e-3]) {
        fond(pose, 'attente', t);
        const c: Couche = { geste: g, t, reste: 30 - t, outil: o };
        const tenu = appliquer(pose, c, { profil, regard: [0, 0] })!;
        expect(distance(tenu.p, v3(x, y, z)), `${nom}, voûte ${profil.voute}`).toBeLessThan(0.03);
      }
  });
});

describe('la longue perche', () => {
  const s = scene('perche');
  const d = s.duo!;
  it('les deux porteurs vont au même pas, à la même distance, plus lentement que seuls', () => {
    const v = allureDuo(reseau, d);
    for (const id of d.porteurs) expect(v).toBeLessThan(vitesseMarche(qui(id)));
    expect(v).toBeGreaterThan(0.4);
    for (let t = s.de; t < s.a; t += 0.25) {
      const [a, b] = d.porteurs.map((id) => journees.a(qui(id), t));
      expect(a!.etat.vitesse).toBe(b!.etat.vitesse);
      const l = plat(a!.etat.p, b!.etat.p);
      expect(l, `écart à ${t} s`).toBeGreaterThan(SCENES.ecartPorteurs_m * 0.7);
      expect(l).toBeLessThan(SCENES.ecartPorteurs_m + 0.05);
    }
  });

  it('dessinée, elle passe par les deux mains, où que l’on soit sur l’astre', () => {
    for (const [a, b] of [
      [v3(1, 2, 3), v3(2.5, 1.8, 1.7)],
      [v3(0, 100, 0), v3(0.02, 98, 0)],
      [v3(-50, 3, 9), v3(-50, 3, 11)],
    ] as const) {
      const { p, q } = poserPerche(a, b);
      const l = distance(a, b) / 2;
      expect(distance(add(p, qRot(q, v3(0, l, 0))), a)).toBeLessThan(1e-6);
      expect(distance(add(p, qRot(q, v3(0, -l, 0))), b)).toBeLessThan(1e-6);
    }
  });

  it('chacun la tient à bout de bras pendant toute la marche', () => {
    const pose = new Pose(squelette);
    for (const id of d.porteurs)
      for (let t = d.de; t <= d.a; t += 0.5) {
        const m = journees.a(qui(id), t);
        fond(pose, 'marche', t);
        const o = appliquer(pose, m.couche, { profil: qui(id).profil, regard: [0, 0] })!;
        pose.calculer(true);
        const axe = compose(o, { p: AXE_PERCHE, q: { x: 0, y: 0, z: 0, w: 1 } }).p;
        expect(distance(axe, paume(pose, 'd'))).toBeLessThan(0.03);
        expect(axe.y).toBeGreaterThan(0.35);
      }
  });
});

/** Le village sans dessin : la même boucle que `VueHabitants`, avec le vrai suivi des scènes. */
class Simu {
  readonly suite = new SuiteScenes(journees.scenes);
  readonly fils = new Map(journees.habitants.map((h) => [h.id, new Fil()]));
  readonly dit: (Entendu & { t: number })[] = [];
  readonly sources = new Map<string, string>();
  enParole: string | null = null;

  constructor(public t: number) {}

  heure = (id: string): number => this.fils.get(id)!.heure(this.t);
  place = (id: string): Vec3 => place(id, this.heure(id));

  pas(dt: number, joueur: Vec3 | null): void {
    this.t += dt;
    if (this.enParole && this.suite.liberer(qui(this.enParole), this.heure(this.enParole)))
      this.enParole = null;
    this.suite.mettreAJour(dt, this.t, joueur, (id) => ({
      heure: this.heure(id),
      p: this.place(id),
      parle: id === this.enParole,
    }));
    for (const h of journees.habitants) {
      if (h.fixe) continue;
      const choix = arbitrer([
        h.id === this.enParole ? { source: 'parler' } : null,
        this.suite.reagir(h, this.heure(h.id)),
        journees.a(h, this.heure(h.id)),
      ]);
      this.sources.set(h.id, choix.source);
      this.fils.get(h.id)!.avancer(dt, suspend(choix.source));
    }
    for (const e of this.suite.entendre()) this.dit.push({ ...e, t: this.t });
  }

  parler(id: string, duree: number = PNJ.replique_s): void {
    this.enParole = id;
    this.suite.tenir(duree);
  }
}

const DT = 0.1;

/** Le vrai joueur marche jusqu'à `arret_m` de sa cible ; le village vit pendant ce temps. */
function approcher(sim: Simu, joueur: Joueur, cible: () => Vec3, arret_m: number): void {
  const cmds = commandesJoueurNeutres();
  for (let i = 0; i < 400; i++) {
    const v = sub(cible(), joueur.etat.p);
    const p = sub(v, scale(joueur.haut, dot(v, joueur.haut)));
    const d = Math.hypot(p.x, p.y, p.z);
    if (d < arret_m) return;
    joueur.cap = scale(p, 1 / d);
    cmds.deplacement.y = 1;
    for (let k = 0; k < 6; k++) joueur.pas(1 / 60, sim.t, cmds);
    sim.pas(DT, joueur.etat.p);
  }
  throw new Error('le joueur n’arrive pas');
}

/** Un joueur posé à `ecart` m du centre d'une scène, du côté du sentier. */
function visiter(s: ScenePrete, ecart: number): Joueur {
  const [c, p] = [reseau.point(s.id), reseau.point(s.cercle!.pres)];
  const l = Math.hypot(p[0] - c[0], p[1] - c[1]);
  const [x, z] = [c[0] + ((p[0] - c[0]) / l) * ecart, c[1] + ((p[1] - c[1]) / l) * ecart];
  const pieds = versPoint(village, [x, z, village.sol(x, z)]);
  return new Joueur(monde, 'osier', add(pieds, scale(normalize(pieds), 0.6)));
}

const centre = (s: ScenePrete) => (): Vec3 => versPoint(village, reseau.point(s.id));
const jusqua = (sim: Simu, t: number, j: Joueur | null): void => {
  while (sim.t < t) sim.pas(DT, j?.etat.p ?? null);
};

describe('le vrai joueur s’en mêle', () => {
  it('sans lui, personne ne prend de retard', () => {
    const sim = new Simu(200);
    jusqua(sim, 300, null);
    for (const f of sim.fils.values()) expect(f.retard).toBe(0);
    expect(sim.dit).toEqual([]);
  });

  it('il s’approche : on le salue, puis la scène reprend et finit', () => {
    const s = scene('lecon');
    const sim = new Simu(s.de + 3);
    const j = visiter(s, 9);
    approcher(sim, j, centre(s), 2.6);
    jusqua(sim, sim.t + 1, j);
    expect(sim.dit.some((e) => e.sorte === 'phrase' && e.texte === s.accueil!.texte)).toBe(true);
    const par = qui(s.accueil!.par!);
    expect(sim.suite.reagir(par, sim.heure(par.id))?.couche?.geste.id).toBe('scene_saluer');
    for (const id of s.membres) expect(sim.sources.get(id)).toBe('reaction');
    // Sauf le tout premier, il entend ensuite chaque tour, dans l'ordre et une seule fois.
    jusqua(sim, s.a + 10, j);
    const dits = sim.dit.flatMap((e) => (e.sorte === 'phrase' && e.texte !== s.accueil!.texte ? [e.texte] : [])); // prettier-ignore
    const tous = s.tours.map((r) => r.texte);
    expect(dits.length).toBeGreaterThanOrEqual(tous.length - 1);
    expect(tous.slice(-dits.length)).toEqual(dits);
  });

  it('il s’approche d’une scène discrète : on se tait en le regardant, puis on reprend', () => {
    const s = scene('chanson');
    const sim = new Simu(s.de + 4);
    const j = visiter(s, 7);
    approcher(sim, j, centre(s), 2.6);
    sim.pas(DT, j.etat.p);
    const n = sim.dit.length;
    const m = journees.a(qui('liane'), sim.heure('liane'));
    expect(sim.suite.regarde(m)).toBe('joueur');
    expect(sim.suite.reagir(qui('liane'), sim.heure('liane'))?.couche).toBeNull();
    jusqua(sim, sim.t + SCENES.taire_s - 0.5, j);
    expect(sim.dit.length).toBe(n);
    jusqua(sim, sim.t + 8, j);
    expect(sim.dit.length).toBeGreaterThan(n);
  });

  it('il parle à l’un : l’autre attend, puis ils reprennent ensemble où ils en étaient', () => {
    const s = scene('rocher');
    const sim = new Simu(s.de + 3);
    const j = visiter(s, 6);
    approcher(sim, j, centre(s), 2);
    jusqua(sim, sim.t + SCENES.saluer_s + 2, j);
    expect(distance(sim.place('jute'), j.etat.p)).toBeLessThan(PNJ.parler_m + 0.5);
    const avant = sim.heure('chanvre');
    sim.parler('jute');
    jusqua(sim, sim.t + PNJ.replique_s, j);
    for (const id of s.membres) expect(sim.heure(id) - avant, id).toBeLessThan(0.3);
    expect(sim.sources.get('jute')).toBe('parler');
    expect(sim.sources.get('chanvre')).toBe('reaction');
    // Il ne dit plus rien au joueur : la scène repart toute seule, même s'il reste là.
    jusqua(sim, sim.t + 5, j);
    expect(sim.enParole).toBeNull();
    expect(Math.abs(sim.heure('jute') - sim.heure('chanvre'))).toBeLessThan(SCENES.ecart_s + 0.05);
    expect(sim.heure('chanvre')).toBeGreaterThan(avant + 2);
    jusqua(sim, s.a + 60, j);
    for (const id of s.membres) expect(sim.fils.get(id)!.retard, id).toBe(0);
  });

  it('couper une scène, n’importe laquelle et n’importe quand, ne bloque personne', () => {
    for (const s of scenes)
      for (const part of [0.1, 0.5, 0.95]) {
        const sim = new Simu(s.de + part * (s.a - s.de));
        const id = s.membres[Math.floor(part * s.membres.length)]!;
        sim.parler(id, 20);
        const pres = place(id, sim.t);
        for (const fin = sim.t + 21; sim.t < fin;) sim.pas(DT, pres);
        // Le joueur s'en va : chacun rattrape son retard et finit sa journée comme prévu.
        const attendu = 22 / PNJ.rattrapage + 15;
        while (sim.t < Math.min(1319, s.a + 21 + attendu)) sim.pas(DT * 2, null);
        for (const x of s.membres)
          if (sim.t < 1318) expect(sim.fils.get(x)!.retard, `${x} dans ${s.id}, ${part}`).toBe(0);
          else expect(sim.sources.get(x)).not.toBe('reaction');
      }
  });

  it('un retardataire est attendu, mais pas pour toujours', () => {
    const s = scene('riviere');
    const sim = new Simu(s.de - 20);
    // Retenu sans fin loin de la scène.
    sim.fils.get('villageois_11')!.retard = 0;
    const bloque = sim.fils.get('villageois_11')!;
    while (sim.t < s.de + 30) {
      sim.pas(DT, null);
      bloque.avancer(DT, true);
      bloque.retard = Math.max(bloque.retard, sim.t - (s.de - 20));
    }
    expect(sim.sources.get('villageois_27')).toBe('reaction');
    while (sim.t < s.de + 200) {
      sim.pas(DT, null);
      bloque.retard = sim.t - (s.de - 20);
    }
    expect(sim.sources.get('villageois_27')).not.toBe('reaction');
    expect(sim.fils.get('villageois_27')!.retard).toBeLessThan(SCENES.attente_s);
  });

  it('écouter jusqu’au bout apprend la rumeur ; passer au dernier moment, non', () => {
    for (const s of scenes.filter((x) => x.tours.some((r) => r.apprend))) {
      const r = s.tours.find((x) => x.apprend)!;
      const ecoute = (depuis: number): Entendu[] => {
        const sim = new Simu(depuis);
        const j = visiter(s, 5);
        approcher(sim, j, centre(s), 4);
        jusqua(sim, s.a + 12, j);
        return sim.dit.filter((e) => e.sorte === 'rumeur');
      };
      expect(ecoute(s.de + 1), s.id).toMatchObject([{ habitant: r.habitant, id: r.apprend }]);
      expect(ecoute(r.t - 2), s.id).toEqual([]);
    }
  });
});

describe('ce que le jeu en fait', () => {
  const oreille = (entendus: Entendu[], sus: string[]) => {
    const journal: string[] = [];
    const o = {
      habitants: { scenes: { entendre: () => entendus }, habitant: qui, noeud: () => null },
      diegese: { locuteur: null },
      ui: {
        sousTitrer: (x: string) => journal.push(`ruban ${x}`),
        annoncer: (x: string) => journal.push(`carnet ${x}`),
      },
      audio: { parler: () => 0, carillon: () => undefined },
      savoir: {
        connait: (id: string) => sus.includes(id),
        apprendre: (l: string[]) => (sus.push(...l), l),
        texte: (id: string) => id,
      },
      univers,
    } as unknown as Oreille;
    return { o, journal };
  };

  it('la phrase va sur le ruban, la rumeur au carnet, une seule fois', () => {
    const sus: string[] = [];
    const { o, journal } = oreille(
      [
        { sorte: 'phrase', habitant: 'jute', texte: 'Bonjour.', duree: 2 },
        { sorte: 'rumeur', habitant: 'jute', id: 'R-REMOUS' },
        // Il ne la connaît pas : rien.
        { sorte: 'rumeur', habitant: 'jute', id: 'R-VIME' },
      ],
      sus,
    );
    ecouterScenes(o, 560);
    ecouterScenes(o, 561);
    expect(sus).toEqual(['R-REMOUS']);
    expect(journal.filter((x) => x.startsWith('carnet'))).toHaveLength(1);
    expect(journal[0]).toBe('ruban Jute : Bonjour.');
  });

  it('les étapes des scènes sont toutes dans la journée', () => {
    expect(etapesEcrites().filter((e) => e.source === 'scene').length).toBe(
      scenes.reduce((n, s) => n + s.etapes.length, 0),
    );
  });
});
