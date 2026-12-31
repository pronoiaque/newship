import metiersJson from '../../content/pnj/metiers.json';
import { GESTES } from '../config/valeurs';
import type { Village } from '../monde/village/village';
import { qRegard } from '../physics/quat';
import { type Vec3, add, dot, normalize, scale, sub } from '../physics/vec3';
import { adapter } from './foyers/adapter';
import { maisonDe } from './foyers/interieur';
import { type Passage, passage } from './foyers/portes';
import { FIN_S, etapesFoyers } from './foyers/soiree';
import { GESTES_ECRITS } from './gestes/catalogue';
import { OUTILS } from './gestes/outils';
import { type Couche, angles, delaiLeve, delaiPrise } from './gestes/pose';
import { type Repere, compose, inverse } from './gestes/squelette';
import type { EtapeGeste, FichierMetiers, Geste, Source } from './gestes/types';
import { type Etape, type Habitant, donneesPnj, vitesseMarche } from './habitants';
import { type PointSentier, type Reseau, versPoint } from './reseau';
import { type EtatHabitant, Routines } from './routine';
import { type OuvrageSuivi, construireOuvrages } from './metiers/suivi';
import {
  type Part,
  type SceneEcrite,
  Scenes,
  poserPlaces,
  preparer,
  scenesEcrites,
} from './scenes';
import { type Soir, etapesDuSoir } from './reactions';

export type EtapeSource = EtapeGeste & { source: Extract<Source, 'scene' | 'metier' | 'foyer'> };

/** Toutes les étapes écrites dans `content/pnj/`, avec leur rang. */
export function etapesEcrites(): EtapeSource[] {
  const metier = (e: EtapeGeste): EtapeSource => ({ ...e, source: 'metier' });
  return [
    ...(metiersJson as unknown as FichierMetiers).etapes.map(metier),
    ...etapesDuSoir().map(metier),
    ...etapesFoyers().map((e): EtapeSource => ({ ...e, source: 'foyer' })),
    ...scenesEcrites().flatMap((s) =>
      s.etapes.map((e): EtapeSource => ({ ...e, source: 'scene' })),
    ),
  ];
}

/** Un geste daté dans la journée de quelqu'un, avec l'objet qu'il prend et repose. */
export interface Segment {
  habitant: string;
  source: EtapeSource['source'];
  geste: Geste;
  de: number;
  a: number;
  vers?: string | undefined;
  objet?: { id: string; outil: string; avant: Repere; apres: Repere } | undefined;
}

/** Objet du monde : tenu par quelqu'un, ou posé (repère du corps céleste, à l'échelle du porteur). */
export interface ObjetSuivi {
  id: string;
  outil: string;
  tenues: {
    habitant: string;
    echelle: number;
    pris: number;
    pose: number;
    avant: Repere;
    apres: Repere;
  }[];
}

export interface Moment {
  etat: EtatHabitant;
  source: Source;
  couche: Couche | null;
  /** Sa part dans une scène à plusieurs. */
  part?: Part;
}

/** Une visite imposée : être à chaque lieu à l'heure dite, libre après `fin`. */
interface Visite {
  pas: { lieu: string; arrivee: number; depart: number }[];
  fin: number;
}

const lieuA = (r: readonly Etape[], t: number): number => {
  let k = 0;
  while (k + 1 < r.length && r[k + 1]![0] <= t) k++;
  return k;
};

/**
 * Glisse une visite dans une journée : on part assez tôt pour arriver à l'heure par les sentiers,
 * puis on reprend la journée là où elle en est, sans jamais sauter d'un lieu à l'autre.
 */
