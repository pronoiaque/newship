import { CORPS, JOUEUR } from '../config/valeurs';
import { type Quat, qAxeAngle, qIdentite, qMul } from '../physics/quat';
import { type Vec3, add, length, lerp, scale, v3 } from '../physics/vec3';

/**
 * Le corps du joueur à pied, vu par ses yeux : foulée, flexion des jambes, poussée du jetpack, main
 * droite qui va à l'objet. Il ne fait que suivre la physique (`joueur.ts`), sans jamais l'influencer.
 * Repère de l'œil : x à droite, y en haut, z devant. Sans Babylon.
 */
export type Geste = 'prendre' | 'toucher' | 'saluer';

export interface EntreeCorps {
  /** Vitesse : de côté, vers le haut, devant (m/s). */
  v: Vec3;
  auSol: boolean;
  gravite: number;
  /** Poussée du jetpack, de −1 à 1 par axe. */
  jet: Vec3;
  /** Touche d'action gardée enfoncée. */
  tenu: boolean;
  /** Faux : la vue reste stable, seuls les bras bougent. */
  balancement: boolean;
  /** Point du corps céleste → repère de l'œil. */
  versOeil: (p: Vec3) => Vec3;
}

/** Ce qu'il faut dessiner. */
export interface Allure {
  oeil: Vec3;
  vue: Quat;
  /** Élan du bras gauche (celui du bracelet), par rapport à son repos. */
  elanGauche: Vec3;
  mainDroite: Vec3;
  /** Doigts : 0 ouverts, 1 fermés. */
  poing: number;
  /** Main levée, paume devant (salut). */
  leve: number;
}

const DEG = Math.PI / 180;
const REPOS = v3(0.29, -0.5, 0.26);
const DEVANT = v3(0.13, -0.12, 0.47);
const SALUT = v3(0.25, -0.02, 0.44);
const borne = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
const doux = (k: number): number => k * k * (3 - 2 * k);

export class CorpsJoueur {
  /** Cycle de la foulée (rad) : un tour, deux pas. */
  private phase = 0;
  private marche = 0;
  /** Flexion des jambes (m, négative = accroupi) et sa vitesse. */
  private flexion = 0;
  private vFlexion = 0;
  private enLair_s = 0;
  private chute = 0;
  private jet = v3();
  private t = 0;
  private geste: { genre: Geste; p: Vec3 | null; age: number } | null = null;
  /** Dernier geste fait : la main y revient en se retirant. */
  private genre: Geste = 'prendre';
  private tendu = 0;
  private cible = DEVANT;
  allure: Allure = this.dessiner(true);

  reinitialiser(): void {
    this.phase = this.marche = this.flexion = this.vFlexion = this.enLair_s = this.chute = 0;
    this.jet = v3();
    this.geste = null;
    this.tendu = 0;
    this.allure = this.dessiner(true);
  }

  /** La main droite part vers `p` (repère du corps céleste), ou devant soi. */
  tendre(genre: Geste, p: Vec3 | null): void {
    this.geste = { genre, p, age: 0 };
  }

