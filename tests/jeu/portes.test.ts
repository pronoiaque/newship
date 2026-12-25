import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import universe from '../../content/universe.json';
import type { Universe } from '../../src/content/schema';
import { Portes } from '../../src/jeu/portes';
import { Bati, Batis } from '../../src/monde/batir/batis';
import type { Plan } from '../../src/monde/batir/types';
import { Monde } from '../../src/monde/monde';
import { Joueur, commandesJoueurNeutres } from '../../src/physique/joueur';
import { type Vec3, dot, length, normalize, scale, sub, v3 } from '../../src/physics/vec3';

const monde = new Monde(universe as unknown as Universe);
const osier = monde.formes.get('osier')!;
const vrais = osier.batis!;
const maison = vrais.bati('maison-temoin')!;
const portes = new Portes(monde);
const DT = 1 / 60;

function debout(b: Bati, p: Vec3, vers: Vec3): Joueur {
  const j = new Joueur(monde, 'osier', v3(0, 400));
  j.poserSur('osier', b.versCorps(p));
  const d = sub(b.versCorps(vers), j.etat.p);
  j.cap = normalize(sub(d, scale(j.haut, dot(d, j.haut))));
  return j;
}

describe('la main sur la porte', () => {
  beforeEach(() => portes.reinitialiser());

  it('l’étiquette est sur la porte, et dit le geste', () => {
    const j = debout(maison, v3(5, 0.05, 0), v3(3.8, 0, 0));
    const o = portes.offre(j, 10)!;
    expect(o.texte).toBe('ouvrir');
    expect(length(sub(maison.versPlan(o.p), v3(3.8, 0.8, 0)))).toBeLessThan(0.8);
    expect(portes.agir(j, 10)).not.toBeNull();
    expect(maison.porte('entree').ouverture(12)).toBe(1);
    expect(portes.offre(j, 12)!.texte).toBe('fermer');
  });

  it('de loin, ou le dos tourné, rien', () => {
    expect(portes.offre(debout(maison, v3(8, 0.05, 0), v3()), 0)).toBeNull();
    expect(portes.offre(debout(maison, v3(5, 0.05, 0), v3(9)), 0)).toBeNull();
    expect(portes.agir(debout(maison, v3(5, 0.05, 0), v3(9)), 0)).toBeNull();
  });

  it('du dedans aussi, on peut fermer derrière soi puis ressortir', () => {
    maison.porte('entree').manier(0);
    const j = debout(maison, v3(2.6, 0.05, 0), v3(3.8, 0, 0));
    expect(portes.offre(j, 5)!.texte).toBe('fermer');
    portes.agir(j, 5);
    expect(maison.porte('entree').ouverture(7)).toBe(0);
    expect(portes.offre(j, 7)!.texte).toBe('ouvrir');
  });

  it('au réveil, toutes les portes sont comme au premier jour', () => {
    for (const p of maison.portes) p.manier(3);
    for (const p of maison.portes) expect(p.ouverture(10)).toBe(1);
    portes.reinitialiser();
    for (const p of maison.portes) for (const t of [0, 3, 10, 900]) expect(p.ouverture(t)).toBe(0);
  });
});

/** Une mezzanine d'essai, à la place de la maison : une échelle d'un côté, un escalier droit de l'autre. */
const MEZZANINE: Plan = {
  id: 'mezzanine',
  nom: 'essai',
  famille: 'vannier',
  pieces: [],
  elements: [
    { genre: 'plancher', nom: 'sol', contour: { forme: 'rect', de: [-5, -4], a: [5, 4] }, y: 0.02 },
    { genre: 'plancher', nom: 'haut', contour: { forme: 'rect', de: [-3.5, -2], a: [0, 2] }, y: 2.4 }, // prettier-ignore
    { genre: 'echelle', nom: 'echelle', pied: [0.06, -1], cap: 180, y0: 0.02, y1: 2.4 },
    { genre: 'escalier', nom: 'escalier', forme: 'droit', pied: [4.4, 1], cap: 180, largeur: 1, y0: 0.02, y1: 2.4, longueur: 4.4 }, // prettier-ignore
  ],
  noeuds: [],
  passages: [],
};

describe('monter à la mezzanine', () => {
  const b = new Bati(MEZZANINE, maison.pose);
  beforeEach(() => void (osier.batis = new Batis([b], osier.rayon)));
  afterAll(() => void (osier.batis = vrais));

  /** Marche droit devant (ou recule) pendant `s` secondes. */
  const avancer = (j: Joueur, s: number, y = 1): number => {
    let envol = 0;
    for (let i = 0; i < s / DT; i++) {
      const c = commandesJoueurNeutres();
      c.deplacement.y = y;
      j.pas(DT, 0, c);
      if (!j.auSol) envol++;
    }
    return envol;
  };

  it('par l’échelle, puis on redescend sans se blesser', () => {
    const j = debout(b, v3(1, 0.05, -1), v3(-3, 0, -1));
    avancer(j, 2.6);
    const haut = b.versPlan(j.etat.p);
    expect(haut.y).toBeCloseTo(2.4, 1);
    expect(haut.x).toBeLessThan(-0.2);
    // Face au vide de dos : on recule dans l'échelle.
    avancer(j, 5, -0.6);
    const bas = b.versPlan(j.etat.p);
    expect(bas.y).toBeLessThan(0.2);
    expect(j.blessure).toBe(0);
  });

  it('on tient à mi-échelle quand on lâche les touches', () => {
    const j = debout(b, v3(0.5, 0.05, -1), v3(-3, 0, -1));
    avancer(j, 1);
    const y = b.versPlan(j.etat.p).y;
    expect(y).toBeGreaterThan(0.5);
    avancer(j, 2, 0);
    expect(b.versPlan(j.etat.p).y).toBeCloseTo(y, 1);
  });

  it('par l’escalier droit, sans décoller', () => {
    const j = debout(b, v3(4.8, 0.05, 1), v3(-3, 0, 1));
    const envol = avancer(j, 1.6);
    expect(b.versPlan(j.etat.p).y).toBeCloseTo(2.4, 1);
    expect(envol).toBeLessThan(4);
  });
});
