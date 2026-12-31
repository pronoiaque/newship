# ETAT-DU-PROJET — NewShip

> Document de passation. Il est mis à jour à chaque jalon.

## Dernier jalon : la vie de Claie et les Souvenances (2026-12-31)

- **EVO-18, scènes, réactions et foyers** (PR #90 et #91, `docs/GESTES.md`). Le jour, quinze scènes à
  plusieurs, et des réactions à la Nasse, au joueur et au ciel. À partir de 18:16, 38 habitants rentrent,
  dînent, offrent un siège au visiteur et se couchent ; neuf restent dehors et jouent le dernier soir.
- **EVO-17f, les Souvenances** (PR #86, `docs/mondes/souvenances.md`) : douze silhouettes d'un seul fil
  refont un geste des Tisserands. Dix se jouent : cinq près d'un écrit, quatre scènes muettes à heure fixe
  (`li11`, `ca11`, `ou7`, `ba5`), Lisse dans la Graine. `bu4` et `bu8` attendent les salles de la Bulle.
- **Mains** (PR #87) : trois doigts modelés et une mitaine, pour le joueur et le pilote ; tunique du pilote en bleu.
- **Résolution verrouillée** : case du menu, cochée par défaut et mémorisée. L'échelle reste à 1 quel que
  soit le préréglage ; décochée, elle suit le préréglage et s'adapte à la fluidité. À l'échelle 1, Moyen calcule
  2,25 fois plus de pixels qu'à la sienne (1,5), et Bas 4 fois plus (2).
- **Vérifié** : types, lint, format, contenu, 2 276 tests, build et test de fumée. Ce dernier force `?scale=2`, l'échelle
  de Bas : à l'échelle 1, le rendu logiciel ne démarre pas dans la minute permise.
- **Mesuré dans Node** : les réactions de 47 habitants dérangés ensemble coûtent 0,05 ms par image en
  médiane, 0,43 ms au 95ᵉ centile, 4,3 ms au pire.
- **Non vérifié / restant** : rien de tout cela n'a été vu en WebGPU ni sur une vraie carte graphique ; le coût des
  scènes, réactions et foyers réunis, et celui de la résolution verrouillée, sont à mesurer sur la HD 520 et
  le S25. Presque toutes les phrases des scènes, du soir et de l'accueil sont sans voix. `ca11` est très sombre.

## Jalon précédent : commandes tactiles, vue verrière et voix (2026-12-26)

- **Vue verrière** en vol (PR #82) : cabine → verrière → externe, touche `vue` ou bouton tactile.
- **Onglet Tactile** du menu (PR #83) : sensibilité, inversion, zone morte, côté du manche, taille et opacité.
- **Son sur mobile** (PR #84) : le premier appui réveille l'audio ; l'index des voix est préchargé.
- **Voix** (PR #85) : 973 répliques de plus (récits, dialogues, Vime), soit 1 631 en tout (218,6 min, 26,56 Mo).
- **Non vérifié** : l'écoute, et les commandes sur un vrai S25.

## Jalon précédent : EVO-17e, la Cité enfouie et la Balise (2026-12-26)

- **PR #81 — `EVO-17e : la Cité enfouie et la Balise`** (`src/monde/mondes/{ourletPlans,ourletCite,ourletDemeures,baliseSalles}.ts`,
  `src/monde/mondes/ouvragesOurlet.ts`, `src/monde/batir/compiler.ts`, `src/monde/forme/formes.ts`,
  `src/rendu/vueCorps.ts`, `src/config/valeurs.ts`, `docs/VALEURS.md`, `docs/mondes/{ourlet,frimas}.md`) :
  achèvement de l'architecture tisserande d'Ourlet et des salles habitables de la Balise.
- **Ourlet souterrain** (`OURLET_DEMEURES`) : la **Salle des plans (`ou5`)** sous `ou4` (ouverture après
  `06:30`, rotonde à coupole, galerie haute, pupitre et carte à relief, 83 302 triangles) et la **Cité
  enfouie (`ou7`)** sous `ou6` (ouverture après `17:30`, deux rues couvertes voûtées avec trois portes et
  deux niveaux, 111 090 triangles), creusées d'avance sous les bouchons d'étoffe.
- **La Balise** (`BALISE_SALLES`) : la **Salle d'émission (`ba2`)** au fond de la tour creuse (entonnoir
  de fils, deux portes `iris`, axe central dégagé, 30 220 triangles) et la **Chambre de veille (`ba5`)**
  sur la peau `−Z` de l'anneau (fenêtre panoramique, quatorze encoches de siècles, porte `iris`, 25 108
  triangles), avec recalage des ancres `ba2` et `ba5` et adaptation de `visiterBalise` dans
  `tests/jeu/rejeu/etapesAstres.ts` pour manœuvrer les portes `iris` en apesanteur.
- **Moteur de bâti et rendu** : correction du z-fighting entre mur et cadre sur les murs droits
  (`src/monde/batir/compiler.ts`) et branchement de `VueBatis` sur les volumes (`f.batis` dans
  `src/rendu/vueCorps.ts`).
- **Non vérifié / restant** : vérification visuelle en WebGPU sur vraie machine, re-captures
  `plans-salle`/`plans-galerie`/`cite-rue` (captures actuelles antérieures au correctif de `compiler.ts`),
  mobilier propre de `ba3` et `ba4`, et sons des portes tisserandes.

## Jalon précédent : EVO-18b, les métiers de Claie (2026-12-26)

- **PR #80 — `EVO-18b : les métiers de Claie`** (`content/pnj/metiers.json`, `docs/GESTES.md`,
  `src/pnj/metiers/`, `src/pnj/journee.ts`, `src/pnj/gestes/{catalogue,outils}.ts`,
  `src/rendu/{gestes,ouvrages}.ts`) : les 47 habitants de Claie exercent chacun un métier avec outil en
  main et ouvrage évolutif.
- **10 métiers de village et 7 métiers nommés** : 16 nouveaux gestes et 16 outils (< 0,6 m), 61 étapes
  couvrant les 40 villageois selon leur quartier (sauf le portage `panier-jardins` de 18a) et les 7 nommés
  (Jonc, Clisse, Alfa, Raphia, Jute, Chanvre, Liane), sans voisin à moins de 8 m faisant le même geste.
- **Ouvrages évolutifs et budget de rendu** : 52 ouvrages suivis (`metier-*`, sans collision avec les
  grands ouvrages `ouvrage-*` dans `famillesDrawCalls.ts`) avançant de façon monotone de `0` à `1` (ex.
  `ebauche-place` à mi-parcours à `5:00` et fini à `15:00`), dont 48 établis posés limités à `32 m` par
  `VueOuvrages`, en réutilisant le matériau partagé `gestes-objets` (`0` shader, matériau ou ombre ajouté).
- **Non vérifié / restant** : mesures de performances sur vraies machines (Intel HD 520, GTX 960, S25) et
  vérification visuelle en WebGPU non effectuées dans ce conteneur ; `GESTES.objetVisible_m` reste à `90 m`
  (54 outils visibles) ; scènes, réactions et repas (18c–18e) à venir.

## Jalon précédent : EVO-15, L'Ombrelle et la fin de Cendre (2026-12-26)

- **PR #79 — `EVO-15 : L’Ombrelle et la fin de Cendre`** (`docs/mondes/ombrelle.md`,
  `docs/mondes/cendre.md`, `src/monde/mondes/ombrelle.ts`, `src/monde/mondes/cendre.ts`,
  `src/rendu/ombrelle.ts`, `src/rendu/cendre.ts`, `src/rendu/materiaux/ombrelle.ts`,
  `src/rendu/materiaux/cendre.ts`) : achèvement de Cendre et habillage complet de l'Ombrelle.
- **L'Ombrelle** : placée à `r = 3 200 m, angle = 120°, y = 3 200 m` (4 525,48 m de la Veilleuse, distance
  minimale de 3 206,1 m à Cendre) ; voile paramétrique de 240 m à 16 nervures, déchirure de 9 m (`om9`) et
  rai de feu ; Canal de matière (`om5`) ; pendule et salle `om14` (sûre jusqu'à 21:59) ; nacelle à trois
  niveaux maillée par blocs (`Volume.blocs`) et Quai d'ombre (`om2`, touché à 18:00) ; cône d'ombre pleine
  passant de 55 m (`0:00`) à 14 m (`21:59`) via une seule fonction `eclairementOmbrelle` partagée entre
  `Joueur`, `Vaisseau`, lumière à l'œil et `PluginOmbrelle` (`14 ≤ 16` entrées pixel WebGPU, 16 lanternes via
  `PluginLampes`).
- **La fin de Cendre** : contact à `12:20–12:21`, mur de feu (`ShaderMaterial` GLSL + WGSL et fondu dans
  `PluginCendre`) et engloutissement à `15:00` (garde `!rails.visible` dans `Joueur` et `Vaisseau`) ;
  effacements progressifs à l'aube (`ce1` et 8 phrases, cairns et rampes) ; ombre du joueur allongée jusqu'à
  18 m au soleil rasant ; veilleuse intérieure de la Mésange (`PluginLampes`) ; stèle affinée (`88³`) avec
  plaquette `DynamicTexture` (`willReadFrequently`) et maillage immédiat des cavités sous terre
  (`src/rendu/cavites.ts`).
- **Non vérifié / restant** : vérification visuelle en WebGPU sur vraie carte graphique (captures faites
  en WebGL2), sons d'Ombrelle et de Cendre (aucun test sonore exécuté), et parcours complet à pied
  `om14 ↔ om5 ↔ om1 ↔ om9` dans les tests automatiques.

## Jalon précédent : J-5, rejeu complet de l'histoire (2026-12-26)

- **PR #78 — `J-5 : l'histoire jouée d'une traite`** (`content/plan-de-jeu.json`, `src/content/planDeJeu.ts`,
  `docs/PLAN-DE-JEU.md`, `tests/jeu/rejeu/`) : validation de bout en bout de l'histoire depuis `os12` (00:00)
  jusqu'aux trois fins dans la boucle de 22 min, sans savoir injecté à la main.
