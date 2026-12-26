import {
  ATMOSPHERES,
  BOURRE,
  CENDRE,
  DIAPASON,
  ESCARBILLE,
  JOUEUR,
  PETITS,
  LISIERE,
  OMBRELLE,
  REFLUX,
  SOUFFLET,
  TORRENT,
} from '../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../physics/vec3';
import type { Monde } from '../monde/monde';
import type { Forme } from '../monde/forme/formes';
import type { Croute } from '../monde/mondes/croute';
import { type Piece, vitesseSol } from '../monde/mobiles';
import { gradient } from '../monde/forme/sdf';
import type { Ecole } from '../monde/mondes/fanal';
import { PeauAuSoleil } from '../monde/mondes/cendre';
import { pasSoleilOmbrelle } from '../monde/mondes/ombrelle';
import { Nageur } from '../monde/mondes/refluxTorrent';
import { type EtatMobile, changerDominant, graviteLocale, traduire } from './repere';
import { qConj, qIdentite, qRot } from '../physics/quat';

export interface CommandesJoueur {
  /** Déplacement voulu : x droite, y avant, dans [-1, 1]. */
  deplacement: { x: number; y: number };
  courir: boolean;
  sauter: boolean;
  /** Jetpack : x droite, y haut, z avant. */
  jetpack: Vec3;
  /** Variation de cap (rad) et de site (rad) ce pas-ci. */
  lacet: number;
  site: number;
}

export const commandesJoueurNeutres = (): CommandesJoueur => ({
  deplacement: { x: 0, y: 0 },
  courir: false,
  sauter: false,
  jetpack: v3(),
  lacet: 0,
  site: 0,
});

const DEG = Math.PI / 180;

/** Fait tourner v autour de l'axe unitaire `axe` (Rodrigues). */
function tourner(v: Vec3, axe: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return add(add(scale(v, c), scale(cross(axe, v), s)), scale(axe, dot(axe, v) * (1 - c)));
}

/** Projette v sur le plan de normale n. */
const plan = (v: Vec3, n: Vec3): Vec3 => sub(v, scale(n, dot(v, n)));

/**
 * Le joueur en scaphandre (EVO-05 §6) : capsule (r 0,35 m, h 1,8 m), collide-and-slide contre la
 * forme SDF du corps (la même que celle du rendu), verticale = −gravité ramenée par slerp, pentes
 * marchables / glissantes / trop raides, vitesse plafonnée par le nombre de Froude.
 */
export class Joueur {
  etat: EtatMobile;
  /** Verticale du corps du joueur (repère local du corps). */
  haut: Vec3;
  /** Direction du regard horizontal (perpendiculaire à `haut`). */
  cap: Vec3;
  /** Site du regard (rad, + vers le haut). */
  site = 0;
  auSol = false;
  glisse = false;
  normaleSol: Vec3 = v3(0, 1, 0);
  o2: number = JOUEUR.o2_s;
  jetpack: number = JOUEUR.jetpack_s;
  /** 0 = indemne, 1 = mort. */
  blessure = 0;
  mort: string | null = null;
  givre = 0;
  /** Écrasement sous la nappe de Soufflet : 0 à l'aise, 1 mort. */
  pression = 0;
  /** Dose de plein soleil (Cendre) : 1 = mort. */
  brulure = 0;
  private readonly peau = new PeauAuSoleil();
  private readonly nage = new Nageur();
  gravite: Vec3 = v3();
  /** Solide ajouté au relief (la Nasse posée) : distance signée, ou Infinity. */
  obstacle: ((corps: string, p: Vec3) => number) | null = null;
  /** Part du poids gardée à cet endroit (sas de pesanteur). */
  poids: ((corps: string, p: Vec3) => number) | null = null;
  /** Dans le cristal devenu fluide (Diapason) : vers le Cœur (−1) ou vers le ciel (1). */
  traversee: { sens: -1 | 1; vitesse: number } | null = null;
  /** Vient de franchir un anneau d'eau : remis à faux par qui le lit. */
  anneauFranchi = false;
  /** Croûte déjà traversée pendant ce Chant : jusqu'à sa fin, le sol est dur sous les pieds. */
  private passee = false;
  /** Pièce mobile sous les pieds (Reflux), et sa vitesse au dernier pas (m/s). */
  private porteur: Piece | null = null;
  private vSol: Vec3 = v3();
  /** À l'abri (dans la Nasse) : air respirable partout. */
  abri = false;
  /** Une main sur une barre du Fanal. */
  tient = false;
  /** Parti d'une barre, touche encore enfoncée. */
  private lance = false;
  /** Dernière vitesse d'atterrissage (pour l'interface). */
  dernierAtterrissage = 0;

