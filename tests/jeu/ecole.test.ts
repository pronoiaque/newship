import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ECOLE } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Ecole, ID_BILLE, LECONS, type Situation, universEcole } from '../../src/jeu/ecole';
import { permise } from '../../src/entrees/niveaux';
import { Monde } from '../../src/monde/monde';
import { dirLatLon } from '../../src/monde/forme/formes';
import { add, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';
import { qRegard } from '../../src/physics/quat';
import { Vaisseau, commandesNeutres } from '../../src/physique/vaisseau';
import { versLocal } from '../../src/physique/repere';

const u = JSON.parse(
  readFileSync(new URL('../../content/universe.json', import.meta.url), 'utf8'),
) as Universe;

const rien: Situation = {
  dt: 0.1,
  mode: 'combinaison',
  corps: 'osier',
  auSol: true,
  aBord: false,
  marche_m: 0,
  regard_rad: 0,
  court: false,
  gestes: new Set(),
  agi: false,
  vol: 'POSE',
  altitude_m: 0,
  vitesse: 0,
  freine: false,
  ecartBille_rad: 3,
};
const vol: Partial<Situation> = { mode: 'vaisseau', aBord: true, vol: 'VOL', altitude_m: 60 };

/** Une façon de réussir chaque leçon, dans l'ordre. */
const REUSSIR: Partial<Situation>[] = [
  { regard_rad: 0.2 },
  { marche_m: 0.4 },
  { marche_m: 0.8, court: true },
  { gestes: new Set(['sauter']) },
  { auSol: false, altitude_m: 4 },
  { gestes: new Set(['bracelet']) },
  { agi: true },
  { aBord: true },
  { mode: 'vaisseau', aBord: true },
  vol,
  { ...vol, freine: true, vitesse: 0.5 },
  { ...vol, altitude_m: ECOLE.espace_m + 1 },
  { ...vol, ecartBille_rad: 0.05 },
  { ...vol, corps: ID_BILLE },
  { ...vol, corps: ID_BILLE, vol: 'POSE' },
  { corps: ID_BILLE, marche_m: 0.3 },
];

describe('apprentissage', () => {
  it('chaque leçon se réussit, dans l’ordre, et rien ne se valide sans agir', () => {
    const e = new Ecole();
    expect(REUSSIR).toHaveLength(LECONS.length);
    for (const [i, s] of REUSSIR.entries()) {
      expect(e.rang).toBe(i);
      for (let k = 0; k < 50; k++) e.pas({ ...rien });
      expect(e.rang, `${LECONS[i]!.titre} sans rien faire`).toBe(i);
      for (let k = 0; k < 400 && e.rang === i; k++) e.pas({ ...rien, ...s });
      expect(e.rang, LECONS[i]!.titre).toBe(i + 1);
    }
    expect(e.finie).toBe(true);
    expect(e.lecon).toBeNull();
  });

  it('ne demande que des commandes du niveau Basique', () => {
    const composes = ['deplacer', 'regarder', 'piloter', 'poussee'];
    for (const l of LECONS)
      for (const g of l.gestes)
        if (!composes.includes(g)) expect(permise('basique', g as never), g).toBe(true);
  });

  it('viser se tient : quitter la Bille des yeux remet la leçon à zéro', () => {
    const e = new Ecole();
    e.aller(LECONS.findIndex((l) => l.titre === 'Viser la Bille'));
    e.pas({ ...rien, ...vol, ecartBille_rad: 0.05 });
    expect(e.part).toBeGreaterThan(0);
    e.pas({ ...rien, ...vol });
    expect(e.part).toBe(0);
  });

  it('un débutant arrive : viser, pousser sans courir, stabiliser, lâcher', () => {
    const m = new Monde(universEcole(u));
    const t0 = 60;
    const but = (t: number) => m.rails.position(ID_BILLE, t);
    const o = m.rails.position('osier', t0);
    const vers = normalize(sub(but(t0), o));
    // Point monde → repère d'Osier, dont l'orientation est fixe.
    const p = versLocal(m, 'osier', add(o, scale(vers, m.rails.def('osier').rayon + 380)), t0);
    const v = new Vaisseau(m, { corps: 'osier', p, v: v3(), q: qRegard(v3(0, 0, 1), v3(0, 1, 0)) });
    v.vol = 'APPROCHE';
    let t = t0;
    let duree = 0;
    for (; duree < 300 && (v.vol as string) !== 'POSE'; duree += 1 / 60, t += 1 / 60) {
      const alt = v.altitude(t);
      const bille = v.etat.corps === ID_BILLE;
      const c = commandesNeutres();
      if (!bille || alt > 60) {
        const but0 = versLocal(m, v.etat.corps, but(t), t);
        v.etat.q = qRegard(normalize(sub(but0, v.etat.p)), v3(0.1, 1, 0));
        // Pousse sous 30 m/s, stabilise au-dessus ou près du sol.
        if (length(v.etat.v) < (bille && alt < 150 ? 8 : 30)) c.poussee = v3(0, 0, 1);
        else c.freinMatch = true;
      }
      v.pas(1 / 60, t, c);
    }
    expect(v.vol).toBe('POSE');
    expect(v.etat.corps).toBe(ID_BILLE);
    expect(v.degats).toBe(0);
    expect(duree).toBeLessThan(180);
    expect(v.carburant).toBeGreaterThan(300);
  });

  it('la Bille est seulement dans l’univers d’école, lisse et loin de tout', () => {
    const m = new Monde(universEcole(u));
    expect(u.corps.some((c) => c.id === ID_BILLE)).toBe(false);
    const f = m.formes.get(ID_BILLE)!;
    const r = m.rails.def(ID_BILLE).rayon;
    for (let i = 0; i < 400; i++) {
      const d = dirLatLon(((i * 37) % 170) - 85, (i * 61) % 360);
      const p = { x: d.x * r, y: d.y * r, z: d.z * r };
      expect(Math.abs(f.sdf(p, 0))).toBeLessThan(4);
    }
    for (let t = 0; t <= ECOLE.fin_s; t += 30) {
      const b = m.rails.position(ID_BILLE, t);
      for (const c of m.defs) {
        if (c.id === ID_BILLE) continue;
        const vide = length(sub(b, m.rails.position(c.id, t))) - c.rayon - r;
        expect(vide, `${c.id} à ${t} s`).toBeGreaterThan(250);
      }
    }
  });
});