- **Trois plans complets (28 boucles testées)** avec les vrais `Joueur`, `Vaisseau` (`ShipAutopilotService`),
  `Suiveur`, `VoyageFil`, `SeuilGraine` et `Cornet` : `semer` (9 boucles, 43 lieux critiques), `denouer`
  (8 boucles, 43 lieux critiques) et `transmettre` (11 boucles, 57 lieux).
- **Six écarts relevés** entre le contenu/lore et le moteur (détaillés dans `docs/PLAN-DE-JEU.md`) :
  `li2` dégagée à 658 s au lieu de 480 s, `dv2` libre de collision à 563 s au lieu de 560 s, `di2` (figure 0)
  et `di6` (figure 1) cadencés sur trois Chants, `fr1` (coque de la Nasse sans limite atmosphérique de 90 s),
  et `ba5` (support lisible avant 1230 s, alignement et faisceau à 20:30).
- **Non vérifié / restant** : les scènes visuelles des trois fins (`J-7`) restent à bâtir, et la vérification
  visuelle en WebGPU reste à confirmer sur machine réelle.

## Jalon précédent : des maisons sur trois astres, et des mains qui travaillent (2026-12-25)

- **Osier** (17b) : trois maisons, l'atelier de Jonc, la cabane de Rotin, le Musée bas.
- **Lisière** (17c) : la tour habitée et la Cité basse sous la glace, l'Observatoire à la porte de l'heure, une
  maison de famille.
- **Reflux** (17d) : la Bibliothèque des fins qui se rebâtit étage par étage, la Tour d'écoute, une maison, la
  Chambre de lecture.
- **Gestes** (18a, `docs/GESTES.md`) : la tresseuse et le porteur, objets en main.
- En les réunissant : les sentiers refaits par 17b mettaient la tresseuse trop loin de son poste, et le village
  refusait de se construire. Une voisine de même visage, déjà sur la place, a pris le poste.
- Vus en WebGPU : tresseuse, porteur, atelier, musée, maison aux cinq bols, tour, Observatoire, Bibliothèque, Tour
  d'écoute. Pas vus : les autres pièces, la nuit.

## Claie allégée, premier pas (2026-12-25)

- Arrivée : les maisons sont maillées dans les Workers (`src/modeles/batirAtelier.ts`), avec l'ancien maillage par
  morceaux en secours. Une `DynamicTexture` se crée avec un canevas `willReadFrequently` : sinon son envoi
  attend la puce, jusqu'à 1,8 s.
- **Shaders** (`src/engine/etalerShaders.ts`) : un objet jamais dessiné attend son tour, un shader par image.
  Jamais un objet déjà visible : Babylon le dessinerait avec son ancien shader, et si l'ordre des lumières vient
  de changer, WebGPU refuse l'image entière (écran noir, vu et corrigé).
- **Ombres** (`src/rendu/lumiere.ts`) : un objet dont l'ombre tient dans les cascades proches n'est plus redessiné
  dans les lointaines ; un habitant n'en porte plus au-delà de 35 m environ. **Galets** : détail et ombre à moins de
  16 m, forme simple plus loin, rien sous 2 ou 3 pixels.
