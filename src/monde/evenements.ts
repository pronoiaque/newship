import type { Rails } from './rails';
import { Rails as R } from './rails';
import { length, sub } from '../physics/vec3';

const num = (v: unknown, d: number): number => (typeof v === 'number' ? v : d);
const paire = (v: unknown, d: [number, number]): [number, number] =>
  Array.isArray(v) && v.length === 2 ? [Number(v[0]), Number(v[1])] : d;
const mod = (a: number, b: number): number => ((a % b) + b) % b;

/**
 * Les événements datés de la boucle, calculés à partir des rails et des mécaniques du lore.
 * Source unique pour le moteur (champs, formes), la carte, la musique et les tests « lore ».
 */
export class Evenements {
  constructor(private readonly rails: Rails) {}

  private m(id: string): Record<string, unknown> {
    return this.rails.def(id).mecanique;
  }

  /** Le Chant de Diapason (12 s toutes les 90 s). */
  chant(t: number): boolean {
    const m = this.m('diapason');
    return mod(t, num(m.periode_s, 90)) < num(m.fenetre_s, 12);
  }

  /** Facteur de gravité d'Harmonique (×2 pendant le Chant, ×0,5 au repos). */
  facteurHarmonique(t: number): number {
    const m = this.m('harmonique');
    return this.chant(t) ? num(m.facteur_chant, 2) : num(m.facteur_repos, 0.5);
  }

  /** Éruption-catapulte d'Escarbille. */
  eruption(t: number): boolean {
    const m = this.m('escarbille');
    return mod(t, num(m.periode_s, 180)) < num(m.duree_s, 8);
  }

  /** Brise porteuse d'Osier : 0 → 1 → 0 sur la période. */
  brise(t: number): number {
    const P = num(this.m('osier').periode_s, 40);
    return Math.max(0, Math.sin((2 * Math.PI * t) / P));
  }

  /** Respiration de Soufflet : 0 (inspiré) → 1 (expiré, à 120 s). */
  souffle(t: number): number {
    return Math.sin(
      (Math.PI * mod(t, num(this.m('soufflet').periode_s, 240))) /
        num(this.m('soufflet').periode_s, 240),
    );
  }

  /** Maille dans l'ombre de l'anneau d'Ourlet (sas ouvert). */
  mailleEclipsee(t: number): boolean {
    const r = this.rails.def('maille').rail;
    if (r.type !== 'maille') return false;
    const po = this.rails.position('ourlet', t);
    const rel = sub(this.rails.position('maille', t), po);
    const anti = sub(po, this.rails.position('veilleuse', t));
    return R.angle(rel, anti) < (r.demiAngle_deg * Math.PI) / 180;
  }

  /** Grésil hors de l'ombre de Frimas (son seul « jour »). */
  gresilEclaire(t: number): boolean {
    const pf = this.rails.position('frimas', t);
    const rel = sub(this.rails.position('gresil', t), pf);
    const anti = sub(pf, this.rails.position('veilleuse', t));
    const ang = R.angle(rel, anti);
    if (ang > Math.PI / 2) return true;
    return length(rel) * Math.sin(ang) > this.rails.def('frimas').rayon;
  }

  /** Progression du fil de Dévidoir vers Rouet (1 = jonction). */
  filDevidoir(t: number): number {
    return Math.min(1, Math.max(0, t / num(this.m('devidoir').jonction_rouet_s, 840)));
  }

  /** Nombre de pans de l'anneau d'Ourlet déjà tombés. */
  chutesOurlet(t: number): number {
    const c = this.m('ourlet').chutes_s;
    return Array.isArray(c) ? c.filter((x) => t >= Number(x)).length : 0;
  }

  /** Les îles de Frimas : 1 à flot, 0 coulées (descente sur 20 s). */
  ilesFrimas(t: number): number {
    const t0 = num(this.m('frimas').iles_coulent_s, 1080);
    return 1 - Math.min(1, Math.max(0, (t - t0) / 20));
  }

