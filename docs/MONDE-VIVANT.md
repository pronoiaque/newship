# MONDE-VIVANT — art 3D, village de Claie, PNJ incarnés, chemins vers les secrets (EVO-06, **conçue, hypothèses validées le 2026-12-10**)

> Demande de l'auteur (2026-12-10), en substance :
> - synthétiser ce que les anciens projets avaient fait ou prévu côté art 3D, décors, villages,
>   PNJ, vues du vaisseau et UX de navigation ;
> - **booster nettement le rendu et l'immersion** avec des assets libres, importés et modifiés ;
> - commencer par le début : se réveiller **au centre d'un immense village**, varié, original,
>   et toujours dans le lore ;
> - des PNJ en **avatars complets**, chacun avec sa façon de bouger et ses détails d'aspect ;
> - **plus aucun secret flottant** : on y accède par des chemins en 3D (grottes, habitations,
>   canyons, gués), générés par une seed, et dont la faisabilité est **testée sur place** ;
> - cible minimale : **GTX 960**. La contrainte de machine modeste et mobile est levée.
>
> Mode **Auto Q&R** : les points ouverts sont tranchés au §0. Les hypothèses incertaines sont
> listées au §12. **Rien n'est codé** : le plan de développement suivra le feu vert de l'auteur.

**Sources relues** :
- `01_Ancien_dossier_OuterWilds/` :
  - prompts Echo Solaris v3, v4, v4.2 et v4.3.1 ;
  - ATHERBOIS `pRMPT V2.md` ;
  - pour v2.3 et v2.4 : EVOLUTIONS, VALEURS, ETAT-DU-PROJET (PATCH-029), IDEAS, `index-v-2.4.html` ;
  - pour v2.2 : « Output – Ce qui est implémenté » ;
  - Algos 3D ;
  - propositions EVO-G et EVO-H.
- Pour NewShip : `LORE.md`, `RELIEF.md`, `MOTEUR-UX.md`, `universe.json` et le code de `main` (e96f38a).

---

## 0. Décisions prises (Auto Q&R)

