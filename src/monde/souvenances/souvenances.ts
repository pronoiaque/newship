/**
 * Les Souvenances (EVO-17f, `docs/LORE.md` §3.3) : quand et où chacune se montre. Leurs gestes sont
 * des fonctions de l'heure ; ne sont retenus ici que ce qui dépend du joueur : a-t-elle pu naître,
 * l'a-t-il effilochée, a-t-elle déjà tourné la tête. Tout s'efface à la boucle suivante.
 *
 * Elles ne pèsent sur rien : ni contact, ni son, ni savoir.
 */
import { SOUVENANCES } from '../../config/valeurs';
import { type Quat, qConj, qMul, qRegard, qRot } from '../../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import type { Forme } from '../forme/formes';
import type { Support } from '../supports';
import type { EtatFil } from './fil';
import { cibles } from './gestes';
import { type Lecteur, type Place, attache, placeAuteur, solSous } from './place';
import { poserFigure } from './scene';
import { type Cibles, CORPS, lisse, mix } from './squelette';
import type { FichierSouvenances, FigureScene, NoeudHabite, SceneMuette } from './types';

const S = SOUVENANCES;
const Y = v3(0, 1);

/** Une silhouette visible : ce qu'il faut pour la dessiner, dans le repère du corps. */
export interface Silhouette {
  id: string;
  corps: string;
  p: Vec3;
  /** x à droite, y en haut, z devant. */
  q: Quat;
  cibles: Cibles;
  fil: EtatFil;
}

/** Ce que le joueur change à une silhouette, jusqu'à la fin de la boucle. */
interface Vie {
  nee: number | null;
  defaite: number | null;
}

interface Repere {
  p: Vec3;
  q: Quat;
}

interface Auteur {
  noeud: NoeudHabite;
  corps: string;
  place: Place;
  ancre: Vec3;
  /** Secondes depuis l'ouverture du carnet : l'horloge du monde est arrêtée pendant la lecture. */
  s: number;
  /** Seconde où il commence à se défaire. */
  fin: number | null;
  duree: number;
}

export interface MondeSouvenances {
  forme(corps: string): Forme | undefined;
  supports: readonly Support[];
}

export class Souvenances {
  /** Silhouettes à dessiner en ce moment. */
  visibles: Silhouette[] = [];
  private readonly vies = new Map<string, Vie>();
  /** Auteurs défaits par une approche : ils ne reviennent qu'à la boucle suivante. */
  private readonly effiloches = new Set<string>();
  private auteur: Auteur | null = null;
  private readonly reperes = new Map<string, Repere>();
  private readonly exception: { noeud: NoeudHabite; support: Support } | null;
  private placeGraine: Place | null | undefined;
  /** Heure à laquelle elle a tourné la tête, dans cette boucle. */
  private tourne: number | null = null;

  constructor(
    private readonly monde: MondeSouvenances,
    private readonly contenu: FichierSouvenances,
  ) {
    const noeud = contenu.noeuds.find((n) => n.exception);
    const support = noeud && monde.supports.find((x) => x.lieu === noeud.lieu);
    this.exception = noeud && support ? { noeud, support } : null;
  }

  reinitialiser(): void {
    this.vies.clear();
    this.effiloches.clear();
    this.visibles = [];
    this.auteur = null;
    this.tourne = null;
  }

  /** A-t-elle tourné la tête, dans cette boucle ? */
  get teteTournee(): boolean {
    return this.tourne !== null;
  }

  /** Le joueur ouvre un écrit : son auteur se tisse à côté, s'il a la place. */
  lire(lieu: string, j: Lecteur, t: number): void {
    const noeud = this.contenu.noeuds.find((n) => n.lieu === lieu && !n.exception);
    if (!noeud || this.effiloches.has(lieu)) return;
    const support = this.monde.supports.find((x) => x.lieu === lieu);
    const forme = support && this.monde.forme(support.corps);
    if (!support || !forme || j.corps !== support.corps) return;
    const place = placeAuteur(forme, support, j, t);
    if (!place) return;
    const ancre = attache(support);
    this.auteur = { noeud, corps: support.corps, place, ancre, s: 0, fin: null, duree: S.detissage_s }; // prettier-ignore
  }

  /** `dt` : temps réel ; `t` : heure du monde ; `j` : le joueur à pied, sinon null. */
  pas(dt: number, t: number, j: Lecteur | null, enLecture: boolean): void {
    this.visibles = [];
    this.suivreAuteur(dt, t, j, enLecture);
    for (const sc of this.contenu.scenes)
      if (sc.etat === 'jouée' && t >= sc.debut_s && t < sc.debut_s + sc.duree_s)
        sc.figures.forEach((f, i) => this.jouer(sc, f, i, t, j));
    this.veiller(t, j);
  }

