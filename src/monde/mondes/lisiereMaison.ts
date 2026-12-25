/**
 * La maison aux quatre alvéoles (EVO-17c) : une famille de Tisserands y a vécu. Ce n'est pas un
 * monument. On y mange, on y dort, on y élève deux enfants. Le joueur n'est à sa taille que dans leur
 * chambre, et devant les premiers traits de la toise.
 */
import { LISIERE_CITE } from '../../config/valeurs';
import type { Contour, Element, Noeud, Ouverture, Passage, Plan, XYZ, XZ } from '../batir/types';
import { couvert, metierHaut, mobile, petitMetier, petitSiege, petiteCouche, petiteTable, platCommun, toise } from './lisiereMobilier'; // prettier-ignore

const M = LISIERE_CITE.maison;
const S: number = M.cellule_m;
/** Du centre d'une alvéole au milieu d'un côté. */
const A = (S * Math.sqrt(3)) / 2;
const Y = M.seuil_m;
const RAD = Math.PI / 180;

const pol = (c: XZ, r: number, a: number): XZ => [c[0] + r * Math.cos(a * RAD), c[1] + r * Math.sin(a * RAD)]; // prettier-ignore
/** Entrée au milieu du côté à 30° ; les trois chambres sur les côtés à 90, 210 et 330°. */
export const ENTREE_DEG = 30;
const C: XZ = [0, 0];
const CELLULES = {
  salle: C,
  parents: pol(C, 2 * A, 90),
  enfants: pol(C, 2 * A, 210),
  ouvrage: pol(C, 2 * A, 330),
} as const;