- **Limite de lumières** (`src/engine/limiteLumieres.ts`) : le chargeur glTF de Babylon la portait à 21 sur tous
  les matériaux à chaque modèle chargé, et tous les shaders étaient refaits. Pour la changer, passer par
  `limiterLumieres` ; sinon, si la valeur égale le nombre de lumières de la scène, elle est ignorée.
- 14,2 → 17,6 images par seconde sur actob (HD 520, WebGPU, Haut, 720p, village chargé, même protocole).
- Dans chaque clip, 173 pistes sur 195 ne bougent jamais : elles ne sont plus rejouées (`src/rendu/pistes.ts`),
  sauf si un autre clip les change. 9 360 animations en cours, puis 2 639.
- Un objet qui ne ferait qu'une ombre de quelques pixels n'en porte plus : 442 dessins d'ombre, puis environ 290.
- Ne plus appeler `Light.setEnabled` à chaque image : Babylon reparcourt alors tous les objets.
- `doNotSyncBoundingInfo` sur l'herbe et les galets : l'origine flottante faisait recalculer 6 600 boîtes.

## Textes corrigés (2026-12-25)

- Dix erreurs relevées par M5 dans `universe.json`, `pnj.json`, `LORE.md` et les récits de Rouet : le
  savoir de la boucle exigé par om9, qu6, rm2 et ou8, la vitesse de la bande de Lisière, l'île de Frimas,
  les noms de fr7 et fr9, le sas de Maille, le genre de Trame, la fin Dénouer, la réplique de Jute, la Cité
  givrée, la pesanteur de la jante (3 m/s², un tiers d'Osier).
- Cendre était juste : abri jusqu'à 12:00, contact à 12:21, engloutie à 15:00.
- Les douze voix touchées ont été refaites (`generate-voices.ts --socle`), à écouter.

## Jalon précédent : la Carène et la Dérive, 43 lieux critiques sur 43 (2026-12-25)

- **Carène** (EVO-13, `docs/mondes/carene.md`) : la coque roule en 360 s, la pesanteur ne tourne pas.
  Épine, puits, 87 salles meublées, quai de poupe. Le vrai `Joueur` va de ca1 à ca14 en 616 s.
- **Dérive** : quatorze maisons figées à tous les stades de l'explosion, un chemin de 374 m, le mur de
  lumière qui éclaire tout. Un fil la relie à la Carène.
- **Tous les lieux du chemin critique ont leur vraie forme.** Restent en forme simple : l'Ombrelle, la
  Bulle, la Ganse et l'Errante.
- Vues en WebGPU : coque, poupe, coursive, Dérive. Budget de triangles dépassé (A-41b).

## Jalon précédent : une maison où l'on entre (2026-12-25)

- **Jeu de pièces à bâtir** (EVO-17a, `docs/BATIR.md`) : portes, escaliers, échelles, toits, fenêtres et
  vingt meubles, en deux familles de matières. Une maison se décrit par un plan ; dessin et contact en
  sortent à moins de 5 cm l'un de l'autre.
- **Maison témoin** à Claie : trois pièces et une chambre à l'étage, porte à ouvrir avec F. Vue en WebGPU.
- Reste : portes muettes, fenêtres sombres de loin la nuit, famille tisserande employée nulle part.

## Jalon précédent : quatre lots menés en parallèle (2026-12-25)

- **Reflux et Remous** (EVO-10) : un torrent qui remonte et porte le joueur, des échafaudages à 19:00, des
  pas déjà là qui s'effacent ; sur Remous, le même rocher tombe 44 fois. La Nasse suit une dalle mobile.
- **Frimas, Grésil, la Balise** (EVO-16) : trois rideaux d'aurore dressent des murs de givre qui portent le
  joueur ; l'Île de cristal sombre à 18:00 ; des fresques ne s'allument que de 10:00 à 12:00.
- **Diapason, Harmonique, la Navette** (EVO-08) : le Cœur, une Brèche où l'on marche sur la paroi, une
  poussière qui retombe d'un bloc, un fuseau de 224 m qui accoste à deux quais.
- **Récits** (M5) : 1 290 textes, 262 lieux, trois fins ; lecture à rebours sur Reflux (J-3).
- Corrigé à l'intégration : la face interne de Diapason passait avant le sol dans la file des tuiles ; la
  Brèche restait bouchée tant que le relief fin n'était pas arrivé.
- Vus en WebGPU : torrent, Remous, Frimas, Grésil, Balise, Brèche, Harmonique. **Non vus en WebGPU** :
  l'intérieur de la Navette et le Cœur. Nouveaux textes sans voix. Vitesses mesurées : T-1.

## Jalon précédent : Ourlet, l'anneau qui tombe (2026-12-25)

- **Ourlet** (EVO-11, `docs/mondes/ourlet.md`) : sol d'étoffe plissée, anneau suspendu en douze pans qui
  fait une vraie ombre. Trois pans tombent à 6:30, 12:00 et 17:30 : 15 s de chute, une onde qui soulève le
  joueur et la Nasse, un puits de 60 m. Après midi, la galerie mène à la nef aux douze métiers.
- **Maille** : l'iris du sas ne s'ouvre qu'à l'ombre de l'anneau ; ses lames sont mobiles, rien n'est
  remaillé.
- Limites : images de 86 à 90 ms au pire autour de midi sur actob ; chutes et puits non vus en WebGPU.

## Jalon précédent : la Bourre, quatre outils géants (2026-12-25)

- **Fuseau, Dévidoir, Rouet, Quenouille** (EVO-12, `docs/mondes/bourre.md`) : on entre dans les quatre.
  Fuseau culbute et l'on tombe vers la pointe choisie ; le tambour de Dévidoir se dévide et libère sa
  porte à 9:20 ; on court sur la jante de Rouet ; un moteur allumé met le feu à Quenouille.
- Leurs pièces sont tournées depuis un profil (`src/monde/mondes/bourre/`) : même donnée au dessin et au
  contact, bâties par petites étapes de 81 ms au plus.
- Le voyage par fil contourne leurs joues et leurs rails ; on ne part plus de l'intérieur.
- **Volumes par blocs** (`src/monde/forme/blocs.ts`, `src/rendu/blocs.ts`) : de quoi dessiner un grand
  volume à plusieurs niveaux de détail. La Carène s'en servira.
- Non vu : Fuseau et Dévidoir en WebGPU.

## Jalon précédent : la Graine et les petits corps (2026-12-25)

- **La Graine** (EVO-14, `docs/mondes/graine.md`) : cocon de 60 anneaux de fil, Seuil ouvert de 19:00 à
  21:30, pesanteur vers la paroi, Métier qui tisse la boucle en cours. Le chemin de la fin a été rejoué
  en entier par le vrai `Joueur` : entrée à 19:30, choix à 20:18.
- **Les trois accords se jouent au cornet** (J-1). Le cornet est donc disponible dès le niveau Basique.
- **Bobine, Pelote et Fanal** (EVO-12, `docs/mondes/pelote-fanal.md`).
- **Astres creux** : leurs faces étaient tournées vers le dedans, c'est corrigé et testé.
- **Lore** : les Souvenances (`docs/LORE.md` §3.3), dans le jeu depuis le 2026-12-31 (EVO-17f).
- Non vérifié : le son du cornet, la vibration, la GTX 960 et le S25.

## Jalon précédent : voyage par fil et page GitHub (2026-12-24)

- **Voyage par fil** (`src/jeu/voyageFil.ts`) : trajet continu entre Dévidoir et Rouet, au ras du sol
  puis face à la corde ; le corps bascule à mi-chemin. Vu en WebGL2, pas encore en WebGPU.
- **Captures du README** : `npm run captures` (`tools/captures/prendre.ts`) refait les images de
  `docs/img/`, sans panneau de debug. À relancer quand un monde change d'aspect.

## Jalon précédent : le ciel vit (2026-12-24)

- **Veilleuse** (`src/rendu/materiaux/veilleuse.ts`) : grains, taches et couleur par température ; elle
  rougit et s'agite jusqu'à la fin. Son intensité reste proche de 1 : au-delà, le halo efface tout.
- **Nuages d'Osier** (`src/rendu/nuages.ts`) : couche à 88 m, juste au-dessus du plus haut sommet, vue
  du sol comme de l'espace. Le soleil faiblit quand un nuage passe devant ; pas encore d'ombre
  dessinée sur les collines. Coupés en préréglage bas. Coût non mesuré.
- **Briques prêtes, pas encore branchées** : `monde/ombres.ts`, `rendu/reflets.ts`,
  `monde/forme/blocs.ts`, `jeu/{accords,peigne}.ts`, `monde/mondes/{graine,derive,ourlet}.ts`.

## Jalon précédent : Reflux, les ruines qui remontent (2026-12-24)

- **Sol mobile** (`src/monde/mobiles.ts`, `src/physique/joueur.ts`) : on marche sur une dalle qui
  bouge, on part avec elle, et une pierre lancée blesse. Les astres sans pièce mobile ne changent pas.
- **Lieux** : Pont entier de 15:00 à 19:00, puis démonté ; Cité, Cirque, Horloge, Archive. Après 20:00
  le sol rougeoie et l'air s'use jusqu'à trois fois plus vite.
- Reste : cascade montante, échafaudages de 19:00, Nasse portée. Fiche : `docs/mondes/reflux.md`.

## Jalon précédent : Soufflet, le poumon de brume (2026-12-24)

- **Respiration en quatre temps** (240 s : deux longs, deux brefs), `src/monde/respiration.ts`. La nappe
  de brume monte et descend dans les gorges ; dix secondes dessous tuent, et la visière craque d'abord.
- **Lieux** : Canyon des souffles, Valve du nord et ses douze lames, buttes-refuges.
- **Visière** : givre, roussi, brume et plein soleil passent par une seule règle, le plus fort l'emporte.
- Reste : la porte de so3, qui doit s'ouvrir au bon rythme. Fiche : `docs/mondes/soufflet.md`.

## Jalon précédent : Cendre, courir avec la nuit (2026-12-24)

- **La nuit accélère** (3,3 à 7,8 m/s) et six secondes de plein soleil tuent. Relief, voûtes, stèle et
  Nasse font de l'ombre. Chaque aube arrache un feuillet du sol, qui ne revient jamais.
- **Lieux** : Tranchée d'ombre, Puits de lumière et son Thermomètre, Dernière stèle, la Mésange.
- Le rail de Cendre avançait par à-coups de 0,5 s : corrigé, sa trajectoire change très peu.
- **WebGPU** : Lisière (déjà en ligne) et Cendre donnaient un **écran noir**, avec 17 entrées par pixel
  pour 16 permises. Corrigé et testé. À retenir : un essai en WebGL2 ne suffit pas.
- Reste : `docs/TACHES-RESTANTES.md`, la liste complète des tâches du projet. Fiche :
  `docs/mondes/cendre.md`.

## Jalon précédent : l'eau d'Osier, la comète et la rivière qui coule en rond (2026-12-24)

- **Rivière** (`src/rendu/eau.ts`, `src/rendu/materiaux/eau.ts`) : vagues sur deux couches, écume
  déchirée dans les chutes, transparence selon la vraie profondeur, reflet de la vraie couleur du ciel.
- **Lit** (`src/rendu/litRiviere.ts`, `src/monde/village/galets.ts`) : gravier et galets, ni flottants
  ni perdus dans l'herbe. L'eau suit désormais la berge la plus basse et ne descend jamais à
  plus de 35 % : plus raide, l'aval entaillait les deux berges et l'eau flottait jusqu'à 3 m au-dessus
  du sol. Le lit de la source est creusé de 5 m. Sentiers et itinéraires de Claie recalculés.
- **Secret** (`src/monde/village/anneauxEau.ts`) : un anneau de pierre à chaque bout ; qui traverse
  l'un ressort par l'autre et apprend K-os11. Trois lanternes flottantes font la boucle sans fin.
- **Errante** (`src/rendu/comete.ts`) : neuf fils ondulants, voile bleu, traîne de poussière courbée.
- **Son** : cahier de réalisation de toutes les ambiances hors voix, `docs/AMBIANCES-SONORES.md`, et
  tables musicales d'Olivier, `docs/MUSIQUE-TABLES.md`. Seule la musique est commencée.
- Vu en WebGL2 et en WebGPU logiciel. Pas mesuré sur la GTX 960 ni sur téléphone.
- À venir : un secret par cours d'eau (torrent de Reflux, fonte de Lisière, brume de Soufflet, courant
  de Frimas, fibre d'Ourlet), et le même soin pour les autres éléments naturels.

## Jalon précédent : Diapason, sprint 2 (2026-12-24)

- **Orgues de quartz** (60 tubes), **Salle des diapasons** (12 fourches, une couleur par figure),
  **gouffre et Pont de prismes** : solide 12 s, un Chant sur trois. Tests avec le vrai joueur : on
  traverse en courant dès le début du Chant, on tombe en dehors.
- Le fond du gouffre s'ouvre pendant ce même Chant : tomber mène à la cavité.
- Reste (sprint 3) : Brèche, Prisonnier, géodes, objets de la cavité, Harmonique, Navette.

## Jalon précédent : sol varié et brume de distance (2026-12-24)

- **Sol** (`src/rendu/materiaux/sol.ts`) : de près, un bruit lent choisit par plages le sens et le
  décalage du carreau. Répétition mesurée à 9 m : 0,064 → 0,041, à coût égal.
- **Brume** (`src/rendu/brume.ts`, réglages `BRUME`) : l'air voile le relief lointain, de la couleur du
  ciel à l'horizon, plus ou moins épais selon l'astre ; nulle dans le vide et sous terre. Le brouillard
  de Babylon est corrigé pour épargner les lunes et traiter arbres et sol de la même façon.
- Vu en WebGL2 et, pour la première fois, en WebGPU (rendu logiciel :
  `--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader`).
- **Saules** : le même feuillage de près et de loin, éclairé comme une boule (les rameaux verticaux
  étaient presque noirs). À-coup le plus fort en approchant de Claie : 2,5 → 0,4 (niveaux de gris).
- Fondu entre tuiles de relief : essayé, mesuré, abandonné. Une fois les tuiles chargées, l'à-coup est
  dix fois plus petit que le mouvement de l'image ; le fondu coûtait 15 à 20 % par tuile sans rien changer.
- Les trois images `*_imposteur.png` (3,7 Mo) ne servent plus au jeu : à retirer si on n'y revient pas.

## Jalon précédent : le corps du joueur (2026-12-24)

- `src/jeu/corps.ts` suit la physique sans l'influencer : foulée réglée sur la distance et la gravité,
  flexion à la réception, détente du saut, corps qui penche et tremble sous le jetpack.
- **Main droite** (`src/modeles/brasDroit.ts`, `src/rendu/diegese/brasDroit.ts`) : elle va à la
  commande quand on presse F, s'y tient tant que F est enfoncée, touche les objets à lire, salue.
- Case « Balancement de la vue à pied » au menu ; coupée d'office si le système demande moins de
  mouvement. Réglages : `CORPS` dans `src/config/valeurs.ts`.
- Reste : jambes et ombre du joueur, bruits de pas.

## Jalon précédent : onze mécanismes et onze monuments (2026-12-24)

- **Mécanismes** (`docs/MECANISMES.md`) : onze machines à taille d'homme, à 22 endroits.
- **Monuments** (`docs/MONUMENTS.md`) : onze constructions de 14 à 52 m, une terrasse plane chacune, 38
  commandes à la main, collisions, planchers mobiles, et un sas où l'on règle son poids.
- Reste : des sons (diapason, orgue, gong), la Nasse qui bute sur les monuments, un rôle dans le récit.

## Jalon précédent : apprentissage et commandes en trois niveaux (2026-12-24)

- **Apprentissage** au menu (`docs/APPRENTISSAGE.md`) : seize leçons hors boucle, sur une ardoise à la
  ceinture, jusqu'à la pose sur la Bille, une lune faite pour cela. La partie n'est pas touchée.
- **F1** : réglages du joystick, puis du clavier et de la souris. **Basique, Simple, Complet** : ce qui
  est au-dessus du niveau disparaît du menu et du monde (`docs/JOYSTICK.md`).

## Jalon précédent : joystick réglable et pilotage assisté (2026-12-24)

- **T.16000M entièrement réglable** (`docs/JOYSTICK.md`) : menu Échap, onglet « Joystick ». 16 boutons
  avec leur miniature, quatre axes et le chapeau, pour quatre modes : à pied, astronaute, vaisseau sous
  gravité, vaisseau dans le vide. Le jeu change de mode tout seul ; **B16 ou K** l'impose à la suite.
- À pied, le manche fait enfin marcher et la torsion tourne la tête (avant, on ne pouvait pas regarder).
- Essayé avec un joystick simulé seulement : à confirmer avec le vrai.

- Couche `src/pilotage/` au-dessus de la propulsion, qui n'a pas changé d'une ligne. Audit, calculs,
  scénarios et calibration : `docs/PILOTAGE.md`.
- **H** accroche la cible, **Y** la rejoint, **U** cale la vitesse, **P / N** changent de cible. Tout
  geste rend la main aussitôt.
- **Rien en surimpression** : l'instrument (`src/modeles/queteur.ts`) montre la cible, la vitesse
  permise et ce que fait le pilote ; les manches bougent seuls, les mains les lâchent.
- Le pilote s'arrête au-dessus du but et tient sa place : **la pose reste au joueur**.
- Pour tout couper : case « Quêteur » du menu, `?sanspilote`, ou `PILOTAGE.actif`.
- Vu en WebGL2 seulement ; sons pas écoutés ; manette et joystick testés par simulation.

## En cours : EVO-08 « Diapason », sprint 1 (2026-12-24)

- Relief taillé en facettes ; la poussière dessine la figure du prochain Chant.
- Pendant le Chant, les taches nues s'ouvrent : on traverse la croûte en 5 s et l'on arrive debout sur
  la face interne. Trop tard dans le cristal : la boucle s'arrête.
- Cavité de 385 m de rayon, éclairée par le Cœur ; six Racines de lumière où l'on marche jusqu'à lui.
- `di3`, `di9`, `di10`, `di11` sont dans la cavité. Le Chant a une note par figure.
- Reste : ouvrages des lieux, Brèche, Pont, objets de la cavité, Harmonique. Fiche :
  `docs/mondes/diapason.md`.

## Jalon précédent : EVO-07 « Lisière » (2026-12-24)

Olivier a validé les cinq questions du plan (§9) et donné son feu vert aux autres mondes.

- **Le sol est une horloge** : givre la nuit, argile à l'aube, verre craquelé le jour, braise le soir.
  Une seule formule, dans `src/monde/mondes/lisiere.ts` (contact) et `src/rendu/materiaux/lisiere.ts`
  (image) ; aucune tuile n'est remaillée. **Toute retouche se fait aux deux endroits.**
- La Cité givrée sort de 24 m de glace, l'aube y passe de 8:00 à 13:00 (testé à 10 s près).
- **Ouvrages tisserands** (`src/monde/mondes/structures.ts`) : une liste de fils sert au dessin et au
  contact. Cité (9 tours), Chambre des plis, Tours de fil, Observatoire, Camp de Vime, Mausolée,
  Dernière borne.
- **Escarbille** : les jets lancent le joueur (toutes les 3 min, annoncés 15 s avant), l'Aiguille est
  amarrée à 76 m. Bond et atterrissage testés avec le vrai scaphandre sur cinq éruptions.
- Hors de la bande du crépuscule, l'air s'use deux fois plus vite.
- Écart au plan : pas d'attribut « heure de passage » par sommet (B1), l'heure solaire se calcule.
- **Sous la roche** (`src/monde/mondes/creux.ts`) : Crevasse chaude (li10), tunnel de 700 m jusqu'à la
  Cité basse (li11), Caverne au carnet (li8), falaise de la Face brûlée (li4), Grotte de basalte
  d'Escarbille (es6). Aller et retour testés au vrai scaphandre. Un long tunnel est coupé en
  tronçons de 84 m, un maillage chacun, sans cloison entre eux.
- **Sons** (`src/audio/mondes.ts`) : la nuit craque, l'aube goutte, le jour bourdonne ; les harpes
  montent en chauffant ; les bouches sifflent avant de gronder. Givre ou roussi au bord de la visière.
- **Corrigé sur tous les mondes** : le « jour » des grottes n'arrivait pas au shader (Babylon ne
  transmet l'alpha des sommets qu'aux maillages transparents). Les grottes d'Osier sont donc enfin
  sombres : il faut la lampe. Les mondes sans herbe n'ont plus de teinte de mousse (`SOL_MINERAL`).
