/**
 * Les curieux de Diapason (EVO-19), les seules bêtes qui voient le joueur. Ils viennent se planter en
 * cercle autour de lui, la tête penchée, le suivent un peu, et détalent s'il court. Huit secondes avant
 * le Chant, tous se figent, oreilles droites : c'est un avertissement. Ils se déplacent par bonds, donc
 * on ne lit le sol qu'à l'arrivée de chacun.
 */
import { FAUNE } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { alea } from '../forme/bruit';
import type { Forme } from '../forme/formes';
import { dirLatLon } from '../forme/repereCorps';
import { RepereCombe } from '../village/repere';
import { type Pose, lisse, tourner } from './pose';

const C = FAUNE.curieux;

export type Humeur = 'flane' | 'curieux' | 'fuite' | 'fige' | 'dort';

export interface Bete extends Pose {
  humeur: Humeur;
  /** Tête penchée (rad), et oreilles : 0 couchées, 1 droites. */
  penche: number;
  oreilles: number;
  taille: number;
}

interface Interne extends Bete {
  de: Vec3;
  vers: Vec3;
  /** Avancement du bond (1 : au repos), et attente avant le suivant (s). */
  bond: number;
  duree: number;
  attente: number;
  peur: number;
  cible: Vec3;
}

/** Une famille par terrier, en vue de ces lieux : di1 (il faut les chercher), di7, di2, di12 et di13, di4. */
export const TERRIERS = [
  dirLatLon(-9.31, -132),
  dirLatLon(3.71, -7.3),
  dirLatLon(-0.68, -99.67),
  dirLatLon(-68.17, -66.26),
  dirLatLon(11.38, -151.82),
] as const;

const aPlat = (v: Vec3, haut: Vec3): Vec3 => sub(v, scale(haut, dot(v, haut)));

export class Curieux {
  readonly betes: Interne[] = [];
  private readonly repere: RepereCombe;
  private hasard = alea(1);
  private t = -1;
  private dernier: Vec3 | null = null;
  private vitesse = 0;

  constructor(
    private readonly forme: Forme,
    readonly terrier: Vec3,
    /** Un obstacle à cet endroit ? */
    private readonly gene: (p: Vec3) => boolean = () => false,
  ) {
    this.repere = new RepereCombe(terrier, forme.rayon);
    this.reinitialiser();
  }

  get centre(): Vec3 {
    return this.poser(this.repere.n);
  }

  private poser(d: Vec3): Vec3 {
    const n = normalize(d);
    return scale(n, this.forme.rayon + this.forme.hauteur!(n, Math.max(0, this.t)));
  }

  private reinitialiser(): void {
    this.hasard = alea(0xc0 + Math.round(1e3 * (this.terrier.x + 2)));
    this.dernier = null;
    this.vitesse = 0;
    this.betes.length = 0;
    for (let i = 0; i < C.nombre; i++) {
      const a = (i / C.nombre) * 2 * Math.PI;
      const p = this.poser(this.repere.dir(3.5 * Math.cos(a), 3.5 * Math.sin(a)));
      const haut = normalize(p);
      this.betes.push({
        p, haut, de: p, vers: p, cible: p,
        avant: this.repere.e1, humeur: 'flane', penche: 0, oreilles: 0.5,
        taille: i === 0 ? 1.15 : 0.7 + 0.35 * this.hasard(),
        bond: 1, duree: C.bond_s, attente: 2 * this.hasard(), peur: 0,
      }); // prettier-ignore
    }
  }

  /** `joueur` : ses pieds, dans le repère du corps, ou null s'il n'est pas à pied ici. */
  pas(dt: number, t: number, joueur: Vec3 | null): void {
    // Nouvelle boucle : ils ne se souviennent de rien, eux.
    if (t < this.t - 1) this.reinitialiser();
    this.t = t;
    if (dt <= 0) return;
    if (joueur && this.dernier) {
      const v = Math.min(12, length(sub(joueur, this.dernier)) / dt);
      this.vitesse += (v - this.vitesse) * Math.min(1, 5 * dt);
    } else this.vitesse = 0;
    this.dernier = joueur;
    const chant = this.forme.croute?.chant.etat(t);
    const fige = !!chant && (chant.frisson > 0 || chant.actif);
    for (const [i, b] of this.betes.entries()) this.vivre(b, i, Math.min(dt, 0.1), t, joueur, fige);
  }

