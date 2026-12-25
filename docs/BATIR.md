# Bâtir — le jeu de pièces (EVO-17a)

On décrit un bâtiment par un **plan** : des murs, des planchers, des toits, des escaliers, des portes, des
meubles. La même donnée sert au dessin, au contact et aux habitants. Rien n'est modelé à la main.

Le code est dans `src/monde/batir/` (sans moteur 3D), `src/modeles/batir.ts` (triangles),
`src/rendu/batir.ts` (affichage) et `src/jeu/portes.ts` (la touche F).

## En cinq étapes

1. Écris un `Plan` dans `src/monde/batir/<nom>.ts`. Copie la maison témoin, plus bas.
2. Vérifie-le : `verifier(plan)` rend la liste des défauts, en français. Vide, tout va bien.
3. Pose-le. Pour Osier, une ligne dans `src/monde/mondes/batisOsier.ts`. Ailleurs, quand le relief est
   fini : `poserBatis(e, [{ plan, dir, vers }])`. Le sol est aplani et la végétation écartée.
4. Teste-le avec le vrai `Joueur`, comme `tests/monde/batir.test.ts`.
5. Regarde-le dans le jeu, de jour et de nuit.

## Le repère

En mètres. `x` et `z` au sol, `y` vers le haut, origine au milieu du rez-de-chaussée. Les angles sont en
degrés : 0 vers +x, 90 vers +z. L'axe +x regarde le point `vers` : mets-y l'entrée.

## Les pièces du jeu

| `genre` | Ce qu'on donne | À savoir |
|---|---|---|
| `mur` | `de`, `a`, `y`, `h`, `sommet` | droit, en pignon ou en arche |
| `murCourbe` | `c`, `r`, `a0`, `a1`, `y`, `h` | un tour complet, ou une part |
| `plancher`, `plafond` | `contour`, `y`, `trous` | `y` : dessus du plancher, dessous du plafond |
| `toit` | `cone`, `voute` ou `pans` | `a0` et `a1` ouvrent une part de coupole |
| `escalier` | `droit` ou `helice`, `y0`, `y1` | marches de 0,10 m par défaut |
| `echelle` | `pied`, `cap`, `y0`, `y1` | on avance vers elle pour monter, on recule pour descendre |
| `meuble` | `type`, `p`, `cap` | catalogue de `meubles.ts` ; on s'y cogne |
| `objet` | `recette`, `p`, `cap` | recettes de `docs/OBJETS.md`, 0,6 m au plus ; on passe au travers |
| `bloc`, `tige` | taille, rayon | pour le reste |

Une **ouverture** se déclare dans son mur : `u` (mètres depuis le début) sur un mur droit, `a` (degrés) sur un
mur courbe. Sa forme est `droite`, `arche`, `ronde` ou `hexagone`. Avec `croisillons`, c'est une fenêtre ; avec
`porte`, une porte.

Deux familles de matières : `vannier` (osier, bois, chaume) et `tisserand` (ivoire, nacre, treillis). Chaque
élément peut changer la sienne avec `matiere`.

Les meubles : `table_ronde`, `tabouret`, `banc`, `lit`, `petit_lit`, `etagere`, `coffre`, `fourneau`, `etabli`, `metier`, `lanterne`, `siege_haut`, `table_haute`, `couche`, `pupitre`, `rayonnage`, `lampe_fil`.

## Les portes

| `genre` | Ouverte |
|---|---|
| `battante` | rabattue à plat contre le mur |
| `coulissante` | glissée le long du mur, droit ou courbe |
| `iris` | six pétales rentrés dans l'épaisseur ; mur droit seulement |

- `vers` : face du mur où vit le battant. `cote` : montant des gonds, ou sens du glissement.
- L'état est une **fonction du temps** : `porte.ouverture(t)`, de 0 à 1. On peut le relire à toute heure.
- Un habitant ouvre à heure fixe avec `horaires: [{ t: 300, ouvrir: true }]`. Le dernier ordre donné, le sien
  ou celui du joueur, l'emporte.
- Au réveil, ce que le joueur a fait est oublié.
- Une porte ne coince personne. En mouvement, on passe au travers. Si elle se referme sur quelqu'un, elle se
  rouvre.

## Pour les habitants (EVO-18)

`Bati.c.places` donne les seuils, les sièges, les postes et les lits, avec leur pièce et leur cap. Les portes et
les meubles les apportent tout seuls : `entree.av`, `lit-a.lit`, `metier.poste`.

