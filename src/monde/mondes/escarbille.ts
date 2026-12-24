/**
 * Escarbille (EVO-07) : sept bouches de gaz, réglées comme une horloge, et l'Aiguille, une flèche
 * tisserande amarrée par trois fils à portée de bond de la Bouche-catapulte.
 */
import { ESCARBILLE } from '../../config/valeurs';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { Chantier, type Ouvrage, Structures } from './structures';

export class Jets {
  constructor(
    /** Fond de chaque bouche. */
    readonly sources: readonly Vec3[],
    readonly periode: number,
    readonly duree: number,
  ) {}

  /** Temps écoulé (s) depuis le début du dernier jet. */
  depuis(t: number): number {
    return ((t % this.periode) + this.periode) % this.periode;
  }

  actif(t: number): boolean {
    return this.depuis(t) < this.duree;
  }

  /** Le point est dans une colonne de gaz en éruption : direction du souffle, sinon null. */
  souffle(p: Vec3, t: number): Vec3 | null {
    if (!this.actif(t)) return null;
    for (const s of this.sources) {
      const n = normalize(s);
      const d = sub(p, s);
      const h = dot(d, n);
      if (h < -2 || h > ESCARBILLE.colonne_m) continue;
      if (length(sub(d, scale(n, h))) < ESCARBILLE.rayonBouche_m) return n;
    }
    return null;
  }
}

export function ouvragesEscarbille(
  rayon: number,
  sol: (d: Vec3) => number,
  lieux: ReadonlyMap<string, Vec3>,
  periode: number,
  duree: number,
): { structures: Structures; jets: Jets; ancres: Map<string, Vec3> } {
  const out: Ouvrage[] = [];
  const sources: Vec3[] = [];
  const ancres = new Map<string, Vec3>();
  const RB = ESCARBILLE.rayonBouche_m;

  /** Couronne d'orgues de basalte, ouverte d'un côté pour y entrer à pied. */
  const bouche = (c: Chantier, x: number, z: number, graine: number): void => {
    sources.push(c.pt(x, z, 0));
    for (let i = 0; i < 16; i++) {
      if (i < 3) continue;
      const a = (i / 16) * 2 * Math.PI;
      const h = 0.5 + 2.4 * Math.abs(Math.sin(i * 2.3 + graine));
      const [px, pz] = [x + (RB + 0.9) * Math.cos(a), z + (RB + 0.9) * Math.sin(a)];
      c.fil(c.pt(px, pz, -0.6), c.pt(px, pz, h), 0.72, 'pierre', 0.6);
    }
  };

  const es1 = lieux.get('es1');
  if (es1) {
    const c = new Chantier('bouche-catapulte', es1, rayon, sol);
    bouche(c, 0, 0, 1);
    out.push(c.finir());

    // L'Aiguille : un plateau tressé à hauteur de l'apogée du bond, une flèche au-dessus.
    const [x, H] = [ESCARBILLE.aiguilleEcart_m, ESCARBILLE.aiguille_m];
    const a = new Chantier('aiguille', es1, rayon, sol);
    const n = normalize(a.pt(x, 0, H));
    const centre = a.pt(x, 0, H);
    for (let r = 0.5; r <= ESCARBILLE.plateau_m; r += 0.5)
      a.cercle(centre, n, r, 0.27, Math.max(6, Math.round(r * 6)), r > 4 ? 'mat' : 'fil');
    const [u, v] = [
      normalize(sub(a.pt(x + 5, 0, H), centre)),
      normalize(sub(a.pt(x, 5, H), centre)),
    ];
    const q = (an: number, r: number, h: number): Vec3 =>
      add(centre, add(scale(n, h), add(scale(u, r * Math.cos(an)), scale(v, r * Math.sin(an)))));
    // La flèche s'élève au bord du plateau, loin de l'axe du jet : on se pose sans la heurter.
    for (let i = 0; i < 6; i++) {
      const an = (i / 6) * 2 * Math.PI;
      const pied = add(q(0, 3, 0), sub(q(an, 1.1, 0), centre));
      a.fil(pied, add(q(0, 3, 0), scale(n, 48)), 0.16, 'fil', 0.05);
      a.fil(q(an, 3, 0), q(0, 0, -12), 0.14, 'mat', 0.05);
    }
    a.fil(q(0, 3, 47.6), q(0, 3, 48.6), 0.45, 'lueur');
    a.fil(q(2.4, 3.6, 0.2), q(2.4, 3.6, 1), 0.25, 'lueur');
    out.push(a.finir());
    ancres.set('es2', q(Math.PI / 2, 2, 0.3));

    // Trois amarres : par elles, la flèche ne bouge pas.
    for (let i = 0; i < 3; i++) {
      const b = new Chantier(`amarre-${i}`, es1, rayon, sol);
      const an = (i / 3) * 2 * Math.PI + 0.5;
      b.fil(b.pt(x + 60 * Math.cos(an), 60 * Math.sin(an), -0.5), q(0, 0, -12), 0.13, 'mat');
      out.push(b.finir());
    }
  }
  const es3 = lieux.get('es3');
  if (es3) {
    const c = new Chantier('cheminees', es3, rayon, sol);
    for (let i = 0; i < 6; i++) bouche(c, 8 + i * 13, 0, i);
    out.push(c.finir());
  }
  return {
    structures: new Structures(out, rayon),
    jets: new Jets(sources, periode, duree),
    ancres,
  };
}
