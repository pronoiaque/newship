# La Bourre, quatre outils géants (EVO-12)

> Ceinture entre 22 000 et 23 600 m. **Fuseau** (7 lieux, 3 critiques : fu1, fu4, fu5), **Dévidoir**
> (6 lieux, 3 critiques : dv1, dv2, dv4), **Rouet** (7 lieux, 3 critiques : ro1, ro2, ro3),
> **Quenouille** (6 lieux, aucun critique). **Bobine** (5 lieux) est jointe à ce lot.

**Aujourd'hui dans le code** : Fuseau est une coque creuse de 90 × 234 m, Rouet un tore à six rayons ;
Dévidoir et Quenouille sont des cailloux ordinaires. Le fil de Dévidoir est un simple trait qui
s'allonge. `voyagerParFil()` **téléporte** le joueur. Tout ce qui suit est proposé.

## En deux secondes

Pas des rochers : **des outils de fileuse à l'échelle d'une colline**. Un fuseau qui culbute, un tambour
qui se dévide, une roue qui tourne, une quenouille ébouriffée. Quatre silhouettes, aucune confusion.

Ces corps sont petits. Le paysage est l'objet lui-même : l'horizon est à une dizaine de mètres.

## Fuseau : le bas est aux deux bouts

La règle du lore est que la pesanteur « pousse vers les pointes ». Le code fait l'inverse : il tourne
autour du grand axe, ce qui plaque vers la taille. Il faut le faire **culbuter bout sur bout, en 30 s**.

- Aux pointes, à 117 m du centre : 5,1 m/s² vers l'extérieur. À la taille : rien, on flotte.
- L'intérieur devient **deux puits opposés** qui partagent leur sommet. On « tombe » vers le nord ou vers
  le sud selon le côté où l'on franchit la taille.
- Bois tourné, fibres enroulées en spirale, 14 anneaux intérieurs qui servent de prises.
- Le ciel tourne en 30 s dans l'ouverture : la Veilleuse passe comme un phare.

À 20 s, la valeur actuelle, la pointe serait à 11,5 m/s² et une chute libre depuis la taille finirait à
37 m/s : mortelle (le seuil est à 35). À 30 s, elle finit à 24 m/s : on se blesse, on ne meurt pas, et les
anneaux intérieurs servent justement à se freiner.

## Dévidoir et Rouet : un pont qui se tend

| Horloge | Dévidoir | Ce que cela ouvre |
|---|---|---|
| 0:00 | tambour plein : six tours d'un fil de 1 m de diamètre | entrée masquée par le fil |
| toutes les 2:20 | un tour de moins (251 m), à 1,8 m/s | une rainure se découvre, avec un tronçon de gravure |
| 9:20 | quatre tours partis | la porte du Mécanisme (dv2) est libre |
| **14:00** | **le fil touche Rouet**, la vibration s'arrête, tout se tend | voyage par fil dans les deux sens |
| 14:00 → 21:59 | tambour nu, on lit la gravure entière | dv4 révèle l'accroche au Peigne |

Le Bout du fil (dv3) est un crochet lesté que l'on chevauche : 14 minutes de trajet pour qui part au
réveil, et le plus beau point de vue de la ceinture.

**Rouet** tourne en 60 s. L'attraction (4,3 à 4,9 m/s²) l'emporte sur la centrifuge (1,1 à 1,2) : on court
donc sur la **bande de roulement extérieure**, avec 3 m/s² sous les pieds. L'entrée du moyeu passe devant
une rampe fixe une fois par minute.

Voyage par fil : on glisse **le long du fil visible**, à 60 m/s, soit 25 s pour 1 500 m. Pas de
téléportation. Le joueur voit arriver l'autre monde.

## Quenouille : un incendie que l'on déclenche

Un manteau de fibres de 2 m. Se poser moteur allumé y met le feu : c'est une **date enregistrée**. Le
front avance à 0,8 m/s et fait le tour en trois minutes. Il laisse un sol noir et nu, avec l'entrée du
Cœur de fibre à découvert. Se poser moteur coupé garde le manteau, où l'on s'enfonce jusqu'à la taille.
Les deux façons montrent un lieu différent.

## Bobine

**Fait** (`src/monde/mondes/bobine.ts`, `src/rendu/petitsCorps.ts`, `src/rendu/materiaux/cuivre.ts`) :

- Les cinq grands fils **se voient** : ils étaient solides, mais jamais dessinés. Cuivre poli torsadé au
  soleil, feutre gris mat dans l'ombre.