- Le _signalscope_ est devenu le **cornet d'écoute** et les codes de vol le **nœud d'envol**
  (`F-NOEUD-ENVOL`) ; anciennes sauvegardes et anciens réglages repris.
- Banc : `?banc=lisiere`.
- WebGPU : shaders validés à la compilation seulement. Sur actob, Chrome perd le périphérique au
  démarrage, avec ou sans ce travail ; à voir sur pcob.

## Jalon précédent : EVO-06 « monde vivant » — S5, S6, diégèse et objets (2026-12-24)

- **La Nasse se pilote pour de bon** (S6) : décollage et atterrissage réparés ; vue de poursuite (C) ;
  mode intérieur automatique quand on monte à pied ; mains, périscope, maquette du système ; on peut
  se lever à l'arrêt dans l'espace. Reste : corps du pilote vu du dehors, cockpit à alléger.
- **Plus aucune information en surimpression** : bracelet (B), carnet, cornet, carte, ruban de parole,
  étiquettes et pancartes. Restent en HTML : menu Échap, commandes tactiles, banc, message d'échec,
  `?debug`, et les sous-titres en option.
- **Objets en masse** (`docs/OBJETS.md`) : 84 à Claie, 74 recettes sur les 29 autres corps. Les
  objets ne projettent pas d'ombre et n'arrêtent pas le vaisseau.
