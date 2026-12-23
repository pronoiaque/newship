import { BORD, JOUEUR } from '../config/valeurs';
import { gradient } from '../monde/forme/sdf';
import type { Monde } from '../monde/monde';
import { type Quat, qConj, qRot } from '../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import { distanceCoque, sdNasse } from './coqueNasse';
import { NASSE } from '../modeles/nasse';
import type { CommandesJoueur, Joueur } from './joueur';
import type { Vaisseau } from './vaisseau';

const HAUT = v3(0, 1, 0);
const DEG = Math.PI / 180;

/** Fait tourner v autour de l'axe unitaire `axe`. */
function tourner(v: Vec3, axe: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  return add(
    add(scale(v, c), scale(cross(axe, v), Math.sin(a))),
    scale(axe, dot(axe, v) * (1 - c)),
  );
}

/**
 * Le mode intérieur : dès que le joueur a franchi la porte de la Nasse, il vit dans le repère du
 * vaisseau (pesanteur vers le plancher, air de bord), que celui-ci soit posé, qu'il décolle ou
 * qu'il dérive. Aucun geste n'est demandé : seule compte la position réelle, avec une hystérésis.
 * S'asseoir aux commandes reste un geste (F).
 */
export class Passager {
  /** Seul état du mode : vrai dans la Nasse, faux dehors. */
  aBord = false;
  /** Changements d'état depuis le début (tests, sons). */
  passages = 0;
  /** Pieds, vitesse, verticale et cap dans le repère du vaisseau. */
  p: Vec3 = v3();
  v: Vec3 = v3();
  /** Dernière place donnée au joueur : s'il n'y est plus, on l'a téléporté. */
  private place: Vec3 | null = null;
  private haut: Vec3 = HAUT;
  private normale: Vec3 = HAUT;
  private cap: Vec3 = v3(0, 0, 1);

  constructor(private readonly monde: Monde) {}

  /** Peut-on quitter les manches ? Posé, ou en vol libre dans l'espace, sans rotation ni sol proche. */
  static peutSeLever(v: Vaisseau): boolean {
    return v.vol === 'POSE' || (v.vol === 'ESPACE' && length(v.w) < BORD.rotation_max);
  }

  private changer(dedans: boolean): void {
    if (dedans === this.aBord) return;
    this.aBord = dedans;
    this.passages++;
  }

  /** Dehors (réveil, téléportation). */
  debarquer(): void {
    this.changer(false);
  }

  /** Reprend l'état du joueur dans le repère du vaisseau. */
  private reprendre(j: Joueur, v: Vaisseau): void {
    const inv = qConj(v.etat.q);
    this.p = v.versBord(j.etat.p);
    this.v = qRot(inv, sub(j.etat.v, v.etat.v));
    this.haut = normalize(qRot(inv, j.haut));
    this.cap = normalize(qRot(inv, j.cap));
    this.place = j.etat.p;
  }

  /** Place le joueur debout dans la cabine (il se lève du siège). */
  embarquer(j: Joueur, v: Vaisseau): void {
    this.reprendre(j, v);
    this.normale = HAUT;
    this.v = v3();
    this.changer(true);
  }

  /** Profondeur du buste sous la coque (m, > 0 dedans). */
  private profondeur(p: Vec3): number {
    const b = add(p, scale(HAUT, 0.5));
    return b.y > NASSE.plancher - 0.2 ? -distanceCoque(b) : -1;
  }

  /** Dehors : le joueur vient-il de passer la porte ? À appeler après son pas de marche. */
  guetter(j: Joueur, v: Vaisseau): void {
    if (this.aBord || v.vol !== 'POSE' || v.etat.corps !== j.etat.corps || j.mort) return;
    const p = v.versBord(j.etat.p);
    if (length(p) > 6 || this.profondeur(p) < BORD.entree_m) return;
    this.reprendre(j, v);
    this.normale = normalize(qRot(qConj(v.etat.q), j.normaleSol));
    this.changer(true);
  }

