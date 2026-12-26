import { ATMOSPHERES, CENDRE, OMBRELLE, OURLET, SOI, VAISSEAU } from '../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import {
  type Quat,
  qAxeAngle,
  qAxes,
  qConj,
  qEntreLimite,
  qMul,
  qNorm,
  qRot,
} from '../physics/quat';
import type { Monde } from '../monde/monde';
import { type EtatMobile, altitude, changerDominant, graviteLocale, hautLocal } from './repere';
import { type Piece, emporter, vitesseSol } from '../monde/mobiles';
import { gradient } from '../monde/forme/sdf';
import { lancerSphere } from './contact';
import { NASSE } from '../modeles/nasse';
import { pasSoleilOmbrelle } from '../monde/mondes/ombrelle';

export type EtatVol = 'ESPACE' | 'ATMOSPHERE' | 'APPROCHE' | 'POSE' | 'IMPACT';

export interface CommandesVaisseau {
  /** Poussée dans les axes du vaisseau (droite, haut, avant), chacune dans [-1, 1]. */
  poussee: Vec3;
  /** Rotation demandée (tangage, lacet, roulis) dans [-1, 1]. */
  rotation: Vec3;
  boost: boolean;
  /** Stabilisation : annule la vitesse relative au corps dominant. */
  freinMatch: boolean;
}

export const commandesNeutres = (): CommandesVaisseau => ({
  poussee: v3(),
  rotation: v3(),
  boost: false,
  freinMatch: false,
});

/** Saut de vitesse en un pas (m/s) qu'aucun treuil ne donne : la pièce vient d'être lancée. */
const SECOUSSE = 3;

/**
 * Le vaisseau (EVO-04 §4) : intégré dans le repère du corps dominant, CCD par lancer de sphère
 * contre la forme, machine d'états du contact, atterrissage assisté désactivable.
 */
export class Vaisseau {
  etat: EtatMobile;
  vol: EtatVol = 'POSE';
  /** Vitesse angulaire (axes du vaisseau). */
  w: Vec3 = v3();
  carburant: number = VAISSEAU.carburant_s;
  /** 0 = intact, 1 = détruit. */
  degats = 0;
  /** Chaleur reçue hors de l'ombre de l'Ombrelle (0 à 1). */
  chaleur = 0;
  assistance = true;
  /** Accélération ressentie (pour les instruments et l'audio). */
  derniereAcc: Vec3 = v3();
  derniereGravite: Vec3 = v3();
  intensitePoussee = 0;
  /** Vitesse au dernier contact (m/s) et son verdict, pour l'interface. */
  dernierImpact: { vitesse: number; t: number } | null = null;
  private recapture = false;
  private vSol: Vec3 = v3();

  constructor(
    private readonly monde: Monde,
    etat: EtatMobile,
  ) {
    this.etat = etat;
  }

  /** Pièce mobile sous la coque (Reflux) : un mur qui la frôle ne la porte pas. */
  private piece(t: number): Piece | null {
    const m = this.monde.formes.get(this.etat.corps)?.mobiles;
    const x = m?.touche(this.etat.p, t, VAISSEAU.rayonCoque);
    if (!m || !x) return null;
    const n = gradient((q) => m.sdf(q, t), this.etat.p, 0.05);
    return dot(n, qAxes(this.etat.q).haut) > 0.7 ? x : null;
  }

  /**
   * Posée sur une pièce qui bouge, la Nasse part avec elle. Une pierre lancée, elle, la projette :
   * mêmes seuils que pour un choc au sol. À appeler à chaque pas, même sans personne à bord.
   */
  suivreSol(dt: number, t: number): void {
    if (this.vol !== 'POSE') return;
    if (this.chauffer(dt, t)) return;
    const e = this.etat;
    const x = this.piece(t - dt);
    const v = x ? vitesseSol(x, e.p, t, dt, true) : v3();
    const elan = length(sub(v, this.vSol));
    this.vSol = v;
    if (!x) return;
    const suite = emporter(x, e, t, dt);
    if (suite) [e.p, e.q] = [suite.p, suite.q];
    if (elan < SECOUSSE) return;
    // Le départ tombe entre deux pas : la vraie vitesse se lit au pas suivant.
    const lancee = vitesseSol(x, e.p, t + dt, dt, true);
    const vit = length(lancee);
    if (vit < VAISSEAU.vitesseImpactDegats) return;
    this.dernierImpact = { vitesse: vit, t };
    this.heurter(vit, t);
    if (this.vol !== 'POSE') return;
    this.vol = 'APPROCHE';
    this.recapture = true;
    this.vSol = v3();
    e.v = lancee;
  }

