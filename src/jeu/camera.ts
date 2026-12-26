import { NASSE_VUE as V } from '../config/valeurs';
import { NASSE } from '../modeles/nasse';
import { type Quat, qAxeAngle, qConj, qIdentite, qMul, qRot, qSlerp } from '../physics/quat';
import { type Vec3, add, lerp, scale, sub, v3 } from '../physics/vec3';

export interface Pose {
  p: Vec3;
  q: Quat;
}

/** Vues disponibles au siège de la Nasse : cabine, verrière (quasi plein écran) ou poursuite. */
export type VueVaisseau = 'cabine' | 'verriere' | 'externe';
export const VUES_VAISSEAU: readonly VueVaisseau[] = ['cabine', 'verriere', 'externe'];

/** Passe à la vue suivante en vol (cabine → verrière → externe → cabine). */
export const vueSuivante = (v: VueVaisseau): VueVaisseau =>
  VUES_VAISSEAU[(VUES_VAISSEAU.indexOf(v) + 1) % VUES_VAISSEAU.length]!;

export interface EntreeCamera {
  /** Vaisseau, repère du monde. */
  vaisseau: Pose;
  /** Accélération de la poussée, axes du vaisseau (m/s²). */
  poussee: Vec3;
  externe: boolean;
  /** Vue demandée (si omise, déduite de `externe`). */
  vue?: VueVaisseau;
  /** Regard libre (rad) : posé, dans le cockpit comme autour du vaisseau. */
  regard: { lacet: number; site: number };
  /** Verticale du lieu et distance signée au relief, repère du monde. */
  haut: Vec3;
  distanceSol: (p: Vec3) => number;
}

const lisse = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * Chemin de la caméra, repère du vaisseau : de l'œil du pilote, elle sort par la verrière (entre
 * deux montants), passe au-dessus de la coque et recule. Elle ne traverse donc ni siège ni osier.
 */
const CHEMIN: readonly Vec3[] = [
  NASSE.oeil,
  v3(0, 1.0, 1.75),
  v3(0, 2.5, 1.9),
  v3(0, 4.1, -3),
  v3(0, V.hauteur_m, -V.recul_m),
];
const CUMUL = CHEMIN.reduce<number[]>((c, p, i) => {
  const a = CHEMIN[i - 1];
  c.push(a ? c[i - 1]! + Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) ** 0.5 : 0);
  return c;
}, []);

/** Point du chemin, k de 0 (œil) à 1 (poursuite). Spline d'Hermite, tangentes en paramètre centripète. */
export function chemin(k: number): Vec3 {
  const s = Math.min(1, Math.max(0, k)) * CUMUL[CUMUL.length - 1]!;
  let i = 0;
  while (i < CHEMIN.length - 2 && s > CUMUL[i + 1]!) i++;
  const [a, b] = [CHEMIN[i]!, CHEMIN[i + 1]!];
  const L = CUMUL[i + 1]! - CUMUL[i]!;
  const t = (s - CUMUL[i]!) / L;
  const tangente = (j: number): Vec3 => {
    const [g, d] = [Math.max(0, j - 1), Math.min(CHEMIN.length - 1, j + 1)];
    return scale(sub(CHEMIN[d]!, CHEMIN[g]!), L / (CUMUL[d]! - CUMUL[g]!));
  };
  const [t2, t3] = [t * t, t * t * t];
  return add(
    add(scale(a, 2 * t3 - 3 * t2 + 1), scale(tangente(i), t3 - 2 * t2 + t)),
    add(scale(b, -2 * t3 + 3 * t2), scale(tangente(i + 1), t3 - t2)),
  );
}

/**
 * Caméra du vaisseau : cockpit (rigide, solidaire de l'œil) et poursuite (ressort amorti). Une
 * seule grandeur `k` mène de l'une à l'autre, donc aucune coupure, même si on rebascule en route.
 * Sans Babylon : tout se teste sous Node.
 */
export class CameraVaisseau {
  /** Avancée de la bascule, linéaire dans le temps : 0 cockpit, 1 poursuite. */
  private avance = 0;
  /** Avancée vers la vue verrière (quasi plein écran) : 0 cockpit, 1 devant la proue. */
  private avanceVerriere = 0;
  /** Orientation suivie avec retard (monde). */
  private qSuivi: Quat | null = null;
  /** Ressort du recul (axes du vaisseau). */
  private ecart = v3();
  private vEcart = v3();
  private releve = 0;
  private regard = { lacet: 0, site: 0 };
  /** Raccord : écart avec la vue précédente (assis ↔ debout), résorbé en douceur. */
  private raccord: { p: Vec3; q: Quat; reste: number } | null = null;
  /** Dernière vue avant un changement de mode, dans le repère du vaisseau. */
  private depart: Pose | null = null;

  /** 0 = à l'œil du pilote ; 1 = vue de poursuite établie. */
  get bascule(): number {
    return lisse(0, 1, this.avance);
  }

  /** 0 = à l'œil du pilote ; 1 = vue verrière (quasi plein écran) établie. */
  get enVerriere(): number {
    return lisse(0, 1, this.avanceVerriere);
  }

  /** Retour immédiat au cockpit (réveil, téléportation). */
  reinitialiser(): void {
    this.avance = 0;
    this.avanceVerriere = 0;
    this.quitter();
    this.raccord = null;
    this.depart = null;
  }