export function glisser(
  routine: readonly Etape[],
  v: Visite,
  duree: (de: string, vers: string) => number,
): Etape[] {
  const debut = v.pas[0]!;
  let k = lieuA(routine, debut.arrivee);
  let depart: number;
  for (; ; k--) {
    if (k < 0)
      throw new Error(`pas le temps d'arriver à ${debut.lieu} pour ${debut.arrivee.toFixed(0)} s`);
    const [t, lieu] = routine[k]!;
    const arrive = k ? t + duree(routine[k - 1]![1], lieu) : 0;
    if (lieu === debut.lieu && arrive <= debut.arrivee) {
      depart = -1;
      break;
    }
    depart = debut.arrivee - duree(lieu, debut.lieu) - GESTES.avance_s;
    if (depart >= arrive) break;
  }
  const out: Etape[] = routine.slice(0, k + 1);
  if (depart >= 0) out.push([depart, debut.lieu, 'attente']);
  v.pas.slice(1).forEach((p, i) => out.push([v.pas[i]!.depart, p.lieu, 'attente']));
  // La suite : ce qu'il aurait fait à cette heure, puis le reste, tant qu'il a le temps d'y aller.
  const j = lieuA(routine, v.fin);
  const suite = routine.slice(j);
  let ici = v.pas[v.pas.length - 1]!.lieu;
  let libre = v.fin;
  let manque = Infinity;
  suite.forEach(([t, lieu, acte], n) => {
    // Retenu loin de chez lui, il a manqué le début de sa soirée : il rentre sans attendre la suite.
    const part = Math.max(maisonDe(lieu) ? Math.min(t, manque) : t, libre);
    const arrive = part + duree(ici, lieu);
    const apres = suite[n + 1];
    if (apres && arrive > apres[0]) {
      manque = Math.min(manque, t);
      return;
    }
    manque = Infinity;
    out.push([part, lieu, acte]);
    ici = lieu;
    libre = arrive;
  });
  return out;
}

/** Périodes où l'habitant se tient au lieu, arrivé, d'après sa routine. */
function presences(
  r: readonly Etape[],
  lieu: string,
  duree: (de: string, vers: string) => number,
): [number, number][] {
  const out: [number, number][] = [];
  r.forEach(([t, l], k) => {
    if (l !== lieu) return;
    const de = k ? t + duree(r[k - 1]![1], l) : 0;
    const a = r[k + 1]?.[0] ?? Infinity;
    const d = out[out.length - 1];
    if (d && de - d[1] < 1e-6) d[1] = a;
    else if (a > de) out.push([de, a]);
  });
  return out;
}

/**
 * La journée complète : la routine de `content/pnj.json`, où l'on glisse les métiers, les foyers,
 * puis les scènes. Tout est une **fonction pure de l'heure**, identique à chaque boucle.
 */
export class Journees {
  readonly routines: Routines;
  readonly habitants: Habitant[];
  readonly segments = new Map<string, Segment[]>();
  readonly objets: ObjetSuivi[] = [];
  /** Sièges posés pour toute la boucle (repère du corps céleste). */
  readonly sieges: { outil: string; echelle: number; place: Repere }[] = [];
  /** Ouvrages évolutifs des métiers (EVO-18b) : établis posés ou objets tenus qui avancent. */
  readonly ouvrages: OuvrageSuivi[] = [];
  /** Scènes à plusieurs (EVO-18c). */
  readonly scenes: Scenes;
  /** Le dernier soir (EVO-18d) prend la suite de la journée. */
  soir: Soir | null = null;
  /** Portes que les habitants passent, et quand (EVO-18e). */
  readonly passages: Passage[] = [];

