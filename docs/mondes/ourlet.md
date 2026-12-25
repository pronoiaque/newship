# Ourlet, l'étoffe et son anneau (EVO-11)

> Planète, R = 400 m, g = 9 m/s², à 32 500 m de la Veilleuse. 13 lieux, 3 critiques (ou1, ou2, ou3).
> Avec **Maille**, 7 lieux dont 2 critiques (ma1, ma2), et **Ganse**, 6 lieux.

**Dans le code** : positions, sol d'étoffe, anneau en douze pans et son ombre, trois chutes, trois puits,
onde de plis, galerie de ou2 à ou3, nef des métiers, tapisserie de ou1 ; **la Salle des plans (ou5)** sous
ou4 et **la Cité enfouie (ou7)** sous ou6 (`src/monde/mondes/ourlet{Plans,Cite,Demeures}.ts`, EVO-17e) ;
Maille avec son sas mobile, sa passerelle et l'Observatoire. Valeurs : `OURLET`, `OURLET_DEMEURES` et
`MAILLE` dans `src/config/valeurs.ts`.

**Reste** :

- ou12, la fente permanente et ses 970 m de tunnel. Attention : reliée à ou3, elle contournerait la règle
  « pas avant 12:00 » ; il faudra trancher ce que l'on veut.
- ou11 (lac de fibres), et la fente qui s'entrouvre sous la tache de lumière.
- Maille : ma3 à ma7 ne sont que des points sur le noyau. Ganse n'a pas été touchée.
- Les sons (corde, claquement, impact, sas, portes tisserandes).
- Maille est sombre au-dedans : la passerelle n'est qu'une silhouette entre ses lanternes. Et elle ne se
  dessine à l'endroit qu'avec la correction de `surfaceNets`, qui arrive par `main`.
- **Budget d'image non tenu sur la machine de mesure**, voir plus bas.

### Choix faits en codant (EVO-17e)

- **Accès sous les puits de 06:30 et 17:30** (`mondes/ourletDemeures.ts`) : deux cavités creusées d'avance
  dans le prolongement du palier libre (`a = 0°`, axe `+x` local) de ou4 et ou6, à 34 m de l'axe du puits.
  Rien n'est remaillé à la chute ; les bouchons d'étoffe interdisent toute entrée avant 06:30 (ou5) et 17:30
  (ou7). Les bâtiments sont posés à la radiale de leur propre centre (`raccord_m: 0`) pour que la gravité y
  reste verticale.