  constructor(
    private readonly monde: Monde,
    corps: string,
    p: Vec3,
  ) {
    this.etat = { corps, p, v: v3(), q: qIdentite() };
    this.haut = monde.formes.get(corps)?.croute?.haut(p) ?? normalize(p);
    this.cap = normalize(plan({ x: 0, y: 0, z: 1 }, this.haut));
    if (length(this.cap) < 0.5 || Number.isNaN(this.cap.x))
      this.cap = normalize(plan({ x: 1, y: 0, z: 0 }, this.haut));
  }

  droite(): Vec3 {
    return normalize(cross(this.haut, this.cap));
  }

  /** Direction du regard (cap incliné du site). */
  regard(): Vec3 {
    return normalize(
      add(scale(this.cap, Math.cos(this.site)), scale(this.haut, Math.sin(this.site))),
    );
  }

  /** Œil : 1,65 m au-dessus des pieds. */
  oeil(): Vec3 {
    return add(this.etat.p, scale(this.haut, JOUEUR.hauteur - 0.15));
  }

  /** Lisière : hors de la bande du crépuscule, le froid ou la chaleur use l'air plus vite. */
  private usureAir(forme: Forme | undefined, t: number): number {
    const g = forme?.givre;
    // Sous terre, la roche garde sa tiédeur.
    if (forme?.creusements && forme.creusements.percee(this.oeil()) < 0) return 1;
    if (g) return g.moment(normalize(this.etat.p), t).phase !== 'bande' ? LISIERE.usureAir : 1;
    // Reflux, après 20:00 : le sol rougeoie, l'air s'use à mesure qu'il chauffe.
    const chaud = forme?.reflux?.chaleur(normalize(this.etat.p), t) ?? 0;
    return 1 + (REFLUX.usureAir - 1) * chaud;
  }

  /** Sur le verre brûlant de Lisière, les semelles collent. */
  private semelles(forme: Forme | undefined, t: number): number {
    const g = forme?.givre;
    if (!g || (forme.creusements?.percee(this.oeil()) ?? 1) < 0) return 1;
    const m = g.moment(normalize(this.etat.p), t);
    return m.phase === 'jour' && m.depuis > LISIERE.fonte_s ? LISIERE.semelles : 1;
  }

  /** Navette : on passe la porte en marchant, sans que ni la verticale ni le pas ne bronchent. */
  private passerLaPorte(de: string, verticale: Vec3, t: number): void {
    const tourne = (d: Vec3): Vec3 => traduire(this.monde, de, this.etat.corps, d, t);
    this.haut = tourne(verticale);
    this.cap = tourne(this.cap);
    this.normaleSol = tourne(this.normaleSol);
  }