- **Relief d'Osier** (S5) : 3 grottes (le Chas, l'Ourdissoir, le Puits aux échos), 1 canyon (la
  Lézarde, 310 m), 1 montagne (l'Écheveau, +78 m), 1 rivière. Le terrain de Claie est inchangé.
- **Secrets ancrés** (S5) : 254 supports à lire avec F, à la place des losanges flottants.
- **Itinéraires d'Osier** (S5) : 14, tous parcourus à pied par les tests (`content/itineraires.json`).
  À relancer si le relief ou le village change : `npx tsx tools/itineraires/generer.ts` (environ 5 min).
- **Repères** (S5) : L plante une épingle tressée, visible au bracelet ; L à côté d'elle la reprend.
  Un lieu jamais visité ne se signale plus au bracelet (Q-ART-08).
- **Nacelle de la Hune** (S5) : trajet réel de 9 s, on l'appelle de l'autre bout (`src/jeu/nacelle.ts`).
- Reste de S5 : planter une épingle depuis la carte ; carte locale de Claie (« carte de Rotin »).
- **Mondes suivants conçus** : EVO-07 à EVO-16, `docs/PLAN-EVO-07-MONDES.md`. Feu vert requis.
- Mesuré sur actob seulement (Intel HD 520) ; ni GTX 960 ni S25 Ultra.

### Sprint S4 — les habitants, et la Nasse habitable (livré le 2026-12-23)

- **49 habitants** : 9 personnages nommés et 40 villageois, en 25 modèles **sculptés par code**
  (`src/modeles/personnage.ts`, `apparences.ts`, `tools/pnj/sculpter-habitants.ts`), sans Blender.
  Seule l'ossature vient de Quaternius (CC0). Deux niveaux de détail, clignement des yeux.
- **Routines** (`content/pnj.json`, `src/pnj/routine.ts`) : fonction pure de l'horloge, donc même
  journée à chaque boucle ; déplacements sur `content/sentiers-claie.json` ; une place à chacun,
  jamais deux au même endroit (testé sur toute la boucle).
- **Dialogues** (`src/pnj/dialogue.ts`) : F pour parler ; une rumeur par échange, dite à la première
  personne ; le journal garde son propre texte.
- **Rendu** (`src/rendu/habitants.ts`) : squelettes complets limités par le préréglage, les autres
  avancent par paliers. **Écart au plan : pas de VAT**, le nombre d'habitants ne le demandait pas.
- **La Nasse** (`src/modeles/nasse.ts`, `src/rendu/nasse.ts`, `src/physique/coqueNasse.ts`), avancée
  du sprint S6 : extérieur et intérieur continus, on y monte à pied par la passerelle.
- Banc `?banc=foule`. Mesuré sur actob seulement (Intel HD 520) ; **ni la GTX 960 ni le S25 Ultra
  n'ont été mesurés** depuis ces ajouts.

Pour régénérer les modèles : `npx tsx tools/pnj/sculpter-habitants.ts --part i/n`, avec `i` **à partir
de 0** (`0/2` puis `1/2`).

### Sprint S3 — Claie, la vie (livré le 2026-12-11)

Livré par pcob (code et assets), détail dans `docs/blender/LIVRAISON-S3.md` :

- **disposition des props par seed** (`src/monde/village/disposition.ts`,
  `content/disposition-claie.json`) : environ 307 props dans 9 quartiers, plus les lanternes
  d'allée ; ni sur une allée, ni devant une porte, ni flottant (testé) ;
- **74 types d'objets placés** : les 17 prefabs de S2 et **57 props** (artisanat, récupération
  tisserande, vie quotidienne, nature), en palette fixe (`content/palette-claie.json`, testée) ;
