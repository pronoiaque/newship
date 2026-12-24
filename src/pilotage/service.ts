import { PILOTAGE, VAISSEAU } from '../config/valeurs';
import type { Monde } from '../monde/monde';
import { qAxes, qRot } from '../physics/quat';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import { altitude, hautLocal, orientationMonde, versMonde } from '../physique/repere';
import type { CommandesVaisseau, Vaisseau } from '../physique/vaisseau';
import { ThrusterAdapter } from './adaptateur';
import type { AutopilotTelemetry, EtatPilote, Ordre, Relatif } from './etats';
import {
  type Obstacle,
  Perturbation,
  SafetySupervisor,
  distanceArret,
  enveloppe,
  freinageEnveloppe,
} from './guidage';
import { ReferenceFrameTracker } from './referentiel';

const TELEMETRIE_VIDE: AutopilotTelemetry = {
  etat: 'MANUAL',
  ordre: null,
  cible: null,
  reste_m: 0,
  rapprochement_ms: 0,
  derive_ms: 0,
  enveloppe_ms: 0,
  obstacle: null,
  urgence: false,
  rendu: null,
};

const borner = (a: Vec3, max: number): Vec3 => {
  const l = length(a);
  return l > max ? scale(a, max / l) : a;
};

/**
 * Pilote d'appoint de la Nasse. Appelé à chaque pas de physique, il lit le vaisseau et rend des
 * commandes ; il n'écrit jamais dans l'état du vaisseau ni dans les astres. En `MANUAL`, il rend
 * les commandes du joueur, telles quelles.
 */
export class ShipAutopilotService {
  private etat: EtatPilote = 'MANUAL';
  private ordre: Ordre | null = null;
  private cible: string | null = null;
  private repos: { poussee: Vec3; rotation: Vec3; frein: boolean } | null = null;
  private urgence = false;
  /** Dernier changement entre APPROACH, COAST et BRAKE. */
  private phase = -Infinity;
  private derniereCible: string | null = null;
  private readonly suivi: ReferenceFrameTracker;
  private readonly securite: SafetySupervisor;
  private readonly perturbation = new Perturbation();
  private readonly adaptateur = new ThrusterAdapter();
  private telemetrie: AutopilotTelemetry = TELEMETRIE_VIDE;
  private mot: string | null = null;

  constructor(private readonly monde: Monde) {
    this.suivi = new ReferenceFrameTracker(monde);
    this.securite = new SafetySupervisor(monde);
  }

  get actif(): boolean {
    return this.etat !== 'MANUAL';
  }

  get lecture(): Readonly<AutopilotTelemetry> {
    return this.telemetrie;
  }

  /** Raison de la dernière main rendue, lue une fois. */
  prendreMot(): string | null {
    const m = this.mot;
    this.mot = null;
    return m;
  }

  /** Nouvel ordre. Changer de cible en vol garde la poussée en cours : pas d'à-coup. */
  engager(ordre: Ordre, cible: string): void {
    if (!this.actif) {
      this.adaptateur.reinitialiser();
      this.perturbation.reinitialiser();
      this.repos = null;
    }
    this.securite.reinitialiser();
    this.urgence = false;
    this.ordre = ordre;
    this.cible = cible;
    this.etat = ordre === 'MATCH_VEL' ? 'MATCH_VELOCITY' : 'ALIGN';
  }

  /** Rend la main. `raison` nulle : c'est le joueur qui l'a voulu. */
  rendre(raison: string | null = null): void {
    if (raison) this.mot = raison;
    this.etat = 'MANUAL';
    this.ordre = null;
    this.cible = null;
    this.telemetrie = { ...TELEMETRIE_VIDE, rendu: raison };
  }

  /**
   * Le joueur a-t-il repris les commandes ? On mesure l'écart avec leur position à l'engagement :
   * une manette des gaz laissée à mi-course ne compte pas, un vrai geste compte aussitôt.
   */
  private reprise(c: CommandesVaisseau): boolean {
    if (!this.repos) {
      this.repos = { poussee: c.poussee, rotation: c.rotation, frein: c.freinMatch };
      return false;
    }
    const r = this.repos;
    const seuils = PILOTAGE.reprise;
    let pris = c.freinMatch && !r.frein;
    r.frein &&= c.freinMatch;
    const suivre = (x: number, ref: number, seuil: number): number => {
      if (Math.abs(x - ref) > seuil && Math.abs(x) > Math.abs(ref)) pris = true;
      // Commande relâchée : la référence redescend avec elle, et tout nouveau geste comptera.
      return Math.abs(x) < Math.abs(ref) || x * ref < 0 ? x : ref;
    };
    const axes = (a: Vec3, ref: Vec3, s: number): Vec3 =>
      v3(suivre(a.x, ref.x, s), suivre(a.y, ref.y, s), suivre(a.z, ref.z, s));
    r.poussee = axes(c.poussee, r.poussee, seuils.poussee);
    const rot = axes(c.rotation, r.rotation, seuils.rotation);
    r.rotation = rot;
    return pris;
  }

