# Ourlet, l'étoffe et son anneau (EVO-11)

> Planète, R = 400 m, g = 9 m/s², à 32 500 m de la Veilleuse. 13 lieux, 3 critiques (ou1, ou2, ou3).
> Avec **Maille**, 7 lieux dont 2 critiques (ma1, ma2), et **Ganse**, 6 lieux.

**Aujourd'hui dans le code** : relief `dunes` de ±10 m. L'anneau est un décor : quatre tubes dans
`src/rendu/scene.ts`, que l'on éteint à chaque chute. Il n'a ni collision ni ombre, et **aucun puits ne
s'ouvre**. Tout ce qui suit est proposé.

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