`bati.chemin('entree.av', 'lit-a.lit')` rend les points à suivre et les portes à ouvrir. Il s'appuie sur les
`noeuds` et les `passages` du plan ; portes et escaliers ajoutent les leurs. Tout est dans le repère du plan :
`versCorps` et `versPlan` font le passage. Un élément `x` garde son nom partout : `escalier.haut`, `entree.ar`.

## Exemple complet : la maison témoin

Trois pièces, un étage, un escalier, deux portes. Elle est à Claie, sur le gradin du haut, dans l'alignement de
la maison 6. Pour y aller : `?aller=osier,14.36,-86.96,1,pied`, ou à pied depuis la maison 6.

```ts
/**
 * La maison témoin (EVO-17a) : une vannerie ronde de trois pièces, un étage, un escalier qui suit le
 * mur, deux portes. Elle sert d'exemple à `docs/BATIR.md`. Une famille y vit : deux grands lits, un
 * petit, et un ouvrage en cours sur le métier.
 */
import type { Contour, Plan, XZ } from './types';

/** Rayon du mur, plancher de l'étage, cloison de la réserve. */
const R = 3.8;
const ETAGE = 2.3;
const CLOISON = -1.5;
const C: XZ = [0, 0];

/** Part du disque d'un côté de la cloison. */
function part(reserve: boolean): Contour {
  const bord = (Math.acos(CLOISON / R) * 180) / Math.PI;
  const [a0, a1] = reserve ? [bord, 360 - bord] : [-bord, bord];
  const points = Array.from({ length: 33 }, (_, i): XZ => {
    const a = ((a0 + ((a1 - a0) * i) / 32) * Math.PI) / 180;
    return [R * Math.cos(a), R * Math.sin(a)];
  });
  return { forme: 'points', points };
}

/** Point du plan à `r` du centre, dans la direction `a` (degrés). */
const autour = (r: number, a: number): XZ => [
  r * Math.cos((a * Math.PI) / 180),
  r * Math.sin((a * Math.PI) / 180),
];
const [etX, etZ] = autour(3.44, -35);
const [coX, coZ] = autour(3.3, -28);

export const MAISON_TEMOIN: Plan = {
  id: 'maison-temoin',
  nom: 'La maison ronde',
  famille: 'vannier',
  pieces: [
    { id: 'salle', nom: 'La salle', contour: part(false), y0: -0.1, y1: 2.24 },
    { id: 'reserve', nom: 'La réserve', contour: part(true), y0: -0.1, y1: 2.24 },
    { id: 'chambre', nom: 'La chambre', contour: { forme: 'disque', c: C, r: R }, y0: 2.24, y1: 6 },
  ],
  elements: [
    // --- Gros œuvre ---
    { genre: 'plancher', nom: 'sol', contour: { forme: 'disque', c: C, r: R }, y: 0.02, e: 0.3 },
    {
      genre: 'murCourbe', nom: 'mur-bas', c: C, r: R, a0: -200, a1: 160, y: 0, h: ETAGE,
      ouvertures: [
        { nom: 'entree', a: 0, bas: 0, l: 1.1, h: 1.6, forme: 'arche', porte: { genre: 'battante', vers: 1, cote: -1 } },
        { nom: 'fenetre-salle', a: -92, bas: 0.75, l: 0.8, h: 0.8, forme: 'ronde', croisillons: true },
        { nom: 'fenetre-reserve', a: -180, bas: 0.95, l: 0.6, h: 0.6, forme: 'ronde', croisillons: true },
      ],
    }, // prettier-ignore
    {
      genre: 'mur', nom: 'cloison', de: [CLOISON, -3.42], a: [CLOISON, 3.42], y: 0, h: ETAGE - 0.1, e: 0.1, matiere: 'osier_fonce',
      ouvertures: [{ nom: 'porte-reserve', u: 2.5, bas: 0, l: 0.95, h: 1.55, porte: { genre: 'coulissante', vers: 1, cote: 1, matiere: 'toile' } }],
    }, // prettier-ignore
    {
      genre: 'plancher', nom: 'etage', contour: { forme: 'disque', c: C, r: R }, y: ETAGE,
      trous: [{ forme: 'secteur', c: C, r0: 2.5, r1: 3.71, a0: 45, a1: 108 }],
    }, // prettier-ignore
    {
      genre: 'murCourbe', nom: 'mur-haut', c: C, r: R, a0: -200, a1: 160, y: ETAGE, h: 1.25,
      ouvertures: [
        { nom: 'lucarne-escalier', a: 78, bas: 0.35, l: 0.62, h: 0.62, forme: 'ronde', croisillons: true },
        { nom: 'lucarne-lits', a: -160, bas: 0.35, l: 0.62, h: 0.62, forme: 'ronde', croisillons: true },
        { nom: 'lucarne-coffre', a: -52, bas: 0.35, l: 0.62, h: 0.62, forme: 'ronde', croisillons: true },
      ],
    }, // prettier-ignore
    { genre: 'toit', nom: 'toit', forme: 'cone', c: C, r: 4.5, y: 3.1, h: 2.9 },
    // --- L'escalier suit le mur, plein jusqu'au sol ; son garde-corps à l'étage ---
    { genre: 'escalier', nom: 'escalier', forme: 'helice', c: C, r0: 2.5, r1: 3.71, a0: 18, a1: 108, y0: 0.02, y1: ETAGE }, // prettier-ignore
    { genre: 'murCourbe', nom: 'garde-corps', c: C, r: 2.45, a0: 44, a1: 106, y: ETAGE, h: 0.55, e: 0.06, matiere: 'osier_fonce' }, // prettier-ignore
    { genre: 'mur', nom: 'garde-pied', de: autour(2.45, 44), a: autour(3.72, 44), y: ETAGE, h: 0.55, e: 0.06, matiere: 'osier_fonce' }, // prettier-ignore
    // --- Devant la porte ---
    { genre: 'meuble', nom: 'banc', type: 'banc', p: [3.52, 0, 2.47], cap: 35 },
    { genre: 'meuble', nom: 'lanterne-porte', type: 'lanterne', p: [4.05, 3.3, 1.1], cap: 0 },
    { genre: 'objet', nom: 'seau', recette: 'seau', p: [4.1, 0, 1.35], cap: 40 },
    { genre: 'objet', nom: 'courges', recette: 'courges', p: [2.55, 0, 3.4], cap: 60 },
    // --- La salle ---
    { genre: 'meuble', nom: 'fourneau', type: 'fourneau', p: [1.65, 0.02, -2.86], cap: 120 },
    { genre: 'tige', nom: 'conduit', a: [1.53, 1.9, -3.09], b: [1.53, 5, -3.09], r: 0.07, matiere: 'cuivre' }, // prettier-ignore
    { genre: 'meuble', nom: 'table', type: 'table_ronde', p: [0.95, 0.02, -1.1], cap: 0 },
    { genre: 'meuble', nom: 'tabouret-a', type: 'tabouret', p: [0.2, 0.02, -1.35], cap: 18 },
    { genre: 'meuble', nom: 'tabouret-b', type: 'tabouret', p: [1.7, 0.02, -0.95], cap: 190 },
    { genre: 'meuble', nom: 'tabouret-c', type: 'tabouret', p: [0.45, 0.02, -0.5], cap: -50 },
    { genre: 'meuble', nom: 'etagere-salle', type: 'etagere', p: [etX, 0.02, etZ], cap: 145 },
    { genre: 'meuble', nom: 'metier', type: 'metier', p: [-0.5, 0.02, 2.05], cap: -90 },
    { genre: 'meuble', nom: 'lanterne-salle', type: 'lanterne', p: [0.3, 2.18, -0.2], cap: 0 },
    { genre: 'objet', nom: 'cruche', recette: 'cruche', p: [1.15, 0.51, -1.22], cap: 30 },
    { genre: 'objet', nom: 'bols', recette: 'pile_bols', p: [0.78, 0.51, -1.28], cap: 0 },
    { genre: 'objet', nom: 'pains', recette: 'corbeille_pains', p: [0.92, 0.51, -0.86], cap: 100 },
    { genre: 'objet', nom: 'pelotes', recette: 'pelotes', p: [0.5, 0.02, 2.35], cap: 0 },
    { genre: 'objet', nom: 'rondins', recette: 'rondins', p: [0.75, 0.02, -3.25], cap: 100 },
    // --- La réserve ---
    { genre: 'objet', nom: 'pots', recette: 'pots_empiles', p: [-3.15, 0.02, -1.25], cap: 20 },
    { genre: 'meuble', nom: 'jarre-a', type: 'jarre', p: [-2.05, 0.02, -2.75], cap: 0 },
    { genre: 'meuble', nom: 'jarre-b', type: 'jarre', p: [-2.5, 0.02, -2.4], cap: 0 },
    { genre: 'meuble', nom: 'etagere-reserve', type: 'etagere', p: [-2.05, 0.02, 2.72], cap: -90 },
    { genre: 'meuble', nom: 'panier-a', type: 'panier', p: [-3.1, 0.02, 1.35], cap: 0 },
    { genre: 'meuble', nom: 'panier-b', type: 'panier', p: [-2.75, 0.02, 1.75], cap: 0 },
    { genre: 'meuble', nom: 'lanterne-reserve', type: 'lanterne', p: [-2.5, 2.18, 0.2], cap: 0 },
    // --- La chambre ---
    { genre: 'meuble', nom: 'lit-a', type: 'lit', p: [-2.5, ETAGE, -0.85], cap: 0 },
    { genre: 'meuble', nom: 'lit-b', type: 'lit', p: [-2.55, ETAGE, 0.35], cap: 0 },
    { genre: 'meuble', nom: 'petit-lit', type: 'petit_lit', p: [-0.75, ETAGE, -2.75], cap: 90 },
    { genre: 'meuble', nom: 'coffre', type: 'coffre', p: [coX, ETAGE, coZ], cap: 152 },
    { genre: 'meuble', nom: 'tapis', type: 'tapis', p: [0.4, ETAGE, -0.5], cap: 0 },
    { genre: 'objet', nom: 'carnets', recette: 'carnets', p: [-1.45, ETAGE, 1.05], cap: 30 },
    { genre: 'objet', nom: 'tambour', recette: 'tambour', p: [-2.2, ETAGE, 2.3], cap: 0 },
    { genre: 'tige', nom: 'poincon', a: [0, 5.7, 0], b: [0, 4.6, 0], r: 0.03 },
    { genre: 'meuble', nom: 'lanterne-chambre', type: 'lanterne', p: [0, 4.6, 0], cap: 0 },
  ],
  noeuds: [
    { id: 'salle', p: [0.75, 0.02, 0.6] },
    { id: 'fond', p: [-0.55, 0.02, 0.35] },
    { id: 'cuisine', p: [-0.5, 0.02, -2] },
    { id: 'reserve', p: [-2.5, 0.02, -0.6] },
    { id: 'chambre', p: [0.3, ETAGE, 0.6] },
    { id: 'ruelle', p: [-1.2, ETAGE, -0.3] },
    { id: 'coin-coffre', p: [1.7, ETAGE, -0.7] },
  ],
  passages: [
    { de: 'entree.ar', vers: 'salle' },
    { de: 'entree.ar', vers: 'escalier.bas' },
    { de: 'salle', vers: 'fond' },
    { de: 'fond', vers: 'porte-reserve.av' },
    { de: 'porte-reserve.av', vers: 'cuisine' },
    { de: 'porte-reserve.ar', vers: 'reserve' },
    { de: 'escalier.haut', vers: 'chambre' },
    { de: 'chambre', vers: 'ruelle' },
    { de: 'chambre', vers: 'coin-coffre' },
  ],
};
```