  pas(dt: number, e: EntreeCorps): Allure {
    if (dt <= 0) return this.allure;
    this.t += dt;
    // --- Appuis : détente au départ d'un saut, flexion à la réception ---
    if (e.auSol) {
      if (this.enLair_s > 0.12)
        this.vFlexion -= Math.min(4.5, Math.max(0, this.chute) * CORPS.reception);
      this.enLair_s = this.chute = 0;
    } else {
      if (this.enLair_s === 0 && e.v.y > JOUEUR.saut * 0.5) this.vFlexion -= CORPS.detente_ms;
      this.enLair_s += dt;
      this.chute = -e.v.y;
    }
    const n = Math.max(1, Math.ceil(dt / 0.01));
    const w = CORPS.jambes_rads;
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      this.vFlexion -= (w * w * this.flexion + 2 * CORPS.jambesAmorti * w * this.vFlexion) * h;
      this.flexion += this.vFlexion * h;
      if (this.flexion < -CORPS.flexionMax_m) {
        this.flexion = -CORPS.flexionMax_m;
        this.vFlexion = Math.max(0, this.vFlexion);
      }
    }
    // --- Foulée : la cadence vient de la distance parcourue ---
    const v = e.auSol ? Math.hypot(e.v.x, e.v.z) : 0;
    const voulu = v > 0.25 ? Math.min(1, v / JOUEUR.course) : 0;
    this.marche += (voulu - this.marche) * (1 - Math.exp(-dt * 9));
    this.phase = (this.phase + (Math.PI * v * dt) / longueurPas(v, e.gravite)) % (2 * Math.PI);
    // --- Jetpack ---
    const k = 1 - Math.exp(-dt * 7);
    this.jet = lerp(this.jet, e.jet, k);
    // --- Main droite ---
    const g = this.geste;
    if (g) {
      g.age += dt;
      if (g.p && this.tendu < 1) this.cible = viser(e.versOeil(g.p));
      else if (g.p && e.tenu) this.cible = lerp(this.cible, viser(e.versOeil(g.p)), k);
      else if (!g.p) this.cible = g.genre === 'saluer' ? SALUT : DEVANT;
      const duree = CORPS.geste_s + CORPS.tenue_s * (g.genre === 'saluer' ? 2.5 : 1);
      if (g.age > duree && !(e.tenu && g.genre === 'prendre')) this.geste = null;
    }
    const pas = dt / CORPS.geste_s;
    this.tendu = borne(this.tendu + (this.geste ? pas : -pas), 0, 1);
    if (this.geste) this.genre = this.geste.genre;
    return (this.allure = this.dessiner(e.balancement));
  }

  private dessiner(balancement: boolean): Allure {
    const { marche: a, flexion: f, jet } = this;
    const s = Math.sin(this.phase);
    const c2 = Math.cos(2 * this.phase);
    const force = Math.min(1, length(jet));
    // Trois battements sans rapport simple : un tremblement qui ne se répète pas.
    const tr = (d: number): number =>
      force * (Math.sin(this.t * 71 + d) + Math.sin(this.t * 113 + 2 * d)) * 0.5;
    const oeil = balancement
      ? v3(
          a * CORPS.cote_m * s + CORPS.jet_m * tr(1),
          -a * CORPS.hauteur_m * c2 + f + CORPS.jet_m * tr(2),
          0,
        )
      : v3();
    const vue = balancement
      ? qMul(
          qAxeAngle(v3(1, 0, 0), jet.z * CORPS.jet_deg * DEG - f * 0.12),
          qAxeAngle(v3(0, 0, 1), -(a * s * CORPS.roulis_deg + jet.x * CORPS.jet_deg) * DEG),
        )
      : qIdentite();
    // Les bras balancent à l'opposé l'un de l'autre, montent en courant, s'écartent sous le jet.
    const libre = v3(
      0.05 * force + 0.006 * tr(3),
      0.17 * a + 0.05 * a * s + 0.19 * force + 0.5 * f + 0.006 * tr(4),
      0.2 * a + 0.1 * a * s + 0.16 * force,
    );
    const elanGauche = v3(
      -0.03 * force + 0.004 * tr(5) + 0.012 * a * s,
      -0.035 * a * s + 0.03 * force + 0.45 * f + 0.004 * tr(6),
      -0.05 * a * s,
    );
    const t = doux(this.tendu);
    const salut = this.genre === 'saluer' ? t : 0;
    const but = add(this.cible, v3(salut * 0.045 * Math.sin(this.t * 11), 0, 0));
    return {
      oeil,
      vue,
      elanGauche,
      mainDroite: lerp(add(REPOS, libre), but, t),
      poing: this.genre === 'prendre' ? 0.35 + 0.65 * borne(this.tendu * 3 - 2, 0, 1) * t : 0.35 * (1 - t), // prettier-ignore
      leve: salut,
    };
  }
}

/** Longueur d'un pas (m) à la vitesse v sous la gravité g. */
export function longueurPas(v: number, g: number): number {
  const leger = borne(Math.sqrt(CORPS.pasGravite_ms2 / Math.max(g, 0.1)), 0.8, 1.9);
  return (CORPS.pas_m + CORPS.pasVitesse_s * v) * leger;
}

/** Place de la main pour qu'elle couvre le point visé, à portée de bras et dans le champ. */
export function viser(p: Vec3): Vec3 {
  const d = Math.max(length(p), 0.05);
  const z = Math.max(p.z / d, 0.55);
  const u = v3(borne(p.x / d / z, -0.55, 0.75), borne(p.y / d / z, -0.55, 0.5), 1);
  // Un peu en retrait et en bas à droite : on voit ce que l'on saisit.
  const portee = borne(d - 0.1, 0.36, CORPS.allonge_m) / length(u);
  return add(scale(u, portee), v3(0.025, -0.035, 0));
}
