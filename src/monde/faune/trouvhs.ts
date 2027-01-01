/**
 * Les trouvhs de Lisière (EVO-19) : des troupeaux qui broutent la mpoutochj, un lichen argenté que l'aube
 * tire du givre et que le jour grille. L'aube avance, eux aussi : les suivre, c'est rester dans la bande
 * vivable. Fonctions pures de l'horloge : le même troupeau, au même endroit, à chaque boucle.
 */
import { FAUNE } from '../../config/valeurs';
import { type Vec3, add, cross, length, normalize, scale, sub } from '../../physics/vec3';
import type { Forme } from '../forme/formes';
import { hacher } from '../vegetation';
import { type Pose, lisse, tourner } from './pose';

const T = FAUNE.trouvhs;
const M = FAUNE.mpoutochj;
const RAD = Math.PI / 180;
/** Altitudes relevées le long d'un déplacement. */
const RELEVES = 6;

export interface Trouvh extends Pose {
  taille: number;
  /** 0 tête haute, 1 museau au sol. */
  broute: number;
  /** Balancement des pattes (rad). */
  pas: number;
  /** 0 debout, 1 couché. */
  couche: number;
}

interface Etape {
  k: number;
  de: Vec3;
  vers: Vec3;
  h: number[];
  longueur: number;
}

export interface Touffe {
  p: Vec3;
  taille: number;
  angle: number;
}

export class Troupeau {
  private readonly lat: number;
  private readonly etapes: (Etape | undefined)[] = [];
  private readonly touffes = new Map<string, Vec3>();

  /** `rang` : lequel des troupeaux. */
  constructor(
    private readonly forme: Forme,
    readonly rang = 1,
  ) {
    this.lat = T.lats[rang]! * RAD;
    if (!forme.givre || !forme.hauteur) throw new Error('les trouvhs suivent l’aube de Lisière');
  }

  /** Chaque troupeau a son propre tirage. */
  cle(i: number): number {
    return i + 100 * (this.rang - 1);
  }

  get rayon(): number {
    return this.forme.rayon;
  }

  /** Longitude (rad) que le premier rayon a touchée il y a `depuis` secondes. */
  private longitude(lat: number, depuis: number, t: number): number {
    const { lon, sinus, omega } = this.forme.givre!.ciel(t);
    return lon - Math.acos(-sinus / Math.cos(lat)) + omega * depuis;
  }

  /** Secondes entre le premier rayon et le plein jour, à cette latitude. */
  private bande(lat: number, t: number): number {
    const { sinus, omega } = this.forme.givre!.ciel(t);
    const s = sinus / Math.cos(lat);
    return (Math.acos(-s) - Math.acos(s)) / omega;
  }

  private direction(lat: number, lon: number): Vec3 {
    const c = Math.cos(lat);
    return { x: c * Math.cos(lon), y: Math.sin(lat), z: c * Math.sin(lon) };
  }

  /** Milieu du troupeau, au sol. */
  centre(t: number): Vec3 {
    const milieu = (T.depuis_s[0] + T.depuis_s[1]) / 2;
    const d = this.direction(this.lat, this.longitude(this.lat, milieu, Math.min(t, FAUNE.soir_s))); // prettier-ignore
    return scale(d, this.rayon + this.forme.hauteur!(d, t));
  }

  /** Place de la bête `i` à la fin de sa `k`-ième marche. */
  private place(i: number, k: number, tk: number): Vec3 {
    const couloir =
      (i - (T.nombre - 1) / 2) * T.couloir_m + 0.5 * (hacher(this.cle(i), k, 3) - 0.5);
    const lat = this.lat + couloir / this.rayon;
    const [a, b] = T.depuis_s;
    // Chacune a son rang, et n'en change qu'un peu d'une étape à l'autre.
    const u = 0.92 * hacher(this.cle(i), 7) + 0.08 * hacher(this.cle(i), k, 5);
    return this.direction(lat, this.longitude(lat, a + (b - a) * u, tk));
  }

  private etape(i: number, k: number, phase: number): Etape {
    const e = this.etapes[i];
    if (e?.k === k) return e;
    const quand = (j: number): number => Math.min(FAUNE.soir_s, Math.max(0, j * T.cycle_s - phase));
    const [de, vers] = [this.place(i, k - 1, quand(k - 1)), this.place(i, k, quand(k))];
    const h = Array.from({ length: RELEVES }, (_, j) => {
      const d = normalize(add(de, scale(sub(vers, de), j / (RELEVES - 1))));
      return this.forme.hauteur!(d, quand(k));
    });
    return (this.etapes[i] = { k, de, vers, h, longueur: length(sub(vers, de)) * this.rayon });
  }