  /** Le cocon de la Graine est ouvert (périastre). */
  coconOuvert(t: number): boolean {
    const [a, b] = paire(this.m('graine').cocon_ouvert_s, [1140, 1290]);
    return t >= a && t <= b;
  }

  /** Le Pont de Reflux est entier. */
  pontReflux(t: number): boolean {
    const [a, b] = paire(this.m('reflux').pont_entier_s, [900, 1140]);
    return t >= a && t <= b;
  }

  /** La cité givrée de Lisière est praticable. */
  citeGivree(t: number): boolean {
    const [a, b] = paire(this.m('lisiere').fenetre_cite_givree_s, [480, 780]);
    return t >= a && t <= b;
  }

  /** L'ombre de l'Ombrelle rétrécit (17:00). */
  ombrelleRetrecit(t: number): boolean {
    return t >= num(this.m('ombrelle').retrecit_apres_s, 1020);
  }

  /** Avertissement de supernova (20:00). */
  avertissement(t: number): boolean {
    return t >= num(this.m('veilleuse').avertissement_s, 1200);
  }

  /** Table des rendez-vous (pour la carte, la musique et l'outil `horloge.json`). */
  rendezVous(): { t: number; corps: string; texte: string }[] {
    const v = (id: string, k: string, d: number) => num(this.m(id)[k], d);
    const coc = paire(this.m('graine').cocon_ouvert_s, [1140, 1290]);
    const pont = paire(this.m('reflux').pont_entier_s, [900, 1140]);
    const cite = paire(this.m('lisiere').fenetre_cite_givree_s, [480, 780]);
    const jour = paire(this.m('gresil').jour_s, [600, 720]);
    const out = [
      {
        t: v('navette', 'passage_diapason_s', 300),
        corps: 'navette',
        texte: 'La Navette frôle Diapason',
      },
      {
        t: v('navette', 'passage_soufflet_s', 960),
        corps: 'navette',
        texte: 'La Navette frôle Soufflet',
      },
      { t: cite[0], corps: 'lisiere', texte: 'La cité givrée de Lisière s’ouvre' },
      { t: cite[1], corps: 'lisiere', texte: 'La cité givrée de Lisière se referme' },
      { t: v('errante', 'perihelie_s', 600), corps: 'errante', texte: 'L’Errante au périhélie' },
      { t: jour[0], corps: 'gresil', texte: 'Grésil sort de l’ombre' },
      { t: jour[1], corps: 'gresil', texte: 'Grésil retourne dans l’ombre' },
      {
        t: v('devidoir', 'jonction_rouet_s', 840),
        corps: 'devidoir',
        texte: 'Le fil de Dévidoir rejoint Rouet',
      },
      { t: v('cendre', 'avalee_s', 900), corps: 'cendre', texte: 'Cendre est avalée' },
      { t: pont[0], corps: 'reflux', texte: 'Le Pont de Reflux est entier' },
      {
        t: v('ombrelle', 'retrecit_apres_s', 1020),
        corps: 'ombrelle',
        texte: 'L’ombre de l’Ombrelle rétrécit',
      },
      {
        t: v('frimas', 'iles_coulent_s', 1080),
        corps: 'frimas',
        texte: 'Les îles de Frimas coulent',
      },
      { t: coc[0], corps: 'graine', texte: 'Le cocon de la Graine s’ouvre' },
      {
        t: v('veilleuse', 'avertissement_s', 1200),
        corps: 'veilleuse',
        texte: 'La Veilleuse se boursoufle',
      },
      {
        t: v('balise', 'alignement_s', 1230),
        corps: 'balise',
        texte: 'La Balise s’aligne sur la Graine',
      },
      { t: coc[1], corps: 'graine', texte: 'Le cocon de la Graine se referme' },
      { t: v('veilleuse', 'supernova_s', 1320), corps: 'veilleuse', texte: 'Supernova' },
    ];
    const ch = this.m('ourlet').chutes_s;
    if (Array.isArray(ch))
      for (const x of ch)
        out.push({ t: Number(x), corps: 'ourlet', texte: 'Un pan de l’anneau d’Ourlet tombe' });
    return out.sort((a, b) => a.t - b.t);
  }
}
