/**
 * La Dérive (EVO-13, `docs/mondes/carene.md`) : un bout de colline dans une explosion arrêtée. La place
 * donne l'instant (`derive.ts`) : chaque pièce de chaque maison est écartée, tournée et noircie selon
 * l'instant de l'endroit où elle était. Rien ici ne dépend du temps, sauf la tuile de la Faille.
 */
import { DERIVE } from '../../config/valeurs';
import { type Quat, qAxeAngle, qMul, qNorm, qRegard, qRot } from '../../physics/quat';
import { type Vec3, add, cross, dot, length, normalize, scale, sub, v3 } from '../../physics/vec3';
import { hacher } from '../vegetation';
import type { RGB } from '../forme/formes';
import { type Boite, Boites, type Couleur } from './boites';
import {
  AXE_FRONT_DERIVE,
  CENTRE_FAILLE_DERIVE,
  RAYON_DERIVE_M as R,
  RAYON_FAILLE_DERIVE_M,
  SEUIL_MUR_M,
  abscisseFront,
  etatDerive,
} from './derive';

const D = DERIVE;
const A = AXE_FRONT_DERIVE;
const E1 = normalize(cross(v3(0, 1, 0), A));
const E2 = cross(A, E1);
const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const lisse = (x: number): number => {
  const c = borne(x, 0, 1);
  return c * c * (3 - 2 * c);
};
const mix = (a: Couleur, b: Couleur, k: number): [number, number, number] =>
  [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * k) as [number, number, number];

/** Direction d'une abscisse (m) et d'un tour autour de l'axe du front (rad). */
export const dirFront = (a: number, tour: number): Vec3 => {
  const c = a / R;
  const s = Math.sqrt(Math.max(0, 1 - c * c));
  return add(scale(A, c), add(scale(E1, s * Math.cos(tour)), scale(E2, s * Math.sin(tour))));
};
const tourDe = (d: Vec3): number => Math.atan2(dot(d, E2), dot(d, E1));

/** Bord déchiqueté du mur : rayon (m) selon le tour. */
export const bordMur = (tour: number): number =>
  D.murRayon_m * (1 + 0.07 * Math.sin(3 * tour + 1) + 0.04 * Math.sin(7 * tour) + 0.02 * Math.sin(17 * tour)); // prettier-ignore
export const MUR = { devant: SEUIL_MUR_M, derriere: SEUIL_MUR_M + 6, axe: A, e1: E1, e2: E2 };

const TERRE: Couleur = [0.62, 0.46, 0.32];
const OCRE: Couleur = [0.72, 0.42, 0.2];
const BLEU: Couleur = [0.24, 0.36, 0.58];
const PAILLE: Couleur = [0.74, 0.62, 0.38];
const BOIS: Couleur = [0.36, 0.26, 0.18];
const TOILE: Couleur = [0.86, 0.78, 0.62];
const CHARBON: Couleur = [0.07, 0.06, 0.06];
const FLAMME: Couleur = [1, 0.75, 0.42];
const PIERRE: Couleur = [0.42, 0.39, 0.42];

/** Repère posé sur le sol : x à droite, y en haut, z devant. */
interface Pose {
  p: Vec3;
  q: Quat;
}

export class OuvragesDerive {
  /** Chemin du désastre au calme, tous les deux mètres environ : direction, abscisse décroissante. */
  readonly chemin: Vec3[] = [];
  readonly maisons: Pose[] = [];
  readonly boites: Boites;
  readonly lanternes: Vec3[] = [];
  /** Éclats que l'on grimpe, à de1 : dessus de chacun. */
  readonly marches: Vec3[] = [];
  readonly ancres = new Map<string, Vec3>();
  /** Lumière du mur : direction des rayons (repère du corps) et couleur. */
  readonly lumiere: { dir: Vec3; couleur: RGB } = { dir: scale(A, -1), couleur: [1, 0.95, 0.84] };
  readonly portee: number;
  private readonly liste: Boite[] = [];
  private readonly lieux: Vec3[];
  private readonly cratere: Vec3;
  private readonly tuile: Boite;

