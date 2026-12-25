/**
 * Le torrent de Reflux (EVO-10) : l'eau sort du gravier au fond de la gorge, coule jusqu'à la paroi
 * et la remonte sur vingt mètres, pour remplir son propre bassin. Elle défait ce qui a été fait : qui
 * la suit est porté en haut, et retrouve dans le bassin l'air qu'il a respiré. Les mêmes profils
 * servent au relief, au contact et au dessin.
 */
import { TORRENT } from '../../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../physics/vec3';
import type { Site } from './solReflux';

const T = TORRENT;
/** Pied de la paroi et arête de la lèvre (m, dans le plan du Pont). */
const PIED = T.levre_x_m - T.haut_m / T.pente;
/** Fond de la gorge, sous la rive (m). */
const FOND = -T.fond_m;
const LEVRE = FOND + T.haut_m;

/** Ce que l'eau fait suivre au corps : du pied de la nappe au bassin (x, hauteur des pieds). */
const VOIE: readonly (readonly [number, number])[] = [
  [PIED - 3, FOND - 0.3],
  [PIED - 0.6, FOND + 0.1],
  [T.levre_x_m - 0.6, LEVRE + 1.5],
  [T.levre_x_m + 2.6, LEVRE + 1.4],
];
const LONGS = VOIE.map(
  (_, i) =>
  VOIE.slice(0, i).reduce((s, a, k) => s + Math.hypot(VOIE[k + 1]![0] - a[0], VOIE[k + 1]![1] - a[1]), 0), // prettier-ignore
);
const BOUT = LONGS[LONGS.length - 1]!;

