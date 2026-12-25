/** Deux lieux calmes de Diapason (EVO-08) : le Champ d'arcs-en-ciel (di4), le Cénotaphe du Chant (di14). */
import { DIAPASON } from '../../config/valeurs';
import { type Vec3, add, normalize, scale } from '../../physics/vec3';
import { alea, hachage } from '../forme/bruit';
import type { Lueur } from './ouvragesDiapason';
import { Chantier } from './structures';

const L = DIAPASON.lieux;

/** Des prismes en spirale. Chacun porte la couleur d'une figure : les cinq ensemble font l'arc-en-ciel. */
export function champPrismes(
  centre: Vec3,
  R: number,
  sol: (d: Vec3) => number,
): { c: Chantier; lueurs: Lueur[] } {
  // prettier-ignore
  const c = new Chantier('champ-prismes', centre, R, sol);
  const r = alea(hachage('champ-prismes'));
  const lueurs = DIAPASON.figures.map((_, figure): Lueur => ({
    figure,
    segments: [],
    repos: L.repos,
  }));
  for (let i = 0; i < L.prismes; i++) {
    // Spirale de tournesol : serrée sans jamais barrer le passage.
    const d = 6 + 3.4 * Math.sqrt(i * 1.6);
    const a = i * 2.39996;
    const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
    const h = 3 + 7 * r();
    const gros = 0.45 + 0.05 * h;
    const pied = c.pt(x, z, -1.5);
    const tete = add(c.pt(x + (r() - 0.5) * h * 0.4, z + (r() - 0.5) * h * 0.4, 0), scale(normalize(pied), h)); // prettier-ignore
    c.fil(pied, tete, gros, 'quartz', gros * 0.35);
    const q = (k: number): Vec3 => add(scale(pied, 1 - k), scale(tete, k));
    for (const k of [0.45, 0.62, 0.79])
      lueurs[i % lueurs.length]!.segments.push({ a: q(k), b: q(k + 0.05), ra: gros * (1 - 0.65 * k) + 0.03, rb: gros * (1 - 0.65 * (k + 0.05)) + 0.03, matiere: 'lueur' }); // prettier-ignore
  }
  return { c, lueurs };
}

/** Des cadres en demi-cercle ; à chacun pendent des cordelettes, un nom par cordelette, noué. */
export function cenotaphe(centre: Vec3, R: number, sol: (d: Vec3) => number): Chantier {
  const c = new Chantier('cenotaphe', centre, R, sol);
  const r = alea(hachage('cenotaphe'));
  for (let i = 0; i < L.cadres; i++) {
    // Le demi-cercle s'ouvre du côté du quai de la Navette (45°).
    const a = 0.75 * Math.PI + ((i + 0.5) / L.cadres) * Math.PI;
    const p = (k: number, h: number): Vec3 => {
      const b = a + k * 0.17;
      const d = c.pt(L.cenotaphe_m * Math.cos(b), L.cenotaphe_m * Math.sin(b), 0);
      return add(d, scale(normalize(d), h));
    };
    const H = 3.4 + 1.2 * Math.sin(((i + 0.5) / L.cadres) * Math.PI);
    for (const s of [-1, 1]) c.fil(p(s, -1), p(s, H), 0.2, 'quartz', 0.14);
    c.fil(p(-1.1, H), p(1.1, H), 0.12, 'mat');
    for (let k = 0; k < 7; k++) {
      const x = -0.78 + k * 0.26;
      const bas = 0.7 + 0.9 * r();
      c.fil(p(x, H), p(x, bas), 0.03, 'fil');
      for (let h = H - 0.35; h > bas; h -= 0.24 + 0.3 * r()) c.fil(p(x, h), p(x, h - 0.05), 0.08, r() < 0.12 ? 'lueur' : 'fil'); // prettier-ignore
    }
  }
  // Au milieu, une vasque basse où brûle un point de lumière.
  c.cercle(c.pt(-2.1, -2.1, 0.25), normalize(centre), 0.8, 0.22, 12, 'pierre');
  c.fil(c.pt(-2.1, -2.1, 0.1), c.pt(-2.1, -2.1, 0.3), 0.3, 'lueur');
  return c;
}
