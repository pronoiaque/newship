# Soufflet, la marée de brume (EVO-09)

> Planète, R = 600 m, g = 12 m/s², à 18 500 m de la Veilleuse. 17 lieux, 4 critiques (so1, so3, so5,
> so6). Avec sa lune **Bulle**, 9 lieux.

**Fait** : la respiration à quatre temps et sa nappe, trois gorges à gradins, la pression et ses signes,
so1, so3, so5, so6. **Reste** : voir la dernière section. Le reste de la fiche est la proposition.

## En deux secondes

Une boule rousse **fendue de grandes entailles remplies de lait**. En deux minutes le lait descend, les
entailles deviennent des gouffres noirs, puis il remonte. De loin, la planète respire.

## Le mécanisme : quatre temps, deux longs, deux brefs

L'air s'échappe des profondeurs, puis y retourne. Il entraîne une nappe de brume lourde, qui est la
frontière entre le respirable et l'écrasant : **sous la brume, la pression tue**. Le cycle dure 240 s et
suit le rythme que révèle déjà la Valve du nord (`F-RYTHME`) :

| Temps du cycle | Durée | Brume | Joueur |
|---|---|---|---|
| Expiration | 85 s | descend de +22 m à −108 m | on descend derrière elle |
| Poumon vide | 35 s | immobile au fond | les portes basses sont libres |
| Inspiration | 85 s | remonte | il faut être en route |
| Poumon plein | 35 s | recouvre les plaines jusqu'à +22 m | se tenir sur une corniche ou dans un abri |

La nappe se déplace au plus à 2,3 m/s. La marche va plus vite, mais pas l'escalade : c'est le chemin de
sortie qui se calcule, pas la course.

| Profondeur | Temps à découvert par cycle | Entre… et… |
|---|---|---|
| plaine (0 m) | 160 s | 0:22 → 3:03 |
| −40 m | 123 s | 0:41 → 2:44 |
| −60 m | 105 s | 0:50 → 2:35 |
| −80 m | 86 s | 1:00 → 2:25 |
| −105 m | 50 s | 1:17 → 2:08 |

L'ancienne courbe (un sinus redressé) avait un point anguleux : la brume y serait repartie d'un coup sec.
La courbe à quatre temps le supprime et garde les mêmes extrêmes, à 0:00 et vers 2:00.

### La part de l'étoile

Le soleil dilate la nappe : elle forme un **bourrelet du côté du jour**, plus haut de 8 m au réveil et de
20 m quand l'étoile a gonflé. Côté nuit, elle est plus basse de 6 à 8 m. À −80 m, cela fait 92 s à
découvert dans la nuit, et 68 s sous un bourrelet de 15 m. Le Canyon des souffles (so3) reste de nuit
jusqu'à 21:08 : la voie critique ne se durcit donc pas en fin de boucle.

### Dans la boucle

Il y a cinq respirations et demie. La marée basse tombe vers 1:42, 5:42, 9:42, 13:42, 17:42 et 21:42.
Un joueur qui arrive au hasard attend au plus trois minutes et demie, avec le paysage qui se vide sous
ses yeux.

## Surface, volumes, fluides

- **Trois canyons** de 18 à 40 m de large et 115 m de profondeur, à gradins. Chaque palier porte une
  ligne de dépôt pâle : c'est l'échelle de marée, lisible sans texte.
- **Plaines-membranes** : le sol se soulève de 3 à 6 m pendant l'inspiration, avec des plis au bord.
- **Cheminées** : 20 à 30 bouches de 2 à 6 m qui sifflent à l'expiration et portent le joueur sur 25 m.
- **Matières** : argile en strates rousses, peau tannée sur les membranes, dépôt de sel, lichens
  minces au-dessus de +22 m seulement. La ligne de vie marque la marée haute.

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| ★ **so1**, Corniche-abri | surplomb de 12 m au-dessus de la marée haute, face au canyon | à pied | on regarde un cycle entier : deux minutes, deux minutes |
| ★ **so3**, Canyon des souffles | gorge de 115 m, parois en tuyaux d'orgue, porte à −80 m | 178 m depuis so1, puis 80 m de gradins | l'accord de souffle, joué par la gorge elle-même |
| ★ **so5**, Abris de pierre | sept murets courbes sur des buttes de 35 m, tous tournés du même côté | plaine, à marée basse | la direction du vent, donc de la grande valve |
| ★ **so6**, Valve du nord | iris de pierre de 30 m, douze lames qui s'ouvrent au souffle | 1 110 m depuis so5 : 130 s en courant, pour 160 s à découvert, avec des buttes en chemin | quatre temps, deux longs, deux brefs |
| **so7**, Lac de pression | vasque de 90 m, fond à −40 m | à sec pendant deux minutes | une porte au fond |
| **so16**, Grande Valve | clapet de 40 m, axe et contrepoids | cheminée | la bloquer fige la marée jusqu'à la boucle suivante |

**Bulle** est un ballon de 96 m de rayon amarré au-dessus de la nappe. Sa membrane s'enfonce de 40 cm
sous le pas. L'attraction de Soufflet y domine (9 m/s²) : à l'intérieur, le bas est du côté de Soufflet.

