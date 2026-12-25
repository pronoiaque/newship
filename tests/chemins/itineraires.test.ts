import { describe, expect, it } from 'vitest';
import fichier from '../../content/itineraires.json';
import universe from '../../content/universe.json';
import { JOUEUR, SUPPORTS } from '../../src/config/valeurs';
import type { Universe } from '../../src/content/schema';
import { Suiveur } from '../../src/jeu/itineraires';
import { poserLieux } from '../../src/jeu/lieux';
import { premiereRupture } from '../../src/monde/chemins/explorateur';
import { type FichierItineraires, versVec } from '../../src/monde/chemins/itineraires';
import { TYPES_PASSAGE } from '../../src/monde/chemins/passages';
import { Monde } from '../../src/monde/monde';
import { placerSupports, supportAPortee } from '../../src/monde/supports';
import { Joueur } from '../../src/physique/joueur';
import { add, length, normalize, scale, sub } from '../../src/physics/vec3';
import { aller, noeudDevant } from '../monde/visite';

const u = universe as unknown as Universe;
const monde = new Monde(u);
const { itineraires } = fichier as unknown as FichierItineraires;
const supports = placerSupports(poserLieux(u, monde), (c) => monde.formes.get(c));
const H = 1 / 60;

describe('itinéraires (EVO-06 S5)', () => {
  it('les douze lieux d’Osier ont le leur, aux types du catalogue', () => {
    for (const l of u.lieux.filter((x) => x.corps === 'osier'))
      expect(
        itineraires.some((i) => i.lieu === l.id),
        l.id,
      ).toBe(true);
    for (const i of itineraires)
      for (const t of i.troncons) expect(TYPES_PASSAGE[t.type], i.id).toBeDefined();
    const os3 = itineraires.find((i) => i.id === 'os3')!;
    expect(os3.troncons.map((t) => t.type)).toEqual(expect.arrayContaining(['canyon', 'puits']));
  });

  it.each(itineraires.map((i) => [i.id, i] as const))(
    'niveau 1 : %s est praticable et sans trou',
    (_, it) => {
      const forme = monde.formes.get(it.corps)!;
      let fin = versVec(it.troncons[0]!.pts[0]!);
      for (const t of it.troncons) {
        const pts = t.pts.map(versVec);
        expect(length(sub(pts[0]!, fin)), t.nom).toBeLessThan(2.6);
        if (!t.transport) expect(premiereRupture(forme, pts), t.nom).toBe(-1);
        fin = pts[pts.length - 1]!;
      }
    },
  );

  it.each(itineraires.map((i) => [i.id, i] as const))(
    'niveau 2 : le scaphandre parcourt %s et peut lire le secret',
    (_, it) => {
      const s = new Suiveur(it);
      const j = new Joueur(monde, it.corps, add(s.depart, scale(normalize(s.depart), 0.05)));
      let t = 100;
      let o2 = JOUEUR.o2_s as number;
      const max = (it.longueur_m / JOUEUR.marche) * 2 + 20;
      while (s.etat === 'en-route' && t < 100 + max) {
        j.pas(H, (t += H), s.commandes(j, H));
        o2 = Math.min(o2, j.o2);
        if (j.mort) break;
      }
      expect(j.mort).toBeNull();
      expect(s.etat, `arrêté au point ${s.avancement.join(' / ')}`).toBe('arrive');
      expect(j.blessure).toBe(0);
      expect(o2).toBeGreaterThan(JOUEUR.o2_s * 0.25);
      // Le secret d'une demeure est derrière la porte : on finit le chemin par l'intérieur.
      const dedans = monde.formes
        .get(it.corps)!
        .batis?.tous.find((b) => b.c.plan.secrets?.some((x) => x.lieu === it.lieu));
      if (dedans)
        aller(dedans, j, 'entree.av', noeudDevant(dedans, supports.find((x) => x.lieu === it.lieu)!), t); // prettier-ignore
      if (it.lieu)
        expect(supportAPortee(supports, it.corps, j.etat.p, () => SUPPORTS.portee_m)?.lieu).toBe(
          it.lieu,
        );
    },
  );
});