  pas(dt: number, t: number, c: CommandesJoueur): void {
    if (this.mort) return;
    const m = this.monde;
    const e = this.etat;
    const de = e.corps;
    // Engloutissement (Cendre à 15:00) : avant changerDominant, car le rail disparaît brusquement.
    if (!m.rails.visible(de, t)) {
      this.brulure = 1;
      this.mort ??= 'soleil';
      return;
    }
    if (changerDominant(m, e, t)) {
      // La verticale est réexprimée dans le nouveau repère : on repart de la radiale.
      const verticale = this.haut;
      this.haut = normalize(e.p);
      if (de === 'navette' || e.corps === 'navette') this.passerLaPorte(de, verticale, t);
      this.traversee = null;
      this.cap = normalize(plan(this.cap, this.haut));
    }
    const forme = m.formes.get(e.corps);
    const k = this.poids?.(e.corps, e.p) ?? 1;
    const g = k === 1 ? graviteLocale(m, e, t) : scale(graviteLocale(m, e, t), k);
    this.gravite = g;
    const lg = length(g);
    const traverse = !!forme?.croute && this.traverser(forme, forme.croute, dt, t);
    if (this.mort) return;

    // --- Verticale : slerp vers −g (en apesanteur, elle reste où elle est) ---
    if (lg > 0.05 && !traverse) {
      const cible = scale(g, -1 / lg);
      const ang = Math.acos(Math.min(1, Math.max(-1, dot(this.haut, cible))));
      if (ang > 1e-4) {
        let axe = cross(this.haut, cible);
        // Tête en bas (face interne de Diapason) : on bascule sur le côté.
        if (length(axe) < 1e-3 && ang > 3) axe = this.droite();
        const la = length(axe);
        const pasMax = JOUEUR.rotationVerticale_degs * DEG * dt * (this.auSol ? 4 : 1);
        if (la > 1e-6) {
          const a = Math.min(ang, pasMax);
          this.haut = normalize(tourner(this.haut, scale(axe, 1 / la), a));
          this.cap = tourner(this.cap, scale(axe, 1 / la), a);
        }
      }
    }
    // Regard (lacet autour de la verticale, site borné).
    // Souris à droite (lacet > 0) : on tourne vers `droite()` (haut × cap), comme la touche D.
    this.cap = normalize(plan(tourner(this.cap, this.haut, c.lacet), this.haut));
    // Le moyeu de Rouet ne tourne pas avec la roue : le regard y suit les murs.
    const vire = forme?.outil?.options.vire?.(e.p) ?? 0;
    if (vire) this.cap = tourner(this.cap, v3(0, 1, 0), vire * dt);
    this.site = Math.max(-1.5, Math.min(1.5, this.site + c.site));

    // --- Vitesse voulue ---
    const R = forme?.rayon ?? 100;
    const froude = JOUEUR.froude * Math.sqrt(Math.max(lg, 0.1) * R);
    const colle = this.semelles(m.formes.get(e.corps), t);
    const vMax = Math.min(c.courir ? JOUEUR.course : JOUEUR.marche, froude) * colle;
    const dirVoulue = add(scale(this.cap, c.deplacement.y), scale(this.droite(), c.deplacement.x));
    const nv = Math.min(1, length(dirVoulue));
    const voulue = nv > 0 ? scale(normalize(dirVoulue), nv * vMax) : v3();

    // --- Jetpack ---
    const jp = add(
      add(scale(this.droite(), c.jetpack.x), scale(this.haut, c.jetpack.y)),
      scale(this.cap, c.jetpack.z),
    );
    // Une main sur une barre du Fanal : les bras suffisent. Les gaz restent coupés tant que l'on n'a
    // pas relâché : l'élan pris sur la barre n'est pas gâché.
    this.lance = this.tient || (this.lance && length(jp) > 0.05);
    this.tient = false;
    const jpOn = length(jp) > 0.05 && this.jetpack > 0 && !this.lance;
    if (jpOn) this.jetpack = Math.max(0, this.jetpack - dt * Math.min(1, length(jp)));
    else if (this.auSol) this.jetpack = Math.min(JOUEUR.jetpack_s, this.jetpack + dt * 2);

    let v = e.v;
    if (this.auSol) forme?.reflux?.traces.suivre(e.p, t);
    // --- Sol qui bouge (dalles de Reflux) : on part avec lui, et l'on marche par rapport à lui ---
    const mobiles = forme?.mobiles ?? forme?.outil;
    const porteur = this.auSol && mobiles ? this.porteur : null;
    let porte = porteur ? vitesseSol(porteur, e.p, t, dt, true) : v3();
    // Onde de plis (Ourlet), murs de Frimas : le sol lève le marcheur droit vers le ciel.
    const etoffe = forme?.etoffe;
    const banquise = forme?.banquise;
    const solPorte = (p: Vec3): Vec3 =>
      etoffe?.elan(p, t, dt) ?? banquise?.vitesse(p, t, dt) ?? v3();
    if (this.auSol && !porteur) porte = solPorte(e.p);
    // Derrière l'onde, l'étoffe se dérobe plus vite qu'il ne tombe.
    if (
      etoffe &&
      this.auSol &&
      !porteur &&
      dot(sub(this.vSol, porte), this.haut) > lg * dt * 1.02
    ) {
      this.auSol = false;
      porte = v3();
    }
    if (porteur) {
      // Une pierre qui bondit sous les pieds frappe comme une chute.
      const choc = length(sub(porte, this.vSol));
      if (length(porte) > length(this.vSol)) this.heurter(choc, 'pierre');
    }
    this.vSol = porte;
    // Sans poids, personne n'est « debout » : on se tient.
    const ecole = lg < 0.1 ? forme?.ecole : undefined;
    // Au pied d'une haute marche (EVO-17), l'angle passe pour une pente : on saute quand même.
    const angle = this.glisse && c.sauter && !!forme?.batis?.pres(e.p);
    if (this.auSol && (!this.glisse || angle) && !ecole) {
      // Au sol : la vitesse tangente tend vers la vitesse voulue (dans le plan du sol).
      const n = this.normaleSol;
      const vt = plan(sub(v, porte), n);
      const cibleSol = plan(voulue, n);
      const k = Math.min(1, 12 * dt);
      v = add(porte, add(vt, scale(sub(cibleSol, vt), k)));
      if (c.sauter) {
        v = add(v, scale(this.haut, JOUEUR.saut));
        this.auSol = false;
      }
    } else {
      v = add(v, scale(g, dt));
      // Fanal : dans le vide, on ne nage pas ; on se hale d'une barre à l'autre.
      if (forme && ecole) v = this.haler(forme, ecole, v, dt, t, c);
      // Contrôle en l'air réduit (20 %).
      const vt = plan(v, this.haut);
      const k = Math.min(1, 12 * dt * JOUEUR.controleAir);
      if (nv > 0 && !ecole) v = add(v, scale(sub(plan(voulue, this.haut), vt), k));
      if (this.glisse) v = add(v, scale(plan(g, this.normaleSol), dt * 0.5));
    }
    const courant = this.traversee;
    if (courant) {
      // Le cristal fluide porte : le même temps partout, et l'on ne garde qu'un peu de jeu de côté.
      const d = normalize(e.p);
      const but = add(scale(d, courant.sens * courant.vitesse), scale(plan(voulue, d), 0.3));
      v = add(e.v, scale(sub(but, e.v), Math.min(1, 4 * dt)));
      this.auSol = false;
    } else if (jpOn)
      v = add(v, scale(normalize(jp), JOUEUR.jetpack * dt * Math.min(1, length(jp))));

    // --- Jet de gaz (Escarbille) : la colonne lance le scaphandre ---
    const jet = forme?.jets?.souffle(e.p, t);
    if (jet) {
      const manque = ESCARBILLE.jet_ms - dot(v, jet);
      if (manque > 0) v = add(v, scale(jet, Math.min(manque, ESCARBILLE.poussee_ms2 * dt)));
      this.auSol = false;
    }

    // --- Torrent de Reflux : la nappe porte le corps, et son bassin défait ce qu'il a subi ---
    const torrent = forme?.reflux?.sol.torrent;
    const flot = torrent ? this.nage.pas(torrent, e.p, e.v, dt) : null;
    if (flot) {
      v = flot;
      this.auSol = false;
    }

    // --- Échelle d'un bâtiment (EVO-17) : on y monte en marchant vers elle ---
    const barreaux = forme?.batis?.grimper(e.p, voulue, this.auSol);
    if (barreaux) {
      v = barreaux;
      this.auSol = false;
    }

    // --- Atmosphère, et froid de Frimas : la visière givre, une faille tue ---
    const atm = ATMOSPHERES[e.corps];
    const froid = this.abri ? undefined : banquise?.froid(e.p, t);
    this.givre =
      froid && this.givre < froid.part
        ? Math.min(froid.part, this.givre + dt / froid.temps_s)
        : Math.max(froid?.part ?? 0, this.givre - dt / 30);
    const respirable =
      this.abri ||
      !!forme?.navette?.dedans(e.p) ||
      !!forme?.air?.(this.oeil(), t) ||
      (!!atm?.respirable &&
        forme !== undefined &&
        forme.sdf(e.p, t) < atm.epaisseurR * forme.rayon);
    this.o2 = respirable
      ? Math.min(JOUEUR.o2_s, this.o2 + dt * 30)
      : Math.max(0, this.o2 - dt * this.usureAir(forme, t));
    if (torrent?.baigne(e.p, t)) this.rajeunir(dt);
    if (this.o2 <= 0) this.mort = 'asphyxie';
    if (this.givre >= 1) this.mort = 'givre';
    const noye = !this.abri && (forme?.respirant?.respiration.profondeur(this.oeil(), t) ?? 0) > 0;
    this.pression = Math.min(1, Math.max(0, this.pression + dt / (noye ? SOUFFLET.pression_s : -SOUFFLET.relache_s))); // prettier-ignore
    if (this.pression >= 1) this.mort = 'pression';
    const ardeur = forme?.outil?.options.feu?.ardeur(e.p, t) ?? 0;
    if (ardeur > 0)
      this.blessure = Math.min(1, this.blessure + BOURRE.quenouille.brulure * ardeur * dt);
    if (ardeur > 0 && this.blessure >= 1) this.mort = 'feu';
    if (!this.abri && etoffe?.ecrase(e.p, t, dt)) this.mort = 'lest';

    // --- Collide-and-slide (sous-pas : jamais plus d'un demi-rayon par itération) ---
    const chair = this.passee && forme?.dure ? forme.dure : forme;
    const solide = (q: Vec3): number =>
      Math.min(chair?.sdf(q, t) ?? Infinity, this.obstacle?.(e.corps, q) ?? Infinity);
    const avantSol = this.auSol;
    // Le champ est lu à l'heure de fin du pas : le sol a déjà bougé, on commence par le suivre.
    let p = add(e.p, scale(porte, dt));
    const elan = (): Vec3 => sub(v, porte);
    const vAvant = v;
    const n = Math.max(1, Math.min(24, Math.ceil((length(elan()) * dt) / (JOUEUR.rayonCapsule * 0.5)))); // prettier-ignore
    const h = dt / n;
    let contactSol: Vec3 | null = null;
    let impact = 0;
    /** Vitesse de ce que l'on touche en dernier ; heurté par une pierre lancée. */
    let vTouche = porte;
    let lancee = false;
    for (let i = 0; i < n && forme; i++) {
      p = add(p, scale(elan(), h));
      for (let it = 0; it < 4; it++) {
        let pousse = false;
        // Deux sphères : pieds et tête de la capsule.
        for (const hauteur of [JOUEUR.rayonCapsule, JOUEUR.hauteur - JOUEUR.rayonCapsule]) {
          const centre = add(p, scale(this.haut, hauteur));
          const d = solide(centre) - JOUEUR.rayonCapsule;
          if (d >= 0) continue;
          const nn = gradient(solide, centre, 0.05);
          // Le point touché, avant que la capsule ne soit repoussée.
          const point = sub(centre, scale(nn, JOUEUR.rayonCapsule + d));
          const piece = mobiles?.touche(point, t);
          vTouche = piece ? vitesseSol(piece, point, t, dt, false) : solPorte(point);
          p = add(p, scale(nn, -d + 1e-4));
          const vn = dot(sub(v, vTouche), nn);
          if (vn < 0) {
            // Une pierre lancée fait mal, que l'on soit debout ou en l'air.
            if (dot(vTouche, nn) > JOUEUR.atterrissageDegats) {
              lancee = true;
              this.heurter(-vn, 'pierre');
            } else impact = Math.max(impact, -vn);
            v = sub(v, scale(nn, vn));
          }
          if (
            hauteur === JOUEUR.rayonCapsule &&
            dot(nn, this.haut) > Math.cos(JOUEUR.penteGlisse_deg * DEG)
          )
            contactSol = nn;
          pousse = true;
        }
        if (!pousse) break;
      }
    }

    // --- Sol : détection, collage, pentes ---
    if (forme) {
      const pieds = add(p, scale(this.haut, JOUEUR.rayonCapsule));
      const d = solide(pieds) - JOUEUR.rayonCapsule;
      const elanSol = sub(v, vTouche);
      let montee = dot(elanSol, this.haut);
      // Dans un escalier (EVO-17), on suit la pente des marches sans décoller à chaque pas.
      if (forme.batis?.pres(p))
        montee = Math.min(dot(elanSol, this.normaleSol), dot(elanSol, gradient(solide, pieds, 0.05))) - 1.5; // prettier-ignore
      if (!contactSol && d < JOUEUR.collage && avantSol && montee < 1) {
        const nn = gradient(solide, pieds, 0.05);
        if (dot(nn, this.haut) > Math.cos(JOUEUR.penteGlisse_deg * DEG)) {
          p = sub(p, scale(nn, Math.max(0, d)));
          contactSol = nn;
        }
      }
    }
    if (contactSol) {
      const pente = Math.acos(Math.min(1, dot(contactSol, this.haut))) / DEG;
      this.normaleSol = contactSol;
      // Les lattes de la passerelle accrochent : on n'y glisse pas, même la Nasse posée de biais.
      const lattes = (this.obstacle?.(e.corps, p) ?? Infinity) < forme!.sdf(p, t);
      this.glisse = pente > JOUEUR.penteMarche_deg && !lattes;
      if (!avantSol) {
        // Atterrissage : dégâts au-delà de 12 m/s, mort au-delà de 20 m/s.
        const vImpact = Math.max(impact, -dot(sub(vAvant, vTouche), contactSol));
        this.dernierAtterrissage = vImpact;
        if (!lancee) this.heurter(vImpact, 'chute');
        this.vSol = vTouche;
      }
      this.porteur = mobiles?.touche(sub(add(p, scale(this.haut, JOUEUR.rayonCapsule)), scale(contactSol, JOUEUR.rayonCapsule)), t) ?? null; // prettier-ignore
      this.auSol = true;
    } else {
      this.auSol = false;
      this.glisse = false;
    }
    // Rivière d'Osier : l'anneau d'aval et celui d'amont sont les deux faces du même.
    const demi = scale(this.haut, JOUEUR.hauteur / 2);
    const saut = forme?.anneauxEau?.franchir(add(e.p, demi), add(p, demi));
    if (saut) {
      this.haut = normalize(saut.tourner(this.haut));
      this.cap = normalize(plan(saut.tourner(this.cap), this.haut));
      this.anneauFranchi = true;
      e.p = add(sub(saut.p, scale(this.haut, JOUEUR.hauteur / 2)), scale(this.haut, 0.2));
      e.v = saut.tourner(v);
      return;
    }
    e.p = p;
    e.v = v;
    // --- Plein soleil (Cendre, Ombrelle) et engloutissement dans la Veilleuse ---
    if (forme?.type === 'etoile' && forme.sdf(p, t) <= 30) {
      this.brulure = 1;
      this.mort ??= 'soleil';
    } else if (forme?.epluche) {
      const buste = add(p, scale(this.haut, JOUEUR.hauteur * 0.7));
      if (
        forme.epluche.etatFin(t).phase === 'engloutie' ||
        forme.epluche.distanceMur(buste, t) <= 0
      ) {
        this.brulure = 1;
        this.mort ??= 'soleil';
      } else if (!this.abri) {
        this.brulure = this.peau.pas(dt, t, forme.epluche, solide, buste, this.brulure);
        if (this.brulure >= 1) this.mort ??= 'soleil';
      } else this.brulure = Math.max(0, this.brulure - dt / CENDRE.apaisement_s);
    } else if (forme?.ombrelle && !this.abri) {
      const buste = add(p, scale(this.haut, JOUEUR.hauteur * 0.7));
      this.brulure = forme.ombrelle.expose(buste)
        ? pasSoleilOmbrelle(dt, forme.ombrelle.eclairement(buste, t), this.brulure)
        : Math.max(0, this.brulure - dt / OMBRELLE.apaisement_s);
      if (this.brulure >= 1) this.mort ??= 'soleil';
    } else this.brulure = Math.max(0, this.brulure - dt / CENDRE.apaisement_s);
  }

