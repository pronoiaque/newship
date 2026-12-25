# Diapason, la plaque qui vibre (EVO-08)

> Planète, R = 400 m, g = 9 m/s², à 14 500 m de la Veilleuse. 14 lieux, 5 critiques (di1, di2, di3,
> di6, di7). Avec sa lune **Harmonique**, 7 lieux.

**Dans le code (sprint 1)** : facettes, figures du Chant, croûte à deux faces, traversée, cavité, Cœur,
six Racines, note propre à chaque figure. **Sprint 2** : Orgues, Salle des diapasons, gouffre et Pont de
prismes. **Sprint 3** : Cœur, Cavité, Racines, Chambre d'écoute, Brèche du pôle, Prisonnier, objets
de la face interne, Harmonique, Navette et ses quais, Champ d'arcs-en-ciel, Cénotaphe.

**Reste** :

- **Géodes chantantes** (di5) et **Miroir de quartz** (di13) : aucune forme propre. di5 demande de creuser,
  di13 un disque poli qui reflète, donc un rendu à lui.
- L'arc-en-ciel réel de 42° autour du point opposé à l'étoile (di4).
- Rien n'a été vu en **WebGPU** ni sur une vraie carte graphique : seulement en WebGL2 logiciel. Le budget
  d'images par seconde n'est donc pas mesuré.
- Le Pilote ne connaît pas les quais : la Nasse se pose à côté, à la main.

### Choix faits en codant

- **Traversée portée** : le cristal fluide emmène le joueur en 5 s, quelle que soit l'épaisseur. Il se
  retourne en route et arrive debout. Une viscosité réglée à la main laissait des gens coincés.
- Une fois passé, le sol redevient dur sous ses pieds jusqu'à la fin du Chant : on ne repart pas.
- **La coque de la Nasse flotte** : elle ne s'enfonce jamais, même posée sur un ventre.
- À l'instant 0 de la boucle, le cristal met 0,3 s à s'assouplir : tout ce qui est posé tient.
- Les ventres ouverts sont une **résille de filets lumineux**, pas une transparence : on voit la cavité
  au travers, sans tri de transparence.
- Soulèvement de ±0,3 m au lieu de ±0,6 m : les objets posés flotteraient.
- Facettes : 74 % du sol est parfaitement plat à 1,2 m près ; plus de 80 % se marche.
- Huit secondes avant le Chant, la **note de la figure suivante** monte doucement.

- **Gouffre du Pont : 28 m** au lieu de 60. La croûte n'a que 14 m : sous le gouffre, elle gonfle d'autant
  vers la cavité, où l'on voit une montagne suspendue.
- **Le fond du gouffre s'ouvre pendant que le Pont porte** (même figure). Tomber mène à la cavité. Seuls
  les quais de quartz ne s'ouvrent pas ; ils vont jusqu'au sol dur, à 49 m du milieu.
- Le Pont prend la direction où les rives dures sont les plus proches, et non celle de la Salle. Il
  clignote pendant ses trois dernières secondes.
- **Une couleur par figure** : bleu, violet, or, vert, rouge. La fourche qui chante s'allume en plein ;
  celle du Chant suivant luit entre-temps. Les aiguilles du Pont portent le violet de la leur.

#### Sprint 3

- **La Brèche se marche.** Dans la fissure (3 m de large, 23 m de haut en bas), la pesanteur suit la paroi :
  on y entre debout et l'on ressort debout, dans les deux sens, en moins d'une minute, sans jetpack.
- **Le Cœur ne tourne plus** : ses cannelures sont dessinées et touchées au même endroit.
- **Le Cœur ne fond plus pendant le Chant.** Deux départs sur soixante y mouraient « pris dans le cristal ».
- **La pesanteur d'une Racine s'efface à son pied**, sinon on restait collé entre elle et le Cœur.
- di10 est placé à 12,5 m du pied d'une Racine : plus près, on glissait dessus.
- **Le Prisonnier** se voit par un pan de quartz clair, au fond d'une petite fosse. Il est à 3 m sous la
  surface ; sa main levée s'arrête à 1,05 m du pan.
