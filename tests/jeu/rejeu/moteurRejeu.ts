import { readFileSync } from 'node:fs';
import universe from '../../../content/universe.json';
import { LIEUX, PILOTAGE, VAISSEAU } from '../../../src/config/valeurs';
import {
  type BouclePlan,
  type EtapePlan,
  type PlanDeFin,
  PlansDeJeuSchema,
} from '../../../src/content/planDeJeu';
import type { Universe } from '../../../src/content/schema';
import { type LieuPose, lieuAPortee, poserLieux } from '../../../src/jeu/lieux';
import { Savoir, type Stockage } from '../../../src/jeu/savoir';
import { dirLatLon } from '../../../src/monde/forme/formes';
import { Monde } from '../../../src/monde/monde';
import { qRegard } from '../../../src/physics/quat';
import {
  type Vec3,
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  sub,
  v3,
} from '../../../src/physics/vec3';
import { type CommandesJoueur, Joueur, commandesJoueurNeutres } from '../../../src/physique/joueur';
import { Vaisseau, commandesNeutres } from '../../../src/physique/vaisseau';
import { enveloppe } from '../../../src/pilotage/guidage';
import { ShipAutopilotService } from '../../../src/pilotage/service';

export const UNIVERS = universe as unknown as Universe;
export const PLANS_DE_JEU = PlansDeJeuSchema.parse(
  JSON.parse(readFileSync('content/plan-de-jeu.json', 'utf8')) as unknown,
);
export const DT = 1 / 60;
/** Marge réaliste (s) pour se poser au sol près du lieu visé après l'état SETTLE du pilote. */
export const MARGE_POSE_S = 15;
/** Marge (s) pour décoller et se poser lors d'un saut suborbital sur un même astre. */
export const MARGE_SAUT_S = 12;

