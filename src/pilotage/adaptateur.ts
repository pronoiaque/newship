import { PILOTAGE, VAISSEAU } from '../config/valeurs';
import { type Quat, qConj, qEntre, qMul, qRot } from '../physics/quat';
import { type Vec3, add, length, scale, v3 } from '../physics/vec3';
import { type CommandesVaisseau, commandesNeutres } from '../physique/vaisseau';

/**
 * Seul point de contact avec la propulsion : traduit une accélération voulue (m/s², axes du monde)
 * et un cap voulu en commandes [-1, 1] du vaisseau.
 *
 * La propulsion existante pousse trois axes inégaux (7, 14 et 14 m/s², le dernier doublé par le
 * boost) et ne borne pas ses commandes : la borne est ici. Les consignes arrivent par ordre de
 * priorité ; quand la poussée manque, la dernière est réduite sans changer de direction.
 */
export class ThrusterAdapter {
  private sortie = v3();
  private actif = { x: false, y: false, z: false };

  reinitialiser(): void {
    this.sortie = v3();
    this.actif = { x: false, y: false, z: false };
  }

  static limites(boost: boolean): Vec3 {
    const { pousseeLaterale, pousseePrincipale, pousseeBoost } = VAISSEAU;
    return v3(pousseeLaterale, pousseePrincipale, pousseePrincipale * (boost ? pousseeBoost : 1));
  }

  /** Plus grande part (0 à 1) de `b` qui tienne dans la boîte de poussée, une fois `a` servie. */
  static part(a: Vec3, b: Vec3, lim: Vec3): number {
    let k = 1;
    for (const c of ['x', 'y', 'z'] as const) {
      if (Math.abs(b[c]) < 1e-9) continue;
      const libre = b[c] > 0 ? lim[c] - a[c] : lim[c] + a[c];
      k = Math.min(k, Math.max(0, libre) / Math.abs(b[c]));
    }
    return k;
  }

  /**
   * Rotation demandée pour amener l'avant du vaisseau sur `dir` (monde). Le roulis ne bouge que
   * s'il y a du poids à porter (`soutien`) : le ventre se tourne vers le bas, car la poussée du
   * haut vaut deux fois celle des flancs.
   */
  static rotation(q: Quat, w: Vec3, dir: Vec3, soutien = v3()): Vec3 {
    const err = qMul(qMul(qConj(q), qEntre(qRot(q, v3(0, 0, 1)), dir)), q);
    const s = Math.hypot(err.x, err.y, err.z);
    const angle = 2 * Math.atan2(s, Math.abs(err.w)) * Math.sign(err.w || 1);
    const axe = s > 1e-9 ? scale(err, 1 / s) : v3();
    const b = qRot(qConj(q), soutien);
    const { roulisDebut_ms2, roulisPlein_ms2 } = PILOTAGE.adaptateur;
    const poids = (Math.hypot(b.x, b.y) - roulisDebut_ms2) / (roulisPlein_ms2 - roulisDebut_ms2);
    const roulis = Math.atan2(-b.x, b.y) * Math.min(1, Math.max(0, poids));
    // Vitesse angulaire voulue, puis correction du retard du premier ordre de la propulsion.
    const { gainCap, avanceCap } = PILOTAGE.adaptateur;
    const c = (k: 'x' | 'y' | 'z'): number => {
      const voulu = (axe[k] * angle + (k === 'z' ? roulis : 0)) * gainCap;
      const x = (voulu + (voulu - w[k]) * avanceCap) / VAISSEAU.vitesseRotation;
      return Math.min(1, Math.max(-1, x));
    };
    return v3(c('x'), c('y'), c('z'));
  }

  /**
   * `consignes` : accélérations voulues, la plus importante d'abord. Rend les commandes et
   * l'accélération réellement demandée à la propulsion (monde).
   */
  traduire(
    dt: number,
    q: Quat,
    w: Vec3,
    consignes: readonly Vec3[],
    cap: Vec3 | null,
    boost: boolean,
  ): { commandes: CommandesVaisseau; obtenue: Vec3 } {
    const lim = ThrusterAdapter.limites(boost);
    const inv = qConj(q);
    let a = v3();
    for (const c of consignes) {
      const b = qRot(inv, c);
      a = add(a, scale(b, ThrusterAdapter.part(a, b, lim)));
    }
    // Zone morte à deux seuils, puis montée progressive : pas de réacteur qui claque.
    const { seuilHaut, seuilBas, montee_s } = PILOTAGE.adaptateur;
    const pas = dt / montee_s;
    const voie = (k: 'x' | 'y' | 'z'): number => {
      let x = Math.min(1, Math.max(-1, a[k] / lim[k]));
      this.actif[k] = Math.abs(x) > (this.actif[k] ? seuilBas : seuilHaut);
      if (!this.actif[k]) x = 0;
      return this.sortie[k] + Math.max(-pas, Math.min(pas, x - this.sortie[k]));
    };
    this.sortie = v3(voie('x'), voie('y'), voie('z'));
    const commandes = commandesNeutres();
    commandes.poussee = this.sortie;
    commandes.boost = boost;
    if (cap && length(cap) > 0.5)
      commandes.rotation = ThrusterAdapter.rotation(q, w, cap, consignes[0]);
    const s = this.sortie;
    return { commandes, obtenue: qRot(q, v3(s.x * lim.x, s.y * lim.y, s.z * lim.z)) };
  }
}
