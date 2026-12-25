/**
 * La Cité givrée (EVO-17c), en deux plans qui partagent le même axe. `planTour` : la tour habitée,
 * quatre étages au-dessus de sa salle commune, le dernier au ras de la glace ; une passerelle la
 * relie à sa voisine. `planBasse` : trois étages sous elle, jamais dégelés, jusqu'à la Cité basse.
 *
 * Partout, le même geste : une rampe en hélice entre deux murs ronds, et des pièces au cœur.
 */
import { LISIERE_CITE } from '../../config/valeurs';
import type { Element, Noeud, Ouverture, Passage, Plan, XYZ, XZ } from '../batir/types';
import { couvert, malle, metierHaut, petitSiege, petiteTable, platCommun, toise } from './lisiereMobilier'; // prettier-ignore

const T = LISIERE_CITE.tour;
/** Bords de la rampe, entre le mur du cœur et celui du dehors. */
const R0 = T.coeur_m + 0.1;
const R1 = T.rayon_m - T.mur_m / 2;
const O: XZ = [0, 0];
/** Le mur rond commence ici : ses ouvertures se disent entre cet angle et un tour plus loin. */
const COUTURE = -150;
/** Palier : demi-angle laissé plat devant une porte ; part de la rampe où l'on toucherait le plafond. */
const PALIER = 15;
const TREMIE = 150;
/** Le balcon s'ouvre vers le Camp de Vime : c'est de là que l'on vient, sur la glace. */
const BALCON = 172;

const RAD = Math.PI / 180;
export const autour = (r: number, a: number, y: number): XYZ => [r * Math.cos(a * RAD), y, r * Math.sin(a * RAD)]; // prettier-ignore
/** Le même point, vu de dessus. */
export const auPlan = (r: number, a: number): XZ => [r * Math.cos(a * RAD), r * Math.sin(a * RAD)];
const dans = (a: number): number => ((((a - COUTURE) % 360) + 360) % 360) + COUTURE;

interface Niveau {
  /** Hauteur du sol, angle du palier et de sa porte. */
  y: number;
  a: number;
}
interface Rampe {
  nom: string;
  a0: number;
  a1: number;
  y0: number;
  y1: number;
}

/** Rampe d'un palier au suivant : un tour, moins les deux paliers. */
function rampe(nom: string, de: Niveau, vers: Niveau): Rampe {
  const a0 = de.a + PALIER;
  let tour = (((vers.a - de.a) % 360) + 360) % 360;
  // Un palier décalé demande un peu plus d'un tour : jamais moins, la pente y serait trop forte.
  if (tour < 250) tour += 360;
  return { nom, a0, a1: a0 + tour - 2 * PALIER, y0: de.y, y1: vers.y };
}
const vis = (r: Rampe): Element => ({ genre: 'escalier', nom: r.nom, forme: 'helice', c: O, r0: R0, r1: R1 + 0.02, a0: r.a0, a1: r.a1, y0: r.y0, y1: r.y1, marche_m: 0.06, plein: false }); // prettier-ignore
const palier = (nom: string, n: Niveau): Element => ({ genre: 'plancher', nom, contour: { forme: 'secteur', c: O, r0: R0 - 0.12, r1: R1 + 0.02, a0: n.a - PALIER - 0.5, a1: n.a + PALIER + 0.5 }, y: n.y, e: 0.2 }); // prettier-ignore
const rond = (nom: string, y: number, r: number): Element => ({ genre: 'plancher', nom, contour: { forme: 'disque', c: O, r }, y, e: 0.2 }); // prettier-ignore
const lampe = (nom: string, p: XYZ): Element => ({ genre: 'meuble', nom, type: 'lampe_fil', p, cap: 0 }); // prettier-ignore
const meuble = (nom: string, type: string, p: XYZ, cap: number): Element => ({ genre: 'meuble', nom, type, p, cap }); // prettier-ignore