- **lanternes** (`src/rendu/lanternes.ts`) : les 16 plus proches s'allument la nuit ;
  **faune légère** (`src/rendu/faune.ts`, 6 espèces) ; **brises porteuses**
  (`src/rendu/particules.ts`) ; **ambiances sonores** synthétisées (`src/audio/ambiances.ts`).

Banc Claie sur pcob (GTX 960, WebGPU, Haut) : **57,2 / 59,7 i/s**, la cible est atteinte trois fois
sur trois mais la marge est faible ; 135 à 156 draw calls. Captures : `docs/blender/captures/s3/`.

### Sprint S2 — Claie, la structure (livré le 2026-12-11)

Livré par pcob (code et assets), détail dans `docs/blender/LIVRAISON-S2.md` :

- **combe de Claie** dans l'écorce d'Osier (`src/monde/village/combe.ts`) : 220 m, 35 m de
  profondeur, deux gradins plats, crête, replats, lit de la rivière ; **eau** (`src/rendu/eau.ts`) ;
- **plan de masse** (`content/village-claie.json`) : 32 emplacements, quartiers, allées, sentiers,
  sites des lieux d'Osier ; **catalogue de prefabs** extrait des glb et vérifié en CI ;
- **collisions composites** (`src/monde/forme/composites.ts`) et **marchabilité** A\*
  (`src/monde/chemins/marchabilite.ts`) : chaque porte est accessible depuis le Hamac ;