- **Échelle tisserande** : portes `iris`, `coulissante` et `battante` de 1,30 à 2,20 m de large et 2,45 à
  3,60 m de haut, marches de 0,42 m (au-dessus de `JOUEUR.marcheAuto` = 0,35 m : il faut sauter pour monter
  à la galerie de ou5 ou à l'étage des maisons de ou7).
- **La Salle des plans (ou5)** : antichambre aux cinq cadres alignés montrant la contraction de l'anneau
  jusqu'au point noir ; salle ronde (rayon 8 m, hauteur 9,2 m) centrée sur la maquette suspendue de la Graine,
  plan d'ensemble au fond (`ou5`) et grand plan piqué d'épingles dorées au-dessus de l'entrée ; galerie en
  hauteur à 4,2 m ceinturée d'une balustrade basse en fils (`0,38` et `0,78 m`) ; escalier en hélice plein.
  83 302 triangles, maillage 1 826 ms, pas du joueur 1,61 ms, 2 portes, 3 pièces.
- **La Cité enfouie (ou7)** : deux rues couvertes (Rue des Anneaux et Rue du Feutre) convergeant vers la
  Placette des Épingles (grand mur nu piqué des trous d'une immense tapisserie détissée, `ou7`), six maisons
  mitoyennes sur deux niveaux (quatre à escalier tisserand, deux à échelle), façades brodées d'anneaux de
  plus en plus détissés, escalier qui finit dans le feutre au bout de la seconde rue. **15 portes** lentes
  (1,6 à 2,0 s) : trop de portes pour les 4 min 30 restant après 17:30, on y revient. Bandeaux fermant le
  haut des rues (6,4 → 7,4 m) et veilleuses chaudes ajoutées après inspection visuelle. 111 090 triangles,
  maillage 1 954 ms, pas du joueur 2,32 ms, 15 portes, 15 pièces.
- **Cadres de murs droits** (`src/monde/batir/compiler.ts`) : le trou d'un mur droit s'élargit d'un
  centimètre sous le cadre, comme sur un mur courbe, pour supprimer le scintillement noir/cyan vu à l'écran.

### Choix faits en codant

- **Une seule règle pour l'anneau** (`mondes/anneauOurlet.ts`) : le dessin, l'ombre au sol, le soleil du
  joueur, la chute et le sas de Maille y lisent les mêmes douze pans.
- L'axe des lests est à 875 m : la chute dure alors 15,01 s et finit à 76,5 m/s, à 0,34 m du puits.
- La toile laisse passer 12 % du jour : à l'ombre, on devine encore les plis.
- **Taches de lumière** recalculées, elles durent 31 à 32 s. Sur ou1 : 10:49, 13:30, 17:16, 19:57. Sur
  ou9 : 10:33, 13:13, 16:57, 19:36, 21:11. Sur ou12 : 10:41, 13:21, 17:06, 19:46, 21:22. Dès 21:33,
  l'étoile gonflée éclaire ou1 en continu. Les heures données plus bas sont celles de la proposition.
- **Pas de vrais retournements en crête** : le sol est une hauteur, il ne peut pas se replier. La crête
  est ronde et le creux pincé. Relief de −8,9 à +6,8 m, pente médiane 0,30 ; 3,8 % du sol dépasse 35°.
- **Les puits sont creusés d'avance**, sous un bouchon d'étoffe qui disparaît à l'impact, sous les
  rubans et la poussière. Rien n'est maillé à l'heure de la chute.
- **On descend par une rampe** taillée dans la paroi (un tour, environ 20 s), et non par les fils pendants.
  De ou2 à ou3, il faut environ 80 s en courant.
- L'onde lève le joueur et la Nasse posée. Un pan tue ; une Nasse posée à moins de 30 m du puits est
  perdue. En l'air, l'anneau ne se touche pas : on passe au travers des rubans.
- À midi, ou2 est au crépuscule : la lueur du puits vient de ses strates, pas du soleil.
- Le câble de Ganse passe à plus de 400 m du centre de Maille au plus près, et non à 156 m.
- **Maille** n'est plus une passoire : des alvéoles en creux, une seule entrée. La coque est maillée une
  fois ; l'iris est fait de douze lames, instances d'une même pièce, que le contact suit au centimètre.
- **Sas ouvert à 2:17, 7:14, 12:11 et 17:10**, pendant 32, 38, 39 et 46 s, délai de 5 s compris.
- L'Observatoire est posé sur le noyau, au bout de la passerelle, et non au centre : on y marche.
- **Images autour de la chute de 12:00** (WebGL 2, 800 × 600, machine partagée et chargée) : 29 à 31 ms au
  calme, 27 ms pendant la chute, 31 ms autour de l'impact. Pire image : 62 ms au calme, 86 ms à l'impact,
  90 ms après. Les 25 ms visées ne sont donc pas démontrées. Les matériaux de la chute sont compilés dès
  l'approche ; avant cela, la pire image était à 134 ms, à 12:00 pile.
- On peut rester enfermé dans Maille : la fenêtre suivante est 5 min plus tard, on ressort au jetpack.

## En deux secondes

Une bille d'ocre **plissée comme un drap**, ceinte d'un large ruban tissé, avec une ombre courbe posée
dessus. Plus la boucle avance, plus le ruban a de trous.

## Le mécanisme : ce que l'anneau lâche, le sol le reçoit

L'anneau va de 600 à 1 172 m du centre, incliné de 16°. Il tourne avec Ganse, en 377 s. À cette
altitude, une orbite libre prendrait 92 s : il est donc trop lent pour tenir seul. **Il est suspendu**,
et le treuil de Ganse est ce qui l'empêche de tomber (`K-ga2` le dit déjà).

Un pan n'est pas une plaque. C'est un filet de rubans autour d'un **lest** de 40 m. Quand un câble lâche,
le lest tombe droit et perce le sol ; les rubans le suivent et se couchent sur les dunes.

| Horloge | Ce qui se passe | Ce que cela ouvre ou ferme |
|---|---|---|
| 6:15 | un câble claque, un pan se détache | 15 s de chute, visible de tout l'hémisphère |
| **6:30** | impact à 77 m/s : **puits de 45 m de large et 60 m de profondeur** (ou4) | la Salle des plans |
| 6:30 → 7:20 | une **onde de plis** parcourt la planète à 25 m/s | une crête de 5 m passe et fait sauter le joueur |
| 11:45 → **12:00** | deuxième chute (ou2) | les galeries, et le chemin critique vers ou3 |
| 17:15 → **17:30** | troisième chute (ou6) | la Cité enfouie |

Chaque pan manquant laisse un trou de 30° dans l'anneau. Le soleil y passe : **une tache de lumière balaie
les dunes à l'ombre** pendant 31 s. Sur ou9, elle passe à 8:38, 14:48, 16:50, 20:05 et 20:57. Les
fibres du sol se contractent à la chaleur et une fente s'entrouvre.

### L'ombre donne aussi l'heure de Maille

Maille fait un tour en 5 minutes et traverse l'ombre de l'anneau et de la planète. Avec cet anneau, le
calcul la met à l'ombre à 2:17, 7:14, 12:11 et 17:09, pendant 28 à 43 s. Le code actuel impose 2:11,
7:11, 12:11 et 17:10 pendant 40 s. **La règle du sas devient visible** : on voit l'ombre glisser sur la
coque, puis la porte s'ouvrir. Entre l'ombre de l'anneau et celle de la planète, la lumière revient une à
trois secondes : le sas doit donc attendre 5 s avant de se refermer. La première fenêtre n'est que de
28 s, contre 40 annoncées par `K-ma2`, à compenser par ce même délai ou par un texte moins précis.

## Surface, volumes, fluides

- **Dunes plissées** : plis de 6 à 14 m, espacés de 24 à 60 m, avec de vrais retournements en crête. Ce
  sont des plis de tissu, pas des dunes de sable : la crête est ronde, le creux est pincé.
- **Puits** : paroi en couches tissées, déchirée, avec des fils pendants que l'on peut descendre.
- **Galeries** : tunnels de 8 à 12 m de large, à voûte en berceau, sur 550 m entre ou2 et ou3.
- **Lac de fibres** (ou11) : surface soyeuse qui reflète l'anneau.
- **Matières** : étoffe à trame visible (l'échelle du tissage change avec la distance), feutre dans les
  creux, fil d'or aux coutures.

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| ★ **ou1**, Dunes d'étoffe | grand pli de 14 m, toujours à l'ombre de l'anneau | atterrissage | une tapisserie datée : les trois chutes |
| ★ **ou2**, Puits de 12:00 | gouffre déchiré de 45 × 60 m | après 12:00, par les fils pendants | les galeries |
| ★ **ou3**, Galerie des métiers | nef de 90 m, douze métiers de 15 m | 552 m depuis ou2 | le cocon se détend à la chaleur |
| **ou12**, Puits caché | fente de 2 m dans l'ombre | en permanence, mais 970 m de tunnel | on entre sans attendre de chute |
| ★ **ma2**, Sas hexagonal | iris de 24 m dans la coque de Maille | 40 s à l'ombre | la règle de l'ombre |
| ★ **ma1**, Observatoire de la Graine | sphère armillaire de 30 m, au centre | par le sas | le créneau du périastre, 19:00 à 21:30 |

### Déplacements nécessaires

Les trois puits actuels ne tiennent sous **aucun** anneau plausible. En gardant ou2, il suffit de poser
ou4 en (3.6, −76.6) et ou6 en (−6.9, −39), avec ou7 juste à côté en (−10, −33). ou12, « dans l'ombre de
l'anneau », est aujourd'hui en plein soleil : le mettre en (24, 150), entre ou1 et ou9.

Ganse doit orbiter dans le plan de l'anneau, sans quoi son câble traverse Maille à 4:19. Avec une phase
de 300°, il passe au plus près à 156 m du centre de Maille, donc à 36 m de sa coque, à 16:34. C'est
sans danger, et beau à voir.

## Air, lumière, dangers

- **Son** : grincement de corde qui monte pendant une minute, claquement, silence de la chute, puis
  l'impact, que l'on sent avant de l'entendre.
- **Lumière** : le bord de l'ombre est la frontière du monde. Peu de soleil, de 0,11 à 0,29 fois Osier.
- **Danger** : être sous un pan. Son ombre grandit autour du joueur pendant 15 s, assez pour sortir en
  courant.

## Génération

- Plis : somme de sinus à phase déformée par `Bruit`, puis pincement, dans `src/monde/mondes/ourlet.ts`.
- Onde de plis : canal `fenetre` de B1, avec τ = heure d'impact + distance / 25 m/s. Trois ondes et deux
  canaux seulement : les deux premières partagent un canal, elles sont séparées de 5 min 30.
- Puits : `Cavite` datée (B5), tuiles prêtes 20 s avant, échange caché par la poussière.
- Anneau : ruban en secteurs de 30°, rendu en instances, disque percé dans `src/monde/ombres.ts` (B3).
- **Maille** par blocs (B8) : aujourd'hui, chaque ouverture du sas remaille tout le corps sur le fil
  principal, soit près d'une seconde sur le PC de développement. L'iris devient une pièce mobile.

## Budget

680 000 triangles et 130 draw calls en Haut, 290 000 et 95 en Moyen. L'anneau : 60 000 triangles de près,
8 000 de loin. Maille : 300 000 et 80. CPU : 3 ms, sans pic au moment des chutes.

## Tests automatiques

- Chaque lest lâché 15 s avant l'heure touche le sol à moins de 5 m de son puits.
- À 11:59, ou2 est un sol plein ; à 12:01, on y descend jusqu'aux galeries.
- ou1, ou9 et ou12 sont à l'ombre toute la boucle, sauf pendant les taches de lumière.
- Le sas s'ouvre quand `ombres.ts` met Maille à l'ombre et se referme 5 s après le retour du soleil, sans
  battement.
- Aucune image de plus de 25 ms pendant les 5 s qui entourent une chute.

## Acceptation visuelle

- On suit un pan des yeux, du câble rompu jusqu'au trou, sans coupure ni échange visible.
- De près, on voit la trame ; de loin, on voit les plis. Jamais de sable.
- L'ombre de l'anneau est nette et courbe, et bouge avec l'étoile.