  constructor(lieux: ReadonlyMap<string, Vec3>) {
    const dir = (id: string): Vec3 => normalize(lieux.get(id)!);
    const [de1, de5] = [dir('de1'), dir('de5')];
    // Le chemin part du pied du mur.
    const mur = dirFront(SEUIL_MUR_M - 1.2, tourDe(de1));
    const etapes = [mur, de1, dir('de2'), de5, dir('de8'), dir('de7')];
    this.cratere = dir('de7');
    this.lieux = [...lieux].filter(([id]) => /^de\d+$/.test(id)).map(([, p]) => normalize(p));
    // Abscisse et tour vont ensemble d'une étape à l'autre : on ne revient jamais vers le mur.
    etapes.slice(1).forEach((b, i) => {
      const a = etapes[i]!;
      const [a0, a1, t0] = [abscisseFront(scale(a, R)), abscisseFront(scale(b, R)), tourDe(a)];
      const dt = ((tourDe(b) - t0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      const n = Math.ceil((Math.acos(dot(a, b)) * R) / 2);
      for (let k = i ? 1 : 0; k <= n; k++)
        this.chemin.push(dirFront(a0 + ((a1 - a0) * k) / n, t0 + (dt * k) / n));
    });
    this.ancres.set('de3', scale(mur, R + this.modeler(mur, 0)));

    this.batir();
    this.grimper(de1);
    this.metier(de5);
    this.herbes();
    this.faille();
    const sol = normalize(CENTRE_FAILLE_DERIVE);
    this.tuile = { ...this.piece(this.poser(sol, de1), v3(0.4, 0, 0), v3(0.42, 0.05, 0.3), OCRE), q: this.poser(sol, A).q }; // prettier-ignore
    this.boites = new Boites(this.liste);
    this.portee = Math.max(this.boites.portee, Math.hypot(MUR.derriere, D.murRayon_m * 1.13));
  }

  // ------------------------------------------------------------------ sol

  /** Distance (m) au chemin, le long du sol. */
  versChemin(d: Vec3): number {
    let c = -1;
    for (const q of this.chemin) c = Math.max(c, d.x * q.x + d.y * q.y + d.z * q.z);
    return Math.acos(Math.min(1, c)) * R;
  }

  /** Relief adouci ; à plat le long du chemin ; la vasque de la Graine, sans un pli. */
  modeler(d: Vec3, h: number): number {
    const rc = Math.acos(Math.min(1, dot(d, this.cratere))) * R;
    const rf = Math.acos(Math.min(1, dot(d, CENTRE_FAILLE_DERIVE) / R)) * R;
    const plat = Math.min(this.versChemin(d), rf + 6, rc);
    const libre = lisse((plat - D.plat_m) / D.raccord_m);
    const V = D.vasque_m;
    // Vasque : le bord monte à peine, le fond est une coupe.
    const vasque = rc < V ? -D.vasqueFond_m * (1 - (rc / V) ** 2) ** 2 : 0;
    return libre * h * D.relief + vasque;
  }

  couleur(p: Vec3, pente: number): RGB {
    const d = normalize(p);
    const e = etatDerive(scale(d, R), 0);
    const h = hacher(Math.floor(p.x / 0.9), Math.floor(p.y / 0.9), Math.floor(p.z / 0.9));
    let c = mix(e.couleurSol, PIERRE, lisse(pente * 4) * 0.6);
    // La terre battue du chemin, puis la glaçure de la vasque.
    c = mix(c, mix(TERRE, CHARBON, e.instant * 0.7), 0.55 * (1 - lisse((this.versChemin(d) - 1.4) / 1.6))); // prettier-ignore
    const rc = Math.acos(Math.min(1, dot(d, this.cratere))) * R;
    c = mix(c, [0.4, 0.46, 0.55], 1 - lisse((rc - D.vasque_m + 0.8) / 0.8));
    return c.map((x) => borne(x * (0.94 + 0.12 * h), 0, 1)) as RGB;
  }

  private pied(d: Vec3): Vec3 {
    return scale(d, R + this.modeler(d, 0));
  }

  private poser(d: Vec3, vers: Vec3): Pose {
    const v = sub(vers, scale(d, dot(vers, d)));
    return { p: this.pied(d), q: qRegard(normalize(v), d) };
  }

  // ------------------------------------------------------------------ pièces

  private piece(o: Pose, c: Vec3, demi: Vec3, teinte: Couleur, tourne?: Quat): Boite {
    return { p: add(o.p, qRot(o.q, c)), q: tourne ? qMul(o.q, tourne) : o.q, demi, teinte };
  }

  /**
   * Met une pièce à l'instant de sa place : écartée, tournée, noircie. `tenue` : 0 se décolle au premier
   * souffle, 1 ne bouge pas.
   */
  private figer(b: Boite, centre: Vec3, tenue: number, g: number): Boite {
    const e = etatDerive(b.p, 0);
    const haut = normalize(b.p);
    const h = (m: number): number => hacher(g, m, 211);
    const x = e.ecartEclats_m * (1 - tenue) * (0.35 + 0.65 * h(1));
    // Loin du mur, loin du cœur de la maison, et vers le ciel.
    const souffle = scale(A, -1);
    const tangent = normalize(sub(souffle, scale(haut, dot(souffle, haut))));
    const r = sub(b.p, centre);
    const dehors = scale(normalize(add(r, scale(haut, 0.01))), 0.6);
    const p = add(b.p, scale(add(add(scale(tangent, 0.7), dehors), scale(haut, 0.55 + 0.5 * h(2))), x)); // prettier-ignore
    const axe = normalize(v3(h(3) - 0.5, h(4) - 0.5, h(5) - 0.5));
    const q = x > 0 ? qNorm(qMul(qAxeAngle(axe, Math.min(2.4, x * 0.45 * h(6))), b.q)) : b.q;
    const brule = lisse((e.instant - 0.35) / 0.6);
    // Aux derniers instants, quelques bords rougeoient encore.
    const braise = e.instant > 0.62 && h(7) < 0.16 ? 0.5 * lisse((e.instant - 0.62) / 0.2) : 0;
    const teinte = braise ? mix(b.teinte, [0.9, 0.3, 0.1], 0.8) : mix(b.teinte, CHARBON, 0.72 * brule); // prettier-ignore
    return { ...b, p, q, teinte, lueur: b.lueur ?? braise };
  }

  /** Vrai si la pièce gêne : sur le chemin, ou là où l'on arrive. */
  private gene(b: Boite): boolean {
    const d = normalize(b.p);
    const bas = length(b.p) - R - length(b.demi) < 2.6;
    if (!bas) return false;
    const large = length(b.demi);
    if (this.versChemin(d) < 1.5 + large) return true;
    return this.lieux.some((l) => Math.acos(Math.min(1, dot(l, d))) * R < 1.8 + large);
  }

  private ajouter(b: Boite): void {
    if (!this.gene(b)) this.liste.push(b);
  }

  /** Maison type : huit pans tressés, une porte vers le chemin, un toit de chaume à trois rangs. */
  private maison(o: Pose, graine: number): void {
    this.maisons.push(o);
    const coeur = add(o.p, scale(normalize(o.p), 1.6));
    let g = graine * 1000;
    const poser = (c: Vec3, demi: Vec3, teinte: Couleur, tenue: number, q?: Quat, leger = false): void => {
      const b = this.figer(this.piece(o, c, demi, teinte, q), coeur, tenue, ++g);
      this.ajouter(leger ? { ...b, legere: true } : b);
    }; // prettier-ignore
    const r = D.maison_m;
    const pan = r * Math.tan(Math.PI / 8);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const q = qAxeAngle(v3(0, 1, 0), a);
      const pt = (x: number, y: number, z: number): Vec3 => qRot(q, v3(x, y, z));
      // Poteau d'angle.
      poser(pt(pan, 1.5, r), v3(0.13, 1.55, 0.13), BOIS, 0.75, q);
      for (let l = 0; l < 6; l++) {
        const y = 0.25 + l * 0.5;
        const teinte = l === 2 ? OCRE : l === 4 ? BLEU : l % 2 ? TERRE : PAILLE;
        for (const c of [-1, 1]) {
          // Porte devant, fenêtres sur les côtés.
          if (k === 0 && l < 5) {
            poser(pt(c * (pan - 0.45), y, r), v3(0.42, 0.24, 0.09), teinte, 0.55 - l * 0.08, q);
            continue;
          }
          if ((k === 2 || k === 6) && (l === 2 || l === 3)) {
            poser(pt(c * (pan - 0.35), y, r), v3(0.32, 0.24, 0.09), teinte, 0.45, q);
            continue;
          }
          poser(pt((c * pan) / 2, y, r), v3(pan / 2 - 0.02, 0.24, 0.09), teinte, 0.6 - l * 0.09, q);
        }
      }
      // Toit : trois rangs de bottes, du bord au faîte.
      const pente = qMul(q, qAxeAngle(v3(1, 0, 0), 0.72));
      for (let l = 0; l < 3; l++) {
        const [ry, rz] = [3.05 + l * 1.12, r + 0.35 - l * 1.42];
        const large = Math.max(0.35, ((rz + 0.5) * pan) / r);
        for (const c of [-1, 1])
          poser(pt((c * large) / 2, ry, rz - 0.35), v3(large / 2, 0.13, 0.95), l % 2 ? PAILLE : mix(PAILLE, BOIS, 0.25), 0.05, pente); // prettier-ignore
      }
    }
    poser(v3(0, 6.3, 0), v3(0.5, 0.35, 0.5), BOIS, 0);
    // Dedans : table, banc, lit, jarres, écheveaux pendus.
    poser(v3(0, 0.62, -0.6), v3(0.8, 0.05, 0.5), BOIS, 0.35);
    for (const x of [-0.65, 0.65]) poser(v3(x, 0.3, -0.6), v3(0.06, 0.3, 0.4), BOIS, 0.5);
    poser(v3(0, 0.3, 0.6), v3(0.8, 0.05, 0.2), BOIS, 0.4);
    poser(v3(-3, 0.3, -1.6), v3(0.6, 0.28, 1), TOILE, 0.6);
    poser(v3(0.3, 0.75, -0.6), v3(0.13, 0.09, 0.13), BLEU, 0.1);
    for (const [x, z] of [[2.8, -2.2], [3.3, -1.4], [2.3, -2.9]] as const)
      poser(v3(x, 0.35, z), v3(0.26, 0.35, 0.26), OCRE, 0.4); // prettier-ignore
    for (let k = 0; k < 5; k++)
      poser(v3(-1.6 + k * 0.8, 2.6, -3.9), v3(0.12, 0.45, 0.12), [BLEU, OCRE, TOILE][k % 3]!, 0.2, undefined, true); // prettier-ignore
    // Lanterne au-dessus de la porte : elle ne brûle encore que dans la dernière heure calme.
    if (abscisseFront(o.p) < D.lanternes_m) this.lanterne(this.piece(o, v3(0, 2.75, r + 0.5), v3(), PAILLE).p, o.q); // prettier-ignore
  }

  private lanterne(p: Vec3, q: Quat): void {
    this.lanternes.push(p);
    this.liste.push(
      { p, q, demi: v3(0.14, 0.2, 0.14), teinte: FLAMME, lueur: 1, legere: true },
      { p: add(p, scale(normalize(p), 0.26)), q, demi: v3(0.2, 0.05, 0.2), teinte: BOIS, legere: true }, // prettier-ignore
    );
  }

  /** Quatorze maisons le long du chemin, des deux côtés, à tous les stades. */
  private batir(): void {
    const n = this.chemin.length;
    for (let i = 0; i < D.maisons; i++) {
      const k = Math.round(((i + 0.45) / D.maisons) * (n - 14)) + 1;
      const d = this.chemin[k]!;
      const suite = normalize(sub(this.chemin[k + 1]!, this.chemin[k - 1]!));
      const cote = scale(cross(d, suite), i % 2 ? 1 : -1);
      const centre = normalize(add(scale(d, R), scale(cote, D.ecart_m + 2 * hacher(i, 3, 9))));
      this.maison(this.poser(centre, scale(cote, -1)), i + 1);
    }
  }

  /** Le Fragment : dalles arrachées, arrêtées en l'air, en escalier vers le haut du mur. */
  private grimper(d: Vec3): void {
    const o = this.poser(d, A);
    for (let i = 0; i < D.marches; i++) {
      const a = 0.9 + i * 0.62;
      const r = 5.2 + 0.25 * i;
      const c = v3(r * Math.sin(a), 0.75 + i * D.marche_m, r * Math.cos(a));
      const demi = v3(1.7 + 0.5 * hacher(i, 1, 5), 0.35, 1.7 + 0.5 * hacher(i, 2, 5));
      const q = qAxeAngle(normalize(v3(hacher(i, 3) - 0.5, 0, hacher(i, 4) - 0.5)), 0.08);
      const b = this.piece(o, c, demi, mix(PIERRE, CHARBON, 0.35), qMul(qAxeAngle(v3(0, 1, 0), a), q)); // prettier-ignore
      this.liste.push(b);
      this.marches.push(add(b.p, scale(normalize(b.p), 0.36)));
      // Le dessous de la dalle : de la terre et des racines encore accrochées.
      for (let k = 0; k < 3; k++) {
        const x = (hacher(i, k, 6) - 0.5) * 2;
        this.liste.push(this.piece({ p: b.p, q: b.q }, v3(x, -0.65 - 0.25 * k, (hacher(i, k, 7) - 0.5) * 1.6), v3(0.8 - 0.2 * k, 0.32, 0.7 - 0.18 * k), mix(BOIS, CHARBON, 0.55))); // prettier-ignore
      }
    }
    // Menus éclats, tout autour.
    for (let i = 0; i < 90; i++) {
      const h = (m: number): number => hacher(i, m, 87);
      const [a, r] = [h(1) * 6.28, 9 + 20 * h(2)];
      const t = 0.12 + 0.55 * h(4) ** 3;
      const q = qAxeAngle(normalize(v3(h(6) - 0.5, h(7) - 0.5, h(8) - 0.5)), 3 * h(9));
      const b = this.piece(o, v3(r * Math.sin(a), 1.5 + 14 * h(3), r * Math.cos(a)), v3(t, t * 0.6, t * 1.3), h(5) < 0.12 ? [0.95, 0.35, 0.12] : mix(PIERRE, CHARBON, 0.5), q); // prettier-ignore
      if (abscisseFront(b.p) < SEUIL_MUR_M - 1)
        this.ajouter({ ...b, lueur: h(5) < 0.12 ? 0.6 : 0 });
    }
  }

  /** Le Premier métier : deux montants de douze mètres ; sa toile, soulevée, ne retombe pas. */
  private metier(d: Vec3): void {
    const o = this.poser(d, scale(A, -1));
    const [H, W] = [D.metier_m, 3.6];
    const z = -5;
    const p = (c: Vec3, demi: Vec3, t: Couleur, leger = false, q?: Quat): void => {
      const b = this.piece(o, c, demi, t, q);
      if (leger) this.liste.push({ ...b, legere: true });
      else this.ajouter(b);
    };
    for (const x of [-W, W]) {
      p(v3(x, H / 2, z), v3(0.28, H / 2, 0.28), mix(BOIS, CHARBON, 0.3));
      p(v3(x, 1.6, z - 1.3), v3(0.18, 2.1, 0.18), BOIS, false, qAxeAngle(v3(1, 0, 0), 0.65));
    }
    for (const y of [0.9, H - 0.4]) p(v3(0, y, z), v3(W + 0.6, 0.24, 0.24), BOIS);
    p(v3(0, H * 0.55, z + 0.35), v3(W + 0.3, 0.12, 0.16), OCRE);
    for (let i = 0; i <= 44; i++)
      p(v3(-W + 0.4 + (i * (2 * W - 0.8)) / 44, H / 2 + 0.2, z), v3(0.018, H / 2 - 0.8, 0.018), TOILE, true); // prettier-ignore
    // Toile : tissée en bas, elle s'arrache d'un côté et reste levée, comme une vague.
    const [nx, ny] = [18, 16];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const [u, v] = [(i + 0.5) / nx, (j + 0.5) / ny];
        const leve = 3.4 * u * u * lisse(v * 1.2) * (0.8 + 0.2 * Math.sin(5 * v + 3 * u));
        const c = v3((u - 0.5) * 2 * (W - 0.4), 1.2 + v * 5.2 + 0.5 * leve, z + 0.12 + leve);
        const motif = (i + j) % 6 < 2 ? OCRE : Math.abs(i - 9) + Math.abs(j - 8) < 5 ? BLEU : TOILE;
        const q = qAxeAngle(v3(0, 1, 0), -0.9 * u * lisse(v * 1.2));
        p(c, v3(0.2, 0.18, 0.03), motif, true, qMul(q, qAxeAngle(v3(1, 0, 0), 0.5 * u)));
      }
  }