  /**
   * Passage d'une face à l'autre de la croûte pendant le Chant. Rend vrai quand le corps bascule :
   * la verticale suit alors la traversée, pas la pesanteur.
   */
  private traverser(forme: Forme, croute: Croute, dt: number, t: number): boolean {
    const figure = croute.chant.ouverte(t);
    if (!figure) this.passee = false;
    const p = this.etat.p;
    const milieu = add(p, scale(this.haut, JOUEUR.hauteur / 2));
    if (!figure || this.passee) {
      this.traversee = null;
      // Le cristal a durci autour du corps.
      if (!this.abri && forme.dure!.sdf(milieu, t) < -DIAPASON.prise_m) this.mort = 'cristal';
      return false;
    }
    const d = normalize(milieu);
    if (!this.traversee) {
      const sens = croute.entree(milieu);
      if (!sens || forme.dure!.sdf(milieu, t) > 0) return false;
      this.traversee = { sens, vitesse: croute.vitesse(d) };
    }
    const { sens } = this.traversee;
    const cible = scale(d, sens);
    const ang = Math.acos(Math.min(1, Math.max(-1, dot(this.haut, cible))));
    if (ang > 1e-3) {
      let axe = cross(this.haut, cible);
      if (length(axe) < 0.02) axe = this.droite();
      const a = Math.min(ang, (Math.PI / (DIAPASON.traversee_s * 0.6)) * dt);
      const u = normalize(axe);
      // Le corps tourne autour de son milieu, pas de ses pieds.
      this.haut = normalize(tourner(this.haut, u, a));
      this.cap = normalize(plan(tourner(this.cap, u, a), this.haut));
      this.etat.p = sub(milieu, scale(this.haut, JOUEUR.hauteur / 2));
    }
    const f = croute.faces(d);
    const r = length(milieu);
    const marge = JOUEUR.hauteur / 2 + 0.15;
    if (sens < 0 ? r < f.dedans - marge : r > f.dehors + marge) {
      this.traversee = null;
      this.passee = true;
      this.etat.v = scale(d, sens * Math.min(1.5, length(this.etat.v)));
      return false;
    }
    return true;
  }

