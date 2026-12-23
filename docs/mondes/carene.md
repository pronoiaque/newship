# La Carène et la Dérive, l'Exode (EVO-13)

> **Carène** : épave de 840 × 336 × 192 m, à 45 000 m de la Veilleuse. 15 lieux, 2 critiques (ca1, ca14).
> **Dérive** : fragment de 120 m de rayon, g = 4 m/s², amarré à 1 500 m. 11 lieux, 4 critiques (de1, de2,
> de5, de7).

**Aujourd'hui dans le code** : la Carène est une coque ellipsoïdale avec deux brèches et un plancher.
Toutes les 3 min, `Rails.rotation` la **retourne de 180° en 1,5 s** : ses extrémités dépassent alors
1 300 m/s. La Dérive est un caillou ordinaire. Tout ce qui suit est proposé.

## En deux secondes

Une **côte de baleine en bois noir**, éventrée, qui roule lentement. Au bout d'un fil, un bout de colline
éclairé par **un mur de lumière qui ne bouge pas**.

## La Carène : la coque roule, pas la pesanteur

L'arche a gardé un « bas » fixe dans l'espace, à 4 m/s². C'est la coque qui tourne autour de sa longueur,
**un tour en 6 minutes**, soit 1° par seconde. Au bout de 3 minutes, le plafond est devenu le sol : la
règle du lore est respectée, sans à-coup.

| Temps du tour | Surface praticable | Ce que cela ouvre |
|---|---|---|
| 0:00 → 0:45 | le plancher | Pont principal, Salle du conseil |
| 0:45 → 2:15 | la muraille tribord | Cales, Bibliothèque |
| 2:15 → 3:45 | le plafond | chambres d'Ourdisse, de Trame et de Lisse |
| 3:45 → 5:15 | la muraille bâbord | Machines, Puits de gravité |
| 5:15 → 6:00 | le plancher à nouveau | |

Chaque surface se marche tant qu'elle penche de moins de 45°, soit 90 s. Ensuite on glisse vers la
suivante. **On ne prend pas de porte, on attend que la pièce tourne.** Le mobilier est cloué sur les
quatre faces, chacune pour un usage : c'est la preuve que l'arche a été dessinée ainsi.

Les volumes intérieurs sont cloisonnés à 12 m au plus. Une chute de 12 m à 4 m/s² finit à 9,8 m/s, sous
le seuil de blessure (12 m/s).

## La Dérive : marcher dans une explosion arrêtée

C'est l'idée la plus forte du lot. L'étoile des Tisserands a explosé, et la première Graine a figé
l'instant. L'onde n'avance plus, mais elle a **une profondeur** : plus on s'approche du front, plus on est
tard dans l'explosion. **L'espace y remplace le temps.**

La position le long de l'axe du front (de −120 m à +120 m) donne l'instant :

| Lieu | Position | Ce que l'on voit |
|---|---|---|
| **de7**, Cratère de la Graine | −116 m | la dernière heure calme : herbe tressée, rosée, étoiles |
| **de8**, Maison d'Ourdisse | −79 m | ombres dures, premiers fils qui fument |
| **de5**, Premier métier | +13 m | peinture qui cloque, toile soulevée par un vent immobile |
| **de2**, Ville d'origine | +51 m | toits décollés, suspendus à un mètre de leurs murs |
| **de1**, Fragment | +92 m | éclats arrêtés en l'air, sur lesquels on grimpe |
| **de3**, Lumière arrêtée | +120 m | un mur blanc, solide, tiède, qui bourdonne |

On arrive près du mur, dans le désastre, et le chemin critique (de1, de2, de5, de7) **remonte le temps**
jusqu'à la dernière heure calme. Reculer d'un pas répare une fenêtre ; avancer d'un pas la brise.

Rien ne bouge : la géométrie est entièrement **statique**. L'effet le plus spectaculaire du système est
aussi le moins cher.

Seule exception, la **Faille de lumière** (de10) : le bouclier cède, et sur 8 m le temps s'écoule. On y
voit une seule tuile achever sa chute, très lentement, pendant les 22 minutes de la boucle.

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| ★ **ca1**, la Coque | membrures de 60 m, bordés arrachés | atterrissage sur l'axe, là où la vitesse est nulle | la coque roule |
| ★ **ca14**, Puits de gravité | fût de 9 m de large, traversant de part en part | muraille bâbord : quand le fût est couché, on le traverse à pied, 90 s par tour | un fil mène à la Dérive |
| ★ **de1**, le Fragment | falaise brisée, éclats suspendus | par le fil | une supernova arrêtée |
| ★ **de2**, Ville d'origine | 14 maisons tressées, à tous les stades de la ruine | entre les éclats | ils vivaient comme les Vanniers |
| ★ **de5**, Premier métier | métier de 12 m, monté en hâte | par la rue centrale | la première Graine |
| ★ **de7**, Cratère de la Graine | vasque lisse de 25 m, parfaitement calme | au bout du chemin | les Tisserands sont dans les fils |

## Air, lumière, dangers

- **Carène** : craquements de charpente, objets qui roulent d'une face à l'autre, noir complet hors des
  brèches. Danger : se laisser surprendre par la pente.
- **Dérive** : silence absolu près du mur, insectes et vent au Cratère. La Veilleuse, trop loin, n'y
  éclaire rien ; toute la lumière vient du front. Danger : toucher le mur.

## Génération

- Carène : `Volume` par blocs (B8). La cellule actuelle fait 9,6 m, plus que l'épaisseur de la plupart des
  cloisons. Roulis continu dans `Rails.rotation` ; `graviteLocale(p, t)` renvoie le bas fixe, exprimé
  dans le repère de la coque.
- Entraînement par la coque : au plus 2,9 m/s à la muraille, traité par `vitesseSol` (B6).
- Dérive : fonction `instant(p)` de la position seule. Elle règle, à la génération, l'écart de chaque
  pièce à sa place, la couleur du sol et la hauteur des fibres. `src/monde/mondes/derive.ts`.
- Mur : surface émissive opaque, avec un léger grain ; un seul draw call. Une lumière directionnelle fixe
  remplace celle de l'étoile.

## Budget

650 000 triangles et 140 draw calls en Haut, 280 000 et 100 en Moyen. La Carène est coupée en six
sections, avec portes et occultation. CPU : 3 ms sur la Carène, 1,5 sur la Dérive.

## Tests automatiques

- La vitesse d'un point de la coque ne dépasse jamais 3 m/s.
- À tout instant, au moins une face de chaque salle penche de moins de 45°.
- Le vrai `Joueur` traverse la Carène de ca1 à ca14 en deux tours, sans chute mortelle.
- `instant(p)` décroît tout au long de l'itinéraire de1 → de2 → de5 → de7.
- La Dérive est identique, à l'octet près, à 0:00 et à 21:00, sauf dans la Faille.

## Acceptation visuelle

- Vue du dehors, la Carène roule avec lenteur et poids.
- Une même maison type est reconnaissable intacte, fumante et éclatée, à trois distances du mur.
- Sans texte, un testeur dit : « en m'éloignant de la lumière, je remonte le temps. »