  /** Herbe tressée : haute et droite au calme, rien près du mur ; la rosée tient encore. */
  private herbes(): void {
    let n = 0;
    for (let i = 0; n < D.herbes && i < D.herbes * 6; i++) {
      const h = (m: number): number => hacher(i, m, 53);
      const k = Math.floor(this.chemin.length * (1 - 0.62 * h(1) ** 1.6)) - 1;
      const c = this.chemin[Math.max(0, k)]!;
      const u = normalize(cross(c, A));
      const v = cross(c, u);
      const [a, r] = [6.28 * h(2), 2.4 + 15 * Math.sqrt(h(3))];
      const d = normalize(add(scale(c, R), add(scale(u, r * Math.cos(a)), scale(v, r * Math.sin(a))))); // prettier-ignore
      const { hauteurFibres_m: haut, instant } = etatDerive(scale(d, R), 0);
      const rc = Math.acos(Math.min(1, dot(d, this.cratere))) * R;
      if (haut < 0.03 || this.versChemin(d) < 1.6 || rc < D.vasque_m + 0.4) continue;
      if (this.maisons.some((m) => length(sub(m.p, scale(d, R))) < D.maison_m + 0.3)) continue;
      n++;
      const o = this.poser(d, u);
      const vert = mix(mix([0.3, 0.5, 0.24], [0.55, 0.62, 0.3], h(4)), [0.3, 0.2, 0.12], lisse(instant * 1.6)); // prettier-ignore
      for (let b = 0; b < 4; b++) {
        const l = haut * (0.9 + 0.9 * h(10 + b));
        const pli = qMul(qAxeAngle(v3(0, 1, 0), 1.6 * b + 6 * h(5)), qAxeAngle(v3(1, 0, 0), 0.18 + 0.25 * h(20 + b))); // prettier-ignore
        const bout = qRot(pli, v3(0, l / 2, 0));
        this.liste.push({
          ...this.piece(o, bout, v3(0.016, l / 2, 0.008), vert, pli),
          legere: true,
        });
        if (instant < 0.25 && b === 0 && h(15) < 0.3)
          this.liste.push({ ...this.piece(o, scale(bout, 2), v3(0.02, 0.02, 0.02), [0.7, 0.85, 1]), legere: true, lueur: 0.35 }); // prettier-ignore
      }
    }
    // Quatre lanternes veillent la vasque, et une chaque tournant du dernier bout de chemin.
    const u = normalize(cross(this.cratere, A));
    const v = cross(this.cratere, u);
    for (let k = 0; k < 4; k++) {
      const a = 0.6 + (k * Math.PI) / 2;
      const r = D.vasque_m + 1.6;
      const d = normalize(add(scale(this.cratere, R), add(scale(u, r * Math.cos(a)), scale(v, r * Math.sin(a))))); // prettier-ignore
      this.lampadaire(this.poser(d, this.cratere));
    }
    for (let k = this.chemin.length - 14; k > this.chemin.length * 0.55; k -= 13) {
      const c = this.chemin[k]!;
      const cote = cross(c, normalize(sub(this.chemin[k + 1]!, c)));
      this.lampadaire(this.poser(normalize(add(scale(c, R), scale(cote, 2.4))), c.y < 0.9 ? v3(0, 1, 0) : A)); // prettier-ignore
    }
  }