/** Porte ronde du cœur : elle glisse dans la pièce, jamais sur la rampe. */
const porteCoeur = (nom: string, n: Niveau, battant = true): Ouverture => ({ nom, a: dans(n.a), bas: 0, l: 1.35, h: 2.7, forme: 'arche', ...(battant ? { porte: { genre: 'coulissante', vers: -1, cote: 1 } } : {}) }); // prettier-ignore
/** Mur rond, un tour complet, d'un seul étage : ses portes se disent depuis son pied. */
const anneau = (nom: string, r: number, e: number, y: number, h: number, ouvertures: Ouverture[]): Element => ({ genre: 'murCourbe', nom, c: O, r, a0: COUTURE, a1: COUTURE + 360, y, h, e, ouvertures }); // prettier-ignore

/** Nœuds d'un palier : devant la porte du cœur, et le lien avec les rampes qui y touchent. */
function relier(
  noeuds: Noeud[],
  passages: Passage[],
  id: string,
  n: Niveau,
  rampes: string[],
): void {
  // prettier-ignore
  noeuds.push({ id, p: autour((R0 + R1) / 2, n.a, n.y) });
  for (const r of rampes) passages.push({ de: id, vers: r });
}

/** Ce que la tour doit savoir de sa voisine, dans son propre repère. */
export interface Voisine {
  /** Angle (degrés) et distance (m) de son axe. */
  a: number;
  d: number;
}