  /** L'eau qui va à rebours rend l'air respiré, les jets brûlés, et referme les blessures. */
  private rajeunir(dt: number): void {
    this.o2 = Math.min(JOUEUR.o2_s, this.o2 + TORRENT.air * dt);
    this.jetpack = Math.min(JOUEUR.jetpack_s, this.jetpack + dt * 2);
    this.blessure = Math.max(0, this.blessure - TORRENT.soin * dt);
  }

  /**
   * Au Fanal, tout ce qui est à portée de main sert de prise (barre, anneau, paroi) : on part où l'on
   * regarde, et le jetpack se recharge. Plus loin, on dérive.
   */
  private haler(
    forme: Forme,
    ecole: Ecole,
    v: Vec3,
    dt: number,
    t: number,
    c: CommandesJoueur,
  ): Vec3 {
    // prettier-ignore
    const milieu = add(this.etat.p, scale(this.haut, JOUEUR.hauteur / 2));
    this.tient = forme.sdf(milieu, t) < PETITS.fanal.allonge_m;
    if (!this.tient) return v;
    this.jetpack = Math.min(JOUEUR.jetpack_s, this.jetpack + dt * 2);
    const voulue = add(
      add(scale(this.regard(), c.deplacement.y), scale(this.droite(), c.deplacement.x)),
      scale(this.haut, c.sauter ? 1 : c.jetpack.y),
    );
    return ecole.haler(v, voulue, dt);
  }