  private lampadaire(o: Pose): void {
    this.liste.push(this.piece(o, v3(0, 1.05, 0), v3(0.06, 1.05, 0.06), BOIS));
    this.lanterne(this.piece(o, v3(0, 2.3, 0), v3(), BOIS).p, o.q);
  }

  /** La Faille : un pan de maison, une fissure claire ; une seule tuile y achève sa chute. */
  private faille(): void {
    const o = this.poser(normalize(CENTRE_FAILLE_DERIVE), A);
    for (let i = 0; i < 7; i++)
      for (let l = 0; l < 10; l++) {
        if (l > 9 - Math.abs(i - 3) || (l < 5 && i === 3)) continue;
        this.ajouter(this.piece(o, v3((i - 3) * 0.72, 0.25 + l * 0.5, -2.6), v3(0.34, 0.235, 0.12), l === 4 ? OCRE : l % 2 ? TERRE : PAILLE)); // prettier-ignore
      }
    const pente = qAxeAngle(v3(1, 0, 0), 0.6);
    for (let i = 0; i < 5; i++)
      if (i !== 3) this.liste.push(this.piece(o, v3((i - 2) * 0.86, 5.6, -1.9), v3(0.42, 0.05, 0.6), OCRE, pente)); // prettier-ignore
    let [x, y] = [2.6, 0];
    for (let i = 0; i < 11; i++) {
      const dx = (hacher(i, 1, 33) - 0.5) * 0.9;
      const a = Math.atan2(dx, 0.7);
      this.liste.push({ ...this.piece(o, v3(x + dx / 2, y + 0.35, -1), v3(0.05 + 0.02 * (i % 3), 0.42, 0.03), [1, 0.96, 0.85], qAxeAngle(v3(0, 0, 1), -a)), legere: true, lueur: 1 }); // prettier-ignore
      x += dx;
      y += 0.7;
    }
  }