  pas(dt: number, t: number, v: Vaisseau, manuel: CommandesVaisseau): CommandesVaisseau {
    if (!this.actif || !this.cible) return manuel;
    // Vitesse calée : le joueur garde le manche pour regarder autour de lui.
    const libre = this.ordre === 'MATCH_VEL';
    if (this.reprise(libre ? { ...manuel, rotation: v3() } : manuel)) {
      this.rendre();
      return manuel;
    }
    const cible = this.cible;
    const { rails } = this.monde;
    const arretImperatif = !rails.visible(cible, t)
      ? `${rails.def(cible).nom} n’est plus là : à toi.`
      : v.carburant <= 0
        ? 'Plus d’essence : à toi.'
        : v.vol === 'IMPACT'
          ? 'Choc : à toi.'
          : null;
    if (arretImperatif) {
      this.etat = 'ABORT';
      this.rendre(arretImperatif);
      return manuel;
    }

    const e = v.etat;
    const r = this.suivi.suivre(e, cible, t);
    const q = orientationMonde(this.monde, e, t);
    const vs = scale(r.vRel, -1);
    this.perturbation.mesurer(dt, vs, v.vol === 'POSE' || cible !== this.derniereCible);
    this.derniereCible = cible;
    const g = this.suivi.graviteRelative(e, cible, t, PILOTAGE.accelerationCibleMax_ms2);
    const soutien = scale(add(g, this.perturbation.valeur), -1);

    const arret = distanceArret(this.monde, cible, t);
    const p = versMonde(this.monde, e.corps, e.p, t);
    const obstacle =
      PILOTAGE.evitement.actif && !libre ? this.securite.obstacle(p, r, cible, arret, t) : null;
    const plan = this.planifier(v, t, r, arret, obstacle, q, vs, libre);

    const { commandes, obtenue } = this.adaptateur.traduire(
      dt,
      q,
      v.w,
      [
        soutien,
        ...(this.etat === 'CLEAR_TERRAIN'
          ? plan.consignes
          : this.securite.barriere(p, vs, cible, t, plan.consignes)),
      ],
      plan.cap,
      this.urgence,
    );
    if (libre) commandes.rotation = manuel.rotation;
    this.perturbation.prevoir(vs, add(obtenue, g));
    this.telemetrie = {
      etat: this.etat,
      ordre: this.ordre,
      cible,
      reste_m: r.d - arret,
      rapprochement_ms: r.rapprochement,
      derive_ms: length(r.derive),
      enveloppe_ms: plan.enveloppe,
      obstacle: obstacle?.id ?? null,
      urgence: this.urgence,
      rendu: null,
    };
    return commandes;
  }