/** Point de la voie à l'abscisse `s`. */
function surVoie(s: number): [number, number] {
  let i = 0;
  while (i < VOIE.length - 2 && LONGS[i + 1]! < s) i++;
  const [a, b] = [VOIE[i]!, VOIE[i + 1]!];
  const k = Math.min(1, Math.max(0, (s - LONGS[i]!) / (LONGS[i + 1]! - LONGS[i]!)));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

export class Torrent {
  /** Longueur du lit, de la source au pied de la paroi (m). */
  readonly longueur: number;
  private readonly cumul: number[] = [0];

  /** `site` : le plan du Pont, dont la hauteur nulle est la rive basse. */
  constructor(readonly site: Site) {
    T.lit.forEach((b, i) => {
      if (!i) return;
      const a = T.lit[i - 1]!;
      this.cumul.push(this.cumul[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
    });
    this.longueur = this.cumul[this.cumul.length - 1]!;
  }

  /** Place dans le lit : abscisse, écart signé à l'axe, sens du courant dans le plan. */
  courant(x: number, z: number): { u: number; s: number; cap: [number, number] } {
    let mieux = { u: 0, s: Infinity, cap: [1, 0] as [number, number] };
    for (let i = 0; i + 1 < T.lit.length; i++) {
      const [a, b] = [T.lit[i]!, T.lit[i + 1]!];
      const l = this.cumul[i + 1]! - this.cumul[i]!;
      const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const k = Math.min(l, Math.max(0, (x - a[0]) * dx + (z - a[1]) * dz));
      const [ex, ez] = [x - a[0] - dx * k, z - a[1] - dz * k];
      const d = Math.hypot(ex, ez);
      if (d < Math.abs(mieux.s))
        mieux = { u: this.cumul[i]! + k, s: ex * -dz + ez * dx < 0 ? -d : d, cap: [dx, dz] };
    }
    return mieux;
  }

  /** Profondeur du lit et de la vasque du pied sous le fond de la gorge (m), 0 hors de l'eau. */
  private lit(x: number, z: number): number {
    const [vx, vz] = T.lit[T.lit.length - 1]!;
    const d = Math.min(
      Math.abs(this.courant(x, z).s) - T.lit_m,
      Math.hypot(x - vx, z - vz) - T.vasque_m,
    );
    return Math.max(0, T.creux_m - T.berge * Math.max(0, d));
  }

  /** Relief `h` (au-dessus de la rive basse) une fois passés le lit, la paroi et le bassin. */
  creuser(x: number, z: number, h: number): number {
    if (!this.pres(x, z)) return h;
    const e = Math.max(0, Math.abs(z - T.z_m) - T.demi_m);
    const cote = T.flanc * e;
    // La gouttière : au ras du fond, puis la paroi, puis la lèvre, jusque dans le bassin.
    const long = Math.min(LEVRE, Math.max(FOND, FOND + (x - PIED) * T.pente));
    const gouttiere = long + cote + T.flanc * Math.max(0, x - T.bassin_x_m);
    const r = Math.hypot(x - T.bassin_x_m, z - T.z_m);
    const m = T.bassin_m;
    const cuve = LEVRE - 0.6 + (r < m ? 1.6 * ((r / m) ** 2 - 1) : T.flanc * (r - m));
    return Math.min(h, gouttiere, cuve) - this.lit(x, z);
  }

  /** Emprise, parois comprises. */
  pres(x: number, z: number): boolean {
    return x > -22 && x < T.bassin_x_m + 20 && z > 14 && z < T.z_m + 20;
  }

  /** Niveau du bassin (au-dessus de la rive basse) : il se remplit pendant toute la boucle. */
  niveau(t: number): number {
    const k = Math.min(1, Math.max(0, t / 1320));
    return LEVRE - 1.5 + 1.35 * k;
  }

  /** Niveau du ruisseau. */
  get ruisseau(): number {
    return FOND - 0.25;
  }

  get levre(): number {
    return LEVRE;
  }

  get pied(): number {
    return PIED;
  }

  /** Coordonnées dans le plan du Pont : x vers l'autre rive, y au-dessus de la rive basse. */
  local(p: Vec3): Vec3 {
    const { x, z } = this.site.local(normalize(p));
    return { x, y: length(p) - this.site.R - this.site.h, z };
  }

  /** Les pieds en `p` trempent-ils dans le bassin du haut ? */
  baigne(p: Vec3, t: number): boolean {
    // Presque toujours loin d'ici : une comparaison suffit.
    if (dot(p, this.site.n) < 0.96 * length(p)) return false;
    const { x, y, z } = this.local(p);
    return Math.hypot(x - T.bassin_x_m, z - T.z_m) < T.bassin_m + 0.6 && y > LEVRE - 4 && y < this.niveau(t); // prettier-ignore
  }
}

/**
 * Le corps pris par la nappe. Entré par le pied, il monte ; entré par la lèvre, il redescend : l'eau
 * refait à l'envers le chemin de qui la traverse.
 */
export class Nageur {
  private sens: -1 | 0 | 1 = 0;
  /** Abscisse atteinte sur la voie (m). */
  private s = 0;

  /** Vitesse que l'eau donne au corps, ou null s'il n'est pas dans la nappe. */
  pas(eau: Torrent, p: Vec3, v: Vec3, dt: number): Vec3 | null {
    if (dot(p, eau.site.n) < 0.96 * length(p)) return this.lacher();
    const l = eau.local(p);
    if (Math.abs(l.z - T.z_m) > T.demi_m + 0.2) return this.lacher();
    // Le point de la voie le plus proche ; en route, on ne le cherche qu'un peu plus loin que le
    // dernier : à la lèvre, la voie passe deux fois près du corps.
    const proche = (de: number, a: number): { s: number; d: number } => {
      let m = { s: de, d: Infinity };
      for (let s = de; s <= a; s += 0.1) {
        const [x, y] = surVoie(s);
        const d = Math.hypot(l.x - x, l.y - y);
        if (d < m.d) m = { s, d };
      }
      return m;
    };
    if (!this.sens) {
      const enHaut = l.y > FOND + T.haut_m / 2;
      const e = enHaut ? proche(LONGS[2]!, LONGS[2]! + 1) : proche(LONGS[1]! - 0.3, LONGS[2]!);
      if (e.d > T.prise_m) return null;
      this.sens = enHaut ? -1 : 1;
      this.s = e.s;
    }
    const mieux = proche(Math.max(0, this.s - 0.5), Math.min(BOUT, this.s + 0.5));
    this.s = mieux.s;
    const fini = this.sens > 0 ? mieux.s > BOUT - 0.4 : mieux.s < 0.4;
    if (fini || mieux.d > T.prise_m * 2) return this.lacher();
    const [x, y] = surVoie(mieux.s + this.sens * 0.6);
    const but = eau.site.pt(x, l.z, y);
    const voulue = scale(normalize(sub(but, p)), T.porte_ms);
    return add(v, scale(sub(voulue, v), Math.min(1, 8 * dt)));
  }

  private lacher(): null {
    this.sens = 0;
    return null;
  }
}
