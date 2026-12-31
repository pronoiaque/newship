import { PNJ, REACTIONS, SOIR } from '../../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { qRegard } from '../../physics/quat';
import { GESTES_ECRITS } from '../gestes/catalogue';
import { angles, avancement, delaiLeve } from '../gestes/pose';
import { type Repere, compose } from '../gestes/squelette';
import type { Village } from '../../monde/village/village';
import type { Habitant } from '../habitants';
import { type Moment, orienter } from '../journee';
import type { Proposition } from '../priorite';
import { type PointSentier, type Trajet, surTrajet, versPoint } from '../reseau';
import type { FaitDuCiel } from './ciel';
import { Appuis, Champ } from './terrain';
import { type Caractere, type DefReaction, type Faits, QUAND, type Quand, caractereDe } from './types'; // prettier-ignore

/** Un habitant tel que l'écran le connaît, au moment où on l'interroge. */
export interface PlaceVue {
  corps: string;
  p: Vec3;
  avant?: Vec3;
  moment?: Moment | null;
  fil?: { retard: number };
}

/**
 * Un écart daté à la journée : poser son outil, y aller, réagir, revenir, reprendre. Tout se déduit
 * de `u`, le temps écoulé depuis son début ; il s'efface quand il est fini.
 */
interface Ecart {
  def: DefReaction;
  /** La journée au moment où elle s'est suspendue : on y revient exactement. */
  base: Moment | null;
  u: number;
  /** Vitesse à laquelle on range et reprend son ouvrage ; durée de chacun (s). */
  hate: number;
  ranger: number;
  chemin: Trajet | null;
  vitesse: number;
  sur: number;
  max: number;
  /** Ce que l'on regarde, et si on lui tourne le dos. */
  cible: () => Vec3 | null;
  dos: boolean;
}

