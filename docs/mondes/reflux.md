# Reflux, l'éboulement qui remonte (EVO-10)

> Planète, R = 400 m, g = 9 m/s², à 28 000 m de la Veilleuse. 17 lieux, 5 critiques (re1, re2, re3,
> re4, re6). Avec sa lune **Remous**, 9 lieux.

**État : le mécanisme, les cinq lieux critiques, le torrent, re5, re14, re15, Remous et quatre demeures à
visiter (re4, re7, re9, re12) sont dans le jeu.**

### Fait

- **914 pièces mobiles** (`src/monde/mobiles.ts`) : une formule par trajet, aucune simulation. Un arbre
  de boîtes par tranche de 30 s : 8 à 11 boîtes lues par question (mesuré à 661 pièces).
- **Le joueur est porté** (`src/physique/joueur.ts`) : il part avec la pièce sous ses pieds, marche par
  rapport à elle et saute avec son élan. Une pierre lancée blesse au-delà de 12 m/s, tue au-delà de 20.
- **Pont (re2)** : piles dès 5:00, arches dès 10:00, tablier dès 11:40. Entier de 15:00 à 19:00
  exactement comme `pontReflux(t)`, puis démonté vers la carrière.
- **Cité (re4)** : 24 tours et 32 dalles-ascenseurs, la première à 1:28. La dernière pierre se pose à
  21:59.
- **Champ de débris (re1)**, **Horloge (re6)**, **Archive (re3)** et sa galerie.
- **Rougeoiement** du sol et des pierres dès 20:00 ; l'air s'y use jusqu'à trois fois plus vite.

- **Torrent** : l'eau part d'une source au fond de la gorge, traverse le lit et **remonte la paroi** sur
  20 m, jusqu'à un bassin. Rendu : l'eau d'Osier (`src/rendu/materiaux/eau.ts`), sans la modifier.
- **Secret du torrent** : on entre dans la nappe par le pied, l'eau porte le corps jusqu'en haut. Le
  bassin **défait ce que le corps a subi** : il rend l'air et referme les blessures. Rien ne le dit ; on
  le découvre en suivant l'eau.
- **La Nasse posée sur une pièce part avec elle** (`src/physique/vaisseau.ts`), même sans pilote. On en
  décolle avec son élan. Une pierre lancée la projette et l'abîme, aux mêmes seuils qu'un choc.
- **Échafaudages** : 84 bois rangés au fond de la gorge, dressés contre les piles de 19:00 à 19:30,
  rendus après 20:00. On en descend d'étage en étage, sans se blesser.
- **Heures du Pont** : une dalle gravée passe à cinq mètres de re1, à chaque minute.
- **re5** : les pas du joueur sont déjà là, de ses pieds jusqu'au lieu. Ils s'effacent quand il marche
  dessus ; s'il s'écarte de 6 m, ils suivent son nouveau chemin.
- **re14** : sous le Pont, entre les piles, six blocs noircis.
- **re15** : un monolithe noir de 22 m montre Remous au plus haut de sa course. Douze éclats s'en
  détachent et tombent à l'endroit, un toutes les 105 s.
- **Remous** (`src/monde/mondes/remous.ts`) : quatre zones rejouent leurs 30 s. Le tourbillon de galets
  (rm1), le rocher qui tombe 44 fois (rm2), six instruments (rm3), cinq silhouettes (rm5).

- **Demeures (EVO-17d)**, dressées avec le jeu de pièces (`docs/BATIR.md`), à la taille des Tisserands :
  - **Bibliothèque des fins (re9)** : une rotonde dans la Cité, `src/monde/mondes/refluxBibliotheque.ts`.
    Le rez-de-chaussée, celui des fins, est là depuis toujours, avec une place vide pour la troisième.
    139 pierres mobiles : l'étage du milieu remonte de 2:00 à 12:40, son escalier se lève du sol à 13:00,
    l'étage du début vient de 13:20 à 18:50, le dernier escalier à 19:10. Là-haut, les rayons sont vides.
  - **Tour d'écoute inverse (re7)** : trois pièces l'une sur l'autre, un escalier tournant, une terrasse et
    sa conque (`refluxTour.ts`). Chaque porte claque quand on arrive à 2,6 m ; on l'ouvre, elle reste
    ouverte.
  - **Une maison de la Cité (re4)** : salle, chambre, métier, table servie pour trois. Dix objets tombés
    remontent un à un sur la table, de 1:30 à 20:45 (`refluxMaisons.ts`).
  - **Chambre de lecture (re12)** : un pupitre, et un siège trop haut pour un seul bond ; un marchepied y
    mène.