export function heure(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export class EchecRejeu extends Error {
  constructor(
    readonly plan: string,
    readonly boucle: number,
    readonly lieu: string,
    readonly t: number,
    readonly raison: string,
  ) {
    super(`[plan « ${plan} » · B${boucle} · ${lieu} @ ${heure(t)} (${t.toFixed(1)} s)] ${raison}`);
    this.name = 'EchecRejeu';
  }
}

export function stockageMemoire(): Stockage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

export interface JournalMesure {
  type: 'vol' | 'saut' | 'visite' | 'fil' | 'fin';
  label: string;
  tDebut: number;
  tFin: number;
  detail: string;
}

export class ContexteRejeu {
  readonly monde: Monde;
  readonly lieux: readonly LieuPose[];
  readonly parId: ReadonlyMap<string, LieuPose>;
  readonly savoir: Savoir;
  readonly joueur: Joueur;
  readonly mesures: JournalMesure[] = [];
  t = 0;
  corpsActuel = 'osier';
  /** Suivi des lieux effectivement validés dans cette boucle. */
  readonly visitesBoucle: string[] = [];

  constructor(
    readonly nomPlan: keyof typeof PLANS_DE_JEU.plans,
    readonly boucle: BouclePlan,
    savoirInitial?: Savoir,
  ) {
    this.monde = new Monde(UNIVERS);
    this.lieux = poserLieux(UNIVERS, this.monde);
    this.parId = new Map(this.lieux.map((l) => [l.id, l]));
    this.savoir = savoirInitial ?? new Savoir(UNIVERS, stockageMemoire());
    const depart = this.parId.get('os12')!.p;
    this.joueur = new Joueur(this.monde, 'osier', add(depart, scale(normalize(depart), 0.1)));
    this.joueur.auSol = true;
  }

  /** Charge les savoirs réellement acquis lors des boucles précédentes du même plan. */
  chargerSavoirsPrecedents(): void {
    const plan: PlanDeFin = PLANS_DE_JEU.plans[this.nomPlan];
    for (let i = 0; i < this.boucle.numero; i++) {
      const b = plan.boucles[i]!;
      for (const e of b.etapes) {
        if (e.type === 'reveil') this.savoir.visiter(e.lieu, 0);
        if (e.type === 'visite') {
          for (const lid of e.lieux) {
            const v = this.savoir.visiter(lid, 0);
            if (v.manque.length > 0) {
              throw new EchecRejeu(
                this.nomPlan,
                i,
                lid,
                0,
                `savoir manquant dans le plan précédent : ${v.manque.join(', ')}`,
              );
            }
          }
        }
      }
      this.savoir.finDeBoucle(UNIVERS.boucle.duree_s);
    }
  }

  lieu(id: string): LieuPose {
    const l = this.parId.get(id);
    if (!l) throw new EchecRejeu(this.nomPlan, this.boucle.numero, id, this.t, 'lieu inconnu');
    return l;
  }

  echouer(lieu: string, raison: string): never {
    throw new EchecRejeu(this.nomPlan, this.boucle.numero, lieu, this.t, raison);
  }

  verifierTemps(lieu: string): void {
    if (this.t > UNIVERS.boucle.duree_s) {
      this.echouer(lieu, `boucle dépassée (> ${UNIVERS.boucle.duree_s} s, supernova)`);
    }
  }

  verifierVivant(lieu: string): void {
    if (this.joueur.mort) this.echouer(lieu, `joueur mort (${this.joueur.mort})`);
  }

  /** Fait passer `dt` secondes sur le vrai Joueur, en vérifiant la mort et l'horloge. */
  pasJoueur(lieu: string, c: CommandesJoueur, dt = DT): void {
    this.joueur.pas(dt, this.t, c);
    this.t += dt;
    this.verifierVivant(lieu);
    this.verifierTemps(lieu);
  }

  /** Attend immobile avec le vrai Joueur (sans abri, sauf si `enNasse` est vrai). */
  attendre(lieu: string, jusqua: number, enNasse = false): void {
    if (jusqua <= this.t) return;
    if (enNasse) {
      this.joueur.abri = true;
      this.joueur.o2 = 360;
      this.t = jusqua;
      this.verifierTemps(lieu);
      this.joueur.abri = false;
      return;
    }
    const c = commandesJoueurNeutres();
    while (this.t < jusqua) this.pasJoueur(lieu, c);
  }

  /** Marche ou court avec le vrai Joueur vers une liste de points jusqu'à atteindre la cible. */
  suivre(
    lieu: string,
    points: readonly Vec3[],
    opts: { courir?: boolean; max_s?: number; rayon?: number; sautSiBloque?: boolean } = {},
  ): void {
    const courir = opts.courir ?? true;
    const rayon = opts.rayon ?? 1.5;
    const fin = this.t + (opts.max_s ?? 120);
    for (const but of points) {
      let repere = this.joueur.etat.p;
      let tRepere = this.t;
      for (;;) {
        const d = sub(but, this.joueur.etat.p);
        const plat = sub(d, scale(this.joueur.haut, dot(d, this.joueur.haut)));
        if (length(plat) < rayon && Math.abs(dot(d, this.joueur.haut)) < 2.2) break;
        if (this.t > fin) {
          this.echouer(
            lieu,
            `délai dépassé en marchant (reste ${length(d).toFixed(1)} m vers le jalon)`,
          );
        }
        const c = commandesJoueurNeutres();
        if (length(plat) > 0.05) this.joueur.cap = normalize(plat);
        c.deplacement.y = 1;
        c.courir = courir;
        if (opts.sautSiBloque && this.t - tRepere > 1) {
          c.sauter = length(sub(this.joueur.etat.p, repere)) < 0.8 && this.joueur.auSol;
          repere = this.joueur.etat.p;
          tRepere = this.t;
        }
        this.pasJoueur(lieu, c);
      }
    }
  }

  /** Valide physiquement la présence à portée du lieu, puis enregistre la visite dans Savoir. */
  validerLieu(id: string, fenetre?: readonly [number, number]): void {
    this.verifierVivant(id);
    this.verifierTemps(id);
    const cible = this.lieu(id);
    const d = length(sub(this.joueur.etat.p, cible.p));
    if (this.joueur.etat.corps !== cible.corps || d >= LIEUX.rayonDecouverte) {
      this.echouer(
        id,
        `lieu non atteint (corps ${this.joueur.etat.corps}, distance ${d.toFixed(2)} m >= ${LIEUX.rayonDecouverte} m)`,
      );
    }
    const trouve = lieuAPortee(this.lieux, this.joueur.etat.corps, this.joueur.etat.p);
    if (!trouve) this.echouer(id, 'lieuAPortee ne détecte aucun lieu');
    if (fenetre && (this.t < fenetre[0] || this.t > fenetre[1])) {
      this.echouer(
        id,
        `hors fenêtre horaire [${heure(fenetre[0])}..${heure(fenetre[1])}] (${this.t.toFixed(1)} s)`,
      );
    }
    const v = this.savoir.visiter(id, this.t, true);
    if (v.manque.length > 0) {
      this.echouer(id, `savoirs requis manquants : ${v.manque.join(', ')}`);
    }
    this.visitesBoucle.push(id);
    this.mesures.push({
      type: 'visite',
      label: id,
      tDebut: this.t,
      tFin: this.t,
      detail: `dist=${d.toFixed(2)} m, appris=[${v.appris.filter((x) => !x.startsWith('K-')).join(', ')}], o2=${this.joueur.o2.toFixed(0)} s`,
    });
  }

  /**
   * Vol réel entre deux astres avec `ShipAutopilotService` et le vrai `Vaisseau`, suivi d'une
   * marge de pose (`MARGE_POSE_S`) pour atterrir près du premier lieu visé.
   */
  volerVers(
    de: string,
    vers: string,
    departMin_s?: number,
    fenetreArrivee?: readonly [number, number],
  ): void {
    if (departMin_s !== undefined && this.t < departMin_s) this.attendre(vers, departMin_s, true);
    const t0 = this.t;
    const fDe = this.monde.formes.get(de);
    let sol: Vec3;
    if (fDe?.type === 'ecorce') {
      sol = this.monde.formes.poser(de, dirLatLon(20, 40), t0);
    } else {
      const r = fDe?.rayonEnglobant ?? this.monde.rails.def(de).rayon;
      sol = scale(dirLatLon(20, 40), r + 4);
    }
    const s = normalize(sol);
    const q = qRegard(normalize(cross(s, v3(0, 1, 0.1))), s);
    const v = new Vaisseau(this.monde, {
      corps: de,
      p: add(sol, scale(s, fDe?.type === 'ecorce' ? 3 : 6)),
      v: v3(),
      q,
    });
    v.vol = fDe?.type === 'ecorce' ? 'POSE' : 'APPROCHE';
    v.assistance = false;

    const p = new ShipAutopilotService(this.monde);
    p.engager('APPROACH', vers);
    const neutre = commandesNeutres();
    const max_s = Math.min(480, UNIVERS.boucle.duree_s - t0);
    let t = t0;
    while (t - t0 < max_s) {
      v.pas(DT, t, p.pas(DT, t, v, neutre));
      t += DT;
      if (v.degats > 0) this.echouer(vers, `Nasse endommagée en vol (${de} → ${vers})`);
      if (v.carburant <= 0) this.echouer(vers, `panne de carburant en vol (${de} → ${vers})`);
      if (p.lecture.etat === 'MANUAL') {
        this.echouer(vers, `pilote automatique arrêté (${p.prendreMot() ?? 'inconnu'})`);
      }
      if (p.lecture.etat === 'SETTLE') break;
    }
    if (p.lecture.etat !== 'SETTLE') {
      this.echouer(
        vers,
        `vol ${de} → ${vers} non arrivé (état ${p.lecture.etat}, reste ${p.lecture.reste_m.toFixed(0)} m)`,
      );
    }
    this.t = t + MARGE_POSE_S;
    this.corpsActuel = vers;
    this.joueur.reinitialiser();
    this.verifierTemps(vers);
    if (fenetreArrivee && (this.t < fenetreArrivee[0] || this.t > fenetreArrivee[1])) {
      this.echouer(
        vers,
        `arrivée hors fenêtre [${heure(fenetreArrivee[0])}..${heure(fenetreArrivee[1])}] (${this.t.toFixed(1)} s)`,
      );
    }
    this.mesures.push({
      type: 'vol',
      label: `${de}→${vers}`,
      tDebut: t0,
      tFin: this.t,
      detail: `vol=${(t - t0).toFixed(1)} s + pose=${MARGE_POSE_S} s, carb=${v.carburant.toFixed(0)}/${VAISSEAU.carburant_s} s`,
    });
  }

  /**
   * Saut suborbital réaliste sur le même astre entre deux points distants (réutilise l'enveloppe
   * et la marge de freinage de `src/pilotage/guidage.ts`). Recharge O₂ et carburant (retour à bord).
   */
  sauterEnNasse(corps: string, de: Vec3, vers: Vec3, label: string): void {
    const t0 = this.t;
    const dist = length(sub(vers, de));
    const a = PILOTAGE.marge * VAISSEAU.pousseePrincipale;
    // Intégration simple de l'enveloppe sur la distance `dist` (pas de 0,1 s) : durée réaliste.
    let s = dist;
    let dtVol = 0;
    const h = 0.1;
    while (s > 1 && dtVol < 180) {
      const v = Math.max(4, enveloppe(s, a, PILOTAGE.gainArret, PILOTAGE.vitesseMax_ms));
      s -= v * h;
      dtVol += h;
    }
    const duree = dtVol + MARGE_SAUT_S;
    this.t += duree;
    this.verifierTemps(label);
    this.joueur.reinitialiser();
    this.corpsActuel = corps;
    this.mesures.push({
      type: 'saut',
      label,
      tDebut: t0,
      tFin: this.t,
      detail: `dist=${dist.toFixed(0)} m, duree=${duree.toFixed(1)} s`,
    });
  }

  /** Pose le joueur au point de débarquement près d'un lieu après un vol/saut. */
  debarquer(corps: string, p: Vec3, haut?: Vec3): void {
    this.corpsActuel = corps;
    this.joueur.poserSur(corps, p);
    if (haut) {
      this.joueur.haut = normalize(haut);
      const ref = Math.abs(this.joueur.haut.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
      this.joueur.cap = normalize(cross(this.joueur.haut, ref));
    }
  }

  /** Vérifie les savoirs attendus d'une étape `visite`. */
  verifierSavoirsEtape(e: Extract<EtapePlan, { type: 'visite' }>): void {
    for (const s of e.savoirs_attendus ?? []) {
      if (!this.savoir.connait(s)) {
        this.echouer(e.lieux.at(-1)!, `savoir attendu non acquis : ${s}`);
      }
    }
  }
}