  /** On quitte les commandes : la prochaine prise repart du siège. */
  quitter(): void {
    this.avance = 0;
    this.avanceVerriere = 0;
    this.qSuivi = null;
    this.ecart = v3();
    this.vEcart = v3();
    this.releve = 0;
    this.regard = { lacet: 0, site: 0 };
  }

  pas(dt: number, e: EntreeCamera): Pose {
    const { p, q } = e.vaisseau;
    const mode: VueVaisseau = e.vue ?? (e.externe ? 'externe' : 'cabine');
    this.avance = Math.min(
      1,
      Math.max(0, this.avance + (mode === 'externe' ? dt : -dt) / V.bascule_s),
    );
    this.avanceVerriere = Math.min(
      1,
      Math.max(0, this.avanceVerriere + (mode === 'verriere' ? dt : -dt) / V.verriere_s),
    );
    const k = this.bascule;
    const kv = this.enVerriere;
    // Le regard libre revient de lui-même au décollage au lieu de sauter.
    const kr = 1 - Math.exp(-dt * 14);
    this.regard.lacet += (e.regard.lacet - this.regard.lacet) * kr;
    this.regard.site += (e.regard.site - this.regard.site) * kr;
    // Orientation : retard du premier ordre sur celle du vaisseau.
    this.qSuivi = this.qSuivi ? qSlerp(this.qSuivi, q, 1 - Math.exp(-dt / V.retard_s)) : q;
    // Recul sous la poussée : ressort critique, en sous-pas.
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      const w = V.pulsation;
      const f = (x: number, v: number, a: number): number =>
        v + (-w * w * x - 2 * w * v - V.gain_recul * a) * h;
      this.vEcart = v3(
        f(this.ecart.x, this.vEcart.x, e.poussee.x),
        f(this.ecart.y, this.vEcart.y, e.poussee.y),
        f(this.ecart.z, this.vEcart.z, e.poussee.z),
      );
      this.ecart = add(this.ecart, scale(this.vEcart, h));
    }
    const dehors = lisse(0.45, 1, k);
    const qBase = k > 0 ? qSlerp(q, this.qSuivi, dehors) : q;
    const libre = (site: number): Quat =>
      qMul(qAxeAngle(v3(0, 1, 0), this.regard.lacet), qAxeAngle(v3(1, 0, 0), site));
    const oeilQ = qMul(qBase, libre(this.regard.site + V.plongee_rad * dehors));
    // Dehors, le regard libre tourne autour du vaisseau ; dedans (ou en verrière), il pivote sur l'œil.
    const bras = k > 0 ? qMul(qBase, qSlerp(qIdentite(), libre(this.regard.site), dehors)) : qBase;
    const pointVerriere = v3(0, V.verriere_y_m, V.verriere_z_m);
    const point = kv > 0 ? lerp(chemin(k), pointVerriere, kv * (1 - k)) : chemin(k);
    let oeil = add(p, qRot(bras, add(point, scale(this.ecart, dehors))));
    if (k > 0) oeil = this.hors(oeil, e, dt, lisse(0.3, 0.6, k));
    return this.raccorder(dt, { p: oeil, q: oeilQ }, e.vaisseau);
  }

  /** Remonte la caméra au-dessus du relief : tout de suite s'il le faut, puis redescend lentement. */
  private hors(p: Vec3, e: EntreeCamera, dt: number, poids: number): Vec3 {
    let besoin = 0;
    for (let i = 0; i < 24; i++) {
      const d = e.distanceSol(add(p, scale(e.haut, besoin)));
      if (d >= V.marge_sol_m - 0.01) break;
      besoin += Math.max(0.05, V.marge_sol_m - d);
    }
    this.releve = Math.max(besoin, this.releve - V.redescente_ms * dt);
    return add(p, scale(e.haut, this.releve * poids));
  }

  /** Pose relative au vaisseau (repère de bord). */
  static relative(pose: Pose, vaisseau: Pose): Pose {
    const inv = qConj(vaisseau.q);
    return { p: qRot(inv, sub(pose.p, vaisseau.p)), q: qMul(inv, pose.q) };
  }

  /** On change de place : l'écart avec la vue `avant` (relative) se résorbera au lieu de couper. */
  partirDe(avant: Pose): void {
    this.depart = avant;
  }

  /** Applique le raccord en cours à une pose (aussi à celle du joueur debout). */
  raccorder(dt: number, pose: Pose, vaisseau: Pose): Pose {
    if (this.depart) {
      const cible = CameraVaisseau.relative(pose, vaisseau);
      this.raccord = {
        p: sub(this.depart.p, cible.p),
        q: qMul(qConj(cible.q), this.depart.q),
        reste: 1,
      };
      this.depart = null;
      dt = 0;
    }
    const r = this.raccord;
    if (!r) return pose;
    r.reste -= dt / V.raccord_s;
    if (r.reste <= 0) {
      this.raccord = null;
      return pose;
    }
    const s = lisse(0, 1, r.reste);
    return {
      p: add(pose.p, qRot(vaisseau.q, lerp(v3(), r.p, s))),
      q: qMul(pose.q, qSlerp(qIdentite(), r.q, s)),
    };
  }
}