  /** Machine d'états : choisit l'état, puis les accélérations voulues, la plus importante d'abord. */
  private planifier(
    v: Vaisseau,
    t: number,
    r: Relatif,
    arret: number,
    obstacle: Obstacle | null,
    q: Parameters<typeof qAxes>[0],
    vs: Vec3,
    libre: boolean,
  ): { consignes: Vec3[]; cap: Vec3 | null; enveloppe: number } {
    const P = PILOTAGE;
    const kv = P.gainVitesse;
    const e = v.etat;

    // Près du sol, quel que soit l'ordre : d'abord monter.
    const forme = this.monde.formes.get(e.corps);
    const alt = altitude(this.monde, e, t) - VAISSEAU.rayonCoque;
    const seuil = P.degagement.altitude_m * (this.etat === 'CLEAR_TERRAIN' ? 1 : 0.4);
    if (forme && forme.type !== 'etoile' && (v.vol === 'POSE' || alt < seuil)) {
      this.etat = 'CLEAR_TERRAIN';
      this.urgence = false;
      const haut = qRot(
        this.monde.rails.rotation(e.corps, t),
        v.vol === 'POSE' ? hautLocal(v.derniereGravite, e.p) : normalize(e.p),
      );
      // Par rapport au sol, pas à la cible : on ne racle pas le relief pour caler sa vitesse.
      const vSol = qRot(this.monde.rails.rotation(e.corps, t), e.v);
      const a = scale(sub(scale(haut, P.degagement.vitesse_ms), vSol), kv);
      return { consignes: [borner(a, VAISSEAU.pousseeLaterale)], cap: null, enveloppe: 0 };
    }
    if (this.etat === 'CLEAR_TERRAIN') this.etat = libre ? 'MATCH_VELOCITY' : 'ALIGN';

    if (libre) {
      this.etat = 'MATCH_VELOCITY';
      return { consignes: [scale(vs, -kv)], cap: null, enveloppe: 0 };
    }

    if (obstacle) {
      this.etat = 'AVOID_LINE_OF_SIGHT';
      this.urgence = false;
      const { dir, vitesse } = this.securite.contourner(obstacle, r.u);
      const voulu = add(scale(dir, Math.min(vitesse, P.vitesseMax_ms)), obstacle.v);
      const ecart = sub(voulu, vs);
      const long = dot(ecart, dir);
      // La part qui écarte de la route passe avant celle qui fait avancer.
      return {
        consignes: [
          scale(sub(ecart, scale(dir, long)), kv),
          scale(dir, Math.max(-14, Math.min(10, long * kv))),
        ],
        cap: dir,
        enveloppe: vitesse,
      };
    }

    const s = r.d - arret;
    const a = P.marge * VAISSEAU.pousseePrincipale;
    const vEnv = enveloppe(s, a, P.gainArret, P.vitesseMax_ms);
    const derive = length(r.derive);
    const angle = Math.acos(Math.min(1, Math.max(-1, dot(qAxes(q).avant, r.u))));

    // Freinage requis pour s'arrêter à temps : au-delà de la marge, pleine poussée.
    const requis =
      r.rapprochement > 0 ? (r.rapprochement * r.rapprochement) / (2 * Math.max(s, 1)) : 0;
    const part = requis / VAISSEAU.pousseePrincipale;
    this.urgence =
      r.rapprochement > 5 && part > (this.urgence ? P.urgence.sortie : P.urgence.entree);

    this.etat = this.suivant(s, r.rapprochement, vEnv, derive, angle, length(vs), t);

    let consLong = kv * (vEnv - r.rapprochement);
    // L'enveloppe descend : on la suit au lieu de courir après.
    const colle = Math.min(1, Math.max(0, (r.rapprochement / Math.max(vEnv, 1e-3) - 0.7) / 0.3));
    if (s > 0 && vEnv < P.vitesseMax_ms)
      consLong -= colle * freinageEnveloppe(s, r.rapprochement, a, P.gainArret);
    // Pas encore dans l'axe, ou trop de dérive : on peut freiner, pas accélérer.
    if (this.etat === 'ALIGN' || this.etat === 'MATCH_VELOCITY') consLong = Math.min(0, consLong);
    consLong = Math.min(10, Math.max(this.urgence ? -28 : -14, consLong));
    const lateral = scale(r.derive, kv);
    const long = scale(r.u, consLong);
    return {
      // Dérive d'abord ; mais s'il faut freiner à fond, le freinage passe devant.
      consignes: this.urgence ? [long, lateral] : [lateral, long],
      cap: r.u,
      enveloppe: vEnv,
    };
  }

  /** Transitions, toutes avec deux seuils : un état ne clignote pas. */
  private suivant(
    s: number,
    rapproche: number,
    vEnv: number,
    derive: number,
    angle: number,
    vitesse: number,
    t: number,
  ): EtatPilote {
    const P = PILOTAGE;
    const la = this.etat;
    if (
      la === 'SETTLE'
        ? Math.abs(s) < P.tenue.sortie_m
        : Math.abs(s) < P.tenue.entree_m && vitesse < P.tenue.entree_ms
    )
      return 'SETTLE';
    // Tout près, viser juste n'a plus de sens : l'angle change trop vite.
    if (s > P.tenue.sortie_m) {
      if (angle > (la === 'ALIGN' ? P.alignement.sortie_rad : P.alignement.retour_rad))
        return 'ALIGN';
      if (derive > (la === 'MATCH_VELOCITY' ? P.derive.sortie_ms : P.derive.entree_ms))
        return 'MATCH_VELOCITY';
    }
    // Trois lectures d'une même loi de vitesse : elles ne changent que l'affichage.
    const freine = la === 'BRAKE' ? 0.7 : 0.9;
    const suite: EtatPilote =
      vEnv < P.vitesseMax_ms && rapproche > freine * vEnv
        ? 'BRAKE'
        : rapproche > (la === 'COAST' ? 0.95 : 0.985) * P.vitesseMax_ms
          ? 'COAST'
          : 'APPROACH';
    const croisiere = la === 'APPROACH' || la === 'COAST' || la === 'BRAKE';
    if (suite === la || (croisiere && Math.abs(t - this.phase) < P.phaseMin_s)) return la;
    this.phase = t;
    return suite;
  }
}