  /** Vitesse relative au corps dominant. */
  vitesse(): number {
    return length(this.etat.v);
  }

  altitude(t: number): number {
    return altitude(this.monde, this.etat, t) - VAISSEAU.rayonCoque;
  }

  pas(dt: number, t: number, c: CommandesVaisseau): void {
    const m = this.monde;
    const e = this.etat;
    if (this.vol === 'IMPACT') return;
    if (!m.rails.visible(e.corps, t)) {
      this.chaleur = 1;
      this.detruire(t, 0);
      return;
    }
    if (this.vol !== 'POSE') changerDominant(m, e, t);
    // La coque flotte sur le cristal : pour elle, la croûte de Diapason est toujours dure.
    const nue = m.formes.get(e.corps);
    const forme = nue?.dure ?? nue;
    const g = graviteLocale(m, e, t);
    this.derniereGravite = g;
    const haut = hautLocal(g, e.p);

    // --- Rotation (amortie, axes du vaisseau) ---
    const cible = scale(c.rotation, VAISSEAU.vitesseRotation);
    const k = Math.min(1, VAISSEAU.amortissementRotation * dt);
    this.w = add(this.w, scale(sub(cible, this.w), k));
    if (this.vol !== 'POSE' && length(this.w) > 1e-5) {
      const ax = qAxes(e.q);
      const wl = add(
        add(scale(ax.droite, this.w.x), scale(ax.haut, this.w.y)),
        scale(ax.avant, this.w.z),
      );
      e.q = qNorm(qMul(qAxeAngle(normalize(wl), length(wl) * dt), e.q));
    }

    // --- Poussée ---
    const boost = c.boost ? VAISSEAU.pousseeBoost : 1;
    const ax = qAxes(e.q);
    let pLoc = add(
      add(
        scale(ax.droite, c.poussee.x * VAISSEAU.pousseeLaterale),
        scale(ax.haut, c.poussee.y * VAISSEAU.pousseePrincipale),
      ),
      scale(ax.avant, c.poussee.z * VAISSEAU.pousseePrincipale * boost),
    );
    if (c.freinMatch) {
      const v = e.v;
      const lv = length(v);
      if (lv > 0.05)
        pLoc = add(
          pLoc,
          scale(normalize(v), -Math.min(VAISSEAU.pousseePrincipale, lv / Math.max(dt, 1e-3))),
        );
    }
    if (this.carburant <= 0) pLoc = v3();
    const alt = forme ? altitude(m, e, t) - VAISSEAU.rayonCoque : Infinity;

    // Atterrissage assisté : sans commande verticale, la descente est limitée selon l'altitude.
    if (
      this.assistance &&
      this.vol === 'APPROCHE' &&
      Math.abs(c.poussee.y) < 0.05 &&
      !c.freinMatch
    ) {
      const vVert = dot(e.v, haut);
      const vMax = Math.min(
        VAISSEAU.vitesseMaxAssistance,
        Math.max(VAISSEAU.vitesseMinAssistance, alt * 0.15),
      );
      if (vVert < -vMax)
        pLoc = add(
          pLoc,
          scale(haut, Math.min(VAISSEAU.pousseePrincipale, (-vMax - vVert) * 4 + length(g))),
        );
    }
    this.intensitePoussee = Math.min(1, length(pLoc) / VAISSEAU.pousseePrincipale);
    this.carburant = Math.max(0, this.carburant - this.intensitePoussee * dt * (c.boost ? 2 : 1));

    // --- Posé : immobile dans le repère local jusqu'à une poussée qui l'emporte sur la gravité ---
    if (this.vol === 'POSE') {
      this.carburant = Math.min(VAISSEAU.carburant_s, this.carburant + dt * 20);
      if (dot(pLoc, haut) > length(g) * 1.02 + 0.05) {
        this.vol = 'APPROCHE';
        this.recapture = true;
        // On décolle avec l'élan du sol : une dalle qui monte ne rattrape pas la coque.
        e.v = add(this.vSol, scale(haut, 0.5));
        this.vSol = v3();
      } else {
        this.suivreSol(dt, t);
        if (forme?.etoffe?.ecrase(e.p, t, dt, OURLET.puits.bouchon_m)) {
          // Posée sous un pan de l'anneau à l'heure dite : le lest ne l'évite pas.
          this.detruire(t, 77);
          return;
        }
        // Sol daté (Lisière, Cendre, Ourlet, Frimas) : la Nasse posée suit le manteau.
        const date = forme?.givre || forme?.epluche || forme?.etoffe || forme?.banquise;
        if (date && forme?.hauteur) {
          const d = normalize(e.p);
          e.p = add(e.p, scale(d, forme.hauteur(d, t) - forme.hauteur(d, t - dt)));
        }
        this.derniereAcc = v3();
        return;
      }
    }

    // --- Atmosphère : traînée exponentielle ---
    let a = add(g, pLoc);
    const atm = ATMOSPHERES[e.corps];
    if (atm && forme) {
      const dens = Math.exp(-Math.max(0, alt) / atm.echelle);
      if (alt < atm.epaisseurR * forme.rayon) a = sub(a, scale(e.v, atm.trainee * dens));
    }
    this.derniereAcc = pLoc;

    // --- Intégration + CCD ---
    const v1 = add(e.v, scale(a, dt));
    const p1 = add(e.p, scale(v1, dt));
    if (forme && forme.type !== 'etoile') {
      // Les pièces mobiles donnent leur vraie distance : la coque les touche à son vrai rayon.
      const piece = forme.mobiles && lancerSphere(forme.mobiles, e.p, p1, VAISSEAU.rayonCoque, t);
      if (piece) {
        const sol = this.vitessePiece(piece.point, piece.normale, t, dt);
        if (dot(sub(v1, sol), piece.normale) < 0) {
          this.contact(piece.point, piece.normale, v1, haut, t, dt);
          return;
        }
      }
      const hit = lancerSphere(forme, e.p, p1, VAISSEAU.rayonCoque * this.echelle(e.p, t), t);
      // Déjà au contact et on s'en éloigne : c'est un décollage, pas un choc.
      if (hit && !(hit.f === 0 && dot(v1, hit.normale) > 0)) {
        this.contact(hit.point, hit.normale, v1, haut, t, dt);
        return;
      }
    } else if (forme && forme.type === 'etoile' && forme.sdf(p1, t) < 0) {
      this.detruire(t, length(v1));
      return;
    }
    e.v = v1;
    e.p = p1;

    // --- États ---
    if (this.recapture && alt > VAISSEAU.altitudeRecapture) this.recapture = false;
    const R = forme?.rayon ?? 1;
    if (e.corps === 'veilleuse' || alt > SOI.pleinR * R) this.vol = 'ESPACE';
    else if (atm && alt < atm.epaisseurR * R && alt > 200) this.vol = 'ATMOSPHERE';
    else if (alt <= 200 || alt < 2 * R) this.vol = 'APPROCHE';
    else this.vol = 'ESPACE';
    this.chauffer(dt, t);
  }

