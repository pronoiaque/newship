/**
 * Les poissons de terre d'Ourlet (EVO-19) : ils nagent sous l'étoffe, une bosse qui file, et sautent
 * toujours aux mêmes endroits. En banc, c'est une vague ; en file, une couture : l'aiguille sort,
 * replonge, ressort. Fonctions pures de l'horloge.
 */
import { FAUNE } from '../../config/valeurs';
import { type Vec3, normalize, scale, sub } from '../../physics/vec3';
import type { Forme } from '../forme/formes';
import { dirLatLon } from '../forme/repereCorps';
import { RepereCombe } from '../village/repere';
import { type Pose, lisse } from './pose';

const P = FAUNE.poissons;
const TOUR = 2 * Math.PI;

export interface Poisson extends Pose {
  /** Hauteur au-dessus de l'étoffe (m), négative dessous. */
  altitude: number;
  /** Bosse de l'étoffe au-dessus de lui (0 à 1), et le sol à cet endroit. */
  bosse: number;
  sol: Vec3;
}

export class Banc {
  private readonly repere: RepereCombe;
  readonly longueur = TOUR * P.rayon_m;

  constructor(
    private readonly forme: Forme,
    centre: Vec3 = BASSINS[0],
  ) {
    this.repere = new RepereCombe(centre, forme.rayon);
  }

  centre(t: number): Vec3 {
    const d = this.repere.n;
    return scale(d, this.forme.rayon + this.forme.hauteur!(d, t));
  }

  /** Point du sol à l'abscisse `s` du circuit, décalé de `l` vers le dehors. */
  private sol(s: number, l: number, t: number): Vec3 {
    const a = s / P.rayon_m;
    const r = P.rayon_m + l + 4 * Math.sin(3 * a) + 2.5 * Math.sin(5 * a + 1);
    const d = this.repere.dir(r * Math.cos(a), r * Math.sin(a));
    return scale(d, this.forme.rayon + this.forme.hauteur!(d, t));
  }

  poisson(i: number, t: number): Poisson {
    // Le dernier soir, ils ralentissent et s'endorment sous l'étoffe.
    const apres = Math.max(0, t - FAUNE.soir_s);
    const veille = 1 - lisse(apres / 10);
    const parcouru = P.vitesse_ms * (Math.min(t, FAUNE.soir_s) + 7 * (1 - Math.exp(-apres / 7)));
    // Du banc (trois de front) à la file.
    const file = lisse(0.5 + 1.6 * Math.sin((TOUR * t) / P.file_s - 0.8));
    const [rang, col] = [Math.floor(i / 3), i % 3];
    const s = parcouru - (i * 3.1 * file + (rang * 3.6 + col * 0.9) * (1 - file));
    const l = (col - 1) * 2.3 * (1 - file);
    const pas = this.longueur / P.sauts;
    // Compté depuis le point de couture le plus proche : négatif juste avant le saut.
    const x = s - Math.floor(s / pas + 0.4) * pas;
    const q = x / P.saut_m;
    const haute = 0.8 + 0.4 * (((i * 7) % 5) / 4);
    const lieu = (e: number): Vec3 => this.sol(s + e, l, t);
    const sol = lieu(0);
    const haut = normalize(sol);
    const arc = (y: number): number => (y > 0 && y < 1 ? 4 * P.hauteur_m * haute * y * (1 - y) : -0.7 * lisse(Math.min(Math.abs(y), Math.abs(y - 1)) * 6)); // prettier-ignore
    const altitude = arc(q) * (q > 0 && q < 1 ? veille : 1) - 0.7 * (1 - veille);
    const e = 0.15;
    const devant = lieu(e);
    const monte = ((arc(q + e / P.saut_m) - arc(q)) * veille) / e;
    const avant = sub(devant, sol);
    // Il suit sa courbe : nez en l'air au départ, nez au sol à l'arrivée.
    const pique = { x: avant.x / e + haut.x * monte, y: avant.y / e + haut.y * monte, z: avant.z / e + haut.z * monte }; // prettier-ignore
    return {
      p: { x: sol.x + haut.x * altitude, y: sol.y + haut.y * altitude, z: sol.z + haut.z * altitude }, // prettier-ignore
      haut,
      avant: pique,
      altitude,
      bosse: lisse(-altitude / 0.6),
      sol,
    };
  }
}

/** Un banc par bassin, en vue de ces lieux : ou1 et ou12, ou6 et ou7, ou3, ou8. */
export const BASSINS = [
  dirLatLon(31.06, 156.08),
  dirLatLon(-1.55, -30.26),
  dirLatLon(-5.08, 0.42),
  dirLatLon(49.93, -130.53),
] as const;
