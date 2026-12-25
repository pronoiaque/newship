/**
 * Maille (EVO-11) : une coque fermée, un sas à douze lames qui ne s'ouvre que dans l'ombre d'Ourlet et
 * de son anneau, et, dedans, la passerelle qui descend au noyau. Les lames sont des pièces mobiles : le
 * corps n'est maillé qu'une fois.
 */
import { MAILLE } from '../../config/valeurs';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../physics/vec3';
import { Bruit, hachage } from '../forme/bruit';
import { SasOmbre, eclairement, occulteursDe } from '../ombres';
import type { Rails } from '../rails';
import { AnneauOurlet } from './anneauOurlet';
import { Chantier, type Ouvrage, Structures } from './structures';

const M = MAILLE;
const TOUR = 2 * Math.PI;
const lisse = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Heures d'ouverture du sas : `SasOmbre` rejoué sur toute la boucle, une fois pour toutes. */
export function fenetresDuSas(rails: Rails, anneau: AnneauOurlet): [number, number][] {
  const sas = new SasOmbre(M.sas.delai_s);
  const out: [number, number][] = [];
  const dt = 0.25;
  let avant = false;
  for (let t = 0; t <= rails.duree; t += dt) {
    const ouvert = sas.mettreAJour(mailleALOmbre(rails, anneau, t), dt);
    if (ouvert && !avant) out.push([t, rails.duree]);
    if (!ouvert && avant) out.at(-1)![1] = t;
    avant = ouvert;
  }
  return out;
}

export function mailleALOmbre(rails: Rails, anneau: AnneauOurlet, t: number): boolean {
  const etoile = rails.position('veilleuse', t);
  // Du côté du jour d'Ourlet, rien ne peut la cacher.
  const [m, p] = [rails.position('maille', t), rails.position('ourlet', t)];
  if (dot(normalize(sub(m, p)), normalize(sub(p, etoile))) < 0.6) return false;
  const o = occulteursDe(rails, 'maille', t, [anneau.occulteur(rails.position('ourlet', t), t)]);
  return eclairement(m, etoile, rails.rayon('veilleuse', t), o) < M.sas.seuil; // prettier-ignore
}

export class SasMaille {
  /** Axe du sas, et deux directions en travers. */
  readonly axe: Vec3 = { x: 0, y: 1, z: 0 };
  readonly u: Vec3 = { x: 1, y: 0, z: 0 };
  readonly v: Vec3 = { x: 0, y: 0, z: 1 };

  constructor(readonly fenetres: readonly (readonly [number, number])[]) {}

  /** Ouverture : 0 fermé, 1 grand ouvert. */
  ouverture(t: number): number {
    for (const [a, b] of this.fenetres)
      if (t >= a && t < b + M.sas.course_s)
        return lisse((t - a) / M.sas.course_s) * (1 - lisse((t - b) / M.sas.course_s));
    return 0;
  }

  /** Recul des lames (m). */
  recul(t: number): number {
    return this.ouverture(t) * (M.sas.rayon_m + 0.8);
  }

  /** Distance aux lames : douze parts de disque, chacune reculée le long de son axe. */
  sdf(p: Vec3, t: number): number {
    const h = Math.abs(dot(p, this.axe) - M.sas.altitude_m) - M.sas.epais_m / 2;
    const [x, y] = [dot(p, this.u), dot(p, this.v)];
    const loin = Math.max(h, Math.hypot(x, y) - M.sas.lame_m * 2 - 1);
    if (dot(p, this.axe) < 0 || loin > 3) return Math.max(loin, 3);
    const recul = this.recul(t);
    const demi = Math.PI / M.sas.lames;
    const [c, s] = [Math.cos(demi), Math.sin(demi)];
    let d = Infinity;
    for (let i = 0; i < M.sas.lames; i++) {
      const a = (TOUR * i) / M.sas.lames;
      const [ca, sa] = [Math.cos(a), Math.sin(a)];
      const u = x * ca + y * sa - recul;
      const v = Math.abs(y * ca - x * sa);
      d = Math.min(d, Math.max(v * c - u * s, u - M.sas.lame_m));
    }
    return Math.max(d, h);
  }
}

export class Maille {
  readonly sas: SasMaille;
  readonly structures: Structures;
  readonly ancres: ReadonlyMap<string, Vec3>;
  /** Points au sol, du palier sous le sas jusqu'à l'Observatoire. */
  readonly descente: Vec3[];
  private readonly bruit = new Bruit(hachage('maille'));