  /** Échauffement hors du cône d'ombre de l'Ombrelle ou dans le mur de feu de Cendre. */
  private chauffer(dt: number, t: number): boolean {
    const forme = this.monde.formes.get(this.etat.corps);
    if (
      forme?.epluche &&
      (forme.epluche.etatFin(t).phase === 'engloutie' ||
        forme.epluche.distanceMur(this.etat.p, t) <= 0)
    ) {
      this.chaleur = 1;
      this.detruire(t, 0);
      return true;
    }
    const om = forme?.ombrelle;
    if (!om) {
      this.chaleur = Math.max(0, this.chaleur - dt / CENDRE.apaisement_s);
      return false;
    }
    const pTest =
      this.vol === 'POSE'
        ? add(this.etat.p, scale(qAxes(this.etat.q).haut, -VAISSEAU.rayonCoque))
        : this.etat.p;
    this.chaleur = om.expose(pTest)
      ? pasSoleilOmbrelle(dt, om.eclairement(pTest, t), this.chaleur)
      : Math.max(0, this.chaleur - dt / OMBRELLE.apaisement_s);
    if (this.chaleur >= 1) {
      this.detruire(t, 0);
      return true;
    }
    return false;
  }

  /**
   * Échelle du champ près du sol : celui des écorces est sous-estimé exprès (tracé sûr). Sans elle,
   * la coque « touchait » un demi-mètre trop haut : pieds en l'air, et décollage impossible.
   */
  private echelle(p: Vec3, t: number): number {
    const nue = this.monde.formes.get(this.etat.corps);
    const f = nue?.dure ?? nue;
    if (!f || f.sdf(p, t) > VAISSEAU.rayonCoque * 4) return 1;
    const h = 0.1;
    const s = (q: Vec3): number => f.sdf(q, t);
    const g = v3(
      s(v3(p.x + h, p.y, p.z)) - s(v3(p.x - h, p.y, p.z)),
      s(v3(p.x, p.y + h, p.z)) - s(v3(p.x, p.y - h, p.z)),
      s(v3(p.x, p.y, p.z + h)) - s(v3(p.x, p.y, p.z - h)),
    );
    return Math.min(1, Math.max(0.4, length(g) / (2 * h)));
  }