  // ------------------------------------------------------------------ près d'un écrit

  private suivreAuteur(dt: number, t: number, j: Lecteur | null, enLecture: boolean): void {
    const a = this.auteur;
    if (!a) return;
    a.s += dt;
    if (!enLecture) a.fin ??= Math.max(a.s, S.tissage_s) + S.reste_s;
    if (j && !this.effiloches.has(a.noeud.lieu) && ecart(j, a.corps, a.place.p) < S.effiloche_m) {
      this.effiloches.add(a.noeud.lieu);
      a.fin = Math.min(a.fin ?? Infinity, a.s);
      a.duree = S.effiloche_s;
    }
    const defait = a.fin === null ? 0 : Math.max(0, (a.s - a.fin) / a.duree);
    if (defait >= 1 || (j && j.corps !== a.corps)) {
      this.auteur = null;
      return;
    }
    const g = cibles(a.noeud.geste, { t: a.s, u: 0, pas: 0, tourne: 0 });
    this.montrer(
      `${a.noeud.lieu}-auteur`,
      a.corps,
      a.place.p,
      qRegard(a.place.avant, a.place.haut),
      g,
      {
        // prettier-ignore
        tisse: a.s / S.tissage_s,
        defait,
        t: a.s,
        graine: graine(a.noeud.lieu),
        ancre: a.ancre,
        taille: S.auteur_m,
      },
    );
  }

  // ------------------------------------------------------------------ scènes muettes

  /** Du repère d'une scène à celui du corps. */
  repere(sc: SceneMuette): Repere | null {
    const deja = this.reperes.get(sc.id);
    if (deja) return deja;
    let r: Repere | null = null;
    if (sc.bati) r = this.monde.forme(sc.corps)?.batis?.bati(sc.bati)?.pose ?? null;
    else {
      const s = this.monde.supports.find((x) => x.lieu === sc.lieu);
      if (s) r = { p: s.p, q: qRegard(cross(s.face, s.haut), s.haut) };
    }
    if (r) this.reperes.set(sc.id, r);
    return r;
  }

  /** Une figure à `s` secondes de sa scène, sans rien savoir du joueur. */
  figure(sc: SceneMuette, f: FigureScene, s: number): Omit<Silhouette, 'fil'> | null {
    const r = this.repere(sc);
    if (!r) return null;
    const x = poserFigure(sc, f, s);
    return {
      id: `${sc.id}-${f.id}`,
      corps: sc.corps,
      p: add(r.p, qRot(r.q, x.p)),
      q: qMul(r.q, qRegard(v3(Math.cos(x.cap), 0, Math.sin(x.cap)), Y)),
      cibles: x.cibles,
    };
  }

  private jouer(sc: SceneMuette, f: FigureScene, i: number, t: number, j: Lecteur | null): void {
    const s = t - sc.debut_s;
    const x = this.figure(sc, f, s);
    const r = this.repere(sc);
    if (!x || !r) return;
    // Chacune un peu après l'autre.
    const vie = this.vivre(x.id, x.corps, x.p, t, sc.debut_s + 0.35 * (i % 4), j);
    if (vie.nee === null) return;
    const fin = lisse((s - (sc.duree_s - S.detissage_s)) / S.detissage_s);
    this.montrer(x.id, x.corps, x.p, x.q, x.cibles, {
      tisse: (t - vie.nee) / S.tissage_s,
      defait: Math.max(fin, defaite(vie, t)),
      t: s,
      graine: graine(x.id),
      ancre: add(r.p, qRot(r.q, v3(...f.ancre))),
      taille: f.taille_m,
    });
  }

  /** Naissance et effilochage : tout ce que le joueur y change. */
  private vivre(
    id: string,
    corps: string,
    p: Vec3,
    t: number,
    debut: number,
    j: Lecteur | null,
  ): Vie {
    // prettier-ignore
    let v = this.vies.get(id);
    if (!v) this.vies.set(id, (v = { nee: null, defaite: null }));
    const d = j ? ecart(j, corps, p) : Infinity;
    if (v.nee === null && t >= debut) {
      const derriere = !!j && d < S.dos_m && dot(sub(p, j.p), j.regard) < 0.35 * d;
      if (d >= S.naissance_m && !derriere) v.nee = t - debut < 0.25 ? debut : t;
    }
    if (v.nee !== null && d < S.effiloche_m) v.defaite ??= t;
    return v;
  }