- **961 objets sur la face interne**, sept modèles. Les solides ne sont posés que là où aucune figure n'ouvre :
  aucun ne reste en l'air quand le sol fond.
- **Harmonique** : on saute plus de trois fois plus haut entre deux Chants. À l'Écho inversé (ha3), la dalle
  s'allume **avant** le pas : un écho de lumière, puisque le son n'est pas de ce lot.
- **La Navette accoste vraiment.** La fiche la faisait passer à 800 m : on ne pouvait pas y monter à pied.
  Elle se range à un quai près de di14 (288 → 342 s) puis de so15 (945 → 1015 s), au plus près à 5:00 et 16:00
  exactement. Sa route en huit ne change pas ailleurs. Vitesse relative : 63 m/s au plus.
- **À quai, l'astre l'emporte** : le fuseau ne tire plus ceux qui attendent. À bord, 6 m/s² vers le sol et de l'air.
- **Sur Soufflet, la brume couvre le pied de la rampe jusqu'à 16:18 environ.** Le quai reste au-dessus : on
  attend à la porte que la vallée se vide. Il est donc haut de 16 m, avec 55 m de rampe.
- Les quais cherchent seuls leur place sur le relief (24 azimuts). Celui de Diapason finit à 55 m de di14.
- **Champ d'arcs-en-ciel** : cinq couleurs, celles des cinq figures, plutôt qu'une réfraction calculée.

## En deux secondes

Un **dé à mille facettes**, pâle et irisé, couvert de **lignes de poussière sombre** en grandes
rosaces. Les lignes changent de dessin sous les yeux du joueur toutes les 90 secondes.

## Le mécanisme : les figures du Chant

Posez du sable sur une plaque, faites-la vibrer : il fuit les zones qui bougent et s'amasse sur les
lignes immobiles. Diapason fait pareil, à l'échelle d'une planète.

- Pendant le Chant (12 s toutes les 90 s), la croûte vibre selon une **figure**.
- Dans les **ventres**, l'amplitude est forte : le cristal devient fluide, on passe au travers.
- Sur les **lignes**, rien ne bouge : le sol reste dur.
- La poussière dessine déjà la figure du Chant en cours. À la fin, elle glisse vers celle du suivant.

**Le joueur lit donc les portes par terre.** Se tenir sur une ligne, c'est être en sûreté. Se tenir au
milieu d'une tache nue, c'est demander à tomber.

Cela remplace la règle actuelle, où toute la croûte s'ouvre d'un coup. Il n'y a plus de mort arbitraire,
et le Prisonnier du cristal (di8) raconte une vraie erreur : il est exactement dans un ventre de la
troisième figure.

### Formule et calendrier

`f(d) = 1/6 × somme de cos(κ × d·aᵢ)` sur les six axes d'un icosaèdre. Six cosinus : la même formule
tourne sur le CPU et dans le shader. Un point est dans un ventre si `|f|` dépasse un seuil propre à
chaque figure, choisi pour que **35 % de la surface** s'ouvre.