- **rendu** par secteurs fusionnés (`src/rendu/village.ts`) ; lot S2 de 14 prefabs et 3 saules.

Banc Claie sur pcob (GTX 960, WebGPU, Haut, 1920×1080) : **59,4 / 59,9 i/s**, 114 à 134 draw calls
(`docs/bancs/2026-12-11_pcob_claie_haut.json`). Captures : `docs/blender/captures/s2/`.

### Sprint S1 — rendu de base (livré le 2026-12-10)

Le sprint S1 apporte, en GLSL **et** WGSL (WebGPU d'abord, repli WebGL2) :

- **lumière proche** (`src/rendu/lumiere.ts`) : directionnelle de la Veilleuse avec ombres CSM
  (cascades et taille selon le préréglage, PCF), projeteurs filtrés par cascade, relief limité à la
  première cascade ; la végétation reçoit les ombres sans en projeter ;
- **post-traitement** (`src/rendu/post.ts`) : HDR, tonemapping neutre, bloom, FXAA, vignette,
  étalonnage par monde (`ETALONNAGE`) ; MSAA ×4 et SSAO à demi-résolution en Ultra ;
- **ciel** (`src/rendu/ciel.ts`) : dôme Rayleigh + Mie, disque de la Veilleuse qui rougit au fil
  de la boucle, ambiante hémisphérique jour / nuit ;
- **sol triplanaire** (`src/rendu/materiaux/sol.ts`) : quatre matières Poly Haven CC0 (herbe,
  argile, roche, mousse) en un KTX2 UASTC, mélange par pente, altitude et bruit, fondu au loin ;
  position dans le corps en attribut de sommet `solLocal` ;
- **végétation** (`src/monde/vegetation.ts`, `src/rendu/vegetation.ts`) : herbe, roseaux, fougères
  en thin instances (3 dessins), placement déterministe par cellules, vent et fondu tramé ;
- **tuiles en Web Workers** (`src/monde/forme/travailleur.ts`, `src/rendu/atelierTuiles.ts`) :
  1 à 2 workers, tuile parente gardée jusqu'au retour des enfants, `?worker=0` pour le repli.

Banc Claie sur actob (Intel HD 520, WebGPU, Haut, 1280×720, scaling 1) : 41,5 i/s au tour
d'horizon, 50,3 i/s vers le ciel, 246 draw calls en moyenne. La cible de 60 i/s se juge sur la
GTX 960 de pcob.

L'**eau** passe en S2 (pcob). Captures : `/home/taiji/Documents/IA/Claude/Jeux Video 2026/NewShip/captures/s1-*.png`.

### Sprint S0 — outillage (livré le 2026-12-10)

M0 à M6 sont **fusionnés** dans `main` (2026-12-04). EVO-06 est conçue (`docs/MONDE-VIVANT.md`)
et planifiée (`docs/PLAN-EVO-06.md`). Le sprint S0 apporte :

- la chaîne d'assets : chargeur glTF avec décodeurs KTX2 et meshopt **servis en local** (aucun CDN),
  `tools/assets/optimiser.ts`, registre `assets/registre.json` et `npm run check:assets` en CI
  (licences, budgets, orphelins, `CREDITS.md` à jour), Git LFS pour `public/assets/` ;
- un asset témoin généré (`temoin/temoin_caisse.glb`, 512² KTX2, collision `COL_box_caisse`) ;
- les préréglages Bas, Moyen, Haut et Ultra : menu « Qualité graphique », `?preset=`, Haut par
  défaut sur PC (GTX 960), Moyen sur tactile (S25 Ultra) ;
- le banc de performance : `?banc=claie|temoin|orbite`, panneau copiable, `npm run banc` ;
- le joueur Vannier de 1,2 m ;
- les outils Blender de pcob : `tools/blender/newship_export.py` et `budgets.json`.

### Historique des jalons

| Jalon | Statut |
|---|---|
| M0 Univers | **validé** (2026-12-04) |
| M1 Squelette + système orbital | livré ; sa partie orbitale (Verlet des corps) est **remplacée par les rails** (EVO-04) |
| M2 Rails, vaisseau, cockpit, relief SDF, entrées et T.16000M | **livré** (PR « jeu complet ») |
| M3 Scaphandre, marche sur relief, lieux intérieurs | **livré** |
| M4 Boucle de 22 min, supernova, savoir persistant, journal, fins | **livré** |
| M5 Contenu narratif hors ligne, voix | **livré** côté jeu (texte, babil, Web Speech) ; voix Piper enregistrées |
| M6 Tactile, audio, PWA hors ligne, accessibilité | **livré** |

Les deux évolutions EVO-04 (moteur et UX) et EVO-05 (relief SDF) sont **intégrées**.

## Ce que fait le jeu

- **Réveil** au Hamac, sur Osier, le matin, le vaisseau (la Nasse) posé à 22 m. Paupières, puis
  liberté totale : 30 corps sur **rails analytiques** réglés sur les rendez-vous du lore (tests à
  ±2 s), horloge unique de 22 min, supernova, réveil suivant.
- **Relief** : une forme SDF par corps (écorces en sphère-cube quadtree avec budget de 5 ms par
  frame, volumes en surface nets : tore de Rouet, Maille percée, Carène, Navette…), source unique
  du rendu, des collisions, de la pose des lieux et des instruments. Relief daté : îles de Frimas,
  cocon de la Graine, pont de Reflux, cité givrée de Lisière.
- **Vaisseau** : cockpit diégétique (vitesse, altitude, gravité, carburant, coque, horloge,
  trajectoire prédite sur 2 min, cible et ETA, alerte d'approche), états ESPACE / ATMOSPHÈRE /
  APPROCHE / POSÉ / IMPACT, assistance à l'atterrissage, collisions continues.
- **Scaphandre** : marche sur relief (capsule, collide-and-slide, verticale = −g), jetpack,
  oxygène, lampe, boussole et mini-globe dans le casque.
- **Savoir** : 262 lieux, 301 connaissances, PNJ tisserands (babil), signalscope, enregistreur,
  Peigne (voyage par le fil Dévidoir ↔ Rouet), **carte** (M) et **journal** en graphe par arc (J),
  3 fins au lieu gr2. Le savoir persiste entre les boucles et les sessions (localStorage).
- **Entrées** : clavier (par position de touche, AZERTY comme QWERTY), souris en pointer lock,
  manette standard, **T.16000M** complet (torsion, slider, chapeau), tactile,
  remappage et calibration au menu (Échap).
- **PWA** : manifest et service worker, jouable hors ligne après une première visite.

## Contrôles faits

| Contrôle | Résultat |
|---|---|
| `npm run ci` : types, ESLint, Prettier, univers, tests, build | OK |
| Tests unitaires (Vitest) | **2 276 / 2 276** (2026-12-31) |
| VALEURS.md ⇄ valeurs.ts | synchronisées (test bloquant) |
| Test de fumée Playwright (Chrome) | OK : réveil, 60 s sans erreur, carte et journal |
| Sonde visuelle (11 scènes) | réveil, cockpit, survol, orbite, Diapason, Frimas, Maille, Rouet, à pied, Carène, Lisière |

**Pas encore mesuré** : la fluidité sur un vrai GPU. En Chrome headless (rendu logiciel), on
obtient 4 à 24 i/s ; ce chiffre ne dit rien du GPU réel. **À mesurer par l'auteur** avec
`?debug` (ou F3).

## Paramètres d'URL (tests et mise au point)

- `?debug` : affiche le panneau de debug au lancement (F3 le bascule).
- `?t=300` : démarre la boucle à 300 s.
- `?aller=corps,lat,lon,alt[,pied]` : téléporte (à bord, ou à pied avec `pied`).
- `?scale=1.25` : force l'échelle de rendu, avant le choix du menu (1, verrouillée, par défaut).
- `?rendu=webgl2`, `?nosw` (sans service worker), `?worker=0` (tuiles maillées
  sur le fil principal).
- `?preset=bas|moyen|haut|ultra` : force le préréglage graphique (sinon choix du menu, puis détection).
- `?banc=claie|temoin|orbite` : banc de performance (échauffement, deux segments de 20 s, résultat
  dans un panneau avec « Copier le JSON »).

## Arborescence du code

- `src/config/valeurs.ts` : constantes (miroir de VALEURS.md).
- `src/monde/` : `rails` (trajectoires), `evenements` (rendez-vous datés), `champ` (gravité,
  zones d'influence), `forme/` (bruit, SDF, formes, maillage).
- `src/temps/` : horloge de la boucle. `src/physique/` : repères, contact, vaisseau, joueur.
- `src/entrees/` : clavier, souris, manettes, T.16000M, tactile, filtres.
- `src/jeu/` : orchestrateur (`jeu.ts`), savoir, pose des lieux.
- `src/rendu/` : scène, tuiles des corps, cockpit. `src/ui/` : HUD, casque, carte, journal, menu.
- `src/audio/` : drone, souffle, chant, babil, Web Speech, voix enregistrées, musique.
- `src/engine/` : moteur WebGPU/WebGL2, scaling adaptatif, origine flottante (socle M1).
- `src/recits/` : textes des lieux et des fins. `tools/` : validateur de l'univers, contrôle des récits, voix.

## Écarts et dettes connus

- **Voix Piper** : 1 631 répliques enregistrées (218,6 min, 26,56 Mo, `docs/VOIX.md`). Restent sans voix :
  annonces à l'écran, indices de lieux, et presque toutes les phrases ajoutées par EVO-18.
- **Musique adaptative** (`src/audio/musique/`, réglages `MUSIQUE`) : thèmes d'Osier, de l'espace,
  de Lisière, de Diapason, de Soufflet et de Reflux, selon `docs/MUSIQUE-TABLES.md` et
  `docs/AMBIANCES-SONORES.md` §9 (S-8). La mélodie de Claie vient de `src/jeu/accords.ts` : Osier la
  joue au réveil, Reflux à l'envers, Soufflet sur son rythme. Le Chant et les carillons sont en ré.
  Restent : les autres mondes, un motif de supernova, le Métier. Coût à mesurer sur mobile.
- **Récits (M5)** : 262 lieux, dix fichiers d'habitants et trois fins sont écrits (`docs/RECITS.md`). Leurs voix
  sont enregistrées ; les fins se lisent dans le carnet, leurs scènes ne sont pas encore jouées dans le monde.
- Le bundle reste lourd (Babylon par chemins profonds) : passe d'allègement à faire.
- WebGPU : erreur bénigne « Destroyed texture … used in a submit » quand le scaling automatique
  change la résolution avec le pipeline de post-traitement (absente au banc, scaling figé).
- `?t=400` : le joueur démarre en l'air près de Lisière au lieu d'Osier (à vérifier sur main).
- Le placement de la végétation (~0,7 ms par cellule) tourne sur le fil principal, étalé sous
  budget ; à passer dans les workers si le banc le réclame.
- WebGPU (Chromium 158 + Vulkan, GTX 960) : pertes de périphérique intermittentes au démarrage,
  aussi sur `main`, puis repli WebGL2 ; le lanceur du banc n'est pas touché.
- Test de fumée local impossible sur Ubuntu 20.04 (Playwright n'y fournit plus son Chromium).
- `src/physics/` (Verlet, orbites) ne sert plus au jeu ; conservé pour le banc de calibration.

## Prochaine action

1. Olivier mesure Claie sur le S25 et la GTX 960, résolution verrouillée puis décochée : au village, puis en
   posant la Nasse près de la place et en redécollant (T-2, T-3).
2. Selon ces mesures, alléger Claie (T-1, T-1b) et décider si la case doit rester cochée par défaut sur mobile.
3. Ouvrir la porte de so3 au bon rythme (J-2), puis bâtir les salles de la Bulle (A-14b), dont dépendent deux Souvenances.
