/** Les galets de la rivière de Claie : posés sur le lit, serrés sur les berges, rares au milieu. */
import { VILLAGE } from '../../config/valeurs';
import { type Vec3, scale } from '../../physics/vec3';
import { alea, hachage } from '../forme/bruit';
import type { SurfaceEau } from './surfaceEau';
import type { Village } from './village';

export interface Galet {
  /** Centre, dans le repère du corps. */
  p: Vec3;
  haut: Vec3;
  /** Demi-axes : à plat, à plat, en hauteur (m). */
  taille: [number, number, number];
  angle: number;
  /** Rang de la teinte. */
  teinte: number;
  mouille: boolean;
}

export function galets(
  village: Village,
  surface: SurfaceEau,
  sol: (d: Vec3) => number,
  nombre: number,
): Galet[] {
  const L = village.combe.longueurRiviere;
  const r = alea(hachage('galets-claie'));
  const G = VILLAGE.galets;
  const out: Galet[] = [];
  while (out.length < nombre) {
    // Par bancs : une rivière trie ses pierres, elle ne les sème pas.
    const banc = r() * L;
    const cote = r() < 0.5 ? -1 : 1;
    const berge = r() < 0.72;
    const milieu = berge ? cote * (2.7 + 1.5 * r()) : (r() - 0.5) * 4;
    const n = 5 + Math.floor(r() * 14);
    const etale = 0.5 + 1.6 * r();
    for (let i = 0; i < n && out.length < nombre; i++) {
      const u = banc + (r() + r() - 1) * etale * 2.2;
      const s = milieu + (r() + r() - 1) * etale * 0.8;
      const gros = G.petit_m + (G.gros_m - G.petit_m) * r() ** 3.2;
      const angle = r() * 6.283;
      const [plat, long, teinte] = [0.4 + 0.3 * r(), 0.7 + 0.3 * r(), Math.floor(r() * 5)];
      if (u < 1 || u > L - 1 || Math.abs(s) > G.bord_m) continue;
      const d = village.repere.dir(...surface.point(u, s));
      const h = sol(d);
      const eau = surface.niveau(u, s);
      // Rien au-dessus de la berge : ce serait un caillou dans l'herbe.
      if (h > eau + 0.3) continue;
      const e = gros * plat;
      out.push({
        p: scale(d, village.rayon + h + e * 0.35),
        haut: d,
        taille: [gros, gros * long, e],
        angle,
        teinte,
        mouille: h + e < eau + 0.05,
      });
    }
  }
  return out;
}