  constructor(
    private readonly reseau: Reseau,
    private readonly village: Village,
    habitants: readonly Habitant[],
    etapes: readonly EtapeSource[] = etapesEcrites(),
    scenes: readonly SceneEcrite[] = scenesEcrites(),
  ) {
    poserPlaces(reseau, village, scenes);
    const parId = new Map(habitants.map((h) => [h.id, { ...h }]));
    const siens = (e: EtapeSource): Habitant => {
      const h = parId.get(e.habitant);
      if (!h || h.fixe) throw new Error(`étape sans habitant de Claie : ${e.habitant}`);
      return h;
    };
    const geste = (e: EtapeSource): Geste => {
      const g = GESTES_ECRITS[e.geste];
      if (!g) throw new Error(`geste inconnu : ${e.geste}`);
      return g;
    };
    const temps =
      (h: Habitant) =>
      (a: string, b: string): number =>
        this.reseau.trajet(a, b).longueur / vitesseMarche(h);
    /** Heures d'un portage : prêt à partir, arrivé, objet reposé. */
    const heures = (e: EtapeSource & { type: 'portage' }): [number, number, number] => {
      const d = delaiLeve(geste(e));
      const part = e.de + d;
      const arrive = part + temps(siens(e))(e.depuis, e.vers);
      return [part, arrive, arrive + d + GESTES.avance_s];
    };
    // Les scènes en dernier : elles passent devant les métiers.
    const rang = (e: EtapeSource): number => (e.source === 'scene' ? 1 : 0);
    const debut = (e: EtapeSource): number => e.de;
    const triees = [...etapes].sort((a, b) => rang(a) - rang(b) || debut(a) - debut(b));
    for (const e of triees) {
      const h = siens(e);
      const v: Visite =
        e.type === 'poste'
          ? { pas: [{ lieu: e.lieu, arrivee: e.de, depart: e.a }], fin: e.a }
          : (() => {
              const [part, arrive, fin] = heures(e);
              return {
                pas: [
                  { lieu: e.depuis, arrivee: e.de, depart: part },
                  { lieu: e.vers, arrivee: arrive, depart: fin },
                ],
                fin,
              };
            })();
      try {
        h.routine = glisser(h.routine, v, temps(h));
      } catch (x) {
        throw new Error(`${h.id}, ${e.geste} à ${e.de} s : ${(x as Error).message}`, { cause: x });
      }
    }
    // Rien ne commence après la fin de la boucle.
    for (const h of parId.values()) h.routine = h.routine.filter(([t], k) => !k || t < FIN_S);
    this.habitants = habitants.map((h) => parId.get(h.id)!);
    this.routines = new Routines(reseau, village, this.habitants);
    // Une scène ne se joue que si ses étapes sont dans la journée.
    const jouees = scenes.filter((s) => s.etapes.every((e) => etapes.some((x) => x.source === 'scene' && x.habitant === e.habitant && x.de === e.de))); // prettier-ignore
    this.scenes = new Scenes(jouees.map(preparer), reseau, this.routines, (id) => parId.get(id)!);

    for (const e of triees) {
      const h = siens(e);
      const g = geste(e);
      const morceaux: [number, number][] =
        e.type === 'poste'
          ? presences(h.routine, e.lieu, temps(h))
              .map(([de, a]): [number, number] => [Math.max(de, e.de), Math.min(a, e.a)])
              .filter(([de, a]) => a - de >= Math.min(GESTES.minimum_s, e.a - e.de))
          : [[e.de, heures(e)[2]]];
      if (e.type === 'portage') {
        const [part, arrive] = heures(e);
        const ok =
          this.routines.a(h, part - 0.01).lieu === e.depuis &&
          this.routines.a(h, arrive + 0.01).lieu === e.vers &&
          this.routines.a(h, morceaux[0]![1] - 0.01).lieu === e.vers;
        if (!ok) throw new Error(`${h.id}, ${e.geste} à ${e.de} s : un portage ne se coupe pas`);
      }
      for (const [de, a] of morceaux) {
        const s: Segment = {
          habitant: h.id,
          source: e.source,
          geste: e.type === 'poste' ? adapter(g, e.lieu, reseau.placeInterieure(e.lieu), h.echelle) : g, // prettier-ignore
          de,
          a,
          vers: e.type === 'poste' ? e.vers : undefined,
        };
        const l = this.segments.get(h.id) ?? [];
        this.segments.set(h.id, l);
        const autre = l.find((x) => x.de < a && x.a > de);
        if (autre)
          throw new Error(`${h.id} : ${autre.geste.id} et ${g.id} se chevauchent à ${de} s`);
        l.push(s);
        l.sort((x, y) => x.de - y.de);
        if (g.siege) this.asseoir(h, g.siege, this.repere(h, de + 0.01));
        if (e.objet) this.confier(h, s, e.objet);
      }
    }
    for (const h of this.habitants) if (!h.fixe) this.franchir(h);
    for (const o of this.objets) o.tenues.sort((x, y) => x.pris - y.pris);
    this.ouvrages = construireOuvrages({
      segments: this.segments,
      habitants: this.habitants,
      repere: (id, t) => this.repere(parId.get(id)!, t),
      solLocal: (p) => {
        const l0 = this.village.repere.local(normalize(p));
        const sol = this.village.sol(l0.x, l0.z);
        const h = Math.hypot(p.x, p.y, p.z) - this.village.rayon;
        return Math.abs(sol - h) < 0.25
          ? { monde: versPoint(this.village, [l0.x, l0.z, sol]) }
          : null;
      },
    });
  }

