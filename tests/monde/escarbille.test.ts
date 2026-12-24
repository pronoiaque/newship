import { describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { ESCARBILLE, LIEUX } from '../../src/config/valeurs';
import { poserLieux } from '../../src/jeu/lieux';
import { Monde } from '../../src/monde/monde';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { qRot } from '../../src/physics/quat';
import { add, dot, length, normalize, scale, sub } from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const f = monde.formes.get('escarbille')!;
const s = f.jets!.sources[0]!;
const n = normalize(s);
const es2 = poserLieux(monde.univers, monde).find((l) => l.id === 'es2')!;

/** Se tient dans la bouche dès t0 ; au sommet, vise l'Aiguille au jetpack si `viser`. */
function bond(t0: number, viser: boolean): { apogee: number; j: Joueur; pres: number } {
  const j = new Joueur(monde, 'escarbille', add(s, scale(n, 0.3)));
  let apogee = 0;
  let pres = Infinity;
  let vu = false;
  for (let i = 0; i < 40 * 60; i++) {
    const c = commandesJoueurNeutres();
    const h = dot(sub(j.etat.p, s), n);
    // On attend d'être au-dessus du plateau pour s'en approcher : dessous, on s'y cognerait.
    if (viser && (h > ESCARBILLE.aiguille_m + 1 || vu)) {
      vu = true;
      const h2 = normalize(j.etat.p);
      const v = sub(es2.p, j.etat.p);
      const plan = sub(v, scale(h2, dot(v, h2)));
      const vp = sub(j.etat.v, scale(h2, dot(j.etat.v, h2)));
      const err = sub(scale(plan, 0.45), vp);
      if (length(plan) > 0.3) j.cap = normalize(plan);
      const av = dot(err, j.cap);
      // En redescendant, on retient la chute au-dessus du plateau.
      const vv = dot(j.etat.v, h2);
      c.jetpack = { x: 0, y: vv < -5 ? 0.9 : 0, z: Math.max(-1, Math.min(1, av)) };
    }
    j.pas(1 / 60, t0 + i / 60, c);
    if (j.etat.corps !== 'escarbille') break;
    apogee = Math.max(apogee, dot(sub(j.etat.p, s), n));
    pres = Math.min(pres, length(sub(es2.p, j.etat.p)));
    if (j.auSol && h > 100) break;
  }
  return { apogee, j, pres };
}

describe('Escarbille : la Bouche-catapulte', () => {
  it('les jets suivent l’horloge du lore', () => {
    for (let t = 0; t < 1320; t += 1.7) expect(f.jets!.actif(t)).toBe(monde.ev.eruption(t));
  });

  const jets = [180, 360, 540, 900, 1080];

  it.each(jets)('le jet de %i s lance le joueur au-dessus du plateau de l’Aiguille', (t) => {
    const { apogee } = bond(t, false);
    expect(apogee).toBeGreaterThan(ESCARBILLE.aiguille_m + 2);
    expect(apogee).toBeLessThan(ESCARBILLE.aiguille_m + 55);
  });

  it('debout sur l’Aiguille, on reste sur Escarbille pendant toute la boucle', () => {
    for (let t = 0; t < 1320; t += 2) {
      const w = add(
        monde.rails.position('escarbille', t),
        qRot(monde.rails.rotation('escarbille', t), es2.p),
      );
      expect(monde.champ.dominant(w, t)).toBe('escarbille');
    }
  });

  it('hors éruption, rien ne se passe', () => {
    expect(bond(420, false).apogee).toBeLessThan(2);
  });

  it.each(jets)('au jet de %i s, on se pose vivant sur l’Aiguille, près de son secret', (t) => {
    const { j, pres } = bond(t, true);
    expect(j.mort).toBeNull();
    expect(j.auSol).toBe(true);
    expect(pres).toBeLessThan(LIEUX.rayonDecouverte);
  });
});
