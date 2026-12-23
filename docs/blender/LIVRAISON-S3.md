# LIVRAISON S3 — Claie, la vie (pcob → actob)

> Branche `feat/s3-claie-vie`, partie de `main` après la fusion de S2 (#14). pcob a pris tout le
> sprint (code et assets), comme pour S2 : il n'y a donc pas de `COMMANDE-S3.md`, le lot d'assets
> est décrit ici.

## 1. Résumé

| Exigence du plan (S3) | Livré | Où |
|---|---|---|
| Disposition des props par seed, règles par quartier | 9 quartiers + lanternes d'allée, environ 307 props, déterministe ; densité, familles pondérées, désordre, props de berge et posés sur l'eau, props fixes (fontaine-puits, tableau des rumeurs) ; exclusions autour des allées, des portes, des pieds de rampe, du lit, des prefabs, des autres props et des pentes | `src/monde/village/disposition.ts`, `content/disposition-claie.json` |
| Lanternes de mousse en émissif, 16 lumières les plus proches | toutes les `ANC_lanterne_*` (prefabs S2 et props) ; les 16 plus proches de la caméra s'allument la nuit (6 en Moyen, 0 en Bas), au plus 5 par secteur | `src/rendu/lanternes.ts` |
| Faune légère | 6 espèces : oiseaux-navettes (vol en huit), insectes-lanternes, papillons de pollen, poissons-rubans, rongeurs-pelotes, escargots de résine ; 144 individus en thin instances | `src/rendu/faune.ts` |
| Brises porteuses visibles | 3 colonnes de pollen doré (moulin à brises, crête de la Rampe, jardins) | `src/rendu/particules.ts` |
| Ambiance sonore par quartier | rivière, atelier, carillons, ruches, selon la distance ; l'atelier et les ruches se taisent la nuit | `src/audio/ambiances.ts` |
| Assets du lot S3 | **57 props** : artisanat vannier (20), récupération tisserande (10), vie quotidienne (16), nature (11) | `public/assets/claie/props/`, `tools/blender/s3/props.py` |

Au total, **74 types d'objets** sont réellement placés : les 17 prefabs de S2 et les 57 props.
La faune ajoute 6 espèces.

Hors de mes fichiers, trois retouches minimes :
- `jeu.ts` : `VueVillage` reçoit les préréglages et l'audio ;
- `valeurs.ts` : nouvelles clés dans la section `VILLAGE`, reportées dans `docs/VALEURS.md` ;
- `audio.ts` : un accesseur `graphe`, qui donne le contexte et le bus maître aux ambiances.

## 2. Contrôles

- `npm run ci` : **vert**, 312 tests.
- Nouveaux tests (`tests/monde/disposition.test.ts`) :
  - la disposition est déterministe : même seed, même village ; une autre seed donne un autre village ;
  - aucun prop sur une allée ni sur un sentier ;
  - aucun prop devant une porte ni au pied d'une rampe ;
  - aucun prop ne flotte : la base est au plus bas de l'emprise, ou au niveau de l'eau pour les nénuphars ;
  - **au moins 70 types d'objets placés** : 74, et chaque prop livré est placé au moins une fois ;
  - les quatre familles sont présentes et chaque quartier est habité ;
  - **palette respectée** : les couleurs de sommet de chaque prop appartiennent à
    `content/palette-claie.json` (écart ≤ 4/255), avec seulement trois matériaux autorisés ;
  - les lanternes bordent les allées ;
  - la rivière s'entend près de l'eau et se tait au loin.
- Les tests de S2 passent toujours, en particulier l'accès à chaque porte depuis le Hamac. Le test du
  budget de draw calls suit maintenant le rendu par secteurs (noms de matériaux × secteurs).
- Le catalogue des prefabs enregistre en plus, pour chaque prop, sa famille, ses couleurs et les
  noms de ses matériaux. Il est vérifié à jour en CI.

## 3. Banc GTX 960 (pcob)

`npm run banc -- --scene claie --preset haut --visible --navigateur chromium` (WebGPU, nvidia Maxwell, 1920×1080) :

| Passage | tour-horizon | tour-ciel | Résultat |
|---|---|---|---|
| 1 | 57,41 i/s, p95 20,3 ms | 59,28 i/s, p95 20,3 ms | cible atteinte |
| 2 | 57,27 i/s, p95 20,3 ms | 59,22 i/s, p95 19,9 ms | cible atteinte |
| 3 | 57,24 i/s, p95 20,3 ms | 59,65 i/s, p95 19,6 ms | cible atteinte |

Fichier : `docs/bancs/2026-12-11_pcob_claie_haut_s3.json`. Draw calls : 135 à 156 (201 à 206 au plus). La cible demande au moins 57 i/s et un p95 d'au plus
20,8 ms par segment. **La marge est faible**, de 0,2 à 0,4 i/s. Le banc tourne de jour. En
mesure directe, la nuit avec 16 lanternes tient aussi le rythme (60 i/s une fois les shaders
compilés).

Pour atteindre la cible, j'ai procédé ainsi (le premier banc donnait 54,4 / 56,1 i/s) :
- les props reçoivent les ombres sans en projeter ;
- ils sont fusionnés par quadrant, avec leurs propres distances de LOD, et dessinés avec un
  matériau Lambert à couleurs de sommet plutôt qu'en PBR ;
- la faune ne recalcule plus la hauteur du sol (le relief bruité coûte cher) et chaque espèce est
  mise à jour une image sur deux ;
- à la fusion, la géométrie est extraite une seule fois par maillage source, ce qui laisse moins de
  déchets au ramasse-miettes juste après le chargement ;
- la disposition est paresseuse : les workers des tuiles ne la calculent plus.

Le S25 Ultra reste à mesurer (`?banc=claie&preset=moyen`).

## 4. Captures

Les captures sont dans `docs/blender/captures/s3/` :
- `planche_8_quartiers.png` : la planche d'acceptation ;
- `planche_nuit.png` : la Place sous les lanternes, et le dessous de la Rampe vu depuis la crête ;
- `planche_props.png` : les 57 props, triés par famille ;
- `quartier_*.png` : les vues seules.

## 5. Défauts trouvés en route

- **Trou dans le terrain affiché**, aussi sur `main`. À certains endroits (pentes de la cuvette,
  ou après une téléportation), les tuiles proches ne sont pas affichées : on voit le ciel sous ses
  pieds, et les objets voisins semblent flotter (vue de la Rampe sur la planche). La forme SDF, elle,
  est juste : la physique pose le joueur au sol et les tests le vérifient. Cela relève du rendu des
  tuiles (actob).
- **WebGL2 n'accepte pas 16 lumières sur un même matériau** : l'erreur est « VERTEX shader uniform
  block count exceeds GL_MAX_VERTEX_UNIFORM_BUFFERS (14) ». Chaque secteur ne reçoit donc que ses 5
  lanternes les plus proches. Autre piège : une lumière dont `includedOnlyMeshes` est vide éclaire
  tout. Les lumières sans secteur pointent donc vers un maillage témoin invisible.
- **Les collisions des props déformaient le terrain.** Le champ composite sert aussi au maillage des
  tuiles : le cylindre de collision d'une table serait devenu un cylindre d'herbe. Les props restent
  donc hors du champ (voir la décision correspondante).
- **WebGPU perd le périphérique au démarrage** par manque de mémoire Vulkan, de façon
  intermittente, puis passe en WebGL2. C'était déjà le cas en S2. Le banc, lui, reste en WebGPU.
- **Depuis la crête de la Rampe, en WebGL2, la vue monte à 391 draw calls et 49 i/s.** Le banc ne
  passe pas par cette vue : à surveiller en S5.
- Mes captures de nuit téléportent le joueur. Cela marche sur la Place, mais au Hamac et dans les
  Jardins, le joueur se retrouve sur Lisière à t = 500–620 s. Je ne l'ai pas observé en partie
  normale.

## 6. Décisions prises

| Question | Réponse |
|---|---|
| Où prendre les sons d'ambiance (Freesound CC0) ? | Ils sont **synthétisés en Web Audio**, comme tout l'audio du jeu, qui n'utilise aucun fichier : rien à télécharger (Freesound demande un compte), aucune licence à suivre, aucun poids. Si le rendu ne plaît pas, on remplacera les voix une à une par des boucles CC0 sans toucher au mélange. |
| VAT ou particules GPU pour la faune ? | Ni l'un ni l'autre : des **thin instances animées sur le processeur**. Six espèces et 144 individus coûtent bien moins qu'une milliseconde, et il n'y a aucun shader maison à écrire en GLSL et en WGSL. |
| Les 16 lumières des lanternes ? | Les 16 plus proches s'allument la nuit (6 en Moyen, 0 en Bas). La limite de WebGL2 impose au plus 5 lumières par secteur du village. De jour, elles sont éteintes et ne coûtent rien. |
| Les props bloquent-ils le joueur ? | **Non, ce sont des décors traversables.** Leurs `COL_*` restent dans les glb, pour un futur champ de contact séparé du champ de rendu des tuiles. |
| Combien de props et de quels types ? | **57 types**, une création CC0 procédurale (`tools/blender/s3/props.py`), un glb par prop, deux matériaux au plus et une **palette fixe** en couleurs de sommet. Avec les 17 prefabs de S2, cela fait 74 types placés. |
| Les constructions supplémentaires de l'inventaire (maison-tonneau, grenier sur échasses, kiosque, hangar, escalier-racine) ? | **Pas en S3** : le banc n'a plus de marge sur la GTX 960. Elles viendront avec la densification des gradins, à mesurer d'abord. |
| Le quartier « Hune », sous la canopée ? | Les props sont posés **au sol**, au pied de l'ascenseur. Rien n'est encore posé sur les plateformes ni sur les terrasses. |
| Les lanternes d'allée ? | Un **alignement** : une lanterne sur mât toutes les 11 m, alternée à 2,3 m de part et d'autre de l'allée. Elles forment le repère diégétique de la fiche lore. |
| Les nénuphars ? | Ils sont posés **sur l'eau**, au niveau du lit. Les roseaux, les nasses et les galets restent en berge (4 à 10 m de l'axe). |
| Où trouver la nuit au village ? | Elle se lit sur la hauteur du soleil (la directionnelle du corps proche) au-dessus de l'horizon du village, entre +0,08 et −0,12. |

