# Cendre, courir avec la nuit (EVO-15)

> Planète naine, R = 180 m, g = 4 m/s², sur l'orbite la plus basse. 7 lieux, aucun critique.

**Dans le code** (première étape) : la nuit qui accélère, les feuillets qui partent à l'aube, le plein soleil
mortel, la Tranchée d'ombre, le Puits de lumière et sa salle, le Thermomètre, la Mésange, la Dernière stèle,
les braises et les écailles.

### Choix faits en codant

- **Les vitesses du tableau sont des moyennes par tour**, mesurées sur le rail à l'équateur : 290,5 s, 214,5 s,
  171,5 s et 147 s ; 3,9, 5,3, 6,6 et 7,7 m/s. Le tableau est juste. L'aube, elle, accélère sans arrêt :
  3,3 m/s à 0:00, 5,0 vers 5:30, 7,8 à 12:00. Loin de l'équateur, elle ralentit (× cosinus de la latitude).
- **Le rail de Cendre ne saute plus.** Sa vitesse angulaire était constante par paliers de 0,5 s : le sol en
  prenait un à-coup deux fois par seconde, assez pour projeter le joueur dès le départ de la boucle.
- **Marcher tue à qui part juste devant l'aube** au deuxième tour (mort entre 7:55 et 8:20). Qui part du
  milieu de la nuit garde de l'avance un tour de plus.