  /**
   * Dedans : un pas dans le repère du vaisseau (dont le pas est déjà fait), puis report dans le
   * repère du corps. Tout ce que fait le vaisseau, le joueur le suit exactement.
   */
  pas(dt: number, t: number, j: Joueur, v: Vaisseau, c: CommandesJoueur): void {
    if (!this.aBord) return;
    if (this.place && length(sub(j.etat.p, this.place)) > 0.01) return this.debarquer();
    const pose = v.vol === 'POSE';
    // Verticale : celle du plancher, rejointe en douceur au passage de la porte.
    const ang = Math.acos(Math.min(1, Math.max(-1, dot(this.haut, HAUT))));
    if (ang > 1e-4) {
      const axe = cross(this.haut, HAUT);
      if (length(axe) > 1e-6) {
        const a = Math.min(ang, JOUEUR.rotationVerticale_degs * DEG * dt);
        this.haut = normalize(tourner(this.haut, normalize(axe), a));
        this.cap = tourner(this.cap, normalize(axe), a);
      }
    }
    this.cap = tourner(this.cap, this.haut, c.lacet);
    this.cap = normalize(sub(this.cap, scale(this.haut, dot(this.cap, this.haut))));
    j.site = Math.max(-1.5, Math.min(1.5, j.site + c.site));

    // Marche.
    const droite = cross(HAUT, this.cap);
    const d = add(scale(this.cap, c.deplacement.y), scale(droite, c.deplacement.x));
    const plat = v3(d.x, 0, d.z);
    const l = length(plat);
    const vMax = c.courir ? BORD.course : BORD.marche;
    const voulue = l > 1e-6 ? scale(plat, (vMax * Math.min(1, l)) / l) : v3();
    const k = Math.min(1, (j.auSol ? 12 : 3) * dt);
    this.v = v3(
      this.v.x + (voulue.x - this.v.x) * k,
      this.v.y - BORD.pesanteur * dt,
      this.v.z + (voulue.z - this.v.z) * k,
    );
    // Au sol, la pesanteur ne tire que contre le sol : pas de glissade sur la passerelle.
    if (j.auSol) {
      const n = this.normale;
      this.v = add(this.v, scale(v3(-n.x * n.y, 1 - n.y * n.y, -n.z * n.y), BORD.pesanteur * dt));
    }
    if (c.sauter && j.auSol) this.v.y = BORD.saut;

    // Coque, plancher et meubles ; porte ouverte, le relief compte aussi.
    const forme = pose ? this.monde.formes.get(v.etat.corps) : undefined;
    const solide = (q: Vec3): number =>
      Math.min(sdNasse(q, pose), forme ? forme.sdf(v.pointLocal(q), t) : Infinity);
    const R = JOUEUR.rayonCapsule;
    let sol = false;
    const n = Math.max(1, Math.ceil((length(this.v) * dt) / (R * 0.4)));
    let p = this.p;
    for (let i = 0; i < n; i++) {
      p = add(p, scale(this.v, dt / n));
      for (let it = 0; it < 4; it++) {
        let pousse = false;
        for (const h of [R, JOUEUR.hauteur - R]) {
          const centre = v3(p.x, p.y + h, p.z);
          const dist = solide(centre) - R;
          if (dist >= 0) continue;
          const nn = gradient(solide, centre, 0.04);
          p = add(p, scale(nn, -dist + 1e-4));
          const vn = dot(this.v, nn);
          if (vn < 0) this.v = sub(this.v, scale(nn, vn));
          if (h === R && nn.y > 0.6) {
            sol = true;
            this.normale = nn;
          }
          pousse = true;
        }
        if (!pousse) break;
      }
    }
    // Coque refermée : quoi qu'il arrive, on reste dedans.
    if (!pose && this.profondeur(p) < BORD.entree_m) {
      const l0 = this.profondeur(p) < 0.02;
      if (l0) p = this.p;
      // Surpris sur le seuil par la fermeture : la porte le pousse vers l'intérieur.
      const q = Math.hypot(p.x, p.z);
      if (l0 && q > 0.1) p = add(p, scale(v3(p.x, 0, p.z), (-1.5 * dt) / q));
      if (l0) this.v = v3();
    }
    this.p = p;
    j.auSol = sol;
    this.reporter(j, v);
    j.o2 = Math.min(JOUEUR.o2_s, j.o2 + dt * 30);
    j.jetpack = Math.min(JOUEUR.jetpack_s, j.jetpack + dt * 2);
    j.givre = Math.max(0, j.givre - dt / 30);
    if (pose && this.profondeur(p) < -BORD.sortie_m) this.changer(false);
  }

  /** Report dans le repère du corps dominant du vaisseau. */
  private reporter(j: Joueur, v: Vaisseau): void {
    const q: Quat = v.etat.q;
    j.etat.corps = v.etat.corps;
    j.etat.p = v.pointLocal(this.p);
    this.place = j.etat.p;
    j.etat.v = add(v.etat.v, qRot(q, this.v));
    j.haut = qRot(q, this.haut);
    j.cap = qRot(q, this.cap);
    j.normaleSol = qRot(q, HAUT);
    j.glisse = false;
    j.dansFluide = false;
  }
}