  /** Les portes de sa journée ; il tend la main vers chacune, s'il ne porte rien. */
  private franchir(h: Habitant): void {
    const v = vitesseMarche(h);
    const l = this.segments.get(h.id) ?? [];
    h.routine.forEach(([t, lieu], k) => {
      const depuis = h.routine[k - 1]?.[1];
      if (!depuis) return;
      for (const { porte, s } of this.reseau.trajet(depuis, lieu).portes) {
        const p = passage(h.id, porte, t, s, v);
        // Parti ailleurs avant le seuil : il n'y va pas.
        if (p.seuil >= (h.routine[k + 1]?.[0] ?? Infinity)) continue;
        this.passages.push(p);
        const [de, a] = [Math.max(t, p.seuil - 1.1), p.seuil - 0.15];
        if (a - de < 0.5 || l.some((x) => x.de < a && x.a > de)) continue;
        l.push({ habitant: h.id, source: 'foyer', geste: GESTES_ECRITS.pousser!, de, a });
      }
    });
    this.segments.set(h.id, l.sort((x, y) => x.de - y.de)); // prettier-ignore
  }

  private asseoir(h: Habitant, outil: string, place: Repere): void {
    const deja = this.sieges.some((x) => dist(x.place.p, place.p) < 0.05);
    if (!deja) this.sieges.push({ outil, echelle: h.echelle, place });
  }

  /** Fixe où l'objet attend avant et après, au ras du sol réel, et l'ajoute au suivi. */
  private confier(h: Habitant, s: Segment, objet: { id: string; outil: string }): void {
    const outil = OUTILS[objet.outil];
    if (!outil) throw new Error(`outil inconnu : ${objet.outil}`);
    if (!s.geste.saisie) throw new Error(`${s.geste.id} ne tient pas d'objet`);
    const duree = s.a - s.de;
    if (duree < 2 * delaiLeve(s.geste))
      throw new Error(`${h.id}, ${s.geste.id} : ${duree.toFixed(1)} s, trop court pour un objet`);
    const poser = (t: number): { monde: Repere; local: Repere } => {
      const ici = this.repere(h, t);
      const [x, y, z] = s.geste.saisie!.repos;
      const { p: e, lieu } = this.routines.a(h, t);
      let monde = compose(ici, { p: scale({ x, y, z }, h.echelle), q: angles([0, 0, 0]) });
      // Sur le terrain, l'objet suit la pente ; sur un plancher, il reste à la hauteur des pieds.
      const l0 = this.village.repere.local(normalize(monde.p));
      const plat = [l0.x, l0.z] as const;
      const sol = this.village.sol(plat[0], plat[1]);
      if (
        !maisonDe(lieu) &&
        Math.abs(this.village.sol(e[0], e[1]) - e[2]) < 0.15 &&
        Math.abs(sol - e[2]) < 0.2
      )
        monde = { p: versPoint(this.village, [plat[0], plat[1], sol]), q: monde.q };
      const l = compose(inverse(ici), monde);
      return { monde, local: { p: scale(l.p, 1 / h.echelle), q: l.q } };
    };
    const [av, ap] = [poser(s.de + 0.01), poser(s.a - 0.01)];
    s.objet = { ...objet, avant: av.local, apres: ap.local };
    let o = this.objets.find((x) => x.id === objet.id);
    if (!o) this.objets.push((o = { ...objet, tenues: [] }));
    if (o.outil !== objet.outil) throw new Error(`${o.id} ne peut pas changer de forme`);
    const d = delaiPrise(s.geste);
    o.tenues.push({ habitant: h.id, echelle: h.echelle, pris: s.de + d, pose: s.a - d, avant: av.monde, apres: ap.monde }); // prettier-ignore
  }