- **Deux couches, deux aubes** : celle du dessus (jusqu'à 2,3 m) part au premier tour, celle du dessous
  (jusqu'à 2 m) à la troisième aube. Le reste du temps, l'aube brûle sans arracher. Environ 60 % de la surface
  est couverte ; les couches s'amincissent sur deux méridiens (−40° et −100°) pour cacher la couture.
- **Les lieux sont sur socle nu** : rien ne part autour d'eux, donc rien n'y flotte ni n'y disparaît. Effacer
  une phrase ou une rampe reste à faire.
- L'heure se calcule **en angle**, sans dichotomie, et le shader fait le même calcul que le contact : aucune
  tuile n'est refaite quand le sol s'en va.
- **Plein soleil** : le disque est vu par sept points, à travers le vrai relief, la stèle, la voûte et la
  coque. Sous 15 % de disque visible, rien ; à partir de 50 %, la mort en 6 s. À l'ombre, on refroidit en 10 s.
  La cabine de la Nasse protège. Le bord de la visière blanchit à mesure.
- **Tranchée de 155 m** au lieu de 140, rampes comprises : à pied, une rampe de 14 m ne peut pas être plus
  courte. Elle est voûtée sur 66 m ; le fond y reste à l'ombre jusqu'à 12:00, disque entier compris.
- **Puits placé à l'équateur** (0°, 132°), sinon l'étoile ne passe jamais dans l'axe. Une galerie en pente
  mène aussi à la salle : le fût seul demandait le jetpack. Dans la salle, seul le pilier brûle.
- Au-delà de 60° de latitude, il n'y a jamais de nuit.

### Reste

- Les sons : crépitement, claquement d'ardoise à l'aube, grondement qui monte.
- Vérification visuelle WebGPU sur vraie carte graphique.

### Ajouts EVO-15 (A-22 à A-25)

- **Fin de Cendre (A-22)** : `etatFin(t)` et `distanceMur(p, t)` sur `SolCendre`. La face du jour
  touche la Veilleuse à `12:20,6` (`740,6–741 s`), puis Cendre s'enfonce jusqu'à l'engloutissement à
  `15:00` (`900 s`). La garde `!rails.visible(corps, t)` s'exécute **avant** `changerDominant` dans
  `Joueur.pas` et `Vaisseau.pas` (car le rail saute sous l'étoile à `t = 900`). Visuellement, `murFeu`
  (rideau de granulation solaire en GLSL + WGSL) monte dès `10:00`, et `PluginCendre` fond la roche au
  contact via les canaux `cielCendre.z/.w` déjà réservés (zéro entrée pixel ajoutée).
- **Effacements à l'aube (A-23)** : `aubesPassees(d, t)` compte les passages d'aube. Le support de
  `ce1` (Le Rivage de cendre) disparaît et n'est plus lisible après la 2e aube, ainsi que 8 phrases,
  cairns et rampes basses autour de `ce1`, `ce7` et des bouches de la Tranchée et du Puits (`ce7` reste
  lisible jusqu'à `12:00`).
- **Ombre du joueur (A-23)** : `longueurOmbreJoueur` projette une silhouette sombre au sol à l'opposé
  du soleil, courte à midi et allongée jusqu'à `18 m` à l'aube et au soir, puis effacée la nuit.
- **Mésange éclairée (A-24)** : lampe chaude intérieure posée près de la banquette (`PluginLampes`,
  puissance dosée à `0,52` après une première capture trop surexposée) et bois intérieur éclairci.
  `pierre.emissiveColor` abaissé à une teinte ardoise sombre pour préserver le contraste.
- **Stèle fine et parois solides (A-25)** : la dalle de la Dernière stèle passe à `88³` cellules sans
  entailles grossières, et les neuf lignes (trois fanées en haut, six ardentes en bas) sont tracées sur
  une fine plaquette transparente `DynamicTexture`. Dans `src/rendu/cavites.ts`, une cavité où l'on
  arrive déjà sous terre (`percee < 1,0`) est maillée aussitôt pour éviter toute paroi transparente.
- **Marée à midi (mesure)** : Cendre est en chute libre autour de la Veilleuse ; l'allègement dû au
  gradient solaire vaut `~0,12 m/s²` à `t = 0` (~3 %) et `~0,63 m/s²` à `t = 720` (~16 %).

## En deux secondes

Un **charbon feuilleté** devant un mur de feu. Un côté blanc à force de lumière, l'autre noir et craquelé
de rouge, et une traîne d'écailles qui s'envolent.

## Le mécanisme : la nuit accélère

Cendre tombe en spirale. Chaque tour est plus court que le précédent, et comme elle ne pivote pas sur
elle-même, **un tour est un jour**. La nuit est le seul endroit vivable, et elle se déplace.

| Tour | Durée du jour | Vitesse moyenne de l'ombre au sol | Le joueur |
|---|---|---|---|
| 1 | 291 s | 3,9 m/s | en marchant (5 m/s), on tient |
| 2 | 214 s | 5,3 m/s | la marche ne suffit plus |
| 3 | 172 s | 6,6 m/s | il faut courir (8,5 m/s) |
| 4 | 147 s | 7,7 m/s | le moindre arrêt se paie |

| Horloge | Ce qui se passe | Ce que cela ferme |
|---|---|---|
| 0:00 | l'étoile occupe déjà 60° de ciel ; éclairement de 7,6 | rien : tous les lieux existent |
| à chaque aube | la surface éclairée **perd une couche** de 1 à 2,5 m, en écailles | les traces, les cairns, les marches basses |
| vers 8:00 | la moitié des reliefs est partie | le Rivage de cendre n'est plus un rivage |
| **12:21** | la face du jour **touche** l'étoile | il faut être parti |
| 15:00 | engloutissement | Cendre n'existe plus |

**Cendre ne dévoile rien : elle perd.** Ce qui s'épluche ne cache pas de ruine. Au contraire, chaque tour
efface une phrase, une stèle, une rampe. Ce que l'on n'a pas lu à temps est perdu pour cette boucle.
C'est ce qui la sépare nettement d'une planète qui se découvrirait peu à peu.

## Surface, volumes, matières

- **Feuillets** : ardoise brûlée en couches de 1 à 2,5 m, à bord retroussé.
- **Tranchée d'ombre** (ce6) : sillon de 155 m, large de 5 m, profond de 14 m, **presque refermé en
  voûte**. Un sillon ouvert ne suffirait pas : l'étoile occupe au moins 60° de ciel et l'inonderait à
  midi.
- **Puits de lumière** (ce4) : fût vertical de 6 m de large qui traverse la croûte. Une fois par tour,
  l'étoile passe dans son axe et un pilier de feu descend jusqu'à la salle creuse.
- **Matières** : cendre feuilletée, scorie, braise dans les fentes (émission selon le temps écoulé depuis
  le coucher).

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| **ce2**, la Mésange | vaisseau couché, à demi pris dans un feuillet | dès le premier tour | Vime n'est jamais reparti |
| **ce5**, Thermomètre stellaire | colonne de 20 m dans la salle creuse, graduée | Puits de lumière, entre deux passages du soleil | l'étoile devait vivre mille ans de plus |
| **ce6**, Tranchée d'ombre | sillon voûté, à parois feuilletées | à l'abri à chaque tour, jusqu'à 12:00 | le temps de lire la dernière stèle |
| **ce7**, Dernière stèle | dalle de 4 m, au bout de la course | à 118° de la Tranchée, soit 370 m | « La Graine boit l'étoile » |

Le texte de la Tranchée promettait un abri jusqu'à 15:30, après la fin de l'astre. Il dit maintenant 12:00.

## Air, lumière, dangers

- **Son** : crépitement continu, claquement d'ardoise à l'aube, et le grondement de l'étoile qui monte.
- **Lumière** : le jour est aveuglant, l'image se délave jusqu'au blanc sur les bords de la visière.
- **Danger** : 6 secondes de plein soleil tuent. Le bord de l'ombre suffit à prévenir.
- L'attraction de l'étoile pèse jusqu'à 20 % du poids en fin de vie : on se sent plus léger à midi.

## Génération

- `src/monde/mondes/cendre.ts` : relief, heure du lieu, couches, dose de soleil. Heure lue sur
  `Rails.position('cendre', t)`.
- `src/monde/mondes/cendreManteau.ts` : épaisseur des deux couches, rangée dans les sommets des tuiles.
- `src/monde/mondes/cendreOuvrages.ts` : Tranchée, Puits, Thermomètre, Mésange, stèle.
- `src/rendu/materiaux/cendre.ts` et `src/rendu/cendre.ts` : ardoise, calcination, braises, pilier, écailles.

## Budget

400 000 triangles et 70 draw calls en Haut, 200 000 et 50 en Moyen. CPU : 2,5 ms.

## Tests automatiques

- Vitesse du bord de l'ombre conforme au tableau, à 5 % près.
- Un `Joueur` en marche survit au premier tour et meurt au deuxième ; en course, il survit au quatrième.
- Aucun sol ne remonte jamais ; aucun lieu lisible ne disparaît avant son heure.
- Le fond de la Tranchée reste à l'ombre jusqu'à 12:00, disque entier de l'étoile compris.

## Acceptation visuelle

- Le mur de feu inquiète avant toute explication.
- En courant, on voit sa propre ombre s'allonger puis disparaître.
- Deux captures du même lieu, à 1:00 et à 10:00, montrent une perte évidente.
