import { beforeEach, describe, expect, it } from 'vitest';
import { DEMEURES_REFLUX } from '../../src/config/valeurs';
import { pan } from '../../src/monde/mondes/refluxBibliotheque';
import { type Vec3, v3 } from '../../src/physics/vec3';
import { Visiteur, demeures, portes } from './refluxVisite';

/** Vingt instants, de la première à la dernière minute de la boucle. */
const INSTANTS = Array.from({ length: 20 }, (_, i) => 5 + i * 66);
const { biblio, maison, chambre } = demeures;
const B = DEMEURES_REFLUX.biblio;
beforeEach(() => portes.reinitialiser());

/** Du vide central, puis par la porte : à toute heure, c'est la sortie de la Bibliothèque. */
const dehors = [v3(2, 0.02, 0.4), v3(4.6, 0.02, 0), v3(7.4, 0.02, 0)];

describe('Reflux : à toute heure, on ressort de chaque pièce', () => {
  it.each(INSTANTS)('Bibliothèque, à %i s, de chaque niveau bâti', (t) => {
    const departs: [string, Vec3[]][] = [['la salle', [v3(-3.2, 0.02, -1.6), v3(0.9, 0.02, -2.8)]]];
    // En haut, on peut toujours sauter dans le vide central : 5,4 m ne blessent pas, 10,8 m un peu.
    if (t > B.milieu_s[1]) departs.push(['le milieu', [pan(1, 1), v3(2.2, 0, 1.2)]]);
    if (t > B.debut_s[1]) departs.push(['le haut', [pan(2, 2), v3(1.7, 0, 1.6)]]);
    for (const [nom, l] of departs) {
      const v = new Visiteur(biblio, l[0]!, t);
      v.vers(l[1]!, 3);
      for (const p of dehors) expect(v.vers(p), `${nom} : ${JSON.stringify(p)}, resté en ${JSON.stringify(v.ici)}`).toBe(true); // prettier-ignore
      expect(v.j.mort).toBeNull();
    }
  });

  // La maison et la Chambre ont des portes : on part toutes portes fermées.
  const fermer = (t: number): void => {
    for (const b of [maison, chambre]) for (const p of b.portes) p.ordonner(t - 5, false);
  };

  it.each(INSTANTS)('maison et Chambre de lecture, à %i s, portes fermées', (t) => {
    fermer(t);
    for (const [b, de] of [
      [maison, 'chambre'],
      [maison, 'metier'],
      [chambre, 'lecteur'],
    ] as const) {
      const n = b.c.noeuds.find((x) => x.id === de)!;
      const v = new Visiteur(b, v3(...n.p), t);
      expect(v.suivre(de, 'entree.av'), de).toBeNull();
      expect(b.piece(v.j.oeil())).toBeNull();
      expect(v.j.blessure).toBe(0);
    }
  });
});
