import { SOIR } from '../../config/valeurs';
import type { Village } from '../../monde/village/village';
import { type Vec3, add, cross, distance, dot, normalize, scale, sub } from '../../physics/vec3';
import { GESTES_ECRITS } from '../gestes/catalogue';
import type { Couche } from '../gestes/pose';
import type { Geste } from '../gestes/types';
import { type Acte, type Habitant, vitesseMarche } from '../habitants';
import type { Moment, Segment } from '../journee';
import { type PointSentier, type Reseau, type Trajet, surTrajet, versPoint } from '../reseau';
import { type Caractere, type DonneesSoir, type TableauSoir, caractereDe } from './types';
import { Appuis } from './terrain';
import { tenirLaMain } from './gestes';

/** Ce dont le soir a besoin de la journée : elle le précède, et il la prolonge. */
export interface JourPourSoir {
  habitants: readonly Habitant[];
  segments: ReadonlyMap<string, readonly Segment[]>;
  deJour(h: Habitant, t: number): Moment;
}

interface Soiree {
  h: Habitant;
  caractere: Caractere;
  /** Il s'arrête et lève les yeux, de `arret` à `reprise`. */
  arret: number;
  reprise: number;
  /** Chemin vers sa place du soir ; absent : il finit sa journée, un peu plus tard. */
  chemin: Trajet | null;
  tableau: TableauSoir | null;
  /** Heure et place d'arrivée ; Infinity : il sera encore en route. */
  arrivee: number;
  place: PointSentier;
  main: { avec: string; de: number; geste: Geste; dir: [number, number] } | null;
}

/** Gestes d'attente du soir, selon le caractère : brefs, espacés, jamais tous à la fois. */
const ATTENTES: Readonly<Record<Caractere, readonly [geste: string | null, acte: Acte][]>> = {
  enfant: [['visiere', 'attente'], [null, 'designer'], ['essuyer_le_front', 'attente']],
  ancien: [[null, 'regarder'], ['essuyer_le_front', 'attente'], ['coeur', 'regarder']],
  bourru: [[null, 'regarder'], ['visiere', 'attente']],
  vif: [['visiere', 'attente'], ['essuyer_le_front', 'attente'], [null, 'designer']],
  doux: [['coeur', 'regarder'], ['essuyer_le_front', 'attente'], [null, 'regarder']],
}; // prettier-ignore

/**
 * Le dernier soir (EVO-18d), de l'avertissement de la Veilleuse à la fin. Une **fonction pure de
 * l'heure**, comme la journée : qui arrive au milieu le trouve où il en est. Personne ne court,
 * personne ne sait.
 */
export class Soir {
  private readonly soirees = new Map<string, Soiree>();
  private dites = new Set<number>();
  private tPrec = -1;

  constructor(
    private readonly jour: JourPourSoir,
    private readonly reseau: Reseau,
    private readonly village: Village,
    private readonly donnees: DonneesSoir,
    /** Direction de la Veilleuse, repère d'Osier. */
    private readonly veilleuse: (t: number) => Vec3,
  ) {
    const appuis = new Appuis(village);
    const tableaux = new Map(donnees.tableaux.map((x) => [x.habitant, x]));
    for (const h of jour.habitants) {
      if (h.fixe) continue;
      // Qui a encore un ouvrage en main le finit : sa journée continue.
      if ((jour.segments.get(h.id) ?? []).some((s) => s.a > SOIR.debut_s)) continue;
      const arret = SOIR.debut_s + h.phase * SOIR.etalement_s;
      const reprise = arret + SOIR.arret_s + SOIR.arretPropre_s * h.profil.curiosite;
      const s: Soiree = {
        h,
        caractere: caractereDe(h),
        arret,
        reprise,
        chemin: null,
        tableau: tableaux.get(h.id) ?? null,
        arrivee: reprise,
        place: jour.deJour(h, arret).etat.p,
        main: null,
      };
      if (s.tableau) {
        s.chemin = this.tracer(appuis, h, arret, s.tableau);
        s.arrivee = reprise + s.chemin.longueur / vitesseMarche(h);
        s.place = s.chemin.pts[s.chemin.pts.length - 1]!;
      } else this.finDeJournee(s);
      this.soirees.set(h.id, s);
    }
    for (const [a, b] of donnees.mains) this.unir(a, b);
    this.unirVoisins();
  }

