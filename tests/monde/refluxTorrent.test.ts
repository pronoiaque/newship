import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import { JOUEUR, TORRENT } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Monde } from '../../src/monde/monde';
import { type Vec3, dot, length, normalize, scale, sub } from '../../src/physics/vec3';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('reflux')!;
const { pont, torrent } = f.reflux!.sol;
const DT = 1 / 60;
/** Hauteur du sol au-dessus de la rive basse. */
const sol = (x: number, z: number): number => f.hauteur!(pont.dir(x, z), 0) - pont.h;
const auSol = (x: number, z: number): Vec3 => pont.pt(x, z, sol(x, z) + 0.05);

/** Marche vers (x, z) jusqu'à y être (à 1 m près) ou jusqu'à `tMax`. */
function marcher(j: Joueur, x: number, z: number, t: number, tMax: number): number {
  for (; t < tMax && !j.mort; t += DT) {
    const l = torrent.local(j.etat.p);
    if (Math.hypot(l.x - x, l.z - z) < 1) break;
    const vers = sub(scale(pont.dir(x, z), length(j.etat.p)), j.etat.p);
    j.cap = normalize(sub(vers, scale(j.haut, dot(vers, j.haut))));
    j.pas(DT, t, { ...commandesJoueurNeutres(), deplacement: { x: 0, y: 1 } });
  }
  return t;
}

describe('Reflux : le torrent qui monte', () => {
  it('l’eau remonte vingt mètres de paroi, puis tient dans un bassin', () => {
    expect(torrent.levre - torrent.ruisseau).toBeGreaterThan(20);
    expect(sol(TORRENT.levre_x_m + 0.3, TORRENT.z_m)).toBeCloseTo(torrent.levre, 0);
    // Tout autour du bassin, le bord dépasse le plus haut niveau, sauf la lèvre.
    const plein = torrent.niveau(1320);
    expect(plein).toBeLessThan(torrent.levre);
    for (let a = 0; a < 2 * Math.PI; a += 0.1) {
      const r = TORRENT.bassin_m + 0.6;
      const h = sol(TORRENT.bassin_x_m + r * Math.cos(a), TORRENT.z_m + r * Math.sin(a));
      expect(h, `bord à ${a.toFixed(1)} rad`).toBeGreaterThan(plein);
    }
  });

  it('le ruisseau coule de la source au pied, partout dans son lit', () => {
    for (let i = 0; i + 1 < TORRENT.lit.length; i++)
      for (let k = 0; k <= 1; k += 0.1) {
        const [a, b] = [TORRENT.lit[i]!, TORRENT.lit[i + 1]!];
        const [x, z] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
        expect(torrent.ruisseau - sol(x, z), `${x} ; ${z}`).toBeGreaterThan(0.5);
      }
  });

  it('le bassin se remplit pendant la boucle, et reste assez profond pour s’y baigner', () => {
    const fond = sol(TORRENT.bassin_x_m, TORRENT.z_m);
    expect(torrent.niveau(0) - fond).toBeGreaterThan(0.5);
    for (let t = 0; t < 1320; t += 60) expect(torrent.niveau(t + 60)).toBeGreaterThan(torrent.niveau(t)); // prettier-ignore
  });

  it('le champ ne ment pas autour de la paroi et du bassin', () => {
    let faux = 0;
    for (let x = 14; x <= 54; x += 2)
      for (let z = 22; z <= 46; z += 3)
        for (let h = -29; h <= 14; h += 4) {
          const p = pont.pt(x, z, h);
          const s = f.sec!.sdf(p, 0);
          if (s < 0.4) continue;
          for (let i = 0; i < 24; i++) {
            const y = 1 - (2 * (i + 0.5)) / 24;
            const r = Math.sqrt(1 - y * y);
            const q = { x: p.x + s * 0.95 * r * Math.cos(i * 2.399963), y: p.y + s * 0.95 * y, z: p.z + s * 0.95 * r * Math.sin(i * 2.399963) }; // prettier-ignore
            if (f.sec!.sdf(q, 0) < -0.05) faux++;
          }
        }
    expect(faux).toBe(0);
  });
});

describe('Reflux : le secret du torrent, avec le vrai joueur', () => {
  /** Suit l'eau depuis la source, blessé et à court d'air. */
  const suivreLeau = (t0: number): { j: Joueur; t: number } => {
    const j = new Joueur(monde, 'reflux', auSol(...(TORRENT.lit[0] as [number, number])));
    j.o2 = 60;
    j.blessure = 0.5;
    let t = t0;
    for (const [x, z] of TORRENT.lit) t = marcher(j, x, z, t, t0 + 40);
    t = marcher(j, TORRENT.bassin_x_m, TORRENT.z_m, t, t0 + 60);
    return { j, t };
  };

  it.each([30, 700, 1300])('à %d s : en suivant l’eau, on est porté jusqu’au bassin', (t0) => {
    const { j, t } = suivreLeau(t0);
    expect(j.mort).toBeNull();
    expect(t - t0).toBeLessThan(40);
    const l = torrent.local(j.etat.p);
    expect(Math.hypot(l.x - TORRENT.bassin_x_m, l.z - TORRENT.z_m)).toBeLessThan(1.1);
    expect(l.y).toBeGreaterThan(torrent.levre - 3);
  });

  it('l’eau du bassin rend l’air respiré et referme les blessures', () => {
    const { j, t } = suivreLeau(100);
    for (let k = 0; k < 10 / DT; k++) j.pas(DT, t + k * DT, commandesJoueurNeutres());
    expect(j.o2).toBe(JOUEUR.o2_s);
    expect(j.blessure).toBe(0);
    expect(j.auSol).toBe(true);
  });

  it('on en redescend par la même eau, sans se blesser', () => {
    const r = suivreLeau(100);
    r.j.blessure = 0;
    const t = marcher(r.j, 18, TORRENT.z_m, r.t, r.t + 40);
    expect(r.j.mort).toBeNull();
    expect(r.j.blessure).toBe(0);
    expect(t - r.t).toBeLessThan(30);
    expect(torrent.local(r.j.etat.p).y).toBeLessThan(torrent.ruisseau + 0.6);
  });

  it('à côté de la nappe, la paroi ne porte personne', () => {
    const j = new Joueur(monde, 'reflux', auSol(16, 44));
    marcher(j, 40, 44, 100, 112);
    expect(torrent.local(j.etat.p).y).toBeLessThan(-20);
  });
});