  /** Choc à `v` m/s : dégâts au-delà de 12, mort au-delà de 20. */
  private heurter(v: number, cause: string): void {
    const { atterrissageDegats: bas, atterrissageMort: haut } = JOUEUR;
    this.blessure = Math.min(1, this.blessure + Math.max(0, v - bas) / (haut - bas));
    if (this.blessure >= 1) this.mort = cause;
  }

  /**
   * Porté dans le vide (voyage par fil) : place et verticale imposées, dans le repère du monde. Le
   * corps tourne avec sa verticale et garde son regard, que `c` déplace toujours.
   */
  porter(corps: string, w: Vec3, haut: Vec3, t: number, c: CommandesJoueur): void {
    const { rails } = this.monde;
    const avant = rails.rotation(this.etat.corps, t);
    const versCorps = qConj(rails.rotation(corps, t));
    let cap = qRot(avant, this.cap);
    const ancien = qRot(avant, this.haut);
    const axe = cross(ancien, haut);
    const la = length(axe);
    if (la > 1e-6) cap = tourner(cap, scale(axe, 1 / la), Math.atan2(la, dot(ancien, haut)));
    this.etat.corps = corps;
    this.etat.p = qRot(versCorps, sub(w, rails.position(corps, t)));
    this.etat.v = v3();
    this.haut = normalize(qRot(versCorps, haut));
    this.cap = normalize(plan(tourner(qRot(versCorps, cap), this.haut, c.lacet), this.haut));
    this.site = Math.max(-1.5, Math.min(1.5, this.site + c.site));
    this.auSol = false;
    this.traversee = null;
    this.porteur = null;
    this.vSol = v3();
  }

  /** Téléporte le joueur sur la surface du corps, dans la direction `dir` (local). */
  poserSur(corps: string, point: Vec3): void {
    this.etat.corps = corps;
    this.etat.p = point;
    this.etat.v = v3();
    this.haut = this.monde.formes.get(corps)?.croute?.haut(point) ?? normalize(point);
    this.traversee = null;
    this.passee = false;
    const c = plan({ x: 0, y: 1, z: 0 }, this.haut);
    this.cap = length(c) > 0.1 ? normalize(c) : normalize(plan({ x: 1, y: 0, z: 0 }, this.haut));
    this.auSol = true;
    this.vSol = v3();
    this.porteur = null;
    this.site = 0;
  }

  reinitialiser(): void {
    this.o2 = JOUEUR.o2_s;
    this.jetpack = JOUEUR.jetpack_s;
    this.blessure = 0;
    this.mort = null;
    this.givre = 0;
    this.vSol = v3();
    this.porteur = null;
    this.pression = 0;
    this.brulure = 0;
    this.peau.reinitialiser();
    this.traversee = null;
    this.passee = false;
  }
}
