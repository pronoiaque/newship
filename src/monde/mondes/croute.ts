/**
 * La croûte de Diapason (EVO-08) : deux faces qui portent, un cristal entre les deux, une cavité avec
 * son Cœur. Pendant le Chant, le cristal des ventres devient fluide : on passe d'une face à l'autre.
 */
import { DIAPASON } from '../../config/valeurs';
import { type Vec3, add, length, normalize, scale } from '../../physics/vec3';
import { Chant, profondeurVentre } from '../chant';
import { Facettes } from '../forme/facettes';
import type { Breche } from './breche';
import type { ObjetsCavite } from './objetsCavite';
import type { Prisonnier } from './prisonnier';
import { rayonCoeur } from './cavite';
import type { Structures } from './structures';

const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export class Croute {
  private readonly bosses = new Facettes('diapason-interne', [
    { maille: 70, hauteur: DIAPASON.bosses_m, pente: [0.3, 0.6], part: 0.75 },
    { maille: 24, hauteur: 2.6, pente: [0.4, 0.9], part: 0.6 },
  ]);
  /** Racines de lumière : on y marche tout autour, comme sur un fil de Bobine. */
  racines: Structures | null = null;

  /** Là où la surface est creusée, la face interne descend d'autant. */
  renflement: (d: Vec3) => number = () => 0;
  /** Sols aplanis de la cavité : hauteur voulue à la place de `h`. */
  amenager: (d: Vec3, h: number) => number = (_d, h) => h;
  /** Fissure permanente du pôle (di12). */
  breche: Breche | null = null;
  /** Le Prisonnier du cristal (di8), sous son pan de quartz. */
  prisonnier: Prisonnier | null = null;
  /** Objets posés sur la face interne. */
  objets: ObjetsCavite | null = null;

  constructor(
    readonly R: number,
    readonly chant: Chant,
    /** Hauteur de la face externe. */
    private readonly externe: (d: Vec3) => number,
  ) {}

  /** Hauteur de la face interne, comptée depuis le rayon nominal (négative). */
  interne(d: Vec3): number {
    return this.amenager(
      d,
      -DIAPASON.croute_m - this.bosses.hauteur(scale(d, this.R)) - this.renflement(d),
    );
  }

  /** Rayons des deux faces dans une direction. */
  faces(d: Vec3): { dedans: number; dehors: number } {
    return { dedans: this.R + this.interne(d), dehors: this.R + this.externe(d) };
  }

  /** Dans la cavité, sous la face interne. */
  dansCavite(p: Vec3): boolean {
    const r = length(p);
    if (r > this.R - DIAPASON.croute_m) return false;
    return r < 1 || r < this.R + this.interne(scale(p, 1 / r));
  }

  /** Hauteur au-dessus du sol qui porte : la face externe dehors, l'interne dedans. */
  altitude(p: Vec3): number {
    const r = Math.max(length(p), 1e-6);
    if (r < DIAPASON.coeur_m + DIAPASON.porteeCoeur_m) return r - DIAPASON.coeur_m;
    if (this.breche?.dans(p)) return Math.max(0, this.breche.sdf(r, scale(p, 1 / r)) ?? 0);
    const f = this.faces(scale(p, 1 / r));
    return r > (f.dedans + f.dehors) / 2 ? r - f.dehors : f.dedans - r;
  }

  /** Verticale de repos : vers le ciel dehors et sur le Cœur, vers le centre sous la croûte. */
  haut(p: Vec3): Vec3 {
    const n = normalize(p);
    if (length(p) < DIAPASON.coeur_m + DIAPASON.porteeCoeur_m) return n;
    if (this.breche?.dans(p)) return normalize(scale(this.gravite(p, 9 * this.R), -1));
    const f = this.faces(n);
    return length(p) < (f.dedans + f.dehors) / 2 ? scale(n, -1) : n;
  }

  /** Vide de la cavité retiré du plein `s`, puis le Cœur ajouté. */
  creuser(s: number, r: number, d: Vec3): number {
    // Loin sous la surface, la borne grossière suffit : les bosses ne sont pas calculées.
    if (r > this.R + 40) return s;
    const perce = this.breche?.sdf(r, d) ?? null;
    if (perce !== null) return r > this.R / 2 ? perce : Math.min(perce, this.coeur(r, d));
    if (r > this.R + 2) return s;
    const plus = this.renflement(d);
    const fond = this.R - DIAPASON.croute_m - DIAPASON.bosses_m - 3 - plus;
    const raide = plus > 0 ? 0.45 : 0.8;
    const vide = (r < fond - 6 ? fond - r : this.R + this.interne(d) - r) * raide;
    return Math.min(Math.max(s, vide), this.coeur(r, d));
  }

  /** Le Cœur et ses cannelures. */
  private coeur(r: number, d: Vec3): number {
    if (r > DIAPASON.coeur_m + 6) return r - DIAPASON.coeur_m;
    return (r - rayonCoeur(d)) * DIAPASON.cavite.facteurCoeur;
  }

  /** Le ventre ouvert retiré du plein. */
  ouvrir(s: number, d: Vec3, t: number): number {
    // Près de la surface comprise : la capsule touche le sol par son bord, pas par son centre.
    if (s > 2) return s;
    const f = this.chant.ouverte(t);
    return f && !this.breche?.scellee(d) ? Math.max(s, profondeurVentre(d, f, this.R) * 0.6) : s;
  }

  /**
   * Pesanteur : vers la croûte des deux côtés. Dans la cavité elle s'efface au centre, sauf au ras du
   * Cœur et le long des Racines.
   */
  gravite(p: Vec3, mu: number): Vec3 {
    const g = this.pesanteur(p, mu);
    return this.breche?.gravite(p, g, mu / this.R, DIAPASON.graviteInterne) ?? g;
  }

  private pesanteur(p: Vec3, mu: number): Vec3 {
    const r = Math.max(length(p), 1e-3);
    const n = scale(p, 1 / r);
    const G = DIAPASON.graviteInterne;
    const dehors = -mu / Math.max(r, this.R);
    if (r > this.R + 60) return scale(n, dehors);
    const f = this.faces(n);
    if (r >= f.dehors) return scale(n, -mu / r);
    if (r > f.dedans) {
      const k = (f.dehors - r) / (f.dehors - f.dedans);
      return scale(n, dehors + (G - dehors) * k);
    }
    const coeur = 1 - lisse((r - DIAPASON.coeur_m) / DIAPASON.porteeCoeur_m);
    let g = scale(n, ((G * r) / f.dedans) * (1 - coeur) - DIAPASON.graviteCoeur * coeur);
    const fil = this.racines?.aPortee(p, DIAPASON.racinePortee_m) ?? Infinity;
    if (fil < DIAPASON.racinePortee_m) {
      const h = 0.1;
      const s = (q: Vec3): number => this.racines!.aPortee(q, DIAPASON.racinePortee_m + 1);
      const vers = normalize({
        x: s({ ...p, x: p.x + h }) - s({ ...p, x: p.x - h }),
        y: s({ ...p, y: p.y + h }) - s({ ...p, y: p.y - h }),
        z: s({ ...p, z: p.z + h }) - s({ ...p, z: p.z - h }),
      });
      // Au ras du Cœur, c'est lui qui porte : sinon on reste coincé au pied des Racines.
      const pied = lisse((r - DIAPASON.coeur_m - 0.5) / DIAPASON.cavite.piedRacine_m);
      const k =
        pied *
        (1 -
          lisse(
            (fil - DIAPASON.racineTenue_m) / (DIAPASON.racinePortee_m - DIAPASON.racineTenue_m),
          ));
      g = add(scale(g, 1 - k), scale(vers, -G * k));
    }
    return g;
  }

  /** Vitesse de traversée : le même temps partout, quelle que soit l'épaisseur. */
  vitesse(d: Vec3): number {
    const f = this.faces(d);
    return Math.min(
      DIAPASON.traverseeMax_ms,
      Math.max(DIAPASON.traverseeMin_ms, (f.dehors - f.dedans) / DIAPASON.traversee_s),
    );
  }

  /** Dans l'épaisseur du cristal, du côté de quelle face ? null hors de la croûte. */
  entree(p: Vec3): -1 | 1 | null {
    const r = length(p);
    const f = this.faces(scale(p, 1 / Math.max(r, 1e-6)));
    if (r > f.dehors || r < f.dedans) return null;
    return f.dehors - r < r - f.dedans ? -1 : 1;
  }

  /** Point à `h` mètres au-dessus de la face interne. */
  poserDedans(d: Vec3, h: number): Vec3 {
    return scale(d, this.R + this.interne(d) - h);
  }
}