- **Aucune demeure n'enferme** : à 20 instants de la boucle, un vrai joueur ressort de chaque pièce
  (`tests/monde/refluxSorties*.test.ts`).
- Mesuré sous Node, dans la machine de développement : un pas du joueur coûte 0,3 à 0,5 ms dans une
  demeure. Bibliothèque : 49 000 triangles fixes ; Tour 84 000 ; maison 27 000 ; Chambre 17 000. Rien n'est
  mesuré sur la GTX 960 ni sur le S25 Ultra.

### Choix faits en codant

- **Les marches de la Bibliothèque montent du sol, la plus haute d'abord.** Une marche qui descendrait
  écraserait le visiteur ; une marche qui monte le porte. Les pierres des étages arrivent toutes par le
  dehors et glissent dans leur mur : aucune ne traverse la salle.
- **La Bibliothèque n'a pas de toit** : le début n'a jamais été achevé.
- **L'escalier de l'étage du milieu n'attend pas la fin** : posé à 13:00, il laisse voir le chantier du
  dernier étage.
- **Le siège de re12 est à 1,27 m** : le meuble du jeu de pièces était trop bas, un socle le porte.
- **Dans un bâtiment, on peut toujours sauter**, même coincé entre une marche et le sol, où l'angle
  passait pour une glissade (`joueur.ts`).
- **Une dalle hissée de moins de 1,2 m** ne saute plus au départ (`mobiles.ts`) : ces courses n'existaient
  pas avant les marches.
- **re7 porte un nœud**, choisi à la main (`supports.ts`) : la fresque tirée au sort dépassait du bord de la
  conque.
- **Les battants courbes sont écartés du mur de 3 cm de plus** (`compiler.ts`) : ils perçaient le cadre des
  petites rotondes. Leurs lattes sont debout, et le mur s'arrête un doigt sous le cadre.
- **Quatre lampes au dedans** (trois le long du fil, une dans la maison) prennent la place des lampes les
  plus lointaines à moins de 34 m : le shader n'en lit toujours que seize.

- **Gorge de 30 m** au lieu de 45, tours de 28 m au plus au lieu de 40 : plus haut, une chute dépasse
  40 cm par image, la limite des tests.
- **L'Archive est du côté de la Cité**, d'après la position des lieux, et non au-delà du Pont. On y entre
  donc par une porte dans la paroi de l'autre rive, au bout du tablier. Cette rive domine de 10 m. Une
  galerie contourne la gorge et descend sous re3.
- **Le haut de l'arche centrale se referme en dernier**, juste avant 15:00 : sans lui, on ne passe pas.
- Les deux rangs des bouts du tablier tiennent au roc : ils ne partent jamais.
- **Glissement final de 1,2 s** : la pierre arrive à côté de sa place puis s'y glisse. À l'endroit, elle
  sort du mur puis tombe. Sans cela, elle traverserait ses voisines.
- **Volées du Champ pendant toute la boucle**, et pas seulement avant 5:00 : on arrive rarement si tôt.
- Les blocs de la Cité vont jusqu'à 5 m. Les dalles font 4,4 m et deviennent des balcons.
- **Horloge** : l'aiguille recule d'un tour par minute, une stèle se relève à chaque tour. Les stèles
  encore couchées sont les minutes qui restent. Elle est décalée de 21 m, pour laisser re6 au sol libre.