## 7. Hypothèses à vérifier

- **Le mélange sonore**, que je ne peux pas écouter : niveaux de la rivière (0,5), de l'atelier
  (0,35), des carillons (0,3) et des ruches (0,12) ; portée de 35 m.
- **La lisibilité de la faune** : les oiseaux ne battent pas des ailes (seuls les papillons le
  font), et les rongeurs et les escargots traversent les props.
- **La densité par quartier** : la Place compte une quarantaine de props, et les Ateliers comme la
  rivière en comptent une cinquantaine. Tout se règle dans `content/disposition-claie.json`.
- **La première tombée de la nuit** provoque un à-coup : les shaders avec lumières sont compilés à
  ce moment-là.
- **Le banc du S25 Ultra** (Moyen, 6 lanternes) reste à mesurer.

## 8. Retours d'Olivier après la première version de la PR

| Retour | Cause | Correction |
|---|---|---|
| Les axes de la souris sont inversés, même après le réglage du menu. | À pied, le lacet tournait à l'opposé de la touche D : souris à droite, regard à gauche. Le menu n'inverse que l'axe vertical. | Sens du lacet corrigé dans `src/physique/joueur.ts`, avec un test. Le cockpit était déjà juste. |
| En marchant vers le vaisseau, on voit sous le sol sans tomber. | Le plafond de 400 tuiles est atteint, si bien que le terrain reste grossier sous le joueur. Dans un creux, une corde entre deux sommets passe au-dessus du vrai relief, jusqu'à un mètre ; la physique, elle, suit le relief exact. | Les sommets des tuiles sont abaissés de la flèche des cellules voisines (`src/monde/forme/maillage.ts`) : le maillage affiché reste sous le sol. Aucune tuile en plus, donc rien de perdu au banc. Un test le vérifie. Affiner plus près de la caméra aurait coûté 3 à 13 i/s (ombres). |
| Les escaliers des maisons sont étroits, les rampes se traversent et l'on tombe. | La rampe faisait 1,2 m de large ; ses mains courantes de corde et les garde-corps de la terrasse n'avaient aucune collision. | La rampe passe à 1,6 m, avec des garde-corps pleins de 0,9 m qui ont leur collision (`COL_box_rampe_garde_*`). La terrasse a aussi des garde-corps pleins sur les côtés et à l'avant. Ces changements valent pour les 4 maisons et la plateforme. Un test fait monter le joueur jusqu'à la terrasse. |