- **Écheveau (bo1)** : un nœud de trèfle de 30 m, d'une seule corde de 3 m, planté debout. On en fait le
  tour à pied, tête en bas au passage.
- **Nœud premier (bo2)** : une rampe à ciel ouvert, une salle de 18 m, le vieux nœud pendu au milieu.
- **Chambre d'écheveau (bo5)** : au bout d'un couloir de 26 m ; trois fils s'y croisent, on tombe vers le
  plus proche.
- **Spirale (bo3)** : un cordon mène au pôle sud, d'où un fil monte jusqu'au grand fil, 54 m plus haut.
- **Fil de rappel (bo4)** : un mât haubané ; le fil vibre et vise Osier.

**Testé avec le vrai scaphandre** : aller-retour jusqu'à bo2 et jusqu'à bo5, tour de l'Écheveau, montée du
pôle au grand fil.

**Choix faits en codant** : la règle de pesanteur n'a pas changé (6 m autour d'un fil, tout ou rien). Un
palier plat relie la rampe au tunnel : sans lui, une marche de deux mètres empêchait de ressortir. Quand
Osier est couchée, le fil de rappel reste 8° au-dessus de l'horizon.

**Reste** : on passe d'un grand fil à l'autre au jetpack seulement ; aucun son de fil qui vibre.

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| ★ **fu1 / fu4**, les Pointes | deux coupoles intérieures de 20 m, face à face | franchir la taille du bon côté | deux moitiés d'une même carte |
| ★ **fu5**, Carte des fils | paroi courbe, fils tendus entre des clous de bronze | à mi-hauteur côté sud | le réseau entre les mondes |
| ★ **dv1 / dv2**, Bobine-mère et Mécanisme | tambour de 80 m ; frein à mâchoires de 12 m | sur le tambour, puis par la porte découverte à 9:20 | un déroulement à vitesse constante |
| ★ **dv4**, Salle des poulies | neuf poulies de 3 à 8 m, en marche | par le Mécanisme | s'accrocher à un fil tendu |
| ★ **ro1 / ro2**, Roue et Moyeu | anneau de 98 m de rayon ; sphère de 22 m où convergent les rayons | saut à l'alignement, toutes les 60 s | un nœud de fils venus de partout |
| ★ **ro3**, Salle des aiguillages | rosace de leviers, un par fil | par le Moyeu | le voyage par fil |

## Air, lumière, dangers

- **Son** : chaque outil a son bruit d'atelier. Fuseau ronfle, Dévidoir cliquette, Rouet grince une fois
  par tour, Quenouille est muette.
- **Lumière** : une étoile lointaine et dure, sans ciel. Les ombres tournent vite sur Fuseau et Rouet.
- **Danger** : la chute vers une pointe de Fuseau, le fil en mouvement, le feu.

## Génération

- Quatre `Volume` par blocs (B8), avec `sdEllipsoide`, `sdTore`, `sdCylindre`, `sdCapsule` de
  `src/monde/forme/sdf.ts`. Cellules de 0,6 m : à cette taille, les 2 à 4 m actuels gomment tout.
- Dévidoir et Quenouille quittent la table `STYLES` et deviennent de vrais objets.
- Culbute de Fuseau : nouvelle orientation dans `Rails.rotation`, et `graviteLocale` refaite.
- Rainures du tambour : le rayon du fil enroulé est une fonction de `t` et de l'angle. Rendu en tube
  instancié, collision par `sdTore`.
- Feu : front de B1, avec τ = date du feu + distance / 0,8.

**Limite actuelle** : un seul blocage, la gravité intérieure de Rouet (48 m/s² à 10 m du moyeu), réglé par
B7.

## Budget

Par astéroïde : 300 000 triangles et 70 draw calls en Haut, 150 000 et 50 en Moyen. On n'en voit jamais
deux de près. CPU : 2 ms.

## Tests automatiques

- Fuseau : pesanteur vers la pointe la plus proche partout, nulle à la taille à 0,1 m/s² près, sous
  6 m/s².
- La jonction a lieu à 14:00 ± 1 s, et l'extrémité du fil touche Rouet à moins de 2 m.
- Rouet : un joueur immobile sur la jante y reste pendant dix tours.
- Le voyage par fil est continu : aucune position ne saute de plus de 2 m par image.
- Quenouille : sans contact moteur, aucun point ne brûle.

## Acceptation visuelle

- On nomme les quatre outils à leur silhouette, en noir sur blanc.
- Regarder le tambour cinq secondes suffit pour comprendre que le fil part.
- L'arrivée par le fil sur Rouet est un moment dont on parle.