- **La Cité et le Pont sont toujours du côté nuit** (étoile de 27 à 58° sous l'horizon) : l'astre cache
  l'étoile à leurs pierres, la craie garde une faible clarté propre, et des lampes éclairent les rues,
  les rives, le fond de la gorge et l'Archive. Leur lueur est calculée dans le shader
  (`src/rendu/materiaux/lampes.ts`), sans lumière de scène : le sol, les pierres et les ouvrages la
  partagent.
- **Le Pendule** a été replacé : le relief a changé sous lui.
- **La cascade est dans l'autre rive**, en face de la Cité, à 34 m du Pont : on la voit de la tête du
  Pont. Elle fait 20 m et non 30 : le bassin est dans une entaille du plateau.
- **Le champ de distance est resserré près de l'eau** (`SolReflux.serrer`) : la pente sous les pieds ne
  dit rien du mur d'à côté, et le champ y mentait.
- **re14 est à (52,0 ; 161,6)** et non à (50 ; 158) : ce point tombe sur la paroi à 66°, où l'on ne tient
  pas debout.
- **Le Pilier est couché à la hauteur de Remous**, et non dressé : c'est ainsi qu'il la montre.
- **Les pas de re5 gardent une lueur pâle** : sombres, on ne les voyait pas la nuit.
- **Le rocher de rm2 remonte à reculons avant la fin des 30 s** : rien ne saute quand la zone recommence.
  Debout dessus, on remonte avec lui jusqu'en haut de la tour. Il tombe avec la pesanteur de la lune.
- **La Nasse se pose plus près du sol** : la borne d'échelle du champ passe de 0,5 à 0,4
  (`Vaisseau.echelle`). Sur Reflux, elle flottait à un demi-mètre.

### Reste

- Le son enveloppé à l'envers.
- Aucune connaissance n'est attachée au secret du torrent : le journal ne le retient pas.
- Remous : « on en sort à reculons » n'est pas joué. rm4, rm6, rm7, rm8 et rm9 n'ont rien de construit.
- Les autres lieux non critiques de Reflux : re8, re10, re11, re13, re16, re17.
- Avec les jets, on peut atteindre l'étage du milieu avant son escalier, en partant du haut d'un
  rayonnage. À pied, non.
- Les portes de la Tour claquent sans bruit : ni leur son, ni le bruit en avance n'existent encore.
- Les supports à lire (inscription, nœud) sont noirs la nuit, dans les demeures comme ailleurs sur
  Reflux : leur matière est commune à tous les mondes.
- La terrasse de la Tour est sombre quand les colonnes de la plaine lui font de l'ombre.
- Les pupitres des demeures ne se lisent pas : seule l'inscription du lieu se lit.
- Les silhouettes de rm5 sont des blocs empilés, assez raides.
- La vidéo passée à l'envers (A-20) n'a pas été faite.
- Mesurer le budget sur la GTX 960 et le S25 Ultra : la boucle des 16 lampes s'applique à tout le sol.
  Les 16 places sont prises dehors : une lampe de plus demanderait de changer le shader.
- Loin des lampes, la gorge reste sombre, moins qu'avant : ses parois sont deux fois et demie plus claires.

## En deux secondes

Une planète pâle en terrasses, d'où **des pierres montent en silence** pour s'emboîter dans des tours à
moitié faites. La poussière converge vers les impacts au lieu de s'en éloigner.

## Le mécanisme : notre futur est son passé

Une ruine s'est écroulée une fois. Reflux rejoue l'écroulement **à l'envers**. Chaque pierre a donc une
trajectoire exacte, calculée comme une vraie chute, puis lue de la fin vers le début.

Une chute de 25 m dure 2,4 s et finit à 21 m/s. Lue à l'envers, la pierre **bondit** du sol à 21 m/s et
se pose doucement en haut. Cela donne deux familles, avec deux usages :

| Famille | Trajectoire | Pour le joueur |
|---|---|---|
| **Éclats** (moins de 3 m) | chute libre inversée | danger au départ. Une ombre se resserre et la poussière reflue 4 s avant |
| **Dalles** (4 à 8 m) | descendues autrefois au bout de fils, donc remontées à 1,2 m/s | **des ascenseurs**, à heure fixe |

### Minute par minute

| Horloge | Ce qui se passe | Ce que cela ouvre ou ferme |
|---|---|---|
| 0:00 → 5:00 | Champ de débris : une volée d'éclats toutes les 40 s | on apprend à lire les départs (re1) |
| 5:00 → 15:00 | les piles du Pont se relèvent, puis le tablier, du bord vers le centre | impossible de traverser ; des dalles mènent aux balcons |
| **15:00 → 19:00** | **le Pont est entier** (re2) | l'Archive inversée (re3) est accessible à pied |
| 19:00 → 20:00 | des échafaudages apparaissent, le tablier se démonte proprement, les blocs repartent vers la carrière | c'est la construction du pont, vue à l'envers |
| **20:00 → 21:59** | **le sol se met à rougeoyer, sans cause visible** | la supernova est déjà arrivée ici : dans son passé |
| 21:59 | la Cité est entière (re4), intacte, brûlante | personne n'y est jamais entré à temps |

Le rougeoiement est la vraie révélation du monde. Tout le système attend la catastrophe ; Reflux, lui,
**s'en souvient déjà**. Il part de l'hémisphère que la supernova frappera et gagne le reste.

## Surface, volumes, fluides

- **Terrasses** de 6 à 14 m, à bord net, couvertes d'empreintes en creux : la place des pierres parties.
- **Gorge du Pont** : 60 m de large, 45 m de profondeur. Le tablier compte 48 dalles.
- **Cascade montante** : une nappe d'eau de 20 m de haut qui remplit son propre bassin supérieur.
- **Matières** : craie blanche, joints gris-bleu, poussière qui rampe vers les impacts. Le rougeoiement
  passe du brun à l'orangé, dans les creux d'abord.

L'éclairement est faible, de 0,15 à 0,39 fois celui d'Osier. La pénombre fait partie du monde, et le
rougeoiement final y devient la source principale.

## Lieux

| Lieu | Forme 3D | Accès | Secret porté |
|---|---|---|---|
| ★ **re1**, Champ de débris montants | cirque de 120 m criblé d'empreintes | atterrissage au bord | l'heure du Pont, gravée sur une dalle qui passe |
| ★ **re6**, Horloge à rebours | cadran couché de 30 m, dont le sable remonte dans une vasque | 265 m depuis re1 | le temps restant, à la seconde |
| ★ **re4**, Cité qui se relève | 24 tours de craie, de 12 à 40 m, à des stades différents | rues libres, étages par les dalles | elle n'est entière qu'à la dernière seconde |
| ★ **re2**, Pont à rebours | arche de 60 m à deux piles | 161 m depuis re4 | il mène à l'Archive |
| ★ **re3**, Archive inversée | rotonde creusée, rayonnages au plafond | 293 m au-delà du Pont | l'accord à rebours, et le rôle du témoin |
| **re15**, Pilier du temps | monolithe noir de 22 m, seul objet qui s'érode vers l'avant | plaine sud | il pointe vers Remous |

Les **Ruines du début** (re14) étaient à 887 m du Pont dont elles sont le reste. Elles sont maintenant
juste dessous.

**Remous** reprend l'idée en petit : chaque zone rejoue ses 30 secondes. Un même rocher tombe 44 fois par
boucle.

## Air, lumière, dangers

- **Son** : chaque choc est enveloppé à l'envers, il enfle puis se coupe net. Aucun autre monde n'a ce
  son.
- **Danger** : les éclats au départ, la chute depuis une dalle, la chaleur du sol après 20:00.
- Le joueur, lui, vit à l'endroit. Ses propres traces (re5) sont **déjà là** et s'effacent sous ses pas.

## Génération

- Pièces : `src/monde/mobiles.ts` (B6), environ 600 `sdBoite`, chacune avec `t_pose`, `t_départ`, pose de
  repos et pose de départ. La trajectoire est une formule fermée : aucune simulation.
- Ordre d'assemblage : une pierre ne se pose que si ses appuis sont posés. L'ordre est trié à la
  construction, une fois.
- Terrain : style `plateaux` durci dans `src/monde/mondes/reflux.ts` ; empreintes par soustraction dans
  la hauteur.
- Rougeoiement : front de B1 sans déplacement, qui ne pilote que l'émission.
- `vitesseSol` sert ici pour la première fois : le joueur est entraîné par sa dalle.

**Limite actuelle** : `composites.ts` indexe des primitives fixes. L'index par tranches de 30 s est
indispensable : sans lui, chaque pas testerait 600 pièces.

## Budget

600 000 triangles et 110 draw calls en Haut, 260 000 et 85 en Moyen. Les pièces : 12 gabarits, donc
12 draw calls et autant pour les ombres. CPU : 3,5 ms, le plus haut du lot, à cause des collisions
mobiles.

## Tests automatiques

- À 15:00, 17:00 et 18:59, le tablier n'a aucun trou de plus de 30 cm ; à 14:30, il en a un.
- Aucune pièce n'en traverse une autre une fois posée ; aucune ne se pose sans appui.
- Position continue de chaque pièce : pas de saut supérieur à 40 cm par image.
- Un joueur debout sur une dalle monte avec elle sans décoller ni s'enfoncer de plus de 5 cm.
- Rejeu re4 → re2 → re3 en partant à 15:00.

## Acceptation visuelle

- Une vidéo de 10 s passée à l'envers doit paraître **normale** : c'est le vrai test du monde.
- Le départ d'un éclat s'anticipe à l'œil, sans repère d'interface.
- À 21:30, on comprend que la lumière ne vient pas de l'étoile.