Rapport au seuil calculé pour les lieux du contenu (au-dessus de 1 : la porte s'ouvre) :

| Figure | Chants | Longueur d'onde au sol | di2 Faille | di6 Pont | di8 Prisonnier | di1 Orgues | di7 Diapasons |
|---|---|---|---|---|---|---|---|
| κ = 12 | 0:00, 4:30, 9:00, 13:30 | 209 m | **1,98** | 0,27 | 0,75 | 0,21 | 0,82 |
| κ = 14 | 1:30, 6:00, 10:30, 15:00 | 180 m | 0,72 | **1,94** | 0,44 | 0,69 | 0,07 |
| κ = 20 | 3:00, 7:30, 12:00, 16:30 | 126 m | 0,93 | 0,15 | **1,08** | 0,47 | 0,67 |
| κ = 8 | 18:00, 19:30 | 314 m | **1,11** | **1,06** | **1,07** | 0,63 | 0,82 |
| κ = 6 | 21:00 | 419 m | **1,06** | 0,79 | **2,10** | 0,18 | 0,54 |

Les Orgues et la Salle des diapasons ne s'ouvrent jamais : ce sont des refuges sûrs. Après 17:00,
l'étoile gonfle, le cristal chauffe et s'assouplit : **la note descend**, les figures s'élargissent.

### Ce que cela ouvre ou ferme

| Horloge | Sol | Joueur |
|---|---|---|
| Entre deux Chants (78 s) | dur, poussière en place | marcher, lire la figure, choisir un ventre |
| 8 s avant le Chant | frisson de 1 cm, la poussière tremble | dernier moment pour rejoindre une ligne |
| Chant, 12 s | ventres soulevés de ±0,6 m, translucides | tomber dans la cavité ; le Pont de prismes se solidifie |
| Fin du Chant | le cristal se referme | encore dedans : « pris dans le cristal », la boucle s'arrête |
| Tous les trois Chants | la même figure revient | la Faille n'est ouverte que toutes les 4 min 30 avant 18:00 |

## La cavité : un second monde, à l'envers

La croûte fait 12 à 16 m d'épaisseur et **attire des deux côtés**. On la traverse, la pesanteur
s'inverse, et l'on se retrouve **debout sur la face interne**, tête vers le centre. Le sol remonte au
lieu de plonger : on voit d'un coup tout l'intérieur, 360 m de rayon, avec le Cœur au milieu comme un
soleil de quartz.

- Pesanteur interne : 4 m/s² au sol, décroissante jusqu'à zéro au centre.
- Traversée simulée : croûte de 12 m et viscosité de 0,4 par seconde, sans élan, 2,5 s et sortie à
  2,9 m/s. Avec une viscosité de 0,8, on reste bloqué à 10,5 m : il faut alors le jetpack. La valeur se
  règle au banc.
- Pour le Cœur, la voie normale est celle des **Racines de lumière** (di10), des filaments de 2 m que
  l'on remonte à pied comme sur Bobine. Un plein jetpack de 12 s y mène aussi, mais on arrive à 55 m/s :
  mortel, sauf à garder du gaz pour freiner.

## Surface, volumes, matières

- **Facettes** : le relief devient un maximum de plans inclinés, de vrais plats de 3 à 25 m et des
  arêtes vives, au lieu d'un bruit adouci. Amplitude portée à 40 m.
- **Gouffre du Pont** : 48 m de large, 170 m de long, 28 m de profondeur (`src/monde/mondes/gouffre.ts`).
- **Brèche du pôle** (di12) : fissure permanente de 3 m de large. C'est l'entrée de secours, sans Chant.
- **Géodes** : cavités de 5 à 12 m tapissées d'aiguilles.
- **Matières** : cristal à facettes irisées (couleur selon l'angle de vue), quartz laiteux, poussière
  de graphite. La transparence est simulée par une parallaxe intérieure ; rien n'est réellement
  transparent, sauf les ventres pendant 12 s.

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| ★ **di1**, Orgues de quartz | 60 tubes hexagonaux creux, de 8 à 45 m | terrasse sûre | le Chant dure 12 s et revient toutes les 90 s |
| ★ **di2**, Faille du Chant | amphithéâtre naturel de 90 m, sol nu et poli, bordé d'une épaisse ligne de poussière | 237 m depuis di1 | la cavité, vue par transparence |
| ★ **di6**, Pont de prismes | deux moignons de cristal, et 48 m de lumière solide pendant le Chant | courir : 6 s à la course, 10 s en marchant | la figure κ = 14 tient le pont |
| ★ **di7**, Salle des diapasons | 12 fourches de 30 à 60 m, en cercle | au-delà du Pont | accorder une note : chaque fourche répond à une hauteur |
| ★ **di3**, Cœur résonant | sphère de 40 m à cannelures, au centre de la cavité | Racines de lumière | l'accord de cristal |
| **di8**, Prisonnier du cristal | silhouette filiforme à 3 m sous la surface, une main levée | dans un ventre de κ = 20 | l'erreur à ne pas faire |

**Harmonique** reprend le même langage en petit. Sa pesanteur double pendant le Chant et tombe à la
moitié ensuite (déjà codé dans `Champ`) : la poussière flotte 78 s et retombe d'un bloc.

## Air, lumière, dangers

- **Son** : chaque figure a sa hauteur. Une oreille attentive connaît la prochaine porte sans regarder.
- **Lumière** : la Veilleuse parcourt 198° pendant la boucle. Le Champ d'arcs-en-ciel (di4) est au
  soleil jusqu'à 11:04, puis il s'éteint. Un arc réel entoure le point opposé à l'étoile, à 42°.
- **Danger** : être dans la croûte quand elle durcit. Annoncé par le son, la poussière et la teinte.

## Génération

- `src/monde/forme/facettes.ts` : cristaux en pyramides tronquées, à trois échelles. Figures dans
  `src/monde/chant.ts`, partagées avec le shader `src/rendu/materiaux/diapason.ts`.
- `src/monde/mondes/croute.ts` : les deux faces, la pesanteur, l'ouverture des ventres.
- `src/monde/mondes/diapason.ts` : Racines et lieux de la cavité. `src/rendu/cavite.ts` : le Cœur.
- `src/monde/mondes/ouvragesDiapason.ts` : Orgues, fourches, Pont. `src/rendu/lueursChant.ts` : lueurs.
- `src/monde/mondes/cavite.ts`, `breche.ts`, `prisonnier.ts`, `objetsCavite.ts`, `lieuxDiapason.ts` : le
  sprint 3, chacun avec son dessin du même nom dans `src/rendu/`, sauf le dernier (ouvrages communs).
- `src/monde/mondes/navette.ts` (le fuseau) et `amarres.ts` (quais, escales, route). `harmonique.ts` : la lune.
- **Sol traversable** : `Joueur.traverser` et `Croute.ouvrir`. `Forme.dure` est le même corps sans Chant.
- **Face interne** : `FaceInterne`, une écorce retournée, sans élimination par l'horizon.
- La gravité actuelle atteint 36 m/s² à 100 m du centre : `Croute.gravite` la remplace.

## Budget

700 000 triangles et 130 draw calls en Haut, 290 000 et 95 en Moyen. On n'affiche jamais en détail les
deux faces de la croûte : l'extérieur se réduit à ses racines quand on est dedans. CPU : 3 ms, dont moins
de 0,1 ms pour les figures.

## Tests automatiques

- Chaque lieu critique est dans un ventre ou sur une ligne aux Chants du tableau ci-dessus.
- 35 % ± 2 % de la surface s'ouvre pour chaque figure.
- Le vrai `Joueur`, lâché dans di2 à 4:30, atteint la face interne avant la fin du Chant ; lâché à 4:38,
  il est pris.
- Sur une ligne de poussière, il ne s'enfonce jamais de plus de 5 cm.
- Le vrai `Joueur` va de di2 au Cœur (di3) puis ressort par la Brèche (di12), vivant, sur un seul réservoir.
- Il embarque à 5:00 sur Diapason, voyage onze minutes debout et descend sur Soufflet après 16:20.
- La coque ne touche jamais le sol ; la porte ne s'ouvre qu'à quai.
- La pesanteur reste sous 10 m/s² partout dans la cavité.

## Acceptation visuelle

- La figure se lit depuis l'orbite, et le passage de l'une à l'autre se comprend sans explication.
- Première arrivée dans la cavité : le regard va au Cœur, puis comprend que le « ciel » est un sol.
- Les facettes restent nettes de près : aucune arête molle, aucune mousse.