  bete(i: number, t: number): Trouvh {
    const phase = hacher(this.cle(i), 1) * T.cycle_s;
    const k = Math.floor((t + phase) / T.cycle_s);
    const dans = t + phase - k * T.cycle_s;
    const e = this.etape(i, k, phase);
    const u = lisse(dans / T.marche_s);
    const haut = normalize(add(e.de, scale(sub(e.vers, e.de), u)));
    const x = u * (RELEVES - 1);
    const j = Math.min(RELEVES - 2, Math.floor(x));
    const h = e.h[j]! + (e.h[j + 1]! - e.h[j]!) * (x - j);
    // L'aube va vers les longitudes qui diminuent.
    const cap = cross({ x: 0, y: 1, z: 0 }, haut);
    const [m, pause] = [T.marche_s, T.cycle_s - T.marche_s];
    const arret = e.longueur < 0.5 ? 1 : lisse((dans - m + 0.6) / 1.2);
    // À l'arrêt, le museau part d'un côté puis revient : au pas suivant, tous regardent l'aube.
    const ecart =
      1.1 *
      (hacher(this.cle(i), k, 9) - 0.5) *
      Math.sin((Math.PI * Math.max(0, dans - m)) / pause) ** 2;
    const couche = lisse(
      (t - FAUNE.soir_s - T.cycle_s - T.marche_s - 14 * hacher(this.cle(i), 13)) / 4,
    );
    const tranquille = arret * (0.88 + 0.12 * Math.sin(t * 2.6 + i * 1.7));
    const allure = e.longueur < 0.5 ? 0 : Math.sin(Math.PI * Math.min(1, dans / m));
    return {
      p: scale(haut, this.rayon + h),
      haut,
      avant: tourner(cap, haut, ecart),
      taille: i % 5 === 3 ? 0.5 : 0.88 + 0.24 * hacher(this.cle(i), 11),
      // Au pas suivant la tête se relève, sans à-coup.
      broute: e.longueur < 0.5 ? tranquille * (1 - couche) : tranquille * (1 - lisse((dans - T.cycle_s + 1.2) / 1.2)) * (1 - 0.75 * couche), // prettier-ignore
      pas: 0.42 * allure * Math.sin((2 * Math.PI * u * e.longueur) / 1.5),
      couche,
    };
  }

  /** Taille d'une touffe (0 à 1), `depuis` secondes après le premier rayon. */
  pousse(depuis: number, bande: number): number {
    return (
      lisse((depuis - M.pousse_s) / M.croit_s) *
      (1 - lisse((depuis - Math.min(bande, M.fin_s) + M.croit_s) / M.croit_s))
    );
  }

  /** Le pré : les touffes autour du troupeau, sur une trame fixe au sol. */
  pre(t: number, part = 1): Touffe[] {
    const lat0 = this.lat;
    const pas = M.maille_m / this.rayon;
    const n = Math.ceil(M.demi_m / M.maille_m);
    const { omega } = this.forme.givre!.ciel(t);
    const out: Touffe[] = [];
    for (let l = -n; l <= n; l++) {
      // L'aube n'arrive pas au même instant d'une rangée à l'autre : loin de l'équateur, elle penche.
      const lat = lat0 + (l + 0.9 * (hacher(0, l, 6) - 0.5)) * pas;
      const lonAube = this.longitude(lat, 0, t);
      const bande = this.bande(lat, t);
      const de = Math.floor((lonAube + omega * M.pousse_s) / pas);
      const a = Math.ceil((lonAube + omega * Math.min(bande, M.fin_s)) / pas);
      for (let c = de; c <= a; c++) {
        if (hacher(c, l, 1) > M.part * part || out.length >= M.max) continue;
        const lon = (c + 0.9 * (hacher(c, l, 2) - 0.5)) * pas;
        const taille = this.pousse((lon - lonAube) / omega, bande) * (0.7 + 0.6 * hacher(c, l, 4));
        if (taille < 0.03) continue;
        const cle = `${c}/${l}`;
        let p = this.touffes.get(cle);
        if (!p) {
          const d = this.direction(lat, lon);
          // Sur le sol sec : elle sort du givre qui baisse.
          p = scale(d, this.rayon + this.forme.sec!.hauteur!(d, t));
          this.touffes.set(cle, p);
        }
        out.push({ p, taille, angle: 6.28 * hacher(c, l, 5) });
      }
    }
    return out;
  }
}