| # | Q : point à trancher | R : décision retenue |
|---|---|---|
| Q-ART-01 | Matériel cible ? | **GTX 960 de 2 Go (pcob) = plancher PC**, avec WebGPU. On vise 1080p à 60 i/s au village, avec un minimum de 45 i/s dans les pires scènes (tempête de Soufflet, foule). **Mobile de référence : Samsung S25 Ultra** (confirmé par l'auteur), en préréglage « Moyen », à 30 i/s minimum et 60 visés. |
| Q-ART-02 | Style graphique ? | **Stylisé artisanal**, en PBR léger : formes un peu exagérées et matières lisibles (osier tressé, toile cirée, cuivre patiné, argile, mousse). **Pas de photoréalisme**, qui serait hors de portée d'une GTX 960 sur toute une planète et ne s'accorderait pas avec les kits CC0 disponibles. |
| Q-ART-03 | Origine des assets ? | Dans l'ordre : **CC0** (Quaternius, KayKit, Kenney, Poly Haven, ambientCG), puis **MIT** pour les générateurs (ez-tree), puis **CC-BY** au cas par cas avec crédit. **Aucun asset non commercial** ni « fan-made », et **rien d'Outer Wilds** (le dossier ATHERBOIS en cite : exclu). Tout asset passe par un **remodelage maison** (palette, tressage, proportions vanniers). |
| Q-ART-04 | Taille du village ? | **Claie, environ 140 constructions et 8 quartiers**, en **amphithéâtre sur trois niveaux** (sol de la combe, pilotis et passerelles, canopée des saules géants). Sur Osier (R = 400 m), l'horizon est à **28 m** de l'œil : un village plat serait invisible, d'où ce village vertical dans un creux (§3.1). |
| Q-ART-05 | Échelle du joueur ? | **Le joueur devient un Vannier de 1,2 m** (œil à 1,05 m, capsule de 1,2 m, contre 1,8 m aujourd'hui), conformément au lore §3.1. Le monde paraît alors 1,5 fois plus grand sans coûter un triangle de plus. Les kits à échelle humaine sont réduits ou ré-proportionnés (portes de 1,5 m). |
| Q-ART-06 | Combien de PNJ ? | **9 PNJ nommés** (lore §8.1) entièrement incarnés, **plus environ 40 villageois d'ambiance** générés par seed. Tous ont une **routine fixée sur l'horloge de 22 min** : chaque boucle, chacun refait la même journée, et le joueur peut l'apprendre (§4.4). |
| Q-ART-07 | Comment animer avec personnalité ? | **Une seule ossature humanoïde** (Universal Animation Library 1 et 2 de Quaternius, CC0, plus de 250 clips), retargetée sur l'anatomie vannière. Par-dessus, une **couche procédurale par personnage** : tempo, amplitude, posture, regard, tics, gestes de parole, frisson du lichen. Au-delà de 25 m, les villageois passent en **animation précalculée dans des textures** (VAT et thin instances). |
| Q-ART-08 | Que faire des losanges ? | **Ils sont supprimés en jeu.** Un secret est toujours un **support physique** dans un **site** (fresque, nœud sur un fil, étagère d'archives, carnet, objet). Seuls guident la carte, le signalscope, les repères diégétiques (lanternes, cordes nouées) et les **épingles posées par le joueur**. |
| Q-ART-09 | Chemins vers les secrets ? | Un **itinéraire généré par seed** pour chaque lieu : entrée, étapes, puis site, puisées dans un catalogue de **14 types de passage** (§5.2). Il est **figé dans `content/itineraires.json`** (déterministe et relu en PR), et non tiré au hasard en jeu. |
| Q-ART-10 | Faisabilité « testée sur place » ? | **Trois niveaux** : (1) grille de marchabilité avec A* sous les contraintes du contrôleur ; (2) **rejeu avec le vrai contrôleur `Joueur`** sans affichage, dans Vitest, en CI ; (3) en fin de sprint, **parcours réel dans Chrome via le MCP devtools**, avec captures à chaque étape. Une seed qui échoue est retirée (dans une limite), puis signalée. |
| Q-ART-11 | Collisions des constructions ? | La règle EVO-05 de **source unique** est conservée : chaque prefab porte des **primitives de collision** (nœuds `COL_*` du glTF) compilées en SDF, puis ajoutées à la forme d'Osier par une grille spatiale. **Jamais de collision sur le maillage affiché.** |
| Q-ART-12 | Vues du vaisseau ? | La **vue continue** (EVO-04) est conservée. On ajoute un **intérieur 3D de la Nasse** (panier d'osier, instruments en laiton à aiguilles réelles), une **vue extérieure de poursuite** (touche C, sans fondu) et un **périscope d'atterrissage diégétique** dans le cockpit. On abandonne la console en DynamicTexture plate. |
| Q-ART-13 | Rôle d'une autre IA et du MCP Blender ? | **pcob et Blender MCP** se chargent du kitbash, de la recoloration, du tressage par Geometry Nodes, des Vanniers (shape keys), du skinning sur l'ossature UAL, de l'export glTF et du précalcul des VAT. **Je rédige les prompts et scripts** (plan, étape 0). La génération 3D par IA ne sert qu'aux **props uniques**, avec un modèle sous licence permissive (TRELLIS, MIT), sur un GPU distant (Hugging Face) : **pas Hunyuan3D**, dont la licence exclut l'Union européenne. |
| Q-ART-14 | Stockage des assets ? | Les **assets optimisés** (`.glb` en meshopt et `.ktx2`) vont dans le dépôt via **Git LFS**, plafonnés à 300 Mo. Les **sources** (`.blend`, téléchargements bruts) restent **hors git**, sur pcob et le NAS. Un **registre** (`assets/registre.json`) et un **`CREDITS.md` généré** sont vérifiés par la CI (licence, budget). |
| Q-ART-15 | Par où commencer ? | Par **le réveil** : Claie (place, Hamac, Hune, Rampe, Atelier, Puits), ses 9 PNJ nommés et sa foule, puis **un premier itinéraire complet** (le Puits aux échos, os3 : puits puis galerie) testé de bout en bout. Les autres mondes suivent avec le même pipeline. |

---

## 1. Synthèse des anciens livrables

### 1.1 Ce qui a été **fait** (Echo Solaris v2.2 → v2.4)

| Domaine | Réalisé | Verdict |
|---|---|---|
| Art 3D | Fond quasi noir, **sans brouillard ni post-traitement**. Une lumière ambiante et une lumière ponctuelle solaire, une atmosphère en sphère additive. Textures **toutes procédurales** (CanvasTexture 512²). La palette à 3 couleurs par corps (PATCH-022) n'était **pas exploitée** par `textures.js`. | Rendu plat, unanimement jugé insuffisant. |
| Décors | Relief sphérique par `surfaceNoise`, partagé entre rendu et collision. LOD à 4 niveaux (PATCH-011/012). **18 GLB générés** en Python (trimesh, 6 types × 3 variantes : ruines, éclats, glace, basalte, arbres, tech), embarqués en base64. Pas d'eau, ni grotte, ni canyon. | La source unique pour rendu et collision était bonne. Le décor était « posé », mal ancré et sans collision. |
| Villages | **Aucun.** Seulement 11 « objets nommés » en primitives (monolithe, arche, dôme…). | Rien à reprendre. |
| PNJ | **Aucun.** Un scaphandre animé par rotation de sous-groupes, sans squelette (PATCH-023). | Rien à reprendre. |
| Vaisseau | Trois **bascules d'écran** (Système, Vol, Sol), caméras wide/close et TPS/FPS. Cockpit en SVG, puis en Three.js séparé (**27 problèmes** recensés), puis **abandonné**. Atterrissage par téléportation. | Discontinuité ressentie : c'est l'origine d'EVO-H, puis d'EVO-04. |
| UX | Ciblage, télémétrie verte ou rouge, radar multi-cibles avec ▲▼, code couleur visible / derrière l'horizon / embarquable, proto-signalscope à 5 barres, carte orbitale, journal, annonces de 3,5 s, joystick T.16000M, préréglages AZERTY. | Plusieurs bonnes idées de lisibilité, reprises au §7. |

### 1.2 Ce qui a été **prévu** sans être fait

- **ATHERBOIS** (prompt de 2 891 lignes, jamais exécuté) : un village en cratère avec observatoire-musée et vitrines, une tour de lancement dans un arbre creux avec ascenseur, 8 maisons avec 8 variantes de props (corde à linge, tas de bois, balancelle, filet, antenne, lanterne…), un pont, un cimetière et une tour radio. Une quinzaine de PNJ décrits par fiche (posture, tics d'attente) et un constructeur de personnage paramétrique. Un ciel jour/nuit/crépuscule en shader, du bloom, des lucioles et des grillons. Son budget : 150 k triangles, 400 à 600 draw calls, moins de 256 Mo de textures. **Attention** : il recopie des noms, des lieux et des personnages d'Outer Wilds. **On n'en garde que les principes.**
- **v4.2** : PBR complet avec HDRI, profondeur de champ et vignettage, sur une pile R3F, drei et Rapier **incompatible** avec Three r128. Abandonné.
- **EVO-E** : table d'ambiance par corps (atmosphère, particules, décor vivant, budget de 400 à 2 400 particules). Hors périmètre : météo, faune, empreintes.
- **EVO-H** : vue continue en 3 à 6 régimes de caméra, atterrissage guidé, embarquement par zone de 10 m. Livrée sous une autre forme par NewShip (EVO-04).
- **IDEAS** : marqueurs flottants au-dessus des lieux (**c'est précisément ce que l'auteur refuse aujourd'hui**), mini-carte de surface, journal en nœuds SVG.

### 1.3 Leçons pour EVO-06

1. **Des objets reconnaissables**, pas des primitives abstraites. Les retours sur v2 jugeaient les formes procédurales « non reconnaissables ». C'est la raison de passer à des **assets modelés**.
2. **Mesurer sur le matériel cible avant d'empiler** bloom, ombres et particules. Aucun des budgets d'ATHERBOIS n'a jamais été mesuré.
3. **Un décor non ancré se paie en patchs** : PATCH-013, 014, 022 et 029 ont servi à enterrer ou à faire léviter des objets. D'où les ancrages et collisions SDF du §6.
4. **Une seule scène et un seul renderer.** Les scènes de cockpit séparées ont fui (textures, DOM).
5. **Une palette livrée doit être utilisée.** La palette par corps de PATCH-022 a été ignorée. Ici, elle passe par un **test** (§8.4).
6. **Ne pas tout embarquer en base64.** Le livrable autonome d'Echo Solaris interdisait tout asset réel. NewShip est une PWA mise en cache : on peut charger des `.glb` et des `.ktx2` en streaming.

---

## 2. Écart avec NewShip aujourd'hui (main e96f38a)

| Attendu par l'auteur | État actuel | Écart |
|---|---|---|
| Se réveiller au centre d'un immense village | Hamac sur un relief SDF nu, quelques losanges | Aucune construction, aucune végétation instanciée |
| PNJ en avatars complets | Sous-titre et babil quand on entre dans la zone d'un lieu | Pas de modèle, pas d'animation, pas de routine |
| Secrets atteints par des chemins 3D | Lieux posés par la SDF et signalés par un losange flottant | Aucun site physique, aucun itinéraire |
| Rendu riche et immersif | Vertex colors, une lumière, une atmosphère, pas d'ombres | Ni matières, ni ombres, ni végétation, ni eau, ni post-traitement |
| Vaisseau habitable | Console plate en DynamicTexture | Pas d'intérieur 3D |

Ce qui **reste valable** : les rails, l'horloge, les repères, la forme SDF unique, les tuiles quadtree, le contrôleur à capsule, le savoir, la carte, le journal, les entrées. EVO-06 **s'ajoute** à EVO-04 et EVO-05 sans les remplacer.

---

## 3. Le village de Claie

### 3.1 Contrainte de géométrie : un village vertical dans un creux

Osier fait 400 m de rayon. Pour un œil à 1,05 m, l'horizon est à **√(2·R·h) ≈ 29 m**. On voit le sommet d'un saule de 60 m jusqu'à environ **250 m**. Un village plat s'effacerait donc derrière la courbure. D'où le parti pris :

- **La combe de Claie** est une cuvette d'environ 220 m de diamètre et de 25 m de profondeur, creusée dans la SDF d'Osier (opération lisse). La concavité **compense la courbure** : depuis le Hamac, au fond, on voit tout l'amphithéâtre se relever autour de soi.
- **Trois niveaux** :
  - **le sol**, avec la place, les ateliers, la rivière lente et le gué ;
  - **les pilotis et passerelles**, à 3–8 m, avec les maisons-paniers et les ponts de corde ;
  - **la canopée** des 7 saules géants (45–70 m), avec la Hune, les nacelles, les séchoirs et les poulies.
- **Des repères de silhouette visibles depuis tout le village** : la Hune (une nasse renversée au sommet du plus grand saule), la Rampe d'envol tressée sur la crête, le Moulin à brises et la Tour aux lanternes. On s'oriente par la silhouette, pas par un HUD.

### 3.2 Les 8 quartiers

| Quartier | Contenu (assets et props) | Lieux du lore |
|---|---|---|
| **La Place aux lanternes** | Cercle de bancs tressés, lanternes de mousse verte sur mâts, conteuse, étals, arbre à palabres, fontaine-puits, tableau des rumeurs (cordelettes nouées) | os4 (Claie), Raphia, Liane |
| **Le Hamac et le Grand Saule** | Hamac du joueur, racines-escaliers, nichoirs, carillons de coquilles, feu de veille | os12 |
| **La Hune** (canopée) | Observatoire-musée en nasse renversée, ascenseur à contrepoids dans le tronc, lunettes en laiton, vitrines, Navette d'ivoire sous cloche, maquette mobile du système en fil et perles | os1, Clisse, Chanvre |
| **Le Musée bas** | Salle semi-enterrée sous les racines, fragments de fil sous verre, étiquettes fausses (humour), réserve fermée | os9 (intérieur) |
| **La Rampe d'envol** (crête) | Rampe tressée, la Nasse, échafaudages, treuils, manche à air en toile, réservoirs de résine, hangar-panier | os2, Jonc, Jute |
| **Les Ateliers** | Atelier de Jonc (établi, cuivre, résine, forge basse), tonnelier-vannier, cordier (cordes en train de sécher), teinturerie (cuves colorées), séchoirs à osier (gerbes suspendues) | os6 |
| **La Rivière lente et le Gué** | Pontons, moulin à aubes en osier, nasses à poissons, barques-paniers, roseaux, pierres de gué, lavoir | os11 |
| **Les Jardins de mousse et les Ruches** | Terrasses de mousse luminescente, ruches tressées et leurs insectes-lanternes, séchoir à herbes d'Alfa, serre-panier | os5 (lisière de la combe), Alfa |

Plus, en périphérie : la **Cabane de Rotin** (cartes punaisées, os8), le **Puits aux échos** (os3), la **Falaise d'argile** (os10) et la **Colline aux brises** (os7).

### 3.3 Inventaire de variété (au moins 70 types d'objets)

Pour éviter « arbres, maisons, rochers », chaque quartier tire dans des **familles d'objets propres au lore** :

- **Constructions** (environ 14 types) : maison-panier sur pilotis (4 variantes de toit), nacelle de canopée, maison-tonneau, grenier sur échasses, moulin à aubes, moulin à brises, séchoir, hangar, tour aux lanternes, kiosque de conteuse, passerelle, pont de corde, escalier-racine, ascenseur à contrepoids.
- **Artisanat vannier** (environ 20) : paniers de toutes tailles, gerbes d'osier, cordes lovées, métier à tresser, nasses, filets, rouleaux de toile cirée, pots de résine, chaudrons de teinture, établis, outils (serpettes, poinçons, maillets), carillons, mobiles, banderoles nouées.
- **Récupération tisserande** (environ 10) : plaques de cuivre martelées, fragments de fil luminescent sous verre, éclats d'arche parabolique réemployés en linteau, treillis hexagonal en guise de clôture. C'est la **trace du lore** dans le quotidien : les Vanniers bricolent avec des débris tisserands.
- **Vie quotidienne** (environ 15) : linge, bancs, tables, couchages, lanternes de mousse, réchauds, vaisselle de bois, jeux d'enfants (toupies tressées, cerf-volant), cages à insectes-lanternes, ruches, bacs de semis.
- **Nature** (environ 12) : saules géants (générés par ez-tree, saule pleureur paramétré), saules jeunes, roseaux, nénuphars, fougères, champignons-ombrelles, mousses, lichens argentés, galets, blocs d'argile, souches, racines aériennes.
- **Faune légère** (6, en VAT et particules) : insectes-lanternes, oiseaux-navettes (vol en huit, clin d'œil à la Navette), poissons-rubans dans la rivière, petits rongeurs-pelotes, papillons de pollen, escargots de résine.

Le **placement** combine un **plan de masse écrit à la main** (quartiers, axes, places, repères de silhouette) et une **variation par seed** (choix des variantes, orientation, props secondaires, désordre). Une règle de cohérence est testée : pas d'objet flottant, pas d'interpénétration, accès praticable à toute porte.

---

## 4. Les PNJ incarnés

### 4.1 Anatomie vannière (lore §3.1)

- Taille d'environ 1,2 m, silhouette trapue, grosse tête (environ 1/4 de la hauteur), **trois doigts longs**.
- Peau **écorce de saule**, avec une **normal map d'écorce** et une teinte propre à chaque individu.
- **Lichen argenté** : un shader de fourrure courte en coquilles (*shells*), 3 à 4 couches seulement autour du visage et des épaules. Il **frissonne** quand le PNJ est ému, piloté par un paramètre d'émotion.
- **Grands yeux ambrés à pupille horizontale** : iris en shader, paupières en shape keys, clignements irréguliers.
- **Base technique** : un personnage stylisé CC0 (Universal Base Characters de Quaternius ou KayKit Adventurers) **re-proportionné** dans Blender (shape keys de crâne, mains à 3 doigts, yeux), puis skinné sur l'ossature UAL.

### 4.2 Variété d'aspect (plus que la couleur du t-shirt)

Chaque PNJ est une **combinaison** :

| Couche | Variantes |
|---|---|
| Morphologie | 6 axes en shape keys : âge, corpulence, longueur des bras, forme du crâne, taille des yeux, voûte du dos |
| Peau et lichen | 8 teintes d'écorce, densité et couleur de lichen (argent, vert-de-gris, blanchi par l'âge) |
| Coiffe | capuche tressée, chapeau de vannier, bandeau de cuivre, plumes, couronne de jonc, lunettes de pilote |
| Vêtements | tablier de cuir, gilet de toile cirée, cape rapiécée, combinaison de vol, robe de conteuse |
| Accessoires métier | sacoche à outils, rouleaux de cartes, lunette, pinceaux à résine, panier dorsal, poulie à la ceinture |
| Détails | cicatrices de brûlure (Jonc), taches d'encre (Rotin), pollen doré (Alfa), perles de fil (Clisse) |

### 4.3 Personnalité de mouvement

Chaque personnage a un **profil de mouvement** : environ 10 paramètres appliqués par la couche procédurale aux clips communs.

| PNJ | Silhouette | Démarche et posture | Tic et geste signature |
|---|---|---|---|
| **Doyenne Clisse** | âgée, voûtée, canne tressée | lente, pas courts, s'arrête pour regarder | lisse ses perles de fil en parlant |
| **Jonc** | massif, tablier brûlé | lourde et décidée, épaules en avant | essuie ses mains, tapote la coque de la Nasse |
| **Liane** | enfant, très petite | sautille, change de direction, court | fredonne, se penche au-dessus du puits |
| **Rotin** | sec, lunettes, rouleaux | raide, regard au loin | déroule une carte, pointe le ciel |
| **Raphia** | conteuse, cape | ample, théâtrale | grands gestes de bras, mains en éventail |
| **Chanvre** | astronome, lunette | distraite, tête levée | ajuste la lunette, prend des notes en marchant |
| **Jute** | pilote rival·e, combinaison | nerveuse, rapide | jongle avec un écrou, provoque du menton |
| **Alfa** | herboriste, panier dorsal | ondulante, s'accroupit souvent | renifle les plantes, souffle du pollen |
| **Sisal** | avant-poste de Pelote (hors Claie) | calme, ancrée | regarde la comète, compte sur ses doigts |

Les villageois d'ambiance reçoivent un profil tiré par seed : tempo, amplitude, posture, curiosité, sociabilité.

### 4.4 Routines sur l'horloge et dialogues

- **Emploi du temps de 22 min** pour chaque PNJ : une liste d'activités datées (ouvrir l'atelier, aller au puits, regarder le ciel à 15:00 quand Cendre est avalée, se réfugier à 20:00). Comme la boucle est déterministe, **le joueur apprend où trouver chacun**, et certaines rumeurs ne se disent qu'à un moment précis. Cela renforce le thème « le savoir est la seule progression ».
- **Navigation des PNJ** sur un graphe de sentiers du village, construit avec le plan de masse, avec évitement local simple. Pas de navmesh générique.
- **Dialogue** : le PNJ se tourne vers le joueur, le regarde (IK de la tête), fait des gestes de parole, et ses lèvres et son lichen suivent le babil. La caméra ne bascule pas : on reste à la première personne, avec un léger cadrage.
- **Tisserands** : jamais vivants. On les voit en **statues de fil, fresques et projections** de filaments ivoire et cyan (shader procédural). Ils sont hauts, filiformes, couronnés de filaments, et tiennent toujours un fil. Les projections sont les **Souvenances** (`LORE.md` §3.3).

---

## 5. Secrets ancrés et chemins générés

### 5.1 Règle

> **Un secret n'est jamais en l'air.** C'est un objet qu'on peut toucher (fresque, nœud sur un fil, étagère, carnet, enregistreur, maquette, inscription dans l'argile), posé dans un **site** (grotte, maison, ruine, canyon, épave), au bout d'un **itinéraire** qui se mérite.

### 5.2 Catalogue des passages (14 types)

| Type | Réalisation | Contrainte testée |
|---|---|---|
| Grotte | SDF : tunnel le long d'une spline, rayon variable, salles | hauteur libre ≥ 1,4 m, pente ≤ 40° |
| Canyon | SDF : creusement en V ou en U, corniches | largeur ≥ 1,2 m, pas de saut > 1,5 m |
| Gué | pierres de gué (prefabs) sur une rivière non portante | écart entre pierres ≤ portée du saut |
| Pont de corde | prefab paramétré (longueur, mou) | portée ≤ 40 m, ancrages sur un sol praticable |
| Escalade de lianes | surface grimpable marquée dans la SDF | hauteur ≤ 12 m par tronçon |
| Ascenseur à contrepoids | prefab animé, interactif (F) | cycle ≤ 20 s |
| Tunnel de racines | volume SDF sous un saule | hauteur libre ≥ 1,4 m |
| Corniche | relief en encorbellement le long d'une falaise | largeur ≥ 0,8 m |
| Puits | descente verticale (corde ou échelle) | profondeur ≤ 30 m, sortie garantie |
| Passage temporisé | ouvert seulement dans une fenêtre de l'horloge (Chant de Diapason, éclipse de Maille, marée de Soufflet) | durée de traversée < fenêtre − 2 s |
| Sas tisserand | porte qui s'ouvre avec une connaissance (`requis`) | chemin de repli si la connaissance manque |
| Tyrolienne de fil | glisse le long d'un fil tisserand | pente et arrivée praticable |
| Habitation | intérieur de prefab (maison, grenier, musée) | porte ≥ 1,5 m, escaliers praticables |
| Gravité filaire | sur Bobine, chemin le long d'un fil où « le bas » suit le fil | continuité du champ de gravité |

### 5.3 Génération par seed

1. **Entrée** : un point d'arrivée praticable (zone d'atterrissage ou sentier du village), choisi près du lieu.
2. **Itinéraire** : 2 à 5 étapes tirées dans le catalogue, filtrées par **monde** (pas de gué sur Diapason) et par **arc** (difficulté croissante au fil du chemin critique).
3. **Inscription dans le monde** : les modifications SDF (creusements, corniches) et les prefabs (ponts, échelles) sont ajoutés **à la forme du corps**, qui reste la source unique du rendu et des collisions.
4. **Site final** : un prefab de site (fresque dans une salle, étagère dans une maison) qui porte le support du secret.
5. **Résultat figé** : `content/itineraires.json`, avec la seed, les étapes, les points de passage et la durée estimée, pour chacun des 262 lieux. Ce fichier est relu en PR comme `universe.json`.

### 5.4 Faisabilité testée (trois niveaux)

1. **Marchabilité** : une grille 3D est échantillonnée sur la SDF autour de l'itinéraire. Une cellule est praticable si la pente est ≤ 40°, la hauteur libre ≥ 1,4 m et la marche ≤ 0,45 m. Un **A\*** cherche ensuite un chemin avec des sauts bornés par `JOUEUR.saut`. Ce test est rapide et tourne pour toutes les seeds.
2. **Rejeu physique** : le **vrai contrôleur `Joueur`** suit le chemin A\* en pas fixe de 60 Hz, sans affichage, dans Vitest. On vérifie qu'il atteint le site sans tomber, que l'oxygène suffit et que les fenêtres temporelles sont respectées. Ce test tourne **en CI**.
3. **Essai réel** : en fin de sprint, le **MCP chrome-devtools** charge le jeu, téléporte à l'entrée (`?aller=`) et rejoue le chemin par l'API `__newship`. Il prend une capture à chaque étape et produit une planche « itinéraire os3 » à valider visuellement.

---

## 6. Rendu : ce qu'une GTX 960 permet

### 6.1 Budget de frame (1080p, 60 i/s visés au village)

| Poste | Budget |
|---|---|
| Triangles visibles | ≤ 1,5 M |
| Draw calls | ≤ 350 en WebGPU, ≤ 250 en WebGL2 (thin instances et atlas obligatoires) |
| Textures en VRAM | ≤ 700 Mo (KTX2 transcodé en BC7 ou BC1 ; GTX 960 à 2 Go) |
| Ombres | 1 lumière directionnelle, cascades de 3 × 2048 (CSM), ombres de contact en option |
| Lumières locales | lanternes en émissif, plus au plus 16 lumières ponctuelles proches (les plus proches gagnent) |
| PNJ | ≤ 12 squelettes complets à moins de 25 m ; au-delà, VAT en thin instances (une centaine sans souci) |
| Post-traitement | tonemapping neutre, bloom léger (lanternes, fils, Veilleuse), étalonnage par monde, FXAA ; SSAO à demi-résolution en option |
| Végétation | herbe et roseaux en thin instances avec vent dans le vertex shader, fondu d'apparition, densité selon la distance |

**Mesure obligatoire** : un banc `?banc=claie` joue un parcours de caméra fixe et enregistre les temps de frame. Il tourne **sur pcob (GTX 960, 2 Go) et sur le S25 Ultra** à chaque sprint, et le résultat est consigné dans VALEURS.md.

### 6.2 Optimisations de l'existant (puisque la contrainte de machine modeste tombe)

- **Construction des tuiles SDF dans un Web Worker** : elle se fait aujourd'hui sur le thread principal, avec un budget de 5 ms par frame.
- **Cache des tuiles** par corps et par niveau, avec réutilisation des buffers.
- **Matériau de sol** : triplanar avec 4 couches de matière (herbe, argile, roche, mousse) choisies par pente et altitude, au lieu des vertex colors seuls. Textures ambientCG ou Poly Haven recolorées à la palette du lore.
- **Ciel et atmosphère** : diffusion simplifiée (Rayleigh et Mie approchés) ; la couleur de la Veilleuse évolue au fil de la boucle.
- **Eau** : rivière lente sur spline, avec normales qui défilent, réfraction bon marché et écume aux pierres.
- **Préréglages** Bas, Moyen, Haut et Ultra. « Haut » correspond à la GTX 960 ; « Moyen » au S25 Ultra (ombres en 2 cascades, herbe moins dense, PNJ complets à moins de 15 m) ; « Bas » sert de filet de sécurité.

---

## 7. Vaisseau et UX de navigation

### 7.1 La Nasse

- **Modèle extérieur** : coque d'osier rapiécée de toile cirée, réacteurs de cuivre emmaillotés, trois pieds tressés, lanterne de proue, écoutille.
- **Intérieur** : panier-cockpit avec siège, manches, **instruments en laiton à aiguilles 3D** (vitesse, altitude, gravité, carburant, coque, horloge), carte du système en fil et perles qui suit la position réelle, lanterne et carnet de bord.
- **Mains du pilote à trois doigts** sur les manches, qui suivent les entrées (bonne lecture du T.16000M).
- **Périscope d'atterrissage** : un œilleton de laiton montre le sol sous le vaisseau (rendu dans une texture à basse fréquence).
- **Vue de poursuite** (touche C) : extérieure, ressort amorti, sans coupure ni fondu.

### 7.2 Repères sans HUD flottant

Des anciens projets, on reprend les idées de lisibilité, rendues **diégétiques** :

- Télémétrie d'approche verte ou rouge, sur une aiguille du cadran.
- Cible derrière l'horizon : flèche ▲▼ sur le bord de la visière du casque.
- **Épingles du joueur** : il plante une épingle tressée sur la carte ou dans le monde, et elle apparaît dans la boussole du casque. C'est le seul « marqueur », et il est posé par le joueur.
- **Repères du lore dans le monde** : lanternes vertes le long des sentiers du village, cordes nouées qui balisent les entrées de grottes déjà connues des Vanniers, et fils tisserands qui luisent quand le signalscope les capte.
- **Carte de Rotin** : une carte locale de Claie et des alentours, en parchemin, qui se complète quand on visite.

---

## 8. Pipeline d'assets

### 8.1 Sources

| Source | Licence | Usage |
|---|---|---|
| Quaternius : Universal Animation Library 1 et 2, Universal Base Characters, Ultimate Nature, Medieval Village MegaKit, kits fantasy | CC0 | animations, base des Vanniers, kitbash de maisons et de props |
| KayKit (Kay Lousberg) : Adventurers, Forest Nature, Medieval Hexagon | CC0 | props, accessoires, variantes de personnages |
| Kenney : Nature, Survival, Fantasy Town | CC0 | petits props, à grande échelle |
| Poly Haven, ambientCG | CC0 | matières PBR (bois, argile, roche, mousse, toile, cuivre) et HDRI de référence |
| ez-tree (Dan Greenheck) | MIT | génération des saules géants et des saules jeunes en GLB |
| TRELLIS (Microsoft) via Hugging Face | MIT | props uniques seulement, toujours retouchés |
| Freesound | CC0 seulement | sons d'ambiance du village |

### 8.2 Chaîne de traitement

`téléchargement brut` (hors git) → **Blender** (pcob, MCP : remodelage, palette, tressage par Geometry Nodes, primitives `COL_*`, LOD0/1/2, rig UAL) → **export glTF** → **gltf-transform** (dédoublonnage, soudure, simplification des LOD, meshopt, quantification) → **KTX2** (ETC1S pour la couleur, UASTC pour les normales) → `public/assets/…` (Git LFS) → **registre** et **test de budget en CI**.

### 8.3 Conventions

- 1 unité = 1 m. Pivot au sol. Axe +Y en haut dans le glTF ; le chargeur Babylon s'occupe de la main gauche.
- Au plus 2 matériaux par asset, avec un atlas par kit.
- Nommage : `kit_objet_variante_lodN`, et nœuds de collision `COL_box_*`, `COL_capsule_*`, `COL_cyl_*`.

### 8.4 Contrôles en CI

- Chaque fichier de `public/assets/` a une entrée dans le registre (source, URL, auteur, licence, modifications). Une licence **hors liste blanche** fait échouer la CI.
- `CREDITS.md` est régénéré, et la CI vérifie qu'il est à jour.
- Budget par asset : triangles par LOD, taille des textures, nombre de matériaux.
- **Palette** : la teinte moyenne de chaque matériau doit rester dans la palette du monde, avec une tolérance (leçon de PATCH-022).

---

## 9. Ce qui reste hors périmètre (pour l'instant)

- La refonte des autres mondes (Lisière, Diapason, Soufflet…). Ils viendront par le même pipeline, après Claie et un premier itinéraire validé.
- La météo dynamique, la faune avec comportement, le terrain destructible.
- Les voix Piper (EVO-02) : indépendantes, mais à brancher sur l'animation des lèvres.

---

## 10. Découpage envisagé (à détailler dans le plan après feu vert)

0. **Outillage** : registre, gltf-transform, KTX2, Git LFS, banc `?banc=claie`, prompts et scripts Blender MCP pour pcob.
1. **Rendu de base** : matériau de sol triplanar, ombres, ciel, eau, végétation instanciée, préréglages, tuiles en worker.
2. **Claie, structure** : combe, plan de masse, quartiers, prefabs avec collisions SDF, Hune et Rampe.
3. **Claie, vie** : props, faune légère, lanternes, sons d'ambiance.
4. **PNJ** : Vanniers modulaires, UAL, couche de personnalité, routines sur l'horloge, dialogues incarnés.
5. **Itinéraires** : catalogue, génération, trois niveaux de tests, premier itinéraire (os3 : Puits aux échos).
6. **La Nasse** : modèle, intérieur, instruments 3D, périscope, vue de poursuite, épingles.

Chaque sprint se termine par une mesure sur pcob et une passe dans Chrome via le MCP devtools.

---

## 11. Références

- Quaternius, Universal Animation Library (CC0, 120+ clips, rig humanoïde universel) : https://quaternius.com/packs/universalanimationlibrary.html
- Quaternius, Universal Animation Library 2 (CC0, 130+ clips, GLB) : https://quaternius.com/packs/universalanimationlibrary2.html
- ez-tree, générateur d'arbres procédural (MIT, export GLB) : https://github.com/dgreenheck/ez-tree
- Babylon.js, animations précalculées dans des textures avec thin instances : https://doc.babylonjs.com/features/featuresDeepDive/animation/baked_texture_animations
- Forum Babylon, VAT et foules (ordres de grandeur, boîtes englobantes) : https://forum.babylonjs.com/t/baked-animation-performance/32023

---

## 12. Hypothèses : réponses de l'auteur (2026-12-10) et points encore ouverts

Réponses de l'auteur :

1. La GTX 960 de pcob a **2 Go** : le budget de 700 Mo de textures est confirmé.
2. **WebGPU tourne sur pcob** : le budget WebGPU (350 draw calls) s'applique, WebGL2 reste un repli.
3. Le **joueur à 1,2 m** est **validé**.
4. Le mobile reste une cible, avec pour référence le **S25 Ultra**, qui « tient la route ». Il est testé à chaque sprint.
5. **Git LFS** : le quota laisse de la marge, **validé**.
6. **Blender et le MCP Blender sont prêts** sur pcob.

Points encore ouverts, à vérifier en cours de route :

1. **Quaternius Universal Base Characters** se re-proportionne bien en Vannier (grosse tête, 3 doigts) sans casser le retarget UAL : à prototyper en premier, sinon base KayKit.
2. **TRELLIS sur Hugging Face** : disponibilité et quota GPU du compte, et qualité des props après retouche.
3. **Le village à environ 140 constructions** reste sous le budget de 350 draw calls avec atlas et thin instances : à confirmer par le banc dès le sprint 2.
4. **Les routines fixées sur l'horloge** ne figent pas trop le village. On peut ajouter des micro-variations selon le savoir du joueur (un PNJ réagit à ce que tu sais déjà).