Après ces corrections, `npm run ci` est vert (315 tests) et le banc donne 57,4 / 59,3 i/s : la cible est atteinte.

## 9. Relecture et corrections d'actob (2026-12-23)

| Retour | Suite donnée |
|---|---|
| Ciel visible sous le terrain | **Corrigé** (`vueCorps.ts`). Les tuiles intermédiaires, non affichées, étaient libérées après 600 images : le quadtree s'arrêtait au-dessus d'elles et le terrain passait de 208 tuiles à 6. Test : `tests/monde/tuiles.test.ts`. |
| Départ ou téléportation sur Lisière entre t = 380 et 620 s | **Corrigé** (`champ.ts`). Le défaut touchait aussi la partie normale : Lisière, qui passe à 3 900 m, devenait le corps dominant du joueur posé sur Osier. Un test vérifie tous les astres sur toute la boucle. |
| Props presque noirs au soleil | **Corrigé** (`village.ts`) : `COLOR_0` est linéaire, le StandardMaterial attend du sRGB. |
| Cylindre en vannerie dans le ciel | Ce n'est pas un défaut : c'est la Hune, au sommet du Grand Saule. |
| Axe vertical de la souris | Le code est juste par défaut ; l'option « Inverser l'axe vertical » du menu est mémorisée par le navigateur. |
| Feuillage des saules en traînées, 36 i/s depuis la crête | **Restent ouverts** : ils demandent une reprise des textures (pcob) et une mesure sur la GTX 960. |