  constructor(rails: Rails) {
    this.sas = new SasMaille(
      fenetresDuSas(rails, new AnneauOurlet(rails, rails.def('ourlet').rayon)),
    );
    const { ouvrages, descente } = this.batir();
    this.structures = new Structures(ouvrages, rails.def('maille').rayon);
    this.descente = descente;
    const N = M.noyau_m;
    const poser = (lat: number, lon: number): Vec3 => scale(this.dir(lat, lon), N);
    this.ancres = new Map([
      // Sur la passerelle, hors de portée de qui marche sur l'iris fermé.
      ['ma2', this.point(M.passerelle.rayon_m, 0.45, M.palier_m - 0.45 * M.passerelle.rayon_m * M.passerelle.pente + 0.42)], // prettier-ignore
      ['ma1', descente.at(-1)!],
      ['ma3', poser(20, 200)],
      ['ma4', poser(-10, 80)],
      ['ma5', poser(-15, 290)],
      ['ma6', poser(-45, 170)],
      ['ma7', poser(-80, 20)],
    ]);
  }

  private dir(lat: number, lon: number): Vec3 {
    const [a, b] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180];
    return { x: Math.cos(a) * Math.cos(b), y: Math.sin(a), z: Math.cos(a) * Math.sin(b) };
  }

  /** Point à `rho` mètres de l'axe du sas, à l'azimut `phi`, à la distance `r` du centre. */
  point(rho: number, phi: number, r: number): Vec3 {
    const { u, v, axe } = this.sas;
    const h = Math.sqrt(r * r - rho * rho);
    return add(scale(axe, h), add(scale(u, rho * Math.cos(phi)), scale(v, rho * Math.sin(phi))));
  }

  /** Coque et noyau : ce que l'on maille, une seule fois. */
  coque(p: Vec3): number {
    const r = length(p);
    const d = scale(p, 1 / Math.max(r, 1e-6));
    let s = Math.abs(r - M.coque_m) - M.coqueEpais_m / 2;
    // Des alvéoles en creux, jamais percées : on n'entre que par le sas. Loin d'elles, inutile d'y voir.
    if (s < 3) s += 1.6 * lisse((this.bruit.worley(d.x * 4.5, d.y * 4.5, d.z * 4.5).d - 0.2) / 0.2);
    const { axe, u, v } = this.sas;
    if (dot(p, axe) > 0) s = Math.max(s, M.sas.rayon_m - Math.hypot(dot(p, u), dot(p, v)));
    return Math.min(s, r - M.noyau_m) * 0.88;
  }

  sdf(p: Vec3, t: number): number {
    return Math.min(this.coque(p), this.sas.sdf(p, t), this.structures.sdf(p));
  }

  private batir(): { ouvrages: Ouvrage[]; descente: Vec3[] } {
    const ouvrages: Ouvrage[] = [];
    const { axe } = this.sas;
    const chantier = (nom: string): Chantier => new Chantier(nom, axe, 1, () => 0);
    // Le cadre du sas : un bourrelet à chaque bout, douze lueurs autour de l'entrée.
    const [dehors, dedans] = [M.coque_m + M.coqueEpais_m / 2, M.coque_m - M.coqueEpais_m / 2];
    const cadre = chantier('sas-cadre');
    const L = M.sas.rayon_m + 0.9;
    for (const r of [dehors, dedans])
      cadre.cercle(scale(axe, Math.sqrt(r * r - L * L)), axe, L, 1.1, 36, 'mat');
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) * TOUR) / 12;
      cadre.fil(this.point(L + 1.6, a, dehors - 1), this.point(L + 1.6, a, dehors + 1.1), 0.35, 'lueur'); // prettier-ignore
    }
    ouvrages.push(cadre.finir());
    // Le palier, pendu sous le sas, où l'on tombe quand l'iris s'ouvre.
    const palier = chantier('palier');
    const P = M.palier_m;
    for (let x = -10.4; x <= 10.4; x += 0.8) {
      const demi = Math.sqrt(11 * 11 - x * x);
      const q = (z: number): Vec3 => scale(normalize({ x, y: Math.sqrt(P * P - x * x - z * z), z }), P); // prettier-ignore
      for (const [a, b] of [[-demi, 0], [0, demi]] as const) palier.fil(q(a), q(b), 0.5, 'mat'); // prettier-ignore
    }
    for (let i = 0; i < 8; i++)
      palier.fil(this.point(10.6, ((i + 0.5) * TOUR) / 8, P), this.point(13.6, ((i + 0.5) * TOUR) / 8, dedans + 0.5), 0.14); // prettier-ignore
    // Huit lanternes au bord : sans elles, on tombe dans le noir.
    for (let i = 0; i < 8; i++) {
      const a = (i * TOUR) / 8;
      palier.fil(this.point(10.8, a, P + 0.9), this.point(10.8, a, P + 1.7), 0.22, 'lueur');
      palier.fil(this.point(10.8, a, P), this.point(10.8, a, P + 0.9), 0.08, 'mat');
    }
    palier.fil(scale(axe, P), scale(axe, M.noyau_m), 0.7, 'mat');
    ouvrages.push(palier.finir());
    // La passerelle : des lattes de niveau, en spirale autour du mât.
    const R = M.passerelle;
    const long = (P - M.noyau_m) / R.pente;
    const n = Math.ceil(long / 0.6);
    const pas = (i: number): { a: number; r: number } => ({
      a: (i * 0.6) / R.rayon_m,
      r: Math.max(M.noyau_m, P - i * 0.6 * R.pente),
    });
    const morceaux = 4;
    for (let k = 0; k < morceaux; k++) {
      const c = chantier(`passerelle-${k + 1}`);
      for (let i = Math.floor((k * n) / morceaux); i < Math.floor(((k + 1) * n) / morceaux); i++) {
        const { a, r } = pas(i);
        c.fil(this.point(R.rayon_m - R.large_m, a, r), this.point(R.rayon_m + R.large_m, a, r), 0.42, 'mat'); // prettier-ignore
        if (i % 8 === 0 && i > 8 && i + 8 < n) {
          const s = pas(i + 8);
          for (const bord of [-R.large_m, R.large_m]) {
            const tete = this.point(R.rayon_m + bord, a, r + 1.5);
            c.fil(this.point(R.rayon_m + bord, a, r), tete, 0.08, 'mat');
            c.fil(tete, this.point(R.rayon_m + bord, s.a, s.r + 1.5), 0.05);
          }
          c.fil(this.point(R.rayon_m + R.large_m, a, r + 1.5), this.point(R.rayon_m + R.large_m, a, r + 1.8), 0.14, 'lueur'); // prettier-ignore
        }
      }
      ouvrages.push(c.finir());
    }
    // L'Observatoire : une sphère armillaire de trente mètres, posée sur le noyau.
    const arrivee = pas(n).a;
    const o = chantier('armillaire');
    const N = M.noyau_m;
    const lieu = normalize(add(scale(axe, Math.cos(1.15)), scale(normalize(sub(this.point(R.rayon_m, arrivee + 0.5, N), scale(axe, dot(this.point(R.rayon_m, arrivee + 0.5, N), axe)))), Math.sin(1.15)))); // prettier-ignore
    const centre = scale(lieu, N + 16.5);
    const e = normalize(cross(lieu, axe));
    const f = cross(e, lieu);
    const incline = (k: number, b: number): Vec3 =>
      normalize(add(scale(lieu, Math.cos(k)), scale(add(scale(e, Math.cos(b)), scale(f, Math.sin(b))), Math.sin(k)))); // prettier-ignore
    for (const [k, b, r] of [
      [0, 0, 15],
      [1.57, 0, 14.6],
      [1.57, 1.57, 14.2],
      [0.42, 0.7, 11.5],
      [0.9, 2.4, 8],
    ] as const)
      // prettier-ignore
      o.cercle(centre, incline(k, b), r, 0.28, 40, 'mat');
    o.fil(add(centre, scale(lieu, -0.9)), add(centre, scale(lieu, 0.9)), 1.1, 'lueur');
    // La Graine : une perle sur le cercle le plus penché, au plus près de l'étoile.
    const g = normalize(cross(incline(0.9, 2.4), lieu));
    o.fil(add(centre, scale(g, 7.8)), add(centre, scale(g, 8.2)), 0.6, 'lueur');
    for (let i = 0; i < 4; i++) {
      const a = (i * TOUR) / 4 + 0.78;
      const cote = add(scale(e, Math.cos(a)), scale(f, Math.sin(a)));
      o.fil(add(scale(lieu, N - 1), scale(cote, 11)), add(add(centre, scale(lieu, -7)), scale(cote, 12.8)), 0.4, 'mat'); // prettier-ignore
    }
    ouvrages.push(o.finir());
    const descente = Array.from({ length: 70 }, (_, i) => {
      const q = pas((n * i) / 69);
      return this.point(R.rayon_m, q.a, q.r + 0.42);
    });
    const pied = descente.at(-1)!;
    const but = scale(normalize(add(scale(lieu, Math.cos(0.2)), scale(normalize(sub(pied, scale(lieu, dot(pied, lieu)))), Math.sin(0.2)))), N); // prettier-ignore
    for (let i = 1; i <= 8; i++)
      descente.push(scale(normalize(add(scale(pied, 1 - i / 8), scale(but, i / 8))), N));
    return { ouvrages, descente };
  }
}
