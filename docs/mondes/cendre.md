# Cendre, courir avec la nuit (EVO-15)

> Planète naine, R = 180 m, g = 4 m/s², sur l'orbite la plus basse. 7 lieux, aucun critique.

**Aujourd'hui dans le code** : relief `braise` de −15 à +11 m, sans rotation propre. L'astre plonge dans
l'étoile à 15:00 par son rail, mais sa surface n'en souffre pas. Tout ce qui suit est proposé.

## En deux secondes

Un **charbon feuilleté** devant un mur de feu. Un côté blanc à force de lumière, l'autre noir et craquelé
de rouge, et une traîne d'écailles qui s'envolent.

## Le mécanisme : la nuit accélère

Cendre tombe en spirale. Chaque tour est plus court que le précédent, et comme elle ne pivote pas sur
elle-même, **un tour est un jour**. La nuit est le seul endroit vivable, et elle se déplace.

| Tour | Durée du jour | Vitesse de l'ombre au sol | Le joueur |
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
| **12:20** | la face du jour **touche** l'étoile | il faut être parti |
| 15:00 | engloutissement | Cendre n'existe plus |

**Cendre ne dévoile rien : elle perd.** Ce qui s'épluche ne cache pas de ruine. Au contraire, chaque tour
efface une phrase, une stèle, une rampe. Ce que l'on n'a pas lu à temps est perdu pour cette boucle.
C'est ce qui la sépare nettement d'une planète qui se découvrirait peu à peu.

## Surface, volumes, matières

- **Feuillets** : ardoise brûlée en couches de 1 à 2,5 m, à bord retroussé.
- **Tranchée d'ombre** (ce6) : sillon de 140 m, large de 5 m, profond de 14 m, **presque refermé en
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

Le texte de la Tranchée promet un abri « jusqu'à 15:30 », une demi-minute après la fin de l'astre. Il faut
écrire 12:00.

## Air, lumière, dangers

- **Son** : crépitement continu, claquement d'ardoise à l'aube, et le grondement de l'étoile qui monte.
- **Lumière** : le jour est aveuglant, l'image se délave jusqu'au blanc sur les bords de la visière.
- **Danger** : 6 secondes de plein soleil tuent. Le bord de l'ombre suffit à prévenir.
- L'attraction de l'étoile pèse jusqu'à 20 % du poids en fin de vie : on se sent plus léger à midi.

## Génération

- Relief : couches quantifiées dans `src/monde/mondes/cendre.ts`. L'épluchage est le canal `front` de B1,
  une couche par aube, au plus deux couches vivantes par lieu et 10 m au total.
- Heure de l'aube : `Rails.position('cendre', t)`, par dichotomie, comme sur Lisière.
- Écailles : averse de B4, émise le long de l'aube seulement.
- Mur d'étoile : `FormeEtoile` existe. Il faut la granulation, et un fondu quand la surface la touche.

**Limite actuelle** : B1 n'a que deux canaux, et il y a quatre aubes. Chaque lieu ne s'épluche donc que
deux fois, choisies selon sa longitude.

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