  private vivre(
    b: Interne,
    i: number,
    dt: number,
    t: number,
    joueur: Vec3 | null,
    fige: boolean,
  ): void {
    const d = joueur ? length(sub(joueur, b.p)) : Infinity;
    const terrier = this.poser(this.terrier);
    const loin = joueur ? length(sub(joueur, terrier)) : Infinity;
    b.peur = Math.max(0, b.peur - dt);
    if (d < C.colle_m || (d < C.peurPortee_m && this.vitesse > C.peur_ms)) b.peur = C.fuite_s;
    b.humeur =
      t >= FAUNE.soir_s
        ? 'dort'
        : fige
          ? 'fige'
          : b.peur > 0
            ? 'fuite'
            : d < C.voit_m && loin < C.suit_m
              ? 'curieux'
              : 'flane';
    if (b.bond < 1) this.sauter(b, dt);
    else {
      b.attente -= dt;
      if (b.humeur !== 'fige' && b.attente <= 0) this.decider(b, i, joueur, terrier);
    }
    const regarde = joueur && (b.humeur === 'curieux' || (b.humeur === 'fige' && d < 8));
    if (regarde && b.bond >= 1) {
      const vers = aPlat(sub(joueur, b.p), b.haut);
      if (length(vers) > 0.2) b.avant = normalize(add(b.avant, scale(normalize(vers), 6 * dt)));
    }
    const vise = (x: number, but: number, v: number): number => x + (but - x) * Math.min(1, v * dt);
    // La tête bascule d'un côté puis de l'autre, chacun à son rythme.
    const cote = Math.sin(t * 0.7 + i * 2.1) > 0 ? 1 : -1;
    b.penche = vise(b.penche, b.humeur === 'curieux' && b.bond >= 1 ? 0.45 * cote : 0, 7);
    b.oreilles = vise(b.oreilles, { flane: 0.5, curieux: 0.85, fuite: 0, fige: 1, dort: 0.05 }[b.humeur], 9); // prettier-ignore
  }

  private sauter(b: Interne, dt: number): void {
    b.bond = Math.min(1, b.bond + dt / b.duree);
    const p = add(b.de, scale(sub(b.vers, b.de), b.bond));
    b.haut = normalize(p);
    const l = length(sub(b.vers, b.de));
    b.p = add(p, scale(b.haut, 0.42 * l * Math.sin(Math.PI * b.bond)));
  }

  private decider(b: Interne, i: number, joueur: Vec3 | null, terrier: Vec3): void {
    const h = this.hasard;
    const a = (i / C.nombre) * 2 * Math.PI;
    let pause = 0.05 + 0.15 * h();
    let presse = b.humeur === 'fuite';
    if (b.humeur === 'dort') {
      // Serrés les uns contre les autres.
      const serre = i === 0 ? 0 : 0.62;
      b.cible = this.poser(this.repere.dir(serre * Math.cos(a), serre * Math.sin(a)));
    } else if (b.humeur === 'fuite' && joueur) {
      const loin = aPlat(sub(b.p, joueur), b.haut);
      b.cible = add(b.p, scale(normalize(length(loin) > 0.05 ? loin : b.avant), 6));
      pause = 0;
    } else if (b.humeur === 'curieux' && joueur) {
      // Chacun sa place sur le cercle ; il ne bouge que si le joueur a bougé.
      const cap = normalize(cross(Math.abs(b.haut.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, b.haut)); // prettier-ignore
      const r = C.cercle_m * (0.85 + (0.35 * ((i * 3) % 4)) / 3);
      b.cible = add(joueur, scale(tourner(cap, b.haut, a), r));
      // De loin, il accourt ; de près, il hésite.
      presse = length(sub(b.cible, b.p)) > 7;
      pause = presse ? 0.05 : 0.1 + 0.7 * h();
    } else {
      const loin = length(sub(b.p, terrier)) > 9;
      if (loin || length(sub(b.cible, b.p)) < 1 || h() < 0.2) {
        const [r, x] = [6 * Math.sqrt(h()), 6.28 * h()];
        b.cible = this.poser(this.repere.dir(r * Math.cos(x), r * Math.sin(x)));
      }
      pause = loin ? 0.1 : 0.4 + 2.2 * h();
    }
    b.attente = pause;
    const vers = aPlat(sub(b.cible, b.p), b.haut);
    const reste = length(vers);
    if (reste < (b.humeur === 'dort' ? 0.06 : 0.45)) return;
    const l = Math.min(reste, C.bond_m * (presse ? 1.7 : 1) * (0.8 + 0.3 * h()));
    // Trou, marche ou obstacle : il essaie de biais, sinon il attend.
    for (const e of [0, 0.7, -0.7, 1.5, -1.5]) {
      const cap = tourner(normalize(vers), b.haut, e);
      const but = this.poser(add(b.p, scale(cap, l)));
      if (Math.abs(length(but) - length(b.vers)) > 0.25 + 0.75 * l || this.gene(but)) continue;
      // Curieux, mais pas au point de finir dans vos jambes.
      if (b.humeur === 'curieux' && joueur && length(sub(but, joueur)) < C.colle_m + 0.5) continue;
      b.de = b.vers;
      b.vers = but;
      b.bond = 0;
      b.duree = C.bond_s * (0.7 + 0.4 * l);
      b.avant = cap;
      return;
    }
  }

  /** Part de hauteur du corps : tassé pour dormir. */
  static tasse(b: Bete, t: number): number {
    return b.humeur === 'dort' ? 1 - 0.3 * lisse((t - FAUNE.soir_s - 8) / 4) : 1;
  }
}