  /** Il finit le trajet entamé : à quelle heure est-il chez lui ? */
  private finDeJournee(s: Soiree): void {
    const d = s.reprise - s.arret;
    let t = s.arret;
    while (t < 1320 && !this.auBout(s.h, t)) t += 0.5;
    s.arrivee = t < 1320 ? t + d : Infinity;
    s.place = this.jour.deJour(s.h, Math.min(t, 1319.9)).etat.p;
  }

  /** Arrivé au dernier lieu de sa journée. */
  private auBout(h: Habitant, t: number): boolean {
    const [debut, lieu] = h.routine[h.routine.length - 1]!;
    if (t < debut) return false;
    const e = this.jour.deJour(h, t).etat;
    const depuis = h.routine[h.routine.length - 2]?.[1] ?? lieu;
    return (
      e.lieu === lieu && vitesseMarche(h) * (t - debut) >= this.reseau.trajet(depuis, lieu).longueur
    );
  }

  /** Des pieds de l'habitant à sa place du soir, par les sentiers. */
  private tracer(appuis: Appuis, h: Habitant, t: number, x: TableauSoir): Trajet {
    const e = this.jour.deJour(h, t).etat;
    const but = this.reseau.point(x.lieu);
    const [px, pz] = [but[0] + (x.ecart?.[0] ?? 0), but[1] + (x.ecart?.[1] ?? 0)];
    const place: PointSentier = [px, pz, appuis.pied(px, pz, but[2]) ?? but[2]];
    // En route : on continue, ou l'on fait demi-tour, au plus court.
    let k = 0;
    while (k + 1 < h.routine.length && h.routine[k + 1]![0] <= t) k++;
    const [debut, lieu] = h.routine[k]!;
    const depuis = h.routine[k - 1]?.[1] ?? lieu;
    const tr = this.reseau.trajet(depuis, lieu);
    const s = vitesseMarche(h) * (t - debut);
    let pts: PointSentier[];
    if (s < tr.longueur) {
      const i = tr.cumul.findIndex((c) => c > s);
      const devant = this.reseau.trajet(lieu, x.lieu);
      const derriere = this.reseau.trajet(depuis, x.lieu);
      pts =
        tr.longueur - s + devant.longueur < s + derriere.longueur
          ? [...tr.pts.slice(i), ...devant.pts.slice(1)]
          : [...tr.pts.slice(0, i).reverse(), ...derriere.pts.slice(1)];
    } else pts = [...this.reseau.trajet(lieu, x.lieu).pts];
    // Aux deux bouts, on coupe droit si le sol le permet, en gardant ses creux et ses bosses.
    const tout: PointSentier[] = [e.p, ...pts, place];
    for (const n of [4, 3, 2]) {
      const but = tout[n];
      const vu = but && appuis.droit(e.p, but[0], but[1]);
      if (!vu?.entier) continue;
      tout.splice(0, n, ...vu.pts.slice(0, -1));
      break;
    }
    for (let n = tout.length - 3; n >= Math.max(0, tout.length - 6); n--) {
      const vu = appuis.droit(tout[n]!, px, pz);
      if (!vu.entier) continue;
      tout.splice(n, Infinity, ...vu.pts);
      break;
    }
    const cumul = [0];
    for (let i = 1; i < tout.length; i++) {
      const [a, b] = [tout[i - 1]!, tout[i]!];
      cumul.push(cumul[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    return { pts: tout, cumul, longueur: cumul[cumul.length - 1]!, ascenseur: [], portes: [] };
  }

  /** Deux voisins immobiles, côte à côte, se prennent la main et regardent du même côté. */
  private unir(ida: string, idb: string): void {
    const [a, b] = [this.soirees.get(ida), this.soirees.get(idb)];
    if (!a || !b || a.main || b.main) return;
    const de = Math.max(a.arrivee, b.arrivee) + 1 + 6 * a.h.phase;
    if (de > 1310) return;
    const v = this.village;
    const [pa, pb] = [versPoint(v, a.place), versPoint(v, b.place)];
    const d = distance(pa, pb);
    if (d < SOIR.mainMin_m || d > SOIR.mainMax_m || Math.abs(a.place[2] - b.place[2]) > 0.12)
      return;
    // Face à ce qu'ils regardent, en gardant l'autre exactement à côté.
    const vise = this.versCible(a, de);
    const [ux, uz] = [b.place[0] - a.place[0], b.place[1] - a.place[1]];
    const cote = -uz * vise[0] + ux * vise[1] >= 0 ? 1 : -1;
    const dir: [number, number] = [-uz * cote, ux * cote];
    const haut = normalize(pa);
    // Le point où les paumes se touchent : plus près du plus petit, à la hauteur des deux bras.
    const [ea, eb] = [a.h.echelle, b.h.echelle];
    const m = add(add(pa, scale(sub(pb, pa), ea / (ea + eb))), scale(haut, 0.5 * Math.max(ea, eb)));
    for (const [moi, autre, p] of [
      [a, b, pa],
      [b, a, pb],
    ] as const) {
      // prettier-ignore
      const avant = this.avant(moi.place, dir);
      const droite = cross(haut, avant);
      const l = sub(m, p);
      const e = moi.h.echelle;
      const x = dot(l, droite) / e;
      const local = [x, dot(l, haut) / e, dot(l, avant) / e + 0.06] as const;
      moi.main = { avec: autre.h.id, de, geste: tenirLaMain(x > 0 ? 'd' : 'g', local), dir };
    }
  }

  /** Sur les seuils, deux voisins à portée de main n'ont pas besoin d'être écrits. */
  private unirVoisins(): void {
    const l = [...this.soirees.values()].filter((s) => !s.main && s.arrivee < 1300);
    for (let i = 0; i < l.length; i++)
      for (let k = i + 1; k < l.length; k++)
        // Les bourrus gardent les mains dans le dos.
        if (l[i]!.caractere !== 'bourru' && l[k]!.caractere !== 'bourru')
          this.unir(l[i]!.h.id, l[k]!.h.id);
  }

  private avant(p: PointSentier, dir: readonly [number, number]): Vec3 {
    const { repere } = this.village;
    const haut = repere.dir(p[0], p[1]);
    const l = Math.hypot(dir[0], dir[1]) || 1;
    const d = sub(repere.dir(p[0] + dir[0] / l, p[1] + dir[1] / l), haut);
    return normalize(sub(d, scale(haut, dot(d, haut))));
  }

  /** De quel côté il se tourne : quelqu'un, ou la Veilleuse. */
  private versCible(s: Soiree, t: number): [number, number] {
    const qui = s.tableau?.vers && this.soirees.get(s.tableau.vers);
    if (qui) return [qui.place[0] - s.place[0], qui.place[1] - s.place[1]];
    return this.versVeilleuse(t);
  }
  private versVeilleuse(t: number): [number, number] {
    const { repere } = this.village;
    const [o, x, z] = [repere.dir(0, 0), repere.dir(1, 0), repere.dir(0, 1)];
    const d = this.veilleuse(t);
    return [dot(d, normalize(sub(x, o))), dot(d, normalize(sub(z, o)))];
  }

  /** Son dernier soir à l'heure t ; null tant que la journée continue. */
  a(h: Habitant, t: number): Moment | null {
    const s = this.soirees.get(h.id);
    if (!s || t < s.arret) return null;
    if (t < s.reprise) {
      const m = this.jour.deJour(h, s.arret);
      const etat = { ...m.etat, dir: this.versVeilleuse(t), vitesse: 0, acte: 'regarder' as const };
      const couche = this.geste('visiere', t - s.arret, s.reprise - t);
      return { etat, source: 'scene', couche: h.profil.curiosite > 0.45 ? couche : null };
    }
    const u = t - s.reprise;
    if (s.chemin && t < s.arrivee) {
      const r = surTrajet(s.chemin, u * vitesseMarche(h));
      const etat = { p: r.p, dir: r.dir, vitesse: vitesseMarche(h), acte: 'attente' as const, lieu: s.tableau!.lieu }; // prettier-ignore
      return { etat, source: 'scene', couche: null };
    }
    const etat = s.chemin
      ? { p: s.place, dir: [0, 1] as [number, number], vitesse: 0, acte: 'attente' as Acte, lieu: s.tableau!.lieu } // prettier-ignore
      : { ...this.jour.deJour(h, s.arret + u).etat };
    if (t < s.arrivee) return { etat, source: 'scene', couche: null };
    etat.vitesse = 0;
    if (s.main && t >= s.main.de) {
      const couche: Couche = { geste: s.main.geste, t: t - s.main.de, reste: 1e3 };
      return { etat: { ...etat, dir: s.main.dir, acte: 'regarder' }, source: 'scene', couche };
    }
    // Avant d'avoir une main à prendre, ou sans personne : on attend, à sa façon.
    if (s.tableau?.acte) {
      return { etat: { ...etat, dir: this.versCible(s, t), acte: s.tableau.acte }, source: 'scene', couche: null }; // prettier-ignore
    }
    const periode = 13 + 7 * h.phase;
    const n = Math.floor((t - s.arrivee) / periode);
    const dans = (t - s.arrivee) % periode;
    const l = ATTENTES[s.caractere];
    const [geste, acte] = l[(n + Math.floor(h.phase * 9)) % l.length]!;
    // Une main va bientôt se tendre : on ne commence plus rien.
    const libre = !s.main || t - dans + 6 < s.main.de;
    const couche = geste && libre && dans < 6 ? this.geste(geste, dans, 6 - dans) : null;
    return { etat: { ...etat, dir: this.versCible(s, t), acte: dans < 6 && libre ? acte : 'regarder' }, source: 'scene', couche }; // prettier-ignore
  }

  private geste(id: string, t: number, reste: number): Couche {
    return { geste: GESTES_ECRITS[id]!, t, reste };
  }

  /** Avec qui il se tient la main, et depuis quand (tests, diagnostic). */
  mains(id: string): { avec: string; de: number } | null {
    return this.soirees.get(id)?.main ?? null;
  }
  /** Où et quand il s'arrête pour de bon. */
  arrivee(id: string): { t: number; p: PointSentier; chemin: readonly PointSentier[] } | null {
    const s = this.soirees.get(id);
    return s ? { t: s.arrivee, p: s.place, chemin: s.chemin?.pts ?? [] } : null;
  }

  /**
   * La réplique qui se dit maintenant à portée de l'oreille `p`, une seule fois par boucle. `ou` : la
   * place de l'habitant à l'écran, null s'il ne peut pas parler.
   */
  replique(
    t: number,
    p: Vec3,
    ou: (id: string) => Vec3 | null,
  ): { habitant: string; texte: string } | null {
    if (t < this.tPrec) this.dites = new Set();
    this.tPrec = t;
    if (t < SOIR.debut_s) return null;
    for (const [i, r] of this.donnees.repliques.entries()) {
      if (t < r.t || t > r.t + SOIR.repliqueRetard_s || this.dites.has(i)) continue;
      const q = ou(r.habitant);
      if (!q || distance(q, p) > SOIR.entendre_m) continue;
      this.dites.add(i);
      return { habitant: r.habitant, texte: r.texte };
    }
    return null;
  }
}
