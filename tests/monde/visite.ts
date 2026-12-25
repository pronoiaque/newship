/** Visite d'un bâtiment par le vrai scaphandre, portes et échelles comprises (EVO-17). */
import { expect } from 'vitest';
import type { Bati } from '../../src/monde/batir/batis';
import type { Support } from '../../src/monde/supports';
import { type Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { type Vec3, add, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';

const DT = 1 / 60;

/** Nœud du bâtiment le plus proche du devant d'un support. */
export function noeudDevant(b: Bati, s: Support): string {
  const devant = b.versPlan(add(s.p, scale(s.face, 1)));
  const n = b.c.plan.noeuds.map((x) => ({ id: x.id, d: length(sub(v3(...x.p), devant)) }));
  return n.sort((x, y) => x.d - y.d)[0]!.id;
}

/** Marche (ou grimpe) vers un point du corps ; temps mis, ou null. */
export function marcher(
  b: Bati,
  j: Joueur,
  w: Vec3,
  t: number,
  duree = 7,
  y = false,
): number | null {
  for (let i = 0; i < duree / DT; i++) {
    const e = sub(w, j.etat.p);
    const d = sub(e, scale(j.haut, dot(e, j.haut)));
    if (length(d) < 0.14 && (!y || Math.abs(dot(e, j.haut)) < 0.25)) return i * DT;
    if (length(d) > 0.02) j.cap = normalize(d);
    const c = commandesJoueurNeutres();
    c.deplacement.y = y ? 1 : Math.min(1, length(d) * 2.5);
    j.pas(DT, t + i * DT, c);
    for (const p of b.portes) p.garder(b.versPlan(j.etat.p), 0.3, 1.2, t + i * DT);
  }
  return null;
}

/** Suit un chemin du bâtiment, portes et échelles comprises. */
export function aller(b: Bati, j: Joueur, de: string, vers: string, t0: number): number {
  const c = b.chemin(de, vers)!;
  expect(c, `${de} → ${vers}`).not.toBeNull();
  let t = t0;
  for (const p of c.portes) if (!b.porte(p).veutOuvrir(t)) b.porte(p).manier(t);
  t += 1.5;
  let avant = b.versPlan(j.etat.p);
  for (const p of c.points) {
    const e = b.c.echelles[0];
    const grimpe = !!e && p.y - avant.y > 1.5;
    if (e && avant.y - p.y > 1.5) {
      // Descendre : à reculons, dans la trappe puis le long des barreaux.
      const face = sub(b.versCorps(add(e.pied, e.cap)), b.versCorps(e.pied));
      const bas = (): boolean => b.versPlan(j.etat.p).y < p.y + 0.1;
      for (let i = 0; i < 600 && !bas(); i++) {
        j.cap = normalize(sub(face, scale(j.haut, dot(face, j.haut))));
        const c = commandesJoueurNeutres();
        c.deplacement.y = -1;
        j.pas(DT, (t += DT), c);
      }
      expect(bas(), `${b.id} : descendre l’échelle`).toBe(true);
    }
    const dt = marcher(b, j, b.versCorps(p), t, 9, grimpe);
    const ou = b.versPlan(j.etat.p);
    expect(dt, `${b.id}, ${de} → ${vers} : vers ${JSON.stringify(p)}, resté en ${JSON.stringify(ou)}`).not.toBeNull(); // prettier-ignore
    t += dt!;
    avant = p;
  }
  return t;
}