export function planMaison(): Plan {
  const elements: Element[] = [];
  const noeuds: Noeud[] = [];
  const passages: Passage[] = [];
  const hexagone = (c: XZ, r = S): Contour => ({ forme: 'hexagone', c, r });
  const au = (c: XZ, r: number, a: number, h = 0): XYZ => {
    const [x, z] = pol(c, r, a);
    return [x, Y + h, z];
  };
  const meuble = (nom: string, type: string, p: XYZ, cap: number): void => void elements.push({ genre: 'meuble', nom, type, p, cap }); // prettier-ignore
  /** Côté d'une alvéole, son milieu dans la direction `a`. */
  const cote = (nom: string, c: XZ, a: number, ouvertures: Ouverture[] = []): void => void elements.push({ genre: 'mur', nom, de: pol(c, S, a - 30), a: pol(c, S, a + 30), y: 0, h: Y + M.mur_m, e: 0.22, ouvertures }); // prettier-ignore
  const fenetre = (nom: string, bas = 1.25): Ouverture => ({ nom, u: S / 2, bas: Y + bas, l: 1.5, h: 1.3, forme: 'hexagone', croisillons: true }); // prettier-ignore

  // --- Le gros œuvre : quatre alvéoles, chacune sa voûte percée d'un œil de lumière ---
  const seuil = pol(C, A + 0.95, ENTREE_DEG);
  elements.push({ genre: 'plancher', nom: 'perron', contour: { forme: 'disque', c: seuil, r: 1.35 }, y: Y - 0.01, e: Y + 0.3 }); // prettier-ignore
  const sommets = new Map<string, XZ>();
  for (const [id, c] of Object.entries(CELLULES)) {
    elements.push(
      { genre: 'plancher', nom: `sol-${id}`, contour: hexagone(c), y: Y, e: Y + 0.3 },
      { genre: 'plafond', nom: `plafond-${id}`, contour: hexagone(c, S + 0.12), y: Y + M.mur_m, trous: [{ forme: 'disque', c, r: A - 0.45 }] }, // prettier-ignore
      { genre: 'toit', nom: `voute-${id}`, forme: 'voute', c, r: S + 0.05, y: Y + M.mur_m + 0.1, h: 1.5 }, // prettier-ignore
      { genre: 'tige', nom: `cle-${id}`, a: [c[0], Y + M.mur_m + 1.62, c[1]], b: [c[0], Y + M.mur_m + 1.85, c[1]], r: 0.1, matiere: 'cyan' }, // prettier-ignore
    );
    for (let k = 0; k < 6; k++) {
      const p = pol(c, S, k * 60);
      sommets.set(p.map((x) => x.toFixed(1)).join(), p);
    }
  }
  // Aucun angle vif : une colonne ronde à chaque sommet, en deux fûts pour que le sol coupe leur lumière.
  [...sommets.values()].forEach(([x, z], i) => {
    elements.push(
      { genre: 'tige', nom: `socle-${i}`, a: [x, 0, z], b: [x, Y - 0.16, z], r: 0.2 },
      { genre: 'tige', nom: `colonne-${i}`, a: [x, Y + 0.14, z], b: [x, Y + M.mur_m + 0.06, z], r: 0.2 }, // prettier-ignore
    );
  });

  const passer = (nom: string, porte: boolean): Ouverture => ({ nom, u: S / 2, bas: Y, l: 1.3, h: 2.6, forme: 'arche', ...(porte ? { porte: { genre: 'iris' } } : {}) }); // prettier-ignore
  cote('mur-entree', C, 30, [{ ...passer('entree', false), l: 1.4, porte: { genre: 'iris' } }]);
  cote('mur-parents', C, 90, [passer('porte-parents', true)]);
  cote('mur-enfants', C, 210, [passer('porte-enfants', true)]);
  cote('mur-ouvrage', C, 330, [passer('arche-ouvrage', false)]);
  cote('mur-salle-a', C, 150, [fenetre('fenetre-salle-a')]);
  cote('mur-salle-b', C, 270, [fenetre('fenetre-salle-b')]);
  for (const [id, dos] of [
    ['parents', 270],
    ['enfants', 30],
    ['ouvrage', 150],
  ] as const)
    // prettier-ignore
    for (let k = 1; k < 6; k++) {
      const a = dos + 60 * k;
      // Chez les enfants, une fenêtre est restée à leur hauteur.
      const perce = k === 3 || (id !== 'parents' && k === (id === 'enfants' ? 2 : 4));
      cote(`mur-${id}-${k}`, CELLULES[id], a, perce ? [fenetre(`fenetre-${id}-${k}`, id === 'enfants' && k === 3 ? 0.4 : 1.25)] : []); // prettier-ignore
    }

  // --- La salle : on y mange ; la place du cadet est entre celles des parents ---
  const table: XZ = pol(C, 1.35, 150);
  const sur = (r: number, a: number): XYZ => [...pol(table, r, a)].flatMap((v, i) => (i ? [Y + 1.23, v] : [v])) as unknown as XYZ; // prettier-ignore
  const pres = (r: number, a: number): XYZ => {
    const [x, z] = pol(table, r, a);
    return [x, Y, z];
  };
  meuble('table', 'table_haute', pres(0, 0), 0);
  for (const [i, a] of [25, 85, 185].entries()) {
    meuble(`siege-${i}`, 'siege_haut', pres(1.28, a), a + 180);
    elements.push(...couvert(`couvert-${i}`, sur(0.58, a), a + 180));
  }
  // Le siège du cadet : un petit siège sur une caisse, pour arriver à la table des grands.
  const rehausse = pres(1.2, 135);
  elements.push(
    { genre: 'bloc', nom: 'rehausse', p: rehausse, t: [0.55, 0.6, 0.55], cap: 135, matiere: 'ivoire', arrondi: 0.08 }, // prettier-ignore
    ...petitSiege('siege-cadet', [rehausse[0], Y + 0.6, rehausse[2]]),
    ...couvert('couvert-cadet', sur(0.56, 135), 315, true),
    ...platCommun('plat', sur(0, 0)),
  );
  // Le foyer : une bobine de fil qui rayonne, dans sa niche, et le chaudron pendu au-dessus.
  const [fx, , fz] = au(C, 2.4, 270);
  elements.push(
    { genre: 'bloc', nom: 'foyer', p: [fx, Y, fz], t: [0.7, 0.5, 1.5], cap: 90, matiere: 'nacre', arrondi: 0.14 }, // prettier-ignore
    { genre: 'tige', nom: 'foyer-fil', a: [fx, Y + 0.62, fz], b: [fx, Y + 0.72, fz], r: 0.16, matiere: 'resine' }, // prettier-ignore
    { genre: 'toit', nom: 'chaudron', forme: 'cone', c: [fx, fz], r: 0.32, y: Y + 1.35, h: -0.3, e: 0.05, matiere: 'cyan' }, // prettier-ignore
    { genre: 'tige', nom: 'chaudron-fil', a: [fx, Y + 1.1, fz], b: [fx, Y + 3.2, fz], r: 0.015, matiere: 'nacre' }, // prettier-ignore
  );
  elements.push(...toise('toise', au(C, 2.78, 74), 254));
  meuble('salle-lampe', 'lampe_fil', au(C, 2.8, 300), 0);

  // --- Chez les parents : deux couches, de part et d'autre du passage ---
  const P = CELLULES.parents;
  meuble('couche-a', 'couche', au(P, 1.75, 42), 270);
  meuble('couche-b', 'couche', au(P, 1.75, 138), 270);
  meuble('parents-lampe', 'lampe_fil', au(P, 2.6, 180), 0);
  meuble('parents-rayons', 'rayonnage', au(P, 2.6, 330), 150);

  // --- Chez les enfants : deux petites couches, un jeu en cours, un premier métier ---
  const E = CELLULES.enfants;
  elements.push(
    ...petiteCouche('lit-aine', au(E, 2.1, 285), 105),
    ...petiteCouche('lit-cadet', au(E, 2.05, 255), 75),
    ...mobile('mobile', [E[0] + 0.55, Y + 3.3, E[1] - 1.95]),
    ...petiteTable('jeu-table', au(E, 1.2, 160)),
    ...petitSiege('jeu-siege-a', au(E, 2, 150)),
    ...petitSiege('jeu-siege-b', au(E, 0.75, 110)),
    ...couvert('gouter', au(E, 1.05, 160, 0.46), 0, true),
    ...petitMetier('petit-metier', au(E, 2.35, 90), 270),
  );
  meuble('enfants-lampe', 'lampe_fil', au(E, 2.75, 190), 0);

  // --- L'ouvrage : le grand métier, sous sa fenêtre ---
  const V = CELLULES.ouvrage;
  elements.push(...metierHaut('metier', au(V, 1.5, 330), 150));
  meuble('ouvrage-siege', 'siege_haut', au(V, 0.75, 300), 330);
  meuble('ouvrage-rayons', 'rayonnage', au(V, 2.6, 30), 210);
  meuble('ouvrage-lampe', 'lampe_fil', au(V, 2.6, 240), 0);

  noeuds.push(
    { id: 'rue', p: [pol(C, A + 3.4, 30)[0], 0, pol(C, A + 3.4, 30)[1]] },
    { id: 'perron', p: [seuil[0], Y, seuil[1]] },
    { id: 'salle', p: au(C, 1.6, 45) },
    { id: 'coin', p: au(C, 1.5, 226) },
    { id: 'parents', p: au(P, 0.9, 270) },
    { id: 'enfants', p: au(E, 0.7, 30) },
    { id: 'ouvrage', p: au(V, 1, 150) },
    { id: 'milieu', p: au(C, 0.5, 300) },
  );
  passages.push(
    { de: 'rue', vers: 'perron', saut: true },
    { de: 'perron', vers: 'entree.av' },
    { de: 'entree.ar', vers: 'salle' },
    { de: 'salle', vers: 'porte-parents.ar' },
    { de: 'salle', vers: 'milieu' },
    { de: 'milieu', vers: 'coin' },
    { de: 'coin', vers: 'porte-enfants.ar' },
    { de: 'milieu', vers: 'ouvrage' },
    { de: 'porte-parents.av', vers: 'parents' },
    { de: 'porte-enfants.av', vers: 'enfants' },
  );
  return {
    id: 'maison-alveoles',
    nom: 'La maison aux quatre alvéoles',
    famille: 'tisserand',
    pieces: (
      [
        ['salle', 'La salle'],
        ['parents', 'La chambre des parents'],
        ['enfants', 'La chambre des enfants'],
        ['ouvrage', 'La pièce de l’ouvrage'],
      ] as const
    ).map(([id, nom]) => ({ id, nom, contour: hexagone(CELLULES[id]), y0: Y - 0.1, y1: Y + 5 })),
    elements,
    noeuds,
    passages,
  };
}