  /** La tuile de la Faille : cinq mètres de chute en vingt-deux minutes. */
  tuileA(t: number): Boite {
    const k = etatDerive(CENTRE_FAILLE_DERIVE, t).chuteTuile;
    const haut = normalize(this.tuile.p);
    // Elle bascule en tombant, et finit à plat.
    const q = qMul(this.tuile.q, qAxeAngle(v3(1, 0, 0.3), 2 * Math.PI * k * 0.5 + (1 - k) * 0.6));
    return { ...this.tuile, p: add(this.tuile.p, scale(haut, 0.12 + 5.3 * (1 - k * k))), q };
  }

  // ------------------------------------------------------------------ contact

  mur(p: Vec3): number {
    const a = abscisseFront(p);
    const [x, y] = [dot(p, E1), dot(p, E2)];
    const bord = (Math.hypot(x, y) - bordMur(Math.atan2(y, x))) * 0.75;
    return Math.max(MUR.devant - a, a - MUR.derriere, bord);
  }

  sdf(p: Vec3, t: number): number {
    const s = Math.min(this.mur(p), this.boites.sdf(p));
    // Hors de la Faille, rien ne dépend de l'heure : la tuile y reste à plus de deux mètres du bord.
    const bord = length(sub(p, CENTRE_FAILLE_DERIVE)) - RAYON_FAILLE_DERIVE_M;
    if (bord > 0) return Math.min(s, bord + 2);
    const b = this.tuileA(t);
    const r = length(sub(p, b.p)) - 0.55;
    return Math.min(s, r > 1 ? r : new Boites([b]).sdf(p));
  }

  occupe(p: Vec3): boolean {
    const d = normalize(p);
    if (this.versChemin(d) < 4 || abscisseFront(p) > SEUIL_MUR_M - 6) return true;
    if (Math.acos(Math.min(1, dot(d, this.cratere))) * R < D.vasque_m + 8) return true;
    return this.boites.sdf(add(p, d)) < 1.5;
  }
}