## Mesures

| Quoi | Valeur |
|---|---|
| Dessins, vue de loin | 3 (limite : moins de 4) |
| Dessins, vue de dedans | 7 (limite : moins de 25) |
| Triangles | environ 40 000, dont 12 000 pour la coque |
| Écart entre dessin et contact | moins de 5 cm, dans les deux sens |
| Maillage | environ 400 ms au total, étalé à 3 ms par image |
| Un pas du joueur dans la maison | 0,6 à 0,9 ms, contre 0,1 ms dans la prairie |

Les dessins sont ceux de la maison seule. Les passes d'ombre en ajoutent. Les temps viennent d'un processeur de
serveur : ils n'ont pas été pris sur un téléphone.

## Choix

- **Un maillage fusionné par bâtiment**, au lieu d'instances fines. Une pièce de plus ne coûte aucun dessin.
- **Escaliers lisses au contact.** Jusqu'à 0,11 m de marche, le pied suit une pente à 5 cm des marches. Au-delà,
  ce sont de vraies marches : il faut sauter (`saut` dans les passages).
- **Lumière peinte.** Lampes, fenêtres et coins sombres sont calculés une fois, dans les couleurs. Le soleil
  s'y ajoute avec ses ombres.
- **L'intérieur ne se dessine que s'il peut être vu** : de dedans, ou par une ouverture proche. Sinon, les
  fenêtres sont bouchées d'un panneau sombre.
- **Terrasses.** Leur talus rendait le champ de distance trop prudent au bord : on y butait. Il est maintenant
  corrigé de la pente sous les pieds, comme sur les facettes. Cela vaut aussi pour les monuments.

## Limites et reste

- Un battant ouvert ne doit entrer ni dans un meuble ni dans une autre ouverture : le vérificateur le dit.
- Ouvrir une porte ne change pas la lumière de la pièce.
- Vues de loin, la nuit, les fenêtres restent sombres.
- Les portes sont muettes : `src/audio/` n'était pas à toucher.
- La famille tisserande est testée (formes, contact, dessin), mais aucun bâtiment ne l'emploie encore dans le jeu.
- WebGPU n'a pas pu être vérifié à l'écran.