export function planTour(voisine: Voisine): Plan {
  const niveaux: Niveau[] = [0, 0, 0, voisine.a, voisine.a].map((a, k) => ({ y: k * T.etage_m, a })); // prettier-ignore
  const [n0, n1, n2, n3, n4] = niveaux as [Niveau, Niveau, Niveau, Niveau, Niveau];
  const rampes = [rampe('rampe-1', n0, n1), rampe('rampe-2', n1, n2), rampe('rampe-3', n2, n3), rampe('rampe-4', n3, n4)]; // prettier-ignore
  const haut = n4.y;

  // Des fenêtres suivent la rampe : quatre par tour, à hauteur d'épaule de Tisserand.
  const fenetres = (k: number): Ouverture[] => {
    const r = rampes[k]!;
    return [0.09, 0.26, 0.44, 0.62].map((u, i) => ({ nom: `fenetre-${k + 1}${'abcd'[i]}`, a: dans(r.a0 + (r.a1 - r.a0) * u), bas: (r.y1 - r.y0) * u + 0.7, l: 1.3, h: 1.5, forme: 'hexagone', croisillons: true })); // prettier-ignore
  };
  const noeuds: Noeud[] = [];
  const passages: Passage[] = [];
  relier(noeuds, passages, 'palier-0', n0, ['rampe-1.bas']);
  relier(noeuds, passages, 'palier-1', n1, ['rampe-1.haut', 'rampe-2.bas']);
  relier(noeuds, passages, 'palier-2', n2, ['rampe-2.haut', 'rampe-3.bas']);
  relier(noeuds, passages, 'palier-3', n3, ['rampe-3.haut', 'rampe-4.bas']);
  relier(noeuds, passages, 'palier-4', n4, ['rampe-4.haut']);

  // La passerelle, et le belvédère au sommet de la voisine.
  const [ux, uz] = [Math.cos(n3.a * RAD), Math.sin(n3.a * RAD)];
  const long = (s: number, c: number, y = n3.y): XYZ => [ux * s - uz * c, y, uz * s + ux * c];
  const plat = (s: number, c: number): XZ => [ux * s - uz * c, uz * s + ux * c];
  const [p0, p1, l] = [T.rayon_m + 0.05, voisine.d - T.belvedere_m + 0.25, T.passerelle_m / 2];
  const B: XZ = plat(voisine.d, 0);
  const auB = (r: number, a: number, h: number): XYZ => {
    const [x, , z] = autour(r, n3.a + a, 0);
    return [B[0] + x, n3.y + h, B[1] + z];
  };
  const travees = Math.round((p1 - p0) / 2);
  const passerelle: Element[] = [
    { genre: 'plancher', nom: 'passerelle', contour: { forme: 'points', points: [plat(p0, -l), plat(p1, -l), plat(p1, l), plat(p0, l)] }, y: n3.y, e: 0.16, matiere: 'nacre' }, // prettier-ignore
    ...[-1, 1].flatMap((s): Element[] => [
      // La main courante est à 1,3 m : le joueur passe la tête entre elle et la lisse.
      ...[0.45, 0.85, 1.3].map((h, i): Element => ({ genre: 'tige', nom: `lisse${s}${i}`, a: long(p0 + 0.35, s * (l - 0.05), n3.y + h), b: long(p1, s * (l - 0.05), n3.y + h), r: i === 2 ? 0.05 : 0.03, matiere: i === 2 ? 'ivoire' : 'cyan' })), // prettier-ignore
      ...Array.from({ length: travees }, (_, i): Element => {
        const x = p0 + 0.4 + ((p1 - p0 - 0.5) * i) / (travees - 1);
        return { genre: 'tige', nom: `poteau${s}${i}`, a: long(x, s * (l - 0.05)), b: long(x, s * (l - 0.05), n3.y + 1.3), r: 0.045, matiere: 'ivoire' }; // prettier-ignore
      }),
    ]),
    { genre: 'plancher', nom: 'belvedere', contour: { forme: 'disque', c: B, r: T.belvedere_m }, y: n3.y, e: 0.2 }, // prettier-ignore
    { genre: 'murCourbe', nom: 'belvedere-garde', c: B, r: T.belvedere_m - 0.08, a0: n3.a - 180 + 20, a1: n3.a + 180 - 20, y: n3.y, h: 0.8, e: 0.1 }, // prettier-ignore
    { genre: 'toit', nom: 'belvedere-toit', forme: 'voute', c: B, r: T.belvedere_m + 0.25, y: n3.y + 2.75, h: 1.3 }, // prettier-ignore
    // Le nid d'où les enfants guettaient l'aube : tout y est à leur taille.
    ...petiteTable('guet-table', auB(0.9, 35, 0)),
    ...petitSiege('guet-siege-a', auB(1.7, 20, 0)),
    ...petitSiege('guet-siege-b', auB(1.55, 65, 0)),
    ...couvert('guet-bol', auB(0.75, 30, 0.46), 0, true),
    lampe('guet-lampe', auB(1.9, -75, 0)),
  ];
  noeuds.push(
    { id: 'pont-depart', p: long(p0 + 1, 0) },
    { id: 'pont-arrivee', p: long(p1 - 0.5, 0) },
    { id: 'belvedere', p: auB(0.6, 180, 0) },
  );
  passages.push(
    { de: 'palier-3', vers: 'porte-pont.ar' },
    { de: 'porte-pont.av', vers: 'pont-depart' },
    { de: 'pont-depart', vers: 'pont-arrivee' },
    { de: 'pont-arrivee', vers: 'belvedere' },
  );

  // Pièces du cœur : un nœud au milieu, relié à la porte.
  for (const [id, porte, n] of [
    ['commune', null, n0],
    ['refectoire', 'porte-refectoire', n1],
    ['dortoir', 'porte-dortoir', n2],
    ['atelier', 'porte-atelier', n3],
  ] as const) {
    noeuds.push({ id, p: autour(0.5, n.a, n.y) });
    const palierId = `palier-${n.y / T.etage_m}`;
    if (porte)
      passages.push({ de: palierId, vers: `${porte}.av` }, { de: `${porte}.ar`, vers: id }); // prettier-ignore
    else passages.push({ de: palierId, vers: id });
  }
  noeuds.push({ id: 'veille', p: autour(1.2, 130, haut) }, { id: 'balcon', p: autour(7.2, BALCON, haut) }); // prettier-ignore
  passages.push(
    { de: 'palier-0', vers: 'entree.ar' },
    { de: 'palier-4', vers: 'veille' },
    { de: 'veille', vers: 'porte-balcon.ar' },
    { de: 'porte-balcon.av', vers: 'balcon' },
  );

  const trou = (r: Rampe): { a0: number; a1: number } => ({ a0: r.a1 - TREMIE, a1: r.a1 });
  const tremie = trou(rampes[3]!);
  /** Point à `r` mètres de l'axe dans la direction du balcon, `c` mètres de côté. */
  const tourne = (r: number, c: number): XZ => {
    const [ux, uz] = auPlan(1, BALCON);
    return [ux * r - uz * c, uz * r + ux * c];
  };
  const couches = [120, 240].flatMap((a) => [-21, 21].map((d) => a + d));
  const coeurPiece = (id: string, nom: string, n: Niveau): Plan['pieces'][number] => ({ id, nom, contour: { forme: 'disque', c: O, r: T.coeur_m }, y0: n.y - 0.1, y1: n.y + T.etage_m - 0.12 }); // prettier-ignore
  return {
    id: 'cite-tour',
    nom: 'La tour habitée',
    famille: 'tisserand',
    pieces: [
      coeurPiece('commune', 'La salle commune', n0),
      coeurPiece('refectoire', 'Le réfectoire', n1),
      coeurPiece('dortoir', 'Les couches', n2),
      coeurPiece('atelier', 'L’atelier', n3),
      { id: 'veille', nom: 'La salle de veille', contour: { forme: 'disque', c: O, r: T.rayon_m }, y0: haut - 0.1, y1: haut + 8 }, // prettier-ignore
      { id: 'vis', nom: 'La rampe', contour: { forme: 'disque', c: O, r: T.rayon_m }, y0: -0.1, y1: haut - 0.1 }, // prettier-ignore
    ],
    elements: [
      // --- Les deux murs ronds, et la rampe entre eux ---
      ...[0, 1, 2, 3].map((k) => anneau(`mur-${k + 1}`, T.rayon_m, T.mur_m, k * T.etage_m, T.etage_m, [
        ...fenetres(k),
        ...(k === 0 ? [{ nom: 'entree', a: 0, bas: 0, l: 1.6, h: 3, forme: 'arche', porte: { genre: 'coulissante', vers: 1, cote: 1 } } as const] : []),
        ...(k === 3 ? [{ nom: 'porte-pont', a: dans(n3.a), bas: 0, l: 1.4, h: 2.8, forme: 'arche', porte: { genre: 'coulissante', vers: 1, cote: -1 } } as const] : []),
      ])),
      ...([['seuil-commune', n0], ['porte-refectoire', n1], ['porte-dortoir', n2], ['porte-atelier', n3]] as const).map(([nom, n], k) =>
        anneau(`coeur-${k + 1}`, T.coeur_m, 0.2, n.y, T.etage_m - (k === 3 ? 0.2 : 0), [porteCoeur(nom, n, k > 0)])),
      ...rampes.map(vis),
      { genre: 'plancher', nom: 'sol', contour: { forme: 'disque', c: O, r: T.rayon_m }, y: 0, e: 0.3, trous: [{ forme: 'secteur', c: O, r0: R0 - 0.05, r1: R1, a0: -PALIER - TREMIE, a1: -PALIER }] },
      // Sous la première rampe, rien ne passe : une cloison ferme le bout de la trémie.
      { genre: 'mur', nom: 'bout-tremie', de: auPlan(R0, -PALIER - TREMIE - 1), a: auPlan(R1, -PALIER - TREMIE - 1), y: 0, h: 2.9, e: 0.12 },
      ...[n1, n2, n3].flatMap((n, k) => [rond(`etage-${k + 1}`, n.y, R0 - 0.02), palier(`palier-${k + 1}`, n)]),
      // --- La salle commune : on s'y assied en rond avant de monter ---
      lampe('commune-lampe', [-1.4, 0, 0]),
      ...[95, 140, 180, 220, 265].map((a, i) => meuble(`commune-siege-${i}`, 'siege_haut', autour(3.1, a, 0), a + 180)),
      // --- Le réfectoire : deux tables, un rayonnage ---
      meuble('table-a', 'table_haute', autour(2.1, 105, n1.y), 0),
      meuble('table-b', 'table_haute', autour(2.1, 255, n1.y), 0),
      ...[70, 118, 150, 210, 242, 290].map((a, i) => meuble(`refectoire-siege-${i}`, 'siege_haut', autour(i % 3 === 1 ? 3.45 : 3.1, a, n1.y), a + 180)),
      ...platCommun('refectoire-plat', autour(2.1, 105, n1.y + 1.23)),
      meuble('refectoire-rayons', 'rayonnage', autour(3.6, 180, n1.y), 0),
      lampe('refectoire-lampe', autour(1.8, 180, n1.y)),
      // --- Les couches : trois alvéoles autour d'un centre libre ---
      ...[60, 180, 300].map((a, i): Element => ({ genre: 'mur', nom: `alveole-${i}`, de: auPlan(1.45, a), a: auPlan(T.coeur_m - 0.08, a), y: n2.y, h: 2.7, e: 0.14, matiere: 'treillis' })),
      ...[60, 180, 300].map((a, i): Element => ({ genre: 'tige', nom: `alveole-bout-${i}`, a: autour(1.45, a, n2.y + 0.05), b: autour(1.45, a, n2.y + 2.75), r: 0.12 })),
      ...couches.map((a, i) => meuble(`couche-${i}`, 'couche', autour(2.72, a, n2.y), a + 180)),
      lampe('dortoir-lampe-a', autour(3.7, 120, n2.y)),
      lampe('dortoir-lampe-b', autour(3.7, 240, n2.y)),
      ...malle('dortoir-malle', autour(3.45, 42, n2.y), 222),
      // --- L'atelier : le grand métier face à la porte ---
      ...metierHaut('grand-metier', autour(2.5, n3.a + 180, n3.y), n3.a),
      meuble('atelier-pupitre', 'pupitre', autour(2.7, n3.a + 95, n3.y), n3.a + 275),
      meuble('atelier-siege', 'siege_haut', autour(1.15, n3.a + 205, n3.y), n3.a + 180),
      meuble('atelier-rayons', 'rayonnage', autour(3.6, n3.a - 95, n3.y), n3.a + 85),
      lampe('atelier-lampe', autour(3, n3.a + 135, n3.y)),
      // --- La salle de veille, au ras de la glace : on y regardait passer l'aube ---
      { genre: 'plancher', nom: 'veille-sol', contour: { forme: 'disque', c: O, r: T.rayon_m }, y: haut, e: 0.2, trous: [{ forme: 'secteur', c: O, r0: R0 - 0.05, r1: R1, ...tremie }] },
      { genre: 'murCourbe', nom: 'veille-garde', c: O, r: R0 - 0.1, ...tremie, y: haut, h: 1.1, e: 0.1 },
      { genre: 'mur', nom: 'veille-garde-bout', de: auPlan(R0 - 0.1, tremie.a0), a: auPlan(R1, tremie.a0), y: haut, h: 1.1, e: 0.1 },
      { genre: 'murCourbe', nom: 'veille-mur', c: O, r: T.rayon_m, a0: COUTURE, a1: COUTURE + 360, y: haut, h: 3.2, e: 0.3,
        ouvertures: [
          { nom: 'porte-balcon', a: BALCON, bas: 0, l: 1.5, h: 2.8, forme: 'arche', porte: { genre: 'coulissante', vers: 1, cote: 1, ouverte: true } },
          ...[-125, -87, -49, -11, 27, 65, 103, 137].map((a, i) => ({ nom: `veille-fenetre-${i}`, a: dans(a), bas: 0.75, l: 1.9, h: 1.9, forme: 'hexagone' as const, croisillons: true })),
        ],
      },
      { genre: 'toit', nom: 'coupole', forme: 'voute', c: O, r: T.rayon_m + 0.35, y: haut + 3.2, h: 3.6 },
      { genre: 'tige', nom: 'fleche', a: [0, haut + 6.8, 0], b: [0, haut + 10, 0], r: 0.09 },
      { genre: 'tige', nom: 'feu', a: [0, haut + 10.1, 0], b: [0, haut + 10.5, 0], r: 0.2, matiere: 'fil' },
      ...[96, 128].map((a, i) => meuble(`veille-siege-${i}`, 'siege_haut', autour(4.5, a, haut), a)),
      meuble('veille-pupitre', 'pupitre', autour(2.4, 235, haut), 55),
      meuble('veille-rayons', 'rayonnage', autour(4.9, 212, haut), 32),
      lampe('veille-lampe', autour(2.6, -60, haut)),
      // --- Le balcon : au réveil, la glace arrive à son bord ---
      { genre: 'plancher', nom: 'balcon', contour: { forme: 'disque', c: O, r: T.balcon_m }, y: haut, e: 0.24, trous: [{ forme: 'disque', c: O, r: T.rayon_m + 0.02 }] },
      { genre: 'murCourbe', nom: 'balcon-garde', c: O, r: T.balcon_m - 0.1, a0: BALCON + 7, a1: BALCON + 353, y: haut, h: 0.75, e: 0.1 },
      ...[-9, 9].map((a, i): Element => ({ genre: 'tige', nom: `balcon-borne-${i}`, a: autour(T.balcon_m - 0.1, BALCON + a, haut + 0.8), b: autour(T.balcon_m - 0.1, BALCON + a, haut + 1.5), r: 0.07, matiere: 'fil' })),
      // Le débarcadère : il enjambe le creux que la tour fait dans la glace, et finit posé sur elle.
      { genre: 'plancher', nom: 'debarcadere', contour: { forme: 'points', points: [[8.1, -0.8], [12.4, -0.8], [12.4, 0.8], [8.1, 0.8]].map(([r, c]) => tourne(r!, c!)) }, y: haut, e: 0.16, matiere: 'nacre' },
      ...[-0.55, 0.55].map((c, i): Element => {
        const [[x0, z0], [x1, z1]] = [tourne(12, c), tourne(6.2, c)];
        return { genre: 'tige', nom: `jambe-${i}`, a: [x0, haut - 0.2, z0], b: [x1, haut - 4, z1], r: 0.09, matiere: 'ivoire' };
      }),
      ...passerelle,
    ], // prettier-ignore
    noeuds,
    passages,
  };
}