const trajetDe = (pts: PointSentier[]): Trajet => {
  const cumul = [0];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!];
    cumul.push(cumul[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return {
    pts,
    cumul,
    longueur: cumul[cumul.length - 1]!,
    ascenseur: pts.map(() => false),
    portes: [],
  };
};

/** Dans une scène à plusieurs, on ne s'interrompt que pour cela : le reste la couperait sans raison. */
const EN_SCENE: readonly Quand[] = ['nasse_pres', 'bouscule', 'lampe', 'cornet'];

/** À mi-corps : une pièce se lit au-dessus de son plancher. */
const auVentre = (p: Vec3): Vec3 => add(p, scale(p, 0.5 / length(p)));

const frac = (x: number): number => x - Math.floor(x);

export class Reactions {
  readonly appuis: Appuis;
  private readonly ecarts = new Map<string, Ecart>();
  /** Heure à partir de laquelle quelqu'un peut réagir de nouveau à la même chose. */
  private readonly repos = new Map<string, number>();
  private readonly fois = new Map<string, number>();
  /** Temps passé dans le faisceau, ou à être regardé travailler (s). */
  private readonly expose = new Map<string, number>();
  private readonly caracteres = new Map<string, Caractere>();
  private readonly dernieres = new Map<string, PointSentier>();
  private faits: Faits = { nasse: null, joueur: null, lampe: false, cornet: false };
  private t = -1;
  private dt = 0;
  /** Celui qui parle avec le joueur : rien de neuf ne le distrait. */
  private retenu: string | null = null;
  /** Un chemin a déjà été cherché à cette image : les autres attendront la suivante. */
  private cherche = false;
  private envol = -Infinity;
  private pose = -Infinity;
  private champ: Champ | null = null;
  /** Nasse en (x, z, hauteur) dans la combe. */
  private coque: PointSentier | null = null;

  constructor(
    private readonly village: Village,
    private readonly defs: readonly DefReaction[],
    private readonly ciel: readonly FaitDuCiel[],
    /** Ce point est-il dans une pièce ? On ne s'écarte pas au travers des murs (EVO-18e). */
    private readonly dedans: (p: Vec3) => boolean = () => false,
  ) {
    this.appuis = new Appuis(village, (p) => this.dedans(p));
  }

  /** Une fois par image, avant de demander à chacun ce qu'il fait. */
  vivre(t: number, f: Faits): void {
    this.retenu = null;
    this.cherche = false;
    if (t < this.t) this.oublier();
    this.dt = this.t < 0 ? 0 : Math.min(1, t - this.t);
    this.t = t;
    const avant = this.faits.nasse;
    this.faits = f;
    const n = f.nasse?.corps === 'osier' ? f.nasse : null;
    this.coque = n ? this.local(n.p) : null;
    if (n && avant?.corps === 'osier' && avant.pose !== n.pose) {
      if (n.pose) {
        this.pose = t;
        this.champ = new Champ(this.appuis, this.coque!);
      } else {
        this.envol = t;
        this.champ = null;
        // La fête est finie : les enfants qui l'entouraient rentrent.
        for (const e of this.ecarts.values())
          if (e.def.quand === 'nasse_posee') this.abreger(e, 1.5);
      }
    }
    // Au temps, pas à l'image : à 30 i/s, les enfants viennent d'aussi loin qu'à 60.
    const cases = Math.ceil(this.dt * REACTIONS.casesParSeconde - 1e-6);
    this.champ?.avancer(Math.min(REACTIONS.casesParImage, cases));
  }

  private oublier(): void {
    this.ecarts.clear();
    this.repos.clear();
    this.fois.clear();
    this.expose.clear();
    this.dernieres.clear();
    this.champ = null;
    this.envol = this.pose = -Infinity;
    this.t = -1;
  }

  /** Une conversation retient l'habitant là où sa réaction l'a mené. */
  retenir(id: string): void {
    this.retenu = id;
    const e = this.ecarts.get(id);
    if (e) e.u -= this.dt;
  }

  /** Quelqu'un réagit-il en ce moment ? (diagnostic, tests) */
  enCours(id: string): Quand | null {
    return this.ecarts.get(id)?.def.quand ?? null;
  }

  /** Branché sur `VueHabitants.reactions`. */
  readonly source = (h: Habitant, t: number, place: PlaceVue): Proposition | null => {
    let e = this.ecarts.get(h.id);
    if (e) {
      e.u += this.dt;
      this.entretenir(h, e, t, place);
      if (e.u >= this.duree(e)) {
        this.ecarts.delete(h.id);
        this.repos.set(`${h.id}:${e.def.quand}`, t + REACTIONS.repos_s[e.def.quand]);
        e = undefined;
      }
    } else e = this.declencher(h, t, place);
    const p = e ? this.proposition(h, e) : null;
    const ici = p?.place?.p ?? place.moment?.etat.p;
    if (ici) this.dernieres.set(h.id, ici);
    return p;
  };

  // --- Déclencheurs ---

  private declencher(h: Habitant, t: number, place: PlaceVue): Ecart | undefined {
    // Les fixes n'ont pas de journée ; les autres, pas encore avant la première image.
    if (h.id === this.retenu || t >= SOIR.debut_s || (!h.fixe && !place.moment)) return undefined;
    const base = place.moment ?? null;
    const c = base?.couche;
    if (c?.geste.dort) return undefined;
    // Deux porteurs tiennent la même perche : aucun ne la lâche.
    if (base?.part?.fixe && !c?.geste.siege) return undefined;
    // On ne coupe pas quelqu'un qui se baisse pour prendre ou reposer son outil.
    if (c && Math.min(c.t, c.reste) < this.sortie(base)) return undefined;
    for (const quand of this.stimuli(h, t, place)) {
      if (base?.part && !EN_SCENE.includes(quand)) continue;
      if ((this.repos.get(`${h.id}:${quand}`) ?? -Infinity) > t) continue;
      const def = this.choisir(h, quand);
      if (!def) continue;
      const e = this.creer(h, def, t, place, base);
      if (!e) continue;
      // Tout le retard doit être rattrapé quand commence le dernier soir.
      const retard = (place.fil?.retard ?? 0) + this.duree(e);
      if (t + this.duree(e) + retard / PNJ.rattrapage > SOIR.debut_s) return undefined;
      this.ecarts.set(h.id, e);
      this.fois.set(`${h.id}:${quand}`, (this.fois.get(`${h.id}:${quand}`) ?? 0) + 1);
      return e;
    }
    return undefined;
  }

  private stimuli(h: Habitant, t: number, place: PlaceVue): Quand[] {
    const out: Quand[] = [];
    const R = REACTIONS;
    if (place.corps === 'osier' && this.coque) {
      const d = distance3(place.p, this.faits.nasse!.p);
      if (d < 200) {
        const [x, z, haut] = this.local(place.p);
        const plat = Math.hypot(x - this.coque[0], z - this.coque[1]);
        const dessus = this.coque[2] - haut;
        if (
          !this.faits.nasse!.pose &&
          plat < R.nassePres_m &&
          dessus > -3 &&
          dessus < R.nasseHaute_m
        )
          out.push('nasse_pres');
        if (this.caractere(h) === 'enfant' && t - this.pose < R.appel_s && plat < R.enfants_m)
          out.push('nasse_posee');
        const depuis = t - this.envol - h.phase * R.etalement_s;
        if (depuis > 0 && depuis < 4 && d < R.decollage_m) out.push('decollage');
      }
    }
    const j = this.faits.joueur;
    if (j && j.corps === place.corps) {
      const v = sub(place.p, j.p);
      const d = length(v);
      if (d < R.cornet_m) {
        const haut = normalize(place.p);
        const plat = sub(v, scale(haut, dot(v, haut)));
        const allure = length(sub(j.v, scale(haut, dot(j.v, haut))));
        if (length(plat) < R.heurt_m && Math.abs(dot(v, haut)) < 1.2 && allure > R.course_ms)
          out.push('bouscule');
        const oeil = sub(add(place.p, scale(haut, 0.98 * h.echelle)), j.oeil);
        const vise = dot(oeil, j.regard) / Math.max(1e-6, length(oeil));
        const deFace = !place.avant || dot(place.avant, oeil) < -0.2 * length(oeil);
        if (
          this.compter(
            `${h.id}:lampe`,
            this.faits.lampe && d < R.lampe_m && vise > 0.97 && deFace,
          ) > R.lampe_s
        )
          // prettier-ignore
          out.push('lampe');
        if (this.faits.cornet) out.push('cornet');
        const travaille =
          place.moment?.source === 'metier' && !!place.moment.couche && allure < 0.6;
        if (
          this.compter(`${h.id}:travail`, travaille && d < R.travail_m && vise > 0.92) > R.travail_s
        )
          // prettier-ignore
          out.push('travail');
      }
    }
    if (place.corps === 'osier')
      for (const f of this.ciel) {
        const depuis = t - f.t - h.phase * R.etalement_s;
        if (depuis > 0 && depuis < 2 && this.attentif(h, f)) out.push(f.quand);
      }
    return out.sort((a, b) => QUAND.indexOf(a) - QUAND.indexOf(b));
  }

  /** Tout le monde ne lève pas le nez à chaque fois : question de curiosité, et de moment. */
  private attentif(h: Habitant, f: FaitDuCiel): boolean {
    if (f.quand === 'puits' && h.id === 'liane') return true;
    const seuil = f.quand === 'eclat' ? 1.3 : f.quand === 'lumiere' ? 0.8 : 0.35;
    return frac(h.phase * 13.7 + f.t * 0.0137) < h.profil.curiosite * seuil;
  }

  private compter(cle: string, vrai: boolean): number {
    if (!vrai) {
      this.expose.delete(cle);
      return 0;
    }
    const s = (this.expose.get(cle) ?? 0) + this.dt;
    this.expose.set(cle, s);
    return s;
  }

  private caractere(h: Habitant): Caractere {
    let c = this.caracteres.get(h.id);
    if (!c) this.caracteres.set(h.id, (c = caractereDe(h)));
    return c;
  }

  private choisir(h: Habitant, quand: Quand): DefReaction | null {
    const c = this.caractere(h);
    const l = this.defs.filter((d) => d.quand === quand && (!d.qui || d.qui.includes(c)));
    const n = this.fois.get(`${h.id}:${quand}`) ?? 0;
    return l.length ? l[Math.floor(frac(h.phase * 7.3 + n * 0.382) * l.length)]! : null;
  }

  // --- L'écart ---

  private creer(
    h: Habitant,
    def: DefReaction,
    t: number,
    place: PlaceVue,
    base: Moment | null,
  ): Ecart | null {
    const R = REACTIONS;
    const nasse = (): Vec3 | null =>
      this.faits.nasse?.corps === place.corps ? this.faits.nasse.p : null;
    const joueur = (): Vec3 | null =>
      this.faits.joueur?.corps === place.corps ? this.faits.joueur.oeil : null;
    const q = def.quand;
    const fait = this.ciel.find(
      (f) => f.quand === q && t - f.t >= 0 && t - f.t < R.etalement_s + 3,
    );
    const p0 = place.p;
    const e: Ecart = {
      def,
      base,
      u: 0,
      hate: 1,
      ranger: 0,
      chemin: null,
      vitesse: PNJ.course_ms * h.profil.tempo,
      sur: def.duree,
      max: def.duree,
      cible: fait
        ? () => add(p0, scale(fait.dir(this.t), 500))
        : q.startsWith('nasse') || q === 'decollage'
          ? nasse
          : joueur,
      dos: false,
    };
    if (q === 'cornet') e.max = R.cornet_s;
    if (q === 'lampe') {
      e.max = R.ebloui_s;
      e.dos = (this.fois.get(`${h.id}:lampe`) ?? 0) >= 2 && !base?.couche;
    }
    const ici = base?.etat.p;
    // Chez soi, on réagit sur place, et l'on ne sort pas voir la Nasse.
    if (ici && this.dedans(auVentre(place.p))) return q.startsWith('nasse') ? null : e;
    // Dans l'ascenseur, on ne descend pas en route.
    if (ici && this.appuis.pied(ici[0], ici[1], ici[2]) === null) return null;
    if (!ici) return e;

    const libre = (p: PointSentier): boolean => this.estLibre(h.id, p);
    let pts: PointSentier[] | null = null;
    if (q !== 'bouscule' && q !== 'nasse_pres' && q !== 'nasse_posee') return e;
    if (this.cherche) return null;
    if (q === 'nasse_pres' && this.coque) {
      this.cherche = true;
      e.hate = R.hate;
      e.max = R.ecarte_s;
      pts = this.appuis.fuir(ici, [this.coque[0], this.coque[1]], R.recul_m, 1, libre);
    } else if (q === 'bouscule' && !base.couche) {
      this.cherche = true;
      const j = this.local(this.faits.joueur!.p);
      pts = this.appuis.fuir(ici, [j[0], j[1]], R.ecartHeurt_m, 0.3, libre);
    } else if (q === 'nasse_posee') {
      // On ne cherche un chemin que deux fois par seconde.
      if (Math.floor((t + h.phase) * 2) === Math.floor((t - this.dt + h.phase) * 2)) return null;
      this.cherche = true;
      pts = this.cheminNasse(h, ici);
      if (!pts || base.couche?.geste.corps === 'bras') return null;
    }
    if (pts && pts.length > 1) {
      e.chemin = trajetDe(pts);
      if (!this.garde(base)) e.ranger = this.sortie(base) / e.hate;
    }
    return e;
  }

  private cheminNasse(h: Habitant, ici: PointSentier): PointSentier[] | null {
    const pts = this.champ?.chemin(ici);
    if (!pts) return null;
    const bout = pts[pts.length - 1]!;
    if (this.estLibre(h.id, bout, 0.8)) return pts;
    // Quelqu'un y est déjà : une place voisine, autour de la Nasse.
    const autres = [...this.champ!.bouts].sort((a, b) => plat(a, bout) - plat(b, bout));
    for (const b of autres.slice(0, 40)) {
      if (!this.estLibre(h.id, b, 0.8)) continue;
      const vu = this.appuis.droit(bout, b[0], b[1]);
      if (vu.entier) return [...pts, ...vu.pts.slice(1)];
    }
    return null;
  }

  /** Personne n'y est, et personne n'y va. */
  private estLibre(id: string, p: PointSentier, ecart = 0.65): boolean {
    for (const [autre, q] of this.dernieres)
      if (autre !== id && plat(p, q) < ecart && Math.abs(p[2] - q[2]) < 1.5) return false;
    for (const [autre, e] of this.ecarts) {
      const q = e.chemin?.pts[e.chemin.pts.length - 1];
      if (autre !== id && q && plat(p, q) < ecart) return false;
    }
    return true;
  }

  /** Un panier porté à deux bras vient avec nous ; un outil d'établi se pose. */
  private garde(m: Moment | null): boolean {
    return !m?.couche || (m.couche.geste.corps === 'bras' && !!m.couche.outil);
  }

  /** Temps qu'il faut pour quitter ce que l'on fait (s). */
  private sortie(m: Moment | null): number {
    const c = m?.couche;
    return !c ? 0 : c.outil ? delaiLeve(c.geste) : c.geste.fondu;
  }

  private marche(e: Ecart): number {
    return e.chemin ? e.chemin.longueur / e.vitesse : 0;
  }
  private duree(e: Ecart): number {
    return 2 * (e.ranger + this.marche(e)) + e.sur;
  }

  private abreger(e: Ecart, reste: number): void {
    const ici = e.u - e.ranger - this.marche(e);
    e.sur = Math.max(0, Math.min(e.sur, Math.max(0, ici) + reste));
  }

  /** Tant que dure ce qui l'a provoquée, la réaction dure aussi ; jamais au-delà de `max`. */
  private entretenir(h: Habitant, e: Ecart, t: number, place: PlaceVue): void {
    const ici = e.u - e.ranger - this.marche(e);
    if (ici < 0 || ici > e.sur) return;
    const j = this.faits.joueur;
    let encore = false;
    if (e.def.quand === 'cornet')
      encore = this.faits.cornet && !!j && distance3(j.p, place.p) < REACTIONS.cornet_m;
    else if (e.def.quand === 'lampe' && j) {
      const v = sub(add(place.p, scale(normalize(place.p), 0.98 * h.echelle)), j.oeil);
      encore = this.faits.lampe && length(v) < REACTIONS.lampe_m + 1 && dot(v, j.regard) > 0.95 * length(v); // prettier-ignore
    } else if (e.def.quand === 'nasse_pres' && this.coque && e.base) {
      const p = e.base.etat.p;
      // Posée, elle ne gêne plus que si elle est sur sa place.
      const pres = this.faits.nasse!.pose ? REACTIONS.rond_m : REACTIONS.nassePres_m;
      encore = plat(p, this.coque) < pres && this.coque[2] - p[2] < REACTIONS.nasseHaute_m; // prettier-ignore
    }
    if (!encore) return;
    const sur = Math.min(e.max, Math.max(e.sur, ici + 1.2));
    const total = this.duree(e) + sur - e.sur;
    const retard = (place.fil?.retard ?? 0) + total - e.u;
    if (t + total - e.u + retard / PNJ.rattrapage < SOIR.debut_s) e.sur = sur;
  }

  /** L'écart à l'instant `u` : où l'on est, ce que font les mains, où reste l'outil. */
  private proposition(h: Habitant, e: Ecart): Proposition {
    const { u, base } = e;
    const m = this.marche(e);
    const t2 = e.ranger + m;
    const t3 = t2 + e.sur;
    const t4 = t3 + m;
    const cible = e.cible();
    const geste = e.def.geste ? GESTES_ECRITS[e.def.geste] : undefined;
    const out: Proposition = { source: 'reaction' };
    if (cible && !e.dos) out.oeil = cible;
    if (u >= t2 && u < t3) {
      if (geste) out.couche = { geste, t: u - t2, reste: t3 - u };
      if (!base?.couche || e.chemin) out.acte = e.def.acte ?? 'attente';
    } else out.acte = 'attente';
    if (!base) {
      if (cible) out.vers = cible;
      return out;
    }
    const { etat, couche } = base;
    // À son ouvrage, il ne tourne que la tête.
    if (couche && !e.chemin) return out;
    let [p, dir, vitesse]: [PointSentier, [number, number], number] = [etat.p, etat.dir, 0];
    if (e.chemin && u >= e.ranger && u < t4) {
      const enChemin = u < t2 ? u - e.ranger : u < t3 ? m : t4 - u;
      const s = surTrajet(e.chemin, enChemin * e.vitesse);
      p = s.p;
      if (u < t2 || u >= t3) {
        vitesse = e.vitesse;
        dir = u < t2 ? s.dir : [-s.dir[0], -s.dir[1]];
      }
    }
    if (vitesse === 0 && u >= e.ranger && u < t4 && cible) {
      const c = this.local(cible);
      const k = e.dos ? -1 : 1;
      const vise: [number, number] = [(c[0] - p[0]) * k, (c[1] - p[1]) * k];
      if (Math.hypot(...vise) > 0.2) dir = vise;
    }
    out.place = { p, dir, vitesse };
    if (e.chemin && couche && !this.garde(base)) {
      // L'outil se pose avant de partir, et se reprend au retour : la même saisie, à l'envers.
      const reste = u < e.ranger ? (e.ranger - u) * e.hate : u >= t4 ? (u - t4) * e.hate : 0;
      out.jour = reste > 0 ? { ...couche, reste } : null;
      const tenu = !!out.jour && avancement(out.jour).tenu;
      if (couche.outil && !tenu) out.depose = this.auSol(h, base);
    }
    return out;
  }

  /** Où l'outil attend, dans le repère du corps céleste. */
  private auSol(h: Habitant, base: Moment): { place: Repere; echelle: number } {
    const { haut, avant } = orienter(this.village, base.etat.p, base.etat.dir);
    const ici: Repere = { p: versPoint(this.village, base.etat.p), q: qRegard(avant, haut) };
    const [x, y, z] = base.couche!.geste.saisie!.repos;
    const l = base.couche!.apres ?? { p: { x, y, z }, q: angles([0, 0, 0]) };
    return { place: compose(ici, { p: scale(l.p, h.echelle), q: l.q }), echelle: h.echelle };
  }

  private local(p: Vec3): PointSentier {
    const r = length(p);
    const l = this.village.repere.local(scale(p, 1 / r));
    return [l.x, l.z, r - this.village.rayon];
  }
}

const plat = (a: PointSentier, b: PointSentier): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const distance3 = (a: Vec3, b: Vec3): number => length(sub(a, b));
