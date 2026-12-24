# Pelote et Fanal, un jour de deux minutes et une école sans poids (EVO-12)

> Deux petits corps autour d'Osier. **Pelote** : lune de 120 m, 6 lieux. **Fanal** : lanterne tisserande
> de 72 m de large et 81 m de haut, 3 lieux. Aucun lieu critique. Bobine est dans `bourre.md`.

## En deux secondes

- **Pelote** : le soleil court dans le ciel. On marche, et les ombres tournent autour des pieds.
- **Fanal** : une grande lanterne d'osier, ouverte de tous côtés, une flamme au milieu et des anneaux
  autour.

## Pelote : marcher avec le soleil

Un jour dure **112 s** environ (de 100 à 125 selon l'heure de la boucle), mesuré sur les rails.

- **Chemin du jour** : à 42° de latitude sud, le tour de la lune fait 560 m, soit 112 s au pas de marche. Qui part avec
  le soleil le garde au-dessus de lui tout le tour ; qui s'arrête voit venir la nuit. Sol clair, relief
  adouci, douze bornes à lueur.
- **Cadran de Vannier (pe3)** : le style est parallèle à l'axe de la lune, donc l'ombre avance d'un pas
  égal. Sept pierres. Chacune porte autant de perles qu'il reste de pas de jour (un pas : 9 s environ). Une
  perle : il est temps de rentrer.
- **Crevasse (pe5)** : les lanternes ne s'allument que la nuit, et montrent alors le fond.

| Lieu | Forme 3D |
|---|---|
| **pe1**, camp | trois cabanes en arceaux, amarrées, ouvertes sur le milieu |
| **pe2**, mine | un chevalement de 8,5 m, sa roue, ses tas de cuivre, une rampe |
| **pe3**, cadran | un style de 9 m couché vers le pôle, sept pierres à perles |
| **pe4**, observatoire | une lunette sur trépied, une stèle à douze croix |
| **pe5**, Crevasse | un canyon de 11 m, six cordes, dix-huit lanternes, un fil cousu au fond |
| **pe6**, fond de la mine | un berceau à six bras, vide |

## Fanal : apprendre à ne plus tomber

Dix perches montent en hélice du bas au sommet, un anneau entre deux.

- **Une main sur quelque chose** (barre, anneau ou paroi à moins de 1,35 m) : avancer tire le corps vers le regard, à 3 m/s au plus ;
  ne rien faire arrête. Le jetpack se remplit.
- **Loin de tout** : on dérive. Marcher dans le vide ne sert à rien, il faut viser avant de lâcher.
- **Repères, sans un mot** : un éclat court d'anneau en anneau dans le bon sens ; un anneau franchi reste
  vert jusqu'à la fin de la boucle ; chaque perche porte autant de bagues que son rang.

| Lieu | Forme 3D |
|---|---|
| **fa1**, flamme | une cage de douze brins autour d'un cœur, sur un mât qui traverse tout |
| **fa2**, nacelle | un panier pendu au bord du toit, et sa planche à entailles |
| **fa3**, antenne | une hampe de 17 m et six cercles de plus en plus petits |

## Choix faits en codant

- **Fanal n'était pas en apesanteur** : on y pesait de 2,4 à 2,6 m/s², parce que l'accélération de son
  orbite n'était pas rendue. `Champ.en` la rend maintenant ; il reste moins de 0,06 m/s² dans l'école.
- Le contrôle en l'air (20 %) est coupé au Fanal : sinon on y nageait, et les perches ne servaient à rien.
- **Tout sert de prise**, pas seulement les perches : sinon, qui heurte un anneau ou dérive jusqu'à la paroi, réservoir
  vide, resterait coincé.
- « Avancer » en l'air demande aussi la moitié des gaz. Une main posée les coupe, et ils restent coupés
  tant que la touche n'est pas relâchée : l'élan ne coûte rien.
- « Deux minutes » est devenu 112 s : c'est ce que donnent les rails, je n'y ai pas touché.
- La lanterne est maillée seule (`coque`) ; barres et anneaux ont leur propre dessin. Le contact lit les deux.
- Les lampes éclairent par le greffon de Reflux (`lampes.ts`), sans lumière de scène en plus.
- Le berceau de pe6 est vide : le moteur qui y tenait est celui de la Nasse. Rien ne le dit, on le voit.
- `universe.json` n'a pas changé, mais trois lieux suivent leur forme (`ancres`, comme ailleurs) : fa1 est à la
  flamme, au centre ; fa3 au pied de l'antenne ; bo1 au sommet de l'Écheveau.

## Fait, testé avec le vrai scaphandre

- Le tour de Pelote au pas de marche : un jour, moins de 125 s, soleil jamais à moins de 20° de l'horizon.
- L'ombre du style passe sur chaque pierre à son heure ; les perles disent le nombre de pas exact.
- Descente et retour de la mine, descente de la Crevasse, entrée dans une cabane.
- L'école du Fanal de bas en haut en 50 s, réservoir vide, par les neuf anneaux ; et le retour.
- Au Fanal, viser de travers, heurter un anneau ou finir contre la paroi : on en repart sans gaz.

## Reste

- Un bruit de prise et un souffle d'effort au Fanal (`src/audio/` est hors de ce lot).
- La main du joueur ne se pose pas sur la barre à l'image.
- Rien n'est mesuré sur une vraie carte graphique.
- Le Cadran à volets n'a pas bougé et le sol sous lui non plus. `placer.ts` lui préférerait pourtant une
  autre place, à la même distance de pe3 (pente 1,03 au lieu de 1,22) : à décider.