  // ------------------------------------------------------------------ celle de la Graine

  /** Les trois accords réunis, une Souvenance attend au bord du Métier, et tourne la tête, une fois. */
  private veiller(t: number, j: Lecteur | null): void {
    const e = this.exception;
    const forme = e && this.monde.forme(e.support.corps);
    if (!e || !forme?.graine?.voileLeve) return;
    const x = (this.placeGraine ??= this.auBalcon(forme, e.support, t));
    if (!x) return;
    const corps = e.support.corps;
    const vie = this.vivre('graine', corps, x.p, t, t, j);
    if (vie.nee === null) return;
    const q = qRegard(x.avant, x.haut);
    const g = cibles(e.noeud.geste, { t, u: 0, pas: 0, tourne: 0 });
    if (j && vie.defaite === null && t - vie.nee > S.tissage_s) this.tournerLaTete(g, x, q, t, j);
    this.montrer('graine', corps, x.p, q, g, {
      tisse: (t - vie.nee) / S.tissage_s,
      defait: defaite(vie, t),
      t,
      graine: 3,
      ancre: attache(e.support),
      taille: S.auteur_m,
    });
  }

  private tournerLaTete(g: Cibles, x: Place, q: Quat, t: number, j: Lecteur): void {
    const { regard_m, tourne_s, garde_s } = S.graine;
    const v = sub(x.p, j.p);
    const d = length(v);
    // Il faut que le joueur la voie faire : elle est devant lui, à quelques pas.
    if (d < regard_m && dot(v, j.regard) > 0.75 * d) this.tourne ??= t;
    if (this.tourne === null) return;
    const s = t - this.tourne;
    const k = lisse(s / tourne_s) * (1 - lisse((s - tourne_s - garde_s) / tourne_s));
    const o = scale(qRot(qConj(q), sub(j.oeil, x.p)), CORPS.taille / S.auteur_m);
    const lacet = Math.max(-1.35, Math.min(1.35, Math.atan2(o.x, o.z) - g.torse.lacet));
    const site = Math.max(-0.4, Math.min(0.5, Math.atan2(2.4 - o.y, Math.hypot(o.x, o.z))));
    g.tete.lacet = mix(g.tete.lacet, lacet, k);
    g.tete.tangage = mix(g.tete.tangage, site, k);
    g.tete.roulis *= 1 - k;
  }

  /** Sur le balcon, au-delà du nœud pour qui arrive par la passerelle. */
  private auBalcon(forme: Forme, s: Support, t: number): Place | null {
    const autour = (a: number): Vec3 => {
      const [c, k] = [Math.cos(a), Math.sin(a)];
      return v3(s.p.x * c + s.p.z * k, s.p.y, s.p.z * c - s.p.x * k);
    };
    const a = (S.graine.place_deg * Math.PI) / 180;
    // La passerelle la plus proche du nœud dit d'où l'on vient.
    const arrivees = forme.graine!.chemins.map((c) => c.at(-1)!);
    const venue = arrivees.sort((x, y) => length(sub(x, s.p)) - length(sub(y, s.p)))[0]!;
    const loin = (x: number): number => length(sub(autour(x), venue));
    const la = autour(loin(a) > loin(-a) ? a : -a);
    const haut = normalize(v3(-la.x, 0, -la.z));
    const p = solSous((x) => forme.sdf(x, t), add(la, scale(haut, 1.3)), haut);
    if (!p) return null;
    // De trois quarts dos : le joueur n'est pas devant elle.
    const nous = normalize(sub(s.p, p));
    const large = v3(0, Math.sign(s.face.y) || 1, 0);
    return { p, haut, avant: normalize(add(scale(nous, 0.3), scale(large, 0.95))) };
  }

  private montrer(id: string, corps: string, p: Vec3, q: Quat, c: Cibles, fil: EtatFil): void {
    if (fil.tisse <= 0 || fil.defait >= 1) return;
    this.visibles.push({ id, corps, p, q, cibles: c, fil: { ...fil, ancre: qRot(qConj(q), sub(fil.ancre, p)) } }); // prettier-ignore
  }
}

const ecart = (j: Lecteur, corps: string, p: Vec3): number =>
  j.corps === corps ? length(sub(j.p, p)) : Infinity;

const defaite = (v: Vie, t: number): number =>
  v.defaite === null ? 0 : Math.max(0, (t - v.defaite) / S.effiloche_s);

/** Nombre tiré du nom, pour que deux silhouettes ne soient pas défaites aux mêmes endroits. */
const graine = (id: string): number => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 997;
  return h / 40;
};