  /** Vitesse de la pièce que touche la coque, son centre en `c` (nulle sur le relief). */
  private vitessePiece(c: Vec3, n: Vec3, t: number, dt: number): Vec3 {
    const x = this.monde.formes.get(this.etat.corps)?.mobiles?.touche(c, t, VAISSEAU.rayonCoque);
    return x ? vitesseSol(x, sub(c, scale(n, VAISSEAU.rayonCoque)), t, dt, false) : v3();
  }

  private contact(point: Vec3, n: Vec3, v0: Vec3, haut: Vec3, t: number, dt: number): void {
    const e = this.etat;
    // Sol qui bouge : c'est la vitesse par rapport à lui qui compte.
    const sol = this.vitessePiece(point, n, t, dt);
    const v = sub(v0, sol);
    const vit = length(v);
    const vn = dot(v, n);
    const pente = (Math.acos(Math.min(1, Math.max(-1, dot(n, haut)))) * 180) / Math.PI;
    this.dernierImpact = { vitesse: vit, t };
    this.heurter(vit, t);
    if (this.degats >= 1) return;
    e.p = point;
    if (vit < VAISSEAU.vitessePoseMax && pente < VAISSEAU.penteMax_deg && !this.recapture) {
      // Pose : on aligne le vaisseau sur la normale (patins au sol).
      this.vol = 'POSE';
      e.v = v3();
      this.vSol = sol;
      this.w = v3();
      e.q = qNorm(qMul(qEntreLimite(qAxes(e.q).haut, n, Math.PI), e.q));
      return;
    }
    // Glissade / rebond amorti.
    const vt = sub(v, scale(n, vn));
    e.v = add(sol, add(scale(vt, 0.85), scale(n, Math.max(0, -vn) * 0.25)));
    // La glissade avance vraiment : sinon la Nasse resterait accrochée à une pente trop raide.
    const p = add(point, scale(e.v, dt));
    const nue = this.monde.formes.get(e.corps)!;
    const f = nue.dure ?? nue;
    const d = f.sdf(p, t) / this.echelle(p, t) - VAISSEAU.rayonCoque;
    e.p = d < 0 ? add(p, scale(n, -d)) : p;
    this.vol = 'APPROCHE';
  }

  /** Choc à `vit` m/s : dégâts, puis destruction. */
  private heurter(vit: number, t: number): void {
    const { vitesseImpactDegats: bas, vitesseImpactMort: mort } = VAISSEAU;
    if (vit > bas) this.degats = Math.min(1, this.degats + (vit - bas) / (mort - bas));
    if (vit > mort || this.degats >= 1) this.detruire(t, vit);
  }

  private detruire(t: number, vit: number): void {
    this.vol = 'IMPACT';
    this.degats = 1;
    this.dernierImpact = { vitesse: vit, t };
  }

  /** Là où se lève le pilote : debout derrière le siège, sur le plancher. */
  deboutPresDuSiege(): Vec3 {
    return this.pointLocal(v3(0, NASSE.plancher + 0.02, 0.2));
  }

  /** Point du corps → repère du vaisseau. */
  versBord(p: Vec3): Vec3 {
    return qRot(qConj(this.etat.q), sub(p, this.etat.p));
  }

  /** Ré-oriente le vaisseau posé (utile au réveil). */
  orienter(q: Quat): void {
    this.etat.q = q;
  }

  /** Point du vaisseau dans le repère local du corps. */
  pointLocal(p: Vec3): Vec3 {
    return add(this.etat.p, qRot(this.etat.q, p));
  }
}