  private segment(id: string, t: number): Segment | undefined {
    return this.segments.get(id)?.find((s) => t >= s.de && t < s.a);
  }

  /** Pieds et orientation d'un habitant à l'heure t (repère du corps céleste). */
  repere(h: Habitant, t: number): Repere {
    const e = this.a(h, t).etat;
    const { haut, avant } = orienter(this.village, e.p, e.dir);
    return { p: versPoint(this.village, e.p), q: qRegard(avant, haut) };
  }

  a(h: Habitant, t: number): Moment {
    return this.soir?.a(h, t) ?? this.deJour(h, t);
  }

  /** La journée, scènes comprises, sans le dernier soir. */
  deJour(h: Habitant, t: number): Moment {
    return this.scenes.jouer(h, t, this.seul(h, t));
  }

  /** Le moment d'un habitant, sans ce que les autres lui font faire. */
  private seul(h: Habitant, t: number): Moment {
    const etat = this.routines.a(h, t);
    const s = this.segment(h.id, t);
    if (!s) return { etat, source: 'attente', couche: null };
    if (s.vers && etat.vitesse === 0) {
      const c = this.reseau.point(s.vers);
      etat.dir = [c[0] - etat.p[0], c[1] - etat.p[1]];
    }
    // Le geste décide des bras : l'animation de fond reste calme.
    if (etat.vitesse === 0) etat.acte = 'attente';
    return {
      etat,
      source: s.source,
      couche: {
        geste: s.geste,
        t: t - s.de,
        reste: s.a - t,
        outil: s.objet && OUTILS[s.objet.outil],
        avant: s.objet?.avant,
        apres: s.objet?.apres,
      },
    };
  }

  /** Où est posé un objet à l'heure `heure(porteur)`, ou qui le tient. */
  objet(
    o: ObjetSuivi,
    heure: (habitant: string) => number,
  ): { tenu: string } | { pose: Repere; echelle: number } {
    let m = { pose: o.tenues[0]!.avant, echelle: o.tenues[0]!.echelle };
    for (const x of o.tenues) {
      const t = heure(x.habitant);
      if (t < x.pris) break;
      if (t <= x.pose) return { tenu: x.habitant };
      m = { pose: x.apres, echelle: x.echelle };
    }
    return m;
  }
}

const dist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Verticale et cap, dans le repère du corps céleste, d'un point et d'une direction de la combe. */
export function orienter(
  v: Village,
  p: PointSentier,
  dir: readonly [number, number],
): { haut: Vec3; avant: Vec3 } {
  const haut = v.repere.dir(p[0], p[1]);
  const l = Math.hypot(dir[0], dir[1]) || 1;
  const d = sub(v.repere.dir(p[0] + dir[0] / l, p[1] + dir[1] / l), haut);
  return { haut, avant: normalize(add(d, scale(haut, -dot(d, haut)))) };
}

/** Points connus de `content/pnj.json`, pour les outils de vérification. */
export const pointsConnus = (): string[] => Object.keys(donneesPnj().points);