## Air, lumière, dangers

- **Son** : la planète entière donne le rythme, grave à l'expiration, aspiré à l'inspiration.
- **Lumière** : bancs de brume éclairés par-dessus. Dessous, un gris vert où l'on voit à 15 m.
- **Pression** : la visière grince puis se fend en étoile, la combinaison se plaque, le son s'étouffe.
  Dix secondes sous la nappe sont mortelles.
- La mort de la Fosse écrasée (so12) s'explique alors d'elle-même.

## Génération

- Canyons et gradins : `Tranchee` du lot « creusements », dans `src/monde/mondes/soufflet.ts`.
- Membranes : canal `pouls` de B1, au plus 6 m en 85 s, soit bien moins que 2 m/s.
- **Nappe** (B4) : une coquille à l'altitude `N(t) = 22 − 130 × s(t)`, plus le bourrelet. La même
  fonction sert à `exposition()` et au shader.
- Lames des valves et clapet : pièces rigides tournantes. B6 n'existe qu'à l'EVO suivante : ici, une
  dizaine de `sdBoite` orientées selon `t` suffit.
- La Grande Valve bloquée est une date enregistrée : après elle, `s(t)` est gelé.

## Budget

650 000 triangles et 120 draw calls en Haut, 280 000 et 90 en Moyen. La nappe est une seule couche
transparente ; vue de l'orbite, elle devient opaque. CPU : 2,5 ms.

## Tests automatiques

- `s(t)` est continue, de même que sa pente, et passe par 0 et 1 aux bons instants.
- Temps à découvert conformes au tableau, à 2 s près.
- Rejeu so1 → porte à −80 m → so1 dans un seul cycle ; un départ à 2:00 du cycle échoue.
- La nappe ne recouvre jamais so1, so5 ni so6.

## Acceptation visuelle

- Deux captures à deux minutes d'écart semblent montrer deux planètes.
- Du haut de la corniche, un testeur prédit le retour de la brume dès le deuxième cycle.
- Le bord de la nappe contre la roche est doux : aucune ligne d'intersection nette.

## Choix faits en codant

- **Une seule courbe** : `src/monde/respiration.ts`. `evenements.souffle`, la pression, la Valve et le
  shader la lisent. `souffle(t)` n'était lu par personne ; les textes (deux minutes, deux minutes ;
  quatre temps, deux longs, deux brefs) disaient déjà la nouvelle courbe.
- **La gorge s'ouvre en V** : 18 m au fond et environ 70 m entre les bords. Des paliers tous les vingt
  mètres et des parois marchables par endroits ne tiennent pas dans 18 à 40 m de large. Les deux parois
  diffèrent : larges paliers du côté du chemin, tuyaux d'orgue plus raides en face.
- **Une voie taillée** descend chaque gorge : pente 0,48, 4,4 m de large, bornée de petites lueurs. Sans
  elle, un marcheur glisse (limite de 35°).
- **so1 → −80 m → so1**, mesuré avec le vrai `Joueur` : 38 s de descente et 40 s de remontée en courant,
  65 s et 70 s en marchant. En courant, un départ réussit de 0:18 à 1:50 du cycle. À 1:55 et à 2:00, on
  meurt en remontant.
- **La voie critique est de nuit** : la nappe garde donc une clarté minimale, et les bornes luisent.
- **Buttes** : so1, so5 et so6 ne dominaient pas la marée ; leurs sommets sont à +34 et +35 m. Deux
  refuges à +36 m coupent la traversée de so5 à so6, qui prend environ 150 s d'une traite.
- **Plaines adoucies** : on garde 65 % du relief d'origine, qui faisait glisser une fois sur dix.
- **La Valve est debout**, à demi enfouie, pour qu'on lise ses douze lames depuis la plaine. Quatre arcs
  s'allument l'un après l'autre sur l'anneau, et une perle y court : le rythme se lit sans texte. Les
  tuyaux de so3 luisent aux mêmes temps.
- **so12** est posé au fond d'une gorge, à −108 m. À marée basse, il garde
  6 m puis 0,5 m de brume, et ne se découvre qu'au sixième souffle, vers 21:42.
- **La nappe** réutilise les tuiles du sol, levées par le shader : l'épaisseur de brume est connue en
  chaque point, donc le bord contre la roche est doux. Sous quatorze mètres de brume, le sol vu d'en haut
  n'est pas dessiné.
- **La visière** ne se fend pas pour de bon : des lignes de contrainte gagnent vers le centre avec un
  craquement à chaque cran, puis se referment à l'air libre.

## Reste

- Soulèvement des plaines-membranes, cheminées, so7 (Lac de pression), so16 (Grande Valve et marée figée).
- so10 et so15 sont sous la marée haute : leurs habitants vivraient noyés. À percher.
- Son de la planète, étouffement du son sous la nappe.
- La porte de so3 ne s'ouvre pas encore : l'accord de souffle reste à brancher.
- **Bulle**. `src/monde/rails.ts` y garde une copie de l'ancienne courbe, à remplacer par `souffle()`.