/** Les étages restés sous le sol ; `profondeur` : de la rue au plancher de la Cité basse. */
export function planBasse(profondeur: number): Plan {
  const d = profondeur / 3;
  const niveaux: Niveau[] = [0, 1, 2, 3].map((k) => ({ y: -k * d, a: 0 }));
  const [n0, s1, s2, s3] = niveaux as [Niveau, Niveau, Niveau, Niveau];
  const rampes = [rampe('descente-3', s3, s2), rampe('descente-2', s2, s1), rampe('descente-1', s1, n0)]; // prettier-ignore
  const pied = s3.y;
  const noeuds: Noeud[] = [
    { id: 'table-mise', p: autour(0.3, 0, s1.y) },
    { id: 'metier', p: autour(0.5, 0, s2.y) },
    { id: 'depart', p: autour(0.5, 0, s3.y) },
    { id: 'rue-basse', p: autour(T.rayon_m + 1.2, 0, s3.y) },
  ];
  const passages: Passage[] = [
    { de: 'palier-1', vers: 'porte-table.av' },
    { de: 'porte-table.ar', vers: 'table-mise' },
    { de: 'palier-2', vers: 'porte-metier.av' },
    { de: 'porte-metier.ar', vers: 'metier' },
    { de: 'palier-3', vers: 'depart' },
    { de: 'palier-3', vers: 'rue-basse' },
  ];
  relier(noeuds, passages, 'palier-1', s1, ['descente-2.haut', 'descente-1.bas']);
  relier(noeuds, passages, 'palier-2', s2, ['descente-3.haut', 'descente-2.bas']);
  relier(noeuds, passages, 'palier-3', s3, ['descente-3.bas']);

  const piece = (id: string, nom: string, n: Niveau): Plan['pieces'][number] => ({ id, nom, contour: { forme: 'disque', c: O, r: T.coeur_m }, y0: n.y - 0.1, y1: n.y + d - 0.12 }); // prettier-ignore
  const table = autour(1.75, 180, s1.y);
  const dessus = (r: number, a: number): XYZ => [table[0] + r * Math.cos(a * RAD), s1.y + 1.23, r * Math.sin(a * RAD)]; // prettier-ignore
  const siege = (nom: string, r: number, a: number): Element => meuble(nom, 'siege_haut', [table[0] + r * Math.cos(a * RAD), s1.y, r * Math.sin(a * RAD)], a + 180); // prettier-ignore
  return {
    id: 'cite-basse',
    nom: 'La Cité basse',
    famille: 'tisserand',
    pieces: [
      piece('salle-mise', 'La salle à la table mise', s1),
      piece('atelier-arrete', 'L’atelier arrêté', s2),
      piece('salle-du-depart', 'La salle du départ', s3),
      { id: 'descente', nom: 'La descente', contour: { forme: 'disque', c: O, r: T.rayon_m }, y0: pied - 0.1, y1: -0.25 }, // prettier-ignore
    ],
    elements: [
      anneau('mur-bas', T.rayon_m, T.mur_m, pied, profondeur - 0.3, [{ nom: 'rue', a: 0, bas: 0, l: 2, h: 2.7, forme: 'arche' }]),
      ...([['seuil-depart', s3], ['porte-metier', s2], ['porte-table', s1]] as const).map(([nom, n], k) =>
        anneau(`coeur-bas-${k + 1}`, T.coeur_m, 0.2, n.y, d - (k === 2 ? 0.2 : 0), [porteCoeur(nom, n, k > 0)])),
      ...rampes.map(vis),
      rond('fond', s3.y, T.rayon_m + 0.1),
      ...[s1, s2].flatMap((n, k) => [rond(`dessous-${k + 1}`, n.y, R0 - 0.02), palier(`palier-bas-${k + 1}`, n)]),
      // Des veilleuses de fil tout au long de la descente : elles brûlent encore.
      ...rampes.flatMap((r, k) => [0.2, 0.5, 0.8].map((u, i): Element => {
        const [a, y] = [r.a0 + (r.a1 - r.a0) * u, r.y0 + (r.y1 - r.y0) * u + 1.7];
        return { genre: 'tige', nom: `veilleuse-${k}${i}`, a: autour(R1 - 0.03, a, y), b: autour(R1 - 0.03, a, y + 0.3), r: 0.06, matiere: 'fil' };
      })),
      // --- La table mise : quatre grands couverts, un petit ; un siège est resté repoussé ---
      meuble('table', 'table_haute', table, 0),
      ...[90, 180, 270].map((a) => siege(`siege-${a}`, 1.3, a)),
      siege('siege-repousse', 1.95, 318),
      ...petitSiege('siege-enfant', [table[0] + 1.05, s1.y, 0.75]),
      ...[90, 180, 270, 318].flatMap((a) => couvert(`couvert-${a}`, dessus(0.58, a), a + 180)),
      ...couvert('couvert-enfant', dessus(0.6, 35), 215, true),
      ...platCommun('plat', dessus(0, 0)),
      lampe('salle-lampe', autour(3.3, 235, s1.y)),
      meuble('salle-rayons', 'rayonnage', autour(3.6, 120, s1.y), 300),
      // --- Le métier en plein ouvrage, la navette arrêtée dans la chaîne ---
      ...metierHaut('metier-arrete', autour(2.3, 180, s2.y), 0),
      meuble('metier-siege', 'siege_haut', autour(1.3, 203, s2.y), 180),
      meuble('metier-pupitre', 'pupitre', autour(2.8, 88, s2.y), 268),
      ...toise('metier-toise', autour(3.95, 300, s2.y), 120),
      lampe('metier-lampe', autour(3, 245, s2.y)),
      // --- La salle du départ : les malles sont restées ---
      ...malle('malle-a', autour(3, 150, s3.y), 330),
      ...malle('malle-b', autour(3.1, 195, s3.y), 20),
      ...malle('malle-c', autour(2.9, 240, s3.y), 50),
      meuble('depart-siege', 'siege_haut', autour(2.9, 95, s3.y), 275),
      lampe('depart-lampe', autour(1.6, 185, s3.y)),
    ], // prettier-ignore
    noeuds,
    passages,
  };
}
